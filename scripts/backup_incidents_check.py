#!/usr/bin/env python3
"""备份事故总册校验（图纸行:备份，只本地只读，永不联网/删除/解密）。

分工：event 管单次运行事件，backup_blockers 管当前卡点，
backup_restores 管恢复演练，backup_backups 管备份包总册；本件
专管「历次备份事故总册」——同步失败/解密失败/哈希不符/包缺失/
额度超限/处理器停摆等事故有没有登记、解没解、解了有没有证据，
防事故藏着不报、防未解事故拖成常态、防口头已修无回执。
事故册对平 != 已备份 != 可恢复：flips_true_number/restorable
恒 false，真数仍 0/4，price=null；synthetic 永不计真，空册
明报 no_incidents_register（空册不许冒充从无事故）。
口径：事故类别八类、严重度 P0-P3、影响证四证或 none；发现
时刻严格递增、incident_id 唯一；open 的 resolved_at/resolution
须 null，mitigated 须有处置说明但 resolved_at 须 null（止血
不等于解决），resolved 须 resolved_at>=detected_at 且有解决
说明与证据哈希；P0/P1 open 超 24 小时、其余 open 超 7 天明报
incident_overdue 点名；owner 须团队席位，保留域类别
(retention_risk) owner 必须 helmsman；声明总数/open/mitigated/
resolved/未解严重数/最老未解发现时刻逐件派生对平不许藏；
checked_at 超 36 小时明报 stale_incidents，未来拒绝；
public_claim 只许无 open/mitigated 且登记新鲜；incidents_hash
规范 JSON 复算防改口；凭证形态字段递归拒绝只报字段名不回显。
退出码 0 总册对平且新鲜无逾期 / 1 无效·逾期·过期·合成·空 /
2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone

CST = timezone(timedelta(hours=8))
VERSION = 1
KIND = "backup-incidents-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "helmsman")
CATEGORIES = ("sync_failed", "decrypt_failed", "hash_mismatch",
              "missing_package", "quota_exceeded", "handler_down",
              "retention_risk", "other")
SEVERITIES = ("P0", "P1", "P2", "P3")
PROOFS = ("sync", "decrypt", "keep2", "version", "none")
STATUSES = ("open", "mitigated", "resolved")
MAX_CHECKED_AGE_HOURS = 36
REQUIRED_KEYS = {"incidents_version", "kind", "register_id", "checked_at",
                 "compiled_by", "verified_by", "synthetic", "incidents",
                 "declared_incident_count", "declared_open_count",
                 "declared_mitigated_count", "declared_resolved_count",
                 "declared_critical_open_count",
                 "declared_oldest_unresolved_detected_at",
                 "public_claim", "incidents_hash", "price"}
INCIDENT_KEYS = {"incident_id", "category", "severity", "detected_at",
                 "detected_by", "owner", "affected_proof", "package_name",
                 "summary", "status", "resolved_at", "resolution",
                 "evidence_hash"}
CREDENTIAL_HINTS = ("passphrase", "password", "secret", "token",
                    "credential", "private_key", "api_key")
_PLACEHOLDERS = ("tbd", "todo", "待定", "未知", "n/a", "none", "-")
_NAME_RE = re.compile(r"^brain-\d{4}-\d{2}-\d{2}\.json\.gpg$")
_SHA_RE = re.compile(r"^[0-9a-f]{64}$")
_ID_RE = re.compile(r"^incidents-\d{4}-\d{2}-\d{2}$")
_IID_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{2,63}$")


def _parse_dt(text):
    if not isinstance(text, str):
        return None
    try:
        dt = datetime.fromisoformat(text.replace("Z", "+00:00"))
    except ValueError:
        return None
    return dt if dt.tzinfo is not None else None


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


def _canon_hash(obj):
    canon = json.dumps(obj, ensure_ascii=False, sort_keys=True,
                       separators=(",", ":"))
    return hashlib.sha256(canon.encode("utf-8")).hexdigest()


def _real_text(text, min_len=8):
    return (isinstance(text, str) and len(text.strip()) >= min_len
            and text.strip().lower() not in _PLACEHOLDERS)


def validate(doc, now=None):
    errors, warnings = [], []
    now = now or datetime.now(CST)
    base = {"flips_true_number": False, "restorable": False,
            "true_number": "0/4", "price": None}
    if not isinstance(doc, dict) or not doc:
        return {"ok": False, "errors": ["no_incidents_register"],
                "warnings": [], **base}
    creds = _credential_fields(doc)
    if creds:
        errors.append(f"credential_fields_rejected:{','.join(creds)}")
    if set(doc) != REQUIRED_KEYS:
        errors.append(f"keys_mismatch:missing={sorted(REQUIRED_KEYS-set(doc))}"
                      f",extra={sorted(set(doc)-REQUIRED_KEYS)}")
    if doc.get("incidents_version") != VERSION:
        errors.append("incidents_version_invalid")
    if doc.get("kind") != KIND:
        errors.append("kind_invalid")
    if not _ID_RE.match(str(doc.get("register_id") or "")):
        errors.append("register_id_invalid")
    if doc.get("price") is not None:
        errors.append("price_must_be_null")
    if doc.get("synthetic") is not False:
        errors.append("synthetic_not_counted")
    for role in ("compiled_by", "verified_by"):
        if doc.get(role) not in SEATS or doc.get(role) == "helmsman":
            errors.append(f"{role}_invalid")
    if doc.get("compiled_by") == doc.get("verified_by"):
        errors.append("compiler_equals_verifier")
    checked = _parse_dt(doc.get("checked_at"))
    if checked is None:
        errors.append("checked_at_invalid")
    elif checked > now + timedelta(minutes=5):
        errors.append("checked_at_in_future")
    elif (now - checked) > timedelta(hours=MAX_CHECKED_AGE_HOURS):
        errors.append("stale_incidents")

    incidents = doc.get("incidents")
    if not isinstance(incidents, list) or not incidents:
        errors.append("no_incidents_register")
        incidents = []
    ids, times = set(), []
    counts = {"open": 0, "mitigated": 0, "resolved": 0}
    critical_open = 0
    unresolved_detected = []
    for i, r in enumerate(incidents):
        if not isinstance(r, dict) or set(r) != INCIDENT_KEYS:
            errors.append(f"incidents[{i}]_keys_mismatch"); continue
        iid = r.get("incident_id")
        if not _IID_RE.match(str(iid or "")):
            errors.append(f"incidents[{i}]_incident_id_invalid")
        elif iid in ids:
            errors.append(f"incidents[{i}]_incident_id_duplicate")
        ids.add(iid)
        if r.get("category") not in CATEGORIES:
            errors.append(f"incidents[{i}]_category_invalid")
        if r.get("severity") not in SEVERITIES:
            errors.append(f"incidents[{i}]_severity_invalid")
        if r.get("affected_proof") not in PROOFS:
            errors.append(f"incidents[{i}]_affected_proof_invalid")
        if r.get("detected_by") not in SEATS:
            errors.append(f"incidents[{i}]_detected_by_invalid")
        if r.get("owner") not in SEATS:
            errors.append(f"incidents[{i}]_owner_invalid")
        elif r.get("category") == "retention_risk" \
                and r.get("owner") != "helmsman":
            errors.append(f"incidents[{i}]_reserved_owner_must_be_helmsman")
        elif r.get("category") != "retention_risk" \
                and r.get("owner") == "helmsman":
            errors.append(f"incidents[{i}]_seat_work_pushed_to_helmsman")
        pkg = r.get("package_name")
        if pkg is not None and not _NAME_RE.match(str(pkg)):
            errors.append(f"incidents[{i}]_package_name_invalid")
        if not _real_text(r.get("summary")):
            errors.append(f"incidents[{i}]_summary_invalid")
        detected = _parse_dt(r.get("detected_at"))
        if detected is None:
            errors.append(f"incidents[{i}]_detected_at_invalid")
        else:
            if times and detected <= times[-1]:
                errors.append(f"incidents[{i}]_detected_at_not_increasing")
            if checked and detected > checked:
                errors.append(f"incidents[{i}]_detected_after_checked")
            times.append(detected)
        status = r.get("status")
        if status not in STATUSES:
            errors.append(f"incidents[{i}]_status_invalid")
            continue
        counts[status] += 1
        if status in ("open", "mitigated"):
            if detected:
                unresolved_detected.append(r.get("detected_at"))
            if r.get("severity") in ("P0", "P1"):
                critical_open += 1
            if r.get("resolved_at") is not None:
                errors.append(f"incidents[{i}]_unresolved_with_resolved_at")
            if status == "open" and r.get("resolution") is not None:
                errors.append(f"incidents[{i}]_open_with_resolution")
            if status == "mitigated" and not _real_text(r.get("resolution")):
                errors.append(f"incidents[{i}]_mitigated_without_note")
            if detected and checked:
                limit = timedelta(hours=24) \
                    if r.get("severity") in ("P0", "P1") \
                    else timedelta(days=7)
                if checked - detected > limit:
                    errors.append(f"incident_overdue:{iid}")
        else:  # resolved
            resolved = _parse_dt(r.get("resolved_at"))
            if resolved is None:
                errors.append(f"incidents[{i}]_resolved_without_resolved_at")
            elif detected and resolved < detected:
                errors.append(f"incidents[{i}]_resolved_before_detected")
            elif checked and resolved > checked:
                errors.append(f"incidents[{i}]_resolved_after_checked")
            if not _real_text(r.get("resolution")):
                errors.append(f"incidents[{i}]_resolved_without_resolution")
            if not _SHA_RE.match(str(r.get("evidence_hash") or "")):
                errors.append(f"incidents[{i}]_resolved_without_evidence")

    oldest = unresolved_detected[0] if unresolved_detected else None
    if doc.get("declared_incident_count") != len(incidents):
        errors.append("declared_incident_count_mismatch")
    if doc.get("declared_open_count") != counts["open"]:
        errors.append("declared_open_count_mismatch")
    if doc.get("declared_mitigated_count") != counts["mitigated"]:
        errors.append("declared_mitigated_count_mismatch")
    if doc.get("declared_resolved_count") != counts["resolved"]:
        errors.append("declared_resolved_count_mismatch")
    if doc.get("declared_critical_open_count") != critical_open:
        errors.append("declared_critical_open_count_mismatch")
    if doc.get("declared_oldest_unresolved_detected_at") != oldest:
        errors.append("declared_oldest_unresolved_mismatch")
    if not isinstance(doc.get("public_claim"), bool):
        errors.append("public_claim_invalid")
    elif doc.get("public_claim") is True and (
            counts["open"] or counts["mitigated"]
            or "stale_incidents" in errors or not incidents):
        errors.append("public_claim_not_allowed")
    payload = {k: doc.get(k) for k in
               ("register_id", "checked_at", "incidents")}
    if doc.get("incidents_hash") != _canon_hash(payload):
        errors.append("incidents_hash_mismatch")
    return {"ok": not errors, "errors": errors, "warnings": warnings,
            "incident_count": len(incidents), **counts,
            "critical_open_count": critical_open,
            "oldest_unresolved_detected_at": oldest, **base}


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("path", nargs="?")
    args = ap.parse_args(argv)
    if not args.path:
        print(json.dumps(validate({}), ensure_ascii=False)); return 1
    try:
        doc = json.loads(open(args.path, encoding="utf-8").read())
    except Exception as exc:
        print(json.dumps({"ok": False, "errors": [f"unreadable:{exc}"]},
                         ensure_ascii=False)); return 2
    out = validate(doc)
    print(json.dumps(out, ensure_ascii=False))
    return 0 if out["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
