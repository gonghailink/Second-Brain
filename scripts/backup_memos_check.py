#!/usr/bin/env python3
"""备份备忘录总册校验（图纸行:备份，只本地只读，永不联网/删除/解密）。

分工：backup_notes 管运行备注（观察/待办），backup_incidents 管
事故；本件专管「备份事项备忘录」——席位之间、或呈掌舵人的正式
备忘：谁发给谁、什么主题、对方认领了没有、被哪份取代。备忘
对平 != 已备份 != 可恢复：flips_true_number/restorable 恒
false，真数仍 0/4，price=null；synthetic 永不计真，空册明报
no_memos_register。
口径：memo_id 唯一、issued_at 严格递增且不晚于 checked_at；
主题 sync/decrypt/keep2/version/retention/general，保留域主题
（decrypt/keep2/retention）收件人必须是 helmsman，席位不得
互批保留域事项；发件席与收件人不得相同（不自发自收）；
status draft/issued/acknowledged/superseded/withdrawn——
acknowledged 须 ack_at>=issued_at 且 ack_by 恰为收件人本人
（不许代认领），draft/issued 的认领字段须 null；superseded
须 superseded_by 指向册内更晚的备忘且主题相同，withdrawn
须实文 withdraw_reason 且条目保留可见；urgent 已发未认领
超 48 小时明报 unacked_urgent_memos 点名；声明总数/已发/
已认领/未认领紧急/最新 id 逐件派生对平；checked_at 超 36
小时明报 stale_memos_register；public_claim 只许无未认领
紧急且册新鲜；memos_hash 规范 JSON 复算防改口；凭证字段
递归拒绝只报字段名不回显（口令永不入册）。
退出码 0 对平新鲜无逾期 / 1 无效·逾期·陈旧·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone

CST = timezone(timedelta(hours=8))
VERSION = 1
KIND = "backup-memos-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel")
RECIPIENTS = SEATS + ("helmsman",)
TOPICS = ("sync", "decrypt", "keep2", "version", "retention", "general")
RESERVED_TOPICS = ("decrypt", "keep2", "retention")
PRIORITIES = ("normal", "urgent")
STATUSES = ("draft", "issued", "acknowledged", "superseded", "withdrawn")
MAX_CHECKED_AGE_HOURS = 36
UNACKED_URGENT_HOURS = 48
REQUIRED_KEYS = {"memos_version", "kind", "register_id", "checked_at",
                 "compiled_by", "verified_by", "synthetic", "entries",
                 "declared_total", "declared_issued",
                 "declared_acknowledged", "declared_unacked_urgent",
                 "declared_latest_memo_id", "public_claim",
                 "memos_hash", "price"}
ENTRY_KEYS = {"memo_id", "issued_at", "from_seat", "to", "topic",
              "priority", "subject", "body", "status", "ack_at",
              "ack_by", "superseded_by", "withdraw_reason"}
CREDENTIAL_HINTS = ("passphrase", "password", "secret", "token",
                    "credential", "private_key", "api_key")
_ID_RE = re.compile(r"^memos-\d{4}-\d{2}-\d{2}$")
_MEMO_RE = re.compile(r"^memo-\d{4,}$")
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


def memos_hash(entries):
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
    if reg["memos_version"] != VERSION:
        errors.append("memos_version_mismatch")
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
            warnings.append("stale_memos_register")
    entries = reg["entries"]
    if not isinstance(entries, list) or not entries:
        errors.append("no_memos_register")
        return errors, warnings, {}
    by_id = {}
    for e in entries:
        if isinstance(e, dict) and isinstance(e.get("memo_id"), str):
            by_id.setdefault(e["memo_id"], e)
    seen_ids, seen_subjects = set(), set()
    prev_issued = None
    issued_count = ack_count = 0
    unacked_urgent = []
    latest_id = None
    for i, e in enumerate(entries):
        where = f"entries[{i}]"
        if not isinstance(e, dict) or set(e) != ENTRY_KEYS:
            errors.append(f"{where}_keys_invalid")
            continue
        if not isinstance(e["memo_id"], str) \
                or not _MEMO_RE.match(e["memo_id"]):
            errors.append(f"{where}_memo_id_invalid")
        elif e["memo_id"] in seen_ids:
            errors.append(f"{where}_memo_id_duplicate")
        seen_ids.add(e["memo_id"])
        latest_id = e["memo_id"]
        issued = _parse_dt(e["issued_at"])
        if issued is None:
            errors.append(f"{where}_issued_at_invalid")
        else:
            if checked is not None and issued > checked:
                errors.append(f"{where}_issued_after_checked")
            if prev_issued is not None and issued <= prev_issued:
                errors.append(f"{where}_issued_not_increasing")
            prev_issued = issued
        if e["from_seat"] not in SEATS:
            errors.append(f"{where}_from_seat_invalid")
        if e["to"] not in RECIPIENTS:
            errors.append(f"{where}_to_invalid")
        elif e["to"] == e["from_seat"]:
            errors.append(f"{where}_self_addressed")
        if e["topic"] not in TOPICS:
            errors.append(f"{where}_topic_invalid")
        elif e["topic"] in RESERVED_TOPICS and e["to"] != "helmsman":
            errors.append(f"{where}_reserved_topic_not_helmsman")
        if e["priority"] not in PRIORITIES:
            errors.append(f"{where}_priority_invalid")
        if not _real_text(e["subject"]):
            errors.append(f"{where}_subject_not_real")
        elif e["subject"].strip() in seen_subjects:
            errors.append(f"{where}_subject_duplicate")
        else:
            seen_subjects.add(e["subject"].strip())
        if not _real_text(e["body"]):
            errors.append(f"{where}_body_not_real")
        status = e["status"]
        if status not in STATUSES:
            errors.append(f"{where}_status_invalid")
            continue
        if status != "draft":
            issued_count += 1
        if status in ("draft", "issued"):
            if e["ack_at"] is not None or e["ack_by"] is not None:
                errors.append(f"{where}_unacked_with_ack_fields")
            if e["superseded_by"] is not None \
                    or e["withdraw_reason"] is not None:
                errors.append(f"{where}_active_with_close_fields")
            if status == "issued" and e["priority"] == "urgent" \
                    and issued is not None \
                    and now - issued > timedelta(
                        hours=UNACKED_URGENT_HOURS):
                unacked_urgent.append(e["memo_id"])
        elif status == "acknowledged":
            ack_count += 1
            ack = _parse_dt(e["ack_at"])
            if ack is None:
                errors.append(f"{where}_ack_at_invalid")
            elif issued is not None and ack < issued:
                errors.append(f"{where}_ack_before_issued")
            elif checked is not None and ack > checked:
                errors.append(f"{where}_ack_after_checked")
            if e["ack_by"] != e["to"]:
                errors.append(f"{where}_ack_not_by_recipient")
            if e["superseded_by"] is not None \
                    or e["withdraw_reason"] is not None:
                errors.append(f"{where}_acked_with_close_fields")
        elif status == "superseded":
            target = by_id.get(e["superseded_by"])
            if target is None or e["superseded_by"] == e["memo_id"]:
                errors.append(f"{where}_superseded_by_unknown")
            else:
                t_issued = _parse_dt(target.get("issued_at"))
                if issued is not None and t_issued is not None \
                        and t_issued <= issued:
                    errors.append(f"{where}_superseded_by_not_later")
                if target.get("topic") != e["topic"]:
                    errors.append(f"{where}_superseded_topic_differs")
            if e["withdraw_reason"] is not None:
                errors.append(f"{where}_superseded_with_withdraw_reason")
        else:  # withdrawn
            if not _real_text(e["withdraw_reason"]):
                errors.append(f"{where}_withdraw_reason_not_real")
            if e["superseded_by"] is not None:
                errors.append(f"{where}_withdrawn_with_superseded_by")
    if unacked_urgent:
        warnings.append(f"unacked_urgent_memos:{sorted(unacked_urgent)}")
    if reg["declared_total"] != len(entries):
        errors.append("declared_total_mismatch")
    if reg["declared_issued"] != issued_count:
        errors.append("declared_issued_mismatch")
    if reg["declared_acknowledged"] != ack_count:
        errors.append("declared_acknowledged_mismatch")
    if reg["declared_unacked_urgent"] != len(unacked_urgent):
        errors.append("declared_unacked_urgent_mismatch")
    if reg["declared_latest_memo_id"] != latest_id:
        errors.append("declared_latest_memo_id_mismatch")
    if reg["memos_hash"] != memos_hash(entries):
        errors.append("memos_hash_mismatch")
    if not isinstance(reg["public_claim"], bool):
        errors.append("public_claim_not_bool")
    elif reg["public_claim"] is True and (
            unacked_urgent or "stale_memos_register" in warnings):
        errors.append("public_claim_not_allowed")
    derived = {"total": len(entries), "issued": issued_count,
               "acknowledged": ack_count,
               "unacked_urgent": sorted(unacked_urgent),
               "latest_memo_id": latest_id}
    return errors, warnings, derived


def main(argv=None):
    ap = argparse.ArgumentParser(description="备份备忘录总册校验（只读）")
    ap.add_argument("register", nargs="?", help="memos register JSON 路径")
    args = ap.parse_args(argv)
    if not args.register:
        print(json.dumps({"status": "no_memos_register",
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
