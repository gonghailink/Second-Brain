#!/usr/bin/env python3
"""备份往来信件总册校验（图纸行:备份，只本地只读，永不联网/删除/解密）。

分工：backup_notes 管人工备注，backup_memos 管备忘；本件专管
「备份四证相关的往来信件」——谁发给谁、收没收到、回没回，
信不许悄悄消失、回执须收信人本人、请裁信须呈掌舵人。
信件对平 != 已备份 != 可恢复：flips_true_number/restorable 恒
false，真数仍 0/4，price=null；synthetic 永不计真，空册明报
no_letters_register。
口径：letter_id 唯一、sent_at 严格递增且不晚于 checked_at；
发信席 != 收信席（不自发自收）；类别 request/report/
approval_request/receipt/escalation，approval_request（请裁/
批准）收信人必须 user-helmsman，席位不许代批；proof_ref 只许
sync/decrypt/keep2/version/general；status sent/acknowledged/
replied/closed——sent 的回执字段须 null，其余须 acknowledged_at
>=sent_at 且 acknowledged_by 恰为收信人（不许别人代收）；
replied/closed 须实文 reply_ref，acknowledged 的 reply_ref 须
null（收到 != 已回复）；主题实文拒占位、同册主题+发收不重复；
未回执超 48 小时明报 overdue_unacked_letters 点名；声明总数/
未回执/已回执/请裁未决/最新 id 逐件派生对平；checked_at 超
36 小时明报 stale_letters_register；public_claim 只许无逾期
未回执、无请裁未决且册新鲜；letters_hash 规范 JSON 复算防改口；
凭证字段递归拒绝只报字段名不回显（口令永不入信册）。
退出码 0 对平新鲜无逾期 / 1 无效·逾期·陈旧·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone

CST = timezone(timedelta(hours=8))
VERSION = 1
KIND = "backup-letters-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
CATEGORIES = ("request", "report", "approval_request", "receipt",
              "escalation")
PROOF_REFS = ("sync", "decrypt", "keep2", "version", "general")
STATUSES = ("sent", "acknowledged", "replied", "closed")
MAX_CHECKED_AGE_HOURS = 36
OVERDUE_HOURS = 48
REQUIRED_KEYS = {"letters_version", "kind", "register_id", "checked_at",
                 "compiled_by", "verified_by", "synthetic", "entries",
                 "declared_total", "declared_unacked",
                 "declared_acked", "declared_pending_approval",
                 "declared_latest_letter_id", "public_claim",
                 "letters_hash", "price"}
ENTRY_KEYS = {"letter_id", "sent_at", "from_seat", "to_seat",
              "category", "proof_ref", "subject", "status",
              "acknowledged_at", "acknowledged_by", "reply_ref"}
CREDENTIAL_HINTS = ("passphrase", "password", "secret", "token",
                    "credential", "private_key", "api_key")
_ID_RE = re.compile(r"^letters-\d{4}-\d{2}-\d{2}$")
_LETTER_RE = re.compile(r"^letter-\d{4,}$")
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


def letters_hash(entries):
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
    if reg["letters_version"] != VERSION:
        errors.append("letters_version_mismatch")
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
            warnings.append("stale_letters_register")
    entries = reg["entries"]
    if not isinstance(entries, list) or not entries:
        errors.append("no_letters_register")
        return errors, warnings, {}
    seen_ids, seen_triples = set(), set()
    prev_sent = None
    unacked = acked = pending_approval = 0
    overdue = []
    latest_id = None
    for i, e in enumerate(entries):
        where = f"entries[{i}]"
        if not isinstance(e, dict) or set(e) != ENTRY_KEYS:
            errors.append(f"{where}_keys_invalid")
            continue
        if not isinstance(e["letter_id"], str) \
                or not _LETTER_RE.match(e["letter_id"]):
            errors.append(f"{where}_letter_id_invalid")
        elif e["letter_id"] in seen_ids:
            errors.append(f"{where}_letter_id_duplicate")
        seen_ids.add(e["letter_id"])
        latest_id = e["letter_id"]
        sent = _parse_dt(e["sent_at"])
        if sent is None:
            errors.append(f"{where}_sent_at_invalid")
        else:
            if checked is not None and sent > checked:
                errors.append(f"{where}_sent_after_checked")
            if prev_sent is not None and sent <= prev_sent:
                errors.append(f"{where}_sent_not_increasing")
            prev_sent = sent
        if e["from_seat"] not in SEATS or e["to_seat"] not in SEATS:
            errors.append(f"{where}_seat_invalid")
        elif e["from_seat"] == e["to_seat"]:
            errors.append(f"{where}_self_letter")
        if e["category"] not in CATEGORIES:
            errors.append(f"{where}_category_invalid")
        if e["category"] == "approval_request" \
                and e["to_seat"] != "user-helmsman":
            errors.append(f"{where}_approval_not_to_helmsman")
        if e["proof_ref"] not in PROOF_REFS:
            errors.append(f"{where}_proof_ref_invalid")
        if not _real_text(e["subject"]):
            errors.append(f"{where}_subject_not_real")
        else:
            triple = (e["from_seat"], e["to_seat"], e["subject"].strip())
            if triple in seen_triples:
                errors.append(f"{where}_letter_duplicate")
            seen_triples.add(triple)
        status = e["status"]
        if status not in STATUSES:
            errors.append(f"{where}_status_invalid")
            continue
        if status == "sent":
            unacked += 1
            if e["acknowledged_at"] is not None \
                    or e["acknowledged_by"] is not None \
                    or e["reply_ref"] is not None:
                errors.append(f"{where}_sent_with_ack_fields")
            if sent is not None and now - sent > timedelta(
                    hours=OVERDUE_HOURS):
                overdue.append(e["letter_id"])
        else:
            acked += 1
            ack = _parse_dt(e["acknowledged_at"])
            if ack is None:
                errors.append(f"{where}_acknowledged_at_invalid")
            elif sent is not None and ack < sent:
                errors.append(f"{where}_ack_before_sent")
            elif checked is not None and ack > checked:
                errors.append(f"{where}_ack_after_checked")
            if e["acknowledged_by"] != e["to_seat"]:
                errors.append(f"{where}_ack_not_by_recipient")
            if status == "acknowledged" and e["reply_ref"] is not None:
                errors.append(f"{where}_acked_with_reply_ref")
            if status in ("replied", "closed") \
                    and not _real_text(e["reply_ref"]):
                errors.append(f"{where}_reply_ref_not_real")
        if e["category"] == "approval_request" and status != "closed":
            pending_approval += 1
    if overdue:
        warnings.append(f"overdue_unacked_letters:{sorted(overdue)}")
    if reg["declared_total"] != len(entries):
        errors.append("declared_total_mismatch")
    if reg["declared_unacked"] != unacked:
        errors.append("declared_unacked_mismatch")
    if reg["declared_acked"] != acked:
        errors.append("declared_acked_mismatch")
    if reg["declared_pending_approval"] != pending_approval:
        errors.append("declared_pending_approval_mismatch")
    if reg["declared_latest_letter_id"] != latest_id:
        errors.append("declared_latest_letter_id_mismatch")
    if reg["letters_hash"] != letters_hash(entries):
        errors.append("letters_hash_mismatch")
    if not isinstance(reg["public_claim"], bool):
        errors.append("public_claim_not_bool")
    elif reg["public_claim"] is True and (
            overdue or pending_approval
            or "stale_letters_register" in warnings):
        errors.append("public_claim_not_allowed")
    derived = {"total": len(entries), "unacked": unacked,
               "acked": acked, "pending_approval": pending_approval,
               "overdue_unacked": sorted(overdue),
               "latest_letter_id": latest_id}
    return errors, warnings, derived


def main(argv=None):
    ap = argparse.ArgumentParser(description="备份往来信件总册校验（只读）")
    ap.add_argument("register", nargs="?", help="letters register JSON 路径")
    args = ap.parse_args(argv)
    if not args.register:
        print(json.dumps({"status": "no_letters_register",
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
