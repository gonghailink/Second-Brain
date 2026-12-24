#!/usr/bin/env python3
"""备份运维备注总册校验（图纸行:备份，只本地只读，永不联网/删除/解密）。

分工：backup_incidents 管事故总册（出了什么事），backup_changelog
管每版改了什么；本件专管「历次备份运行的人工备注」——观察、
提醒、待办、跟进逐条登记，待办不许悄悄消失、解决须异席回执。
备注对平 != 已备份 != 可恢复：flips_true_number/restorable 恒
false，真数仍 0/4，price=null；synthetic 永不计真，空册明报
no_notes_register。
口径：note_id 唯一、created_at 严格递增且不晚于 checked_at；
类别 observation/warning/action/followup，严重度 info/warn/
critical（critical 不许配 observation 轻描淡写）；文本实文拒
占位词、同册文本不重复凑数；status open/resolved/info——
resolved 须 resolved_at>=created_at、实文 resolution、解决席
异于作者席（不自记自销），open/info 的解决字段须 null；
action/followup 的 open 超 7 天明报 overdue_open_notes 点名；
声明总数/open/resolved/critical_open/最新 id 逐件派生对平；
checked_at 超 36 小时明报 stale_notes_register；public_claim
只许无 critical_open、无逾期且册新鲜；notes_hash 规范 JSON
复算防改口；凭证字段递归拒绝只报字段名不回显。
退出码 0 对平新鲜无逾期 / 1 无效·逾期·陈旧·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone

CST = timezone(timedelta(hours=8))
VERSION = 1
KIND = "backup-notes-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel")
CATEGORIES = ("observation", "warning", "action", "followup")
SEVERITIES = ("info", "warn", "critical")
STATUSES = ("open", "resolved", "info")
MAX_CHECKED_AGE_HOURS = 36
OVERDUE_DAYS = 7
REQUIRED_KEYS = {"notes_version", "kind", "register_id", "checked_at",
                 "compiled_by", "verified_by", "synthetic", "entries",
                 "declared_total", "declared_open", "declared_resolved",
                 "declared_critical_open", "declared_latest_note_id",
                 "public_claim", "notes_hash", "price"}
ENTRY_KEYS = {"note_id", "created_at", "author", "category", "severity",
              "text", "package_ref", "status", "resolved_at",
              "resolved_by", "resolution"}
CREDENTIAL_HINTS = ("passphrase", "password", "secret", "token",
                    "credential", "private_key", "api_key")
_ID_RE = re.compile(r"^notes-\d{4}-\d{2}-\d{2}$")
_NOTE_RE = re.compile(r"^note-\d{4,}$")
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


def notes_hash(entries):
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
    if reg["notes_version"] != VERSION:
        errors.append("notes_version_mismatch")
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
            warnings.append("stale_notes_register")
    entries = reg["entries"]
    if not isinstance(entries, list) or not entries:
        errors.append("no_notes_register")
        return errors, warnings, {}
    seen_ids, seen_texts = set(), set()
    prev_created = None
    open_count = resolved_count = critical_open = 0
    overdue = []
    latest_id = None
    for i, e in enumerate(entries):
        where = f"entries[{i}]"
        if not isinstance(e, dict) or set(e) != ENTRY_KEYS:
            errors.append(f"{where}_keys_invalid")
            continue
        if not isinstance(e["note_id"], str) \
                or not _NOTE_RE.match(e["note_id"]):
            errors.append(f"{where}_note_id_invalid")
        elif e["note_id"] in seen_ids:
            errors.append(f"{where}_note_id_duplicate")
        seen_ids.add(e["note_id"])
        latest_id = e["note_id"]
        created = _parse_dt(e["created_at"])
        if created is None:
            errors.append(f"{where}_created_at_invalid")
        else:
            if checked is not None and created > checked:
                errors.append(f"{where}_created_after_checked")
            if prev_created is not None and created <= prev_created:
                errors.append(f"{where}_created_not_increasing")
            prev_created = created
        if e["author"] not in SEATS:
            errors.append(f"{where}_author_invalid")
        if e["category"] not in CATEGORIES:
            errors.append(f"{where}_category_invalid")
        if e["severity"] not in SEVERITIES:
            errors.append(f"{where}_severity_invalid")
        if e["severity"] == "critical" and e["category"] == "observation":
            errors.append(f"{where}_critical_as_observation")
        if not _real_text(e["text"]):
            errors.append(f"{where}_text_not_real")
        elif e["text"].strip() in seen_texts:
            errors.append(f"{where}_text_duplicate")
        else:
            seen_texts.add(e["text"].strip())
        if e["package_ref"] is not None and not _real_text(e["package_ref"]):
            errors.append(f"{where}_package_ref_invalid")
        status = e["status"]
        if status not in STATUSES:
            errors.append(f"{where}_status_invalid")
            continue
        if status == "open":
            open_count += 1
            if e["severity"] == "critical":
                critical_open += 1
            if e["resolved_at"] is not None or e["resolved_by"] is not None \
                    or e["resolution"] is not None:
                errors.append(f"{where}_open_with_resolution_fields")
            if e["category"] in ("action", "followup") \
                    and created is not None \
                    and now - created > timedelta(days=OVERDUE_DAYS):
                overdue.append(e["note_id"])
        elif status == "info":
            if e["category"] in ("action", "followup"):
                errors.append(f"{where}_todo_marked_info")
            if e["resolved_at"] is not None or e["resolved_by"] is not None \
                    or e["resolution"] is not None:
                errors.append(f"{where}_info_with_resolution_fields")
        else:
            resolved_count += 1
            resolved = _parse_dt(e["resolved_at"])
            if resolved is None:
                errors.append(f"{where}_resolved_at_invalid")
            elif created is not None and resolved < created:
                errors.append(f"{where}_resolved_before_created")
            elif checked is not None and resolved > checked:
                errors.append(f"{where}_resolved_after_checked")
            if e["resolved_by"] not in SEATS:
                errors.append(f"{where}_resolved_by_invalid")
            elif e["resolved_by"] == e["author"]:
                errors.append(f"{where}_self_resolved")
            if not _real_text(e["resolution"]):
                errors.append(f"{where}_resolution_not_real")
    if overdue:
        warnings.append(f"overdue_open_notes:{sorted(overdue)}")
    if reg["declared_total"] != len(entries):
        errors.append("declared_total_mismatch")
    if reg["declared_open"] != open_count:
        errors.append("declared_open_mismatch")
    if reg["declared_resolved"] != resolved_count:
        errors.append("declared_resolved_mismatch")
    if reg["declared_critical_open"] != critical_open:
        errors.append("declared_critical_open_mismatch")
    if reg["declared_latest_note_id"] != latest_id:
        errors.append("declared_latest_note_id_mismatch")
    if reg["notes_hash"] != notes_hash(entries):
        errors.append("notes_hash_mismatch")
    if not isinstance(reg["public_claim"], bool):
        errors.append("public_claim_not_bool")
    elif reg["public_claim"] is True and (
            critical_open or overdue
            or "stale_notes_register" in warnings):
        errors.append("public_claim_not_allowed")
    derived = {"total": len(entries), "open": open_count,
               "resolved": resolved_count,
               "critical_open": critical_open,
               "overdue_open": sorted(overdue),
               "latest_note_id": latest_id}
    return errors, warnings, derived


def main(argv=None):
    ap = argparse.ArgumentParser(description="备份运维备注总册校验（只读）")
    ap.add_argument("register", nargs="?", help="notes register JSON 路径")
    args = ap.parse_args(argv)
    if not args.register:
        print(json.dumps({"status": "no_notes_register",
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
