#!/usr/bin/env python3
"""备份排期总册校验（图纸行:备份，只本地只读，永不联网/删除/解密）。

分工：backup_letters 管往来信件，backup_notes/memos 管备注备忘；
本件专管「备份四证的排期」——每证多久跑一次、下次何时跑、
谁负责、停没停。排期对平 != 已备份 != 可恢复：
flips_true_number/restorable 恒 false，真数仍 0/4，price=null；
synthetic 永不计真，空册明报 no_schedule_register。
口径：schedule_id 唯一；proof_ref 只许 sync/decrypt/keep2/
version/general；cadence_hours 正整数（bool 不算）且 <=168
（一周封顶，超一周不算排期）；window_start_local HH:MM
24 小时制、timezone 只许 Asia/Shanghai（团队钟点口径）；
owner_seat 须为席位；enabled 为真时 disabled_reason 须 null，
为假时须实文理由（停排不许无声）；last_run_at 可 null
（从未跑明报 never_run 点名），非 null 须 <=checked_at；
next_run_at 须 > last_run_at，且与 last_run_at 的间隔
<= cadence_hours*2（漏跑两轮以上明报 gap_too_wide）；
enabled 且 next_run_at < now 明报 overdue_schedules 点名；
四证 sync/decrypt/keep2/version 须各有 enabled 排期覆盖，
缺证派生 missing_proofs 点名；声明总数/启用/停用/逾期/
最早到期 id 派生对平；checked_at 超 36 小时明报
stale_schedule_register；public_claim 只许无逾期、无缺证、
无从未跑且册新鲜；schedule_hash 规范 JSON 复算防改口；
凭证字段递归拒绝只报字段名不回显。
退出码 0 对平新鲜无逾期无缺证 / 1 无效·逾期·缺证·陈旧·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone

CST = timezone(timedelta(hours=8))
VERSION = 1
KIND = "backup-schedule-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOF_REFS = ("sync", "decrypt", "keep2", "version", "general")
CORE_PROOFS = ("sync", "decrypt", "keep2", "version")
MAX_CHECKED_AGE_HOURS = 36
MAX_CADENCE_HOURS = 168
REQUIRED_KEYS = {"schedule_version", "kind", "register_id", "checked_at",
                 "compiled_by", "verified_by", "synthetic", "entries",
                 "declared_total", "declared_enabled",
                 "declared_disabled", "declared_overdue",
                 "declared_missing_proofs", "declared_next_due_id",
                 "public_claim", "schedule_hash", "price"}
ENTRY_KEYS = {"schedule_id", "name", "proof_ref", "cadence_hours",
              "window_start_local", "timezone", "owner_seat",
              "enabled", "disabled_reason", "last_run_at",
              "next_run_at"}
CREDENTIAL_HINTS = ("passphrase", "password", "secret", "token",
                    "credential", "private_key", "api_key")
_ID_RE = re.compile(r"^schedule-\d{4}-\d{2}-\d{2}$")
_SCHED_RE = re.compile(r"^sched-\d{4,}$")
_WINDOW_RE = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")
_PLACEHOLDERS = {"", "todo", "tbd", "n/a", "none", "待定", "无"}


def _parse_dt(text):
    if not isinstance(text, str):
        return None
    try:
        dt = datetime.fromisoformat(text.replace("Z", "+00:00"))
    except ValueError:
        return None
    return dt if dt.tzinfo is not None else None


def _real_text(v):
    return isinstance(v, str) and v.strip().lower() not in _PLACEHOLDERS \
        and len(v.strip()) >= 4


def _credential_fields(obj, path=""):
    found = []
    if isinstance(obj, dict):
        for k, v in obj.items():
            p = f"{path}.{k}" if path else str(k)
            if any(h in str(k).lower() for h in CREDENTIAL_HINTS):
                found.append(p)
            found += _credential_fields(v, p)
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            found += _credential_fields(v, f"{path}[{i}]")
    return found


def schedule_hash(entries):
    canon = json.dumps(entries, ensure_ascii=False, sort_keys=True,
                       separators=(",", ":"))
    return hashlib.sha256(canon.encode("utf-8")).hexdigest()


def check_register(reg, now=None):
    errors, warnings = [], []
    now = now or datetime.now(CST)
    if not isinstance(reg, dict):
        return ["register_not_object"], warnings, {}
    creds = _credential_fields(reg)
    if creds:
        errors.append(f"credential_fields_rejected:{sorted(creds)}")
    extra = sorted(set(reg) - REQUIRED_KEYS)
    missing = sorted(REQUIRED_KEYS - set(reg))
    if extra:
        errors.append(f"extra_keys:{extra}")
    if missing:
        errors.append(f"missing_keys:{missing}")
        return errors, warnings, {}
    if reg["schedule_version"] != VERSION:
        errors.append("schedule_version_mismatch")
    if reg["kind"] != KIND:
        errors.append("kind_mismatch")
    if not isinstance(reg["register_id"], str) \
            or not _ID_RE.match(reg["register_id"]):
        errors.append("register_id_invalid")
    if reg["price"] is not None:
        errors.append("price_must_be_null")
    if reg["synthetic"] is not False:
        errors.append("synthetic_never_counts")
    if reg["compiled_by"] not in SEATS or reg["verified_by"] not in SEATS:
        errors.append("seat_invalid")
    elif reg["compiled_by"] == reg["verified_by"]:
        errors.append("compiler_equals_verifier")
    checked = _parse_dt(reg["checked_at"])
    if checked is None:
        errors.append("checked_at_invalid")
    else:
        if checked > now + timedelta(minutes=5):
            errors.append("checked_at_in_future")
        if now - checked > timedelta(hours=MAX_CHECKED_AGE_HOURS):
            warnings.append("stale_schedule_register")
    entries = reg["entries"]
    if not isinstance(entries, list) or not entries:
        errors.append("no_schedule_register")
        return errors, warnings, {}
    seen_ids, seen_names = set(), set()
    enabled = disabled = 0
    overdue, never_run = [], []
    covered = set()
    next_due_id, next_due_at = None, None
    for i, e in enumerate(entries):
        where = f"entries[{i}]"
        if not isinstance(e, dict) or set(e) != ENTRY_KEYS:
            errors.append(f"{where}_keys_invalid")
            continue
        if not isinstance(e["schedule_id"], str) \
                or not _SCHED_RE.match(e["schedule_id"]):
            errors.append(f"{where}_schedule_id_invalid")
        elif e["schedule_id"] in seen_ids:
            errors.append(f"{where}_schedule_id_duplicate")
        seen_ids.add(e["schedule_id"])
        if not _real_text(e["name"]):
            errors.append(f"{where}_name_not_real")
        elif e["name"].strip() in seen_names:
            errors.append(f"{where}_name_duplicate")
        else:
            seen_names.add(e["name"].strip())
        if e["proof_ref"] not in PROOF_REFS:
            errors.append(f"{where}_proof_ref_invalid")
        cad = e["cadence_hours"]
        if isinstance(cad, bool) or not isinstance(cad, int) \
                or cad <= 0 or cad > MAX_CADENCE_HOURS:
            errors.append(f"{where}_cadence_invalid")
            cad = None
        if not isinstance(e["window_start_local"], str) \
                or not _WINDOW_RE.match(e["window_start_local"]):
            errors.append(f"{where}_window_invalid")
        if e["timezone"] != "Asia/Shanghai":
            errors.append(f"{where}_timezone_invalid")
        if e["owner_seat"] not in SEATS:
            errors.append(f"{where}_owner_invalid")
        if not isinstance(e["enabled"], bool):
            errors.append(f"{where}_enabled_not_bool")
            continue
        if e["enabled"]:
            enabled += 1
            if e["disabled_reason"] is not None:
                errors.append(f"{where}_enabled_with_disabled_reason")
            if e["proof_ref"] in CORE_PROOFS:
                covered.add(e["proof_ref"])
        else:
            disabled += 1
            if not _real_text(e["disabled_reason"]):
                errors.append(f"{where}_disabled_without_reason")
        last = None
        if e["last_run_at"] is None:
            if e["enabled"]:
                never_run.append(e["schedule_id"])
        else:
            last = _parse_dt(e["last_run_at"])
            if last is None:
                errors.append(f"{where}_last_run_invalid")
            elif checked is not None and last > checked:
                errors.append(f"{where}_last_run_after_checked")
        nxt = _parse_dt(e["next_run_at"])
        if nxt is None:
            errors.append(f"{where}_next_run_invalid")
            continue
        if last is not None and nxt <= last:
            errors.append(f"{where}_next_not_after_last")
        if last is not None and cad is not None \
                and nxt - last > timedelta(hours=cad * 2):
            warnings.append(f"gap_too_wide:{e['schedule_id']}")
        if e["enabled"]:
            if nxt < now:
                overdue.append(e["schedule_id"])
            if next_due_at is None or nxt < next_due_at:
                next_due_at, next_due_id = nxt, e["schedule_id"]
    missing_proofs = [p for p in CORE_PROOFS if p not in covered]
    if overdue:
        warnings.append(f"overdue_schedules:{sorted(overdue)}")
    if never_run:
        warnings.append(f"never_run:{sorted(never_run)}")
    if missing_proofs:
        warnings.append(f"missing_proofs:{missing_proofs}")
    if reg["declared_total"] != len(entries):
        errors.append("declared_total_mismatch")
    if reg["declared_enabled"] != enabled:
        errors.append("declared_enabled_mismatch")
    if reg["declared_disabled"] != disabled:
        errors.append("declared_disabled_mismatch")
    if reg["declared_overdue"] != len(overdue):
        errors.append("declared_overdue_mismatch")
    if reg["declared_missing_proofs"] != missing_proofs:
        errors.append("declared_missing_proofs_mismatch")
    if reg["declared_next_due_id"] != next_due_id:
        errors.append("declared_next_due_id_mismatch")
    if reg["schedule_hash"] != schedule_hash(entries):
        errors.append("schedule_hash_mismatch")
    if not isinstance(reg["public_claim"], bool):
        errors.append("public_claim_not_bool")
    elif reg["public_claim"] is True and (
            overdue or missing_proofs or never_run
            or "stale_schedule_register" in warnings):
        errors.append("public_claim_not_allowed")
    derived = {"total": len(entries), "enabled": enabled,
               "disabled": disabled, "overdue": sorted(overdue),
               "never_run": sorted(never_run),
               "missing_proofs": missing_proofs,
               "next_due_id": next_due_id}
    return errors, warnings, derived


def main(argv=None):
    ap = argparse.ArgumentParser(description="备份排期总册校验（只读）")
    ap.add_argument("register", nargs="?", help="schedule register JSON 路径")
    args = ap.parse_args(argv)
    if not args.register:
        print(json.dumps({"status": "no_schedule_register",
                          "true_number": "0/4", "price": None,
                          "flips_true_number": False,
                          "restorable": False}, ensure_ascii=False))
        return 1
    try:
        with open(args.register, encoding="utf-8") as fh:
            reg = json.load(fh)
    except (OSError, ValueError) as exc:
        print(json.dumps({"status": "unreadable", "error": type(exc).__name__},
                         ensure_ascii=False))
        return 2
    errors, warnings, derived = check_register(reg)
    ok = not errors and not warnings
    print(json.dumps({"status": "ok" if ok else "invalid",
                      "errors": errors, "warnings": warnings,
                      "derived": derived, "true_number": "0/4",
                      "price": None, "flips_true_number": False,
                      "restorable": False}, ensure_ascii=False))
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
