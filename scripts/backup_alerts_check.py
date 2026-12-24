#!/usr/bin/env python3
"""备份告警总册校验（图纸行:备份，只本地只读，永不联网/删除/解密）。

分工：backup_incidents 管真事故，backup_schedule 管排期，
backup_letters 管往来信件；本件专管「备份四证告警」——
哪证在报警、谁确认了、关没关。告警对平 != 已备份 != 可恢复：
flips_true_number/restorable 恒 false，真数仍 0/4，price=null；
synthetic 永不计真，空册明报 no_alerts_register。
口径：alert_id 唯一、标题实文不重复；proof_ref 只许
sync/decrypt/keep2/version/general；severity 只许
info/warning/critical；status 只许 open/acknowledged/
resolved/suppressed。open 不许带确认/解决/抑制字段；
acknowledged 须确认席+时刻>=触发；resolved 须解决实文+
解决席+时刻>=确认（未确认直接解决须解决席非触发席）；
suppressed 须实文理由+抑制到期时刻，且 critical 永不许
抑制（红线告警不许静音）。触发时刻不晚于 checked_at；
open/acknowledged 超 24 小时明报 overdue_alerts 点名；
critical 未解决明报 open_critical 点名；抑制已到期仍
suppressed 明报 suppression_expired。声明总数/各状态/
逾期/未决 critical 派生对平；checked_at 超 36 小时明报
stale_alerts_register；public_claim 只许无逾期、无未决
critical、无抑制到期且册新鲜；alerts_hash 复算防改口；
凭证字段递归拒绝只报字段名不回显。
退出码 0 对平新鲜无逾期 / 1 无效·逾期·陈旧·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone

CST = timezone(timedelta(hours=8))
VERSION = 1
KIND = "backup-alerts-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOF_REFS = ("sync", "decrypt", "keep2", "version", "general")
SEVERITIES = ("info", "warning", "critical")
STATUSES = ("open", "acknowledged", "resolved", "suppressed")
MAX_CHECKED_AGE_HOURS = 36
OVERDUE_HOURS = 24
REQUIRED_KEYS = {"alerts_version", "kind", "register_id", "checked_at",
                 "compiled_by", "verified_by", "synthetic", "entries",
                 "declared_total", "declared_open",
                 "declared_acknowledged", "declared_resolved",
                 "declared_suppressed", "declared_overdue",
                 "declared_open_critical", "public_claim",
                 "alerts_hash", "price"}
ENTRY_KEYS = {"alert_id", "title", "proof_ref", "severity", "status",
              "raised_by", "raised_at", "acknowledged_by",
              "acknowledged_at", "resolved_by", "resolved_at",
              "resolution", "suppress_reason", "suppress_until"}
CREDENTIAL_HINTS = ("passphrase", "password", "secret", "token",
                    "credential", "private_key", "api_key")
_ID_RE = re.compile(r"^alerts-\d{4}-\d{2}-\d{2}$")
_ALERT_RE = re.compile(r"^alert-\d{4,}$")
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


def alerts_hash(entries):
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
    if reg["alerts_version"] != VERSION:
        errors.append("alerts_version_mismatch")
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
            warnings.append("stale_alerts_register")
    entries = reg["entries"]
    if not isinstance(entries, list) or not entries:
        errors.append("no_alerts_register")
        return errors, warnings, {}
    seen_ids, seen_titles = set(), set()
    counts = {s: 0 for s in STATUSES}
    overdue, open_critical, suppression_expired = [], [], []
    for i, e in enumerate(entries):
        where = f"entries[{i}]"
        if not isinstance(e, dict) or set(e) != ENTRY_KEYS:
            errors.append(f"{where}_keys_invalid")
            continue
        aid = e["alert_id"]
        if not isinstance(aid, str) or not _ALERT_RE.match(aid):
            errors.append(f"{where}_alert_id_invalid")
            aid = f"entries[{i}]"
        elif aid in seen_ids:
            errors.append(f"{where}_alert_id_duplicate")
        seen_ids.add(aid)
        if not _real_text(e["title"]):
            errors.append(f"{where}_title_not_real")
        elif e["title"].strip() in seen_titles:
            errors.append(f"{where}_title_duplicate")
        else:
            seen_titles.add(e["title"].strip())
        if e["proof_ref"] not in PROOF_REFS:
            errors.append(f"{where}_proof_ref_invalid")
        if e["severity"] not in SEVERITIES:
            errors.append(f"{where}_severity_invalid")
        if e["raised_by"] not in SEATS:
            errors.append(f"{where}_raised_by_invalid")
        raised = _parse_dt(e["raised_at"])
        if raised is None:
            errors.append(f"{where}_raised_at_invalid")
        elif checked is not None and raised > checked:
            errors.append(f"{where}_raised_after_checked")
        status = e["status"]
        if status not in STATUSES:
            errors.append(f"{where}_status_invalid")
            continue
        counts[status] += 1
        ack_by, ack_at = e["acknowledged_by"], _parse_dt(e["acknowledged_at"])
        res_by, res_at = e["resolved_by"], _parse_dt(e["resolved_at"])
        if status == "open":
            if any(e[k] is not None for k in (
                    "acknowledged_by", "acknowledged_at", "resolved_by",
                    "resolved_at", "resolution", "suppress_reason",
                    "suppress_until")):
                errors.append(f"{where}_open_with_closure_fields")
        if status in ("acknowledged", "resolved") and ack_by is not None:
            if ack_by not in SEATS:
                errors.append(f"{where}_acknowledged_by_invalid")
            if ack_at is None:
                errors.append(f"{where}_acknowledged_at_invalid")
            elif raised is not None and ack_at < raised:
                errors.append(f"{where}_ack_before_raised")
        if status == "acknowledged":
            if ack_by is None:
                errors.append(f"{where}_acknowledged_without_seat")
            if any(e[k] is not None for k in (
                    "resolved_by", "resolved_at", "resolution",
                    "suppress_reason", "suppress_until")):
                errors.append(f"{where}_acknowledged_with_closure_fields")
        if status == "resolved":
            if res_by not in SEATS:
                errors.append(f"{where}_resolved_by_invalid")
            if res_at is None:
                errors.append(f"{where}_resolved_at_invalid")
            elif raised is not None and res_at < raised:
                errors.append(f"{where}_resolved_before_raised")
            elif ack_at is not None and res_at < ack_at:
                errors.append(f"{where}_resolved_before_ack")
            if ack_by is None and res_by == e["raised_by"]:
                errors.append(f"{where}_self_resolved_without_ack")
            if not _real_text(e["resolution"]):
                errors.append(f"{where}_resolution_not_real")
            if e["suppress_reason"] is not None \
                    or e["suppress_until"] is not None:
                errors.append(f"{where}_resolved_with_suppress_fields")
        if status == "suppressed":
            if e["severity"] == "critical":
                errors.append(f"{where}_critical_never_suppressed")
            if not _real_text(e["suppress_reason"]):
                errors.append(f"{where}_suppress_without_reason")
            until = _parse_dt(e["suppress_until"])
            if until is None:
                errors.append(f"{where}_suppress_until_invalid")
            elif raised is not None and until <= raised:
                errors.append(f"{where}_suppress_until_not_after_raised")
            elif until <= now:
                suppression_expired.append(aid)
            if any(e[k] is not None for k in (
                    "resolved_by", "resolved_at", "resolution")):
                errors.append(f"{where}_suppressed_with_resolution_fields")
        if status in ("open", "acknowledged"):
            if raised is not None and now - raised > timedelta(
                    hours=OVERDUE_HOURS):
                overdue.append(aid)
            if e["severity"] == "critical":
                open_critical.append(aid)
    if overdue:
        warnings.append(f"overdue_alerts:{sorted(overdue)}")
    if open_critical:
        warnings.append(f"open_critical:{sorted(open_critical)}")
    if suppression_expired:
        warnings.append(
            f"suppression_expired:{sorted(suppression_expired)}")
    for key, status in (("declared_total", None),
                        ("declared_open", "open"),
                        ("declared_acknowledged", "acknowledged"),
                        ("declared_resolved", "resolved"),
                        ("declared_suppressed", "suppressed")):
        want = len(entries) if status is None else counts[status]
        if isinstance(reg[key], bool) or reg[key] != want:
            errors.append(f"{key}_mismatch")
    if isinstance(reg["declared_overdue"], bool) \
            or reg["declared_overdue"] != len(overdue):
        errors.append("declared_overdue_mismatch")
    if isinstance(reg["declared_open_critical"], bool) \
            or reg["declared_open_critical"] != len(open_critical):
        errors.append("declared_open_critical_mismatch")
    if reg["alerts_hash"] != alerts_hash(entries):
        errors.append("alerts_hash_mismatch")
    if not isinstance(reg["public_claim"], bool):
        errors.append("public_claim_not_bool")
    elif reg["public_claim"] is True and (
            overdue or open_critical or suppression_expired
            or "stale_alerts_register" in warnings):
        errors.append("public_claim_not_allowed")
    derived = {"total": len(entries), "counts": counts,
               "overdue": sorted(overdue),
               "open_critical": sorted(open_critical),
               "suppression_expired": sorted(suppression_expired)}
    return errors, warnings, derived


def main(argv=None):
    ap = argparse.ArgumentParser(description="备份告警总册校验（只读）")
    ap.add_argument("register", nargs="?", help="alerts register JSON 路径")
    args = ap.parse_args(argv)
    if not args.register:
        print(json.dumps({"status": "no_alerts_register",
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
