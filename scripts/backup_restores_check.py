#!/usr/bin/env python3
"""备份恢复演练总册校验（图纸行:备份，只本地只读，永不联网/删除/解密）。

分工：decrypt 管单次解密判定，dryrun 管干跑计划，backup_backups
管历次备份包总册；本件专管「历次恢复演练总册」——哪包在隔离
环境真恢复过、恢复出多少、哈希对不对、失败有没有藏。演练册
对平 != 已备份 != 可恢复：flips_true_number/restorable 恒 false，
真数仍 0/4，price=null；synthetic 永不计真，空单明报
no_restores_register。
口径：每次演练目标只能 isolated_sandbox，production 目标整单拒
（演练永不覆盖生产）；pass 必须 decrypt_ok 且 integrity_ok 且
recovered_sha256 等于包 sha 且 recovered_bytes>0 且 failure_reason
为 null；fail 必须写明 failure_reason 且不得宣称 integrity_ok；
演练时刻严格递增不重复、包名合法、同一包可多次演练但每次
restore_id 唯一；操作与核验异席；最新一次成功演练距 checked_at
超 30 天明报 stale_restore_drill，从未成功明报 no_successful_restore；
声明总数/成功数/失败数/最新成功包逐件派生对平不许藏失败；
public_claim 只许最新包已成功演练且不陈旧且无未处置失败；
restores_hash 规范 JSON 复算防改口；凭证形态字段递归拒绝只报
字段名不回显（口令永不入册）。
退出码 0 总册对平且演练新鲜 / 1 无效·陈旧·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone

CST = timezone(timedelta(hours=8))
VERSION = 1
KIND = "backup-restores-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel")
RESULTS = ("pass", "fail")
MAX_SUCCESS_AGE_DAYS = 30
REQUIRED_KEYS = {"restores_version", "kind", "register_id", "checked_at",
                 "compiled_by", "verified_by", "synthetic", "restores",
                 "declared_restore_count", "declared_pass_count",
                 "declared_fail_count", "declared_latest_pass_package",
                 "public_claim", "restores_hash", "price"}
RESTORE_KEYS = {"restore_id", "package_name", "package_sha256",
                "restored_at", "target", "operator", "verifier",
                "decrypt_ok", "integrity_ok", "recovered_sha256",
                "recovered_bytes", "duration_seconds", "result",
                "failure_reason", "cleanup_done"}
CREDENTIAL_HINTS = ("passphrase", "password", "secret", "token",
                    "credential", "private_key", "api_key")
_NAME_RE = re.compile(r"^brain-\d{4}-\d{2}-\d{2}\.json\.gpg$")
_SHA_RE = re.compile(r"^[0-9a-f]{64}$")
_ID_RE = re.compile(r"^restores-\d{4}-\d{2}-\d{2}$")
_RID_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{2,63}$")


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


def validate(doc, now=None):
    errors, warnings = [], []
    now = now or datetime.now(CST)
    base = {"flips_true_number": False, "restorable": False,
            "true_number": "0/4", "price": None}
    if not isinstance(doc, dict) or not doc:
        return {"ok": False, "errors": ["no_restores_register"],
                "warnings": [], **base}
    creds = _credential_fields(doc)
    if creds:
        errors.append(f"credential_fields_rejected:{','.join(creds)}")
    if set(doc) != REQUIRED_KEYS:
        errors.append(f"keys_mismatch:missing={sorted(REQUIRED_KEYS-set(doc))}"
                      f",extra={sorted(set(doc)-REQUIRED_KEYS)}")
    if doc.get("restores_version") != VERSION:
        errors.append("restores_version_invalid")
    if doc.get("kind") != KIND:
        errors.append("kind_invalid")
    if not _ID_RE.match(str(doc.get("register_id") or "")):
        errors.append("register_id_invalid")
    if doc.get("price") is not None:
        errors.append("price_must_be_null")
    if doc.get("synthetic") is not False:
        errors.append("synthetic_not_counted")
    if doc.get("compiled_by") not in SEATS:
        errors.append("compiled_by_invalid")
    if doc.get("verified_by") not in SEATS:
        errors.append("verified_by_invalid")
    if doc.get("compiled_by") == doc.get("verified_by"):
        errors.append("compiler_equals_verifier")
    checked = _parse_dt(doc.get("checked_at"))
    if checked is None:
        errors.append("checked_at_invalid")
    elif checked > now + timedelta(minutes=5):
        errors.append("checked_at_in_future")

    restores = doc.get("restores")
    if not isinstance(restores, list) or not restores:
        errors.append("no_restores_register")
        restores = []
    ids, times, passes = set(), [], []
    fail_count = 0
    for i, r in enumerate(restores):
        if not isinstance(r, dict) or set(r) != RESTORE_KEYS:
            errors.append(f"restores[{i}]_keys_mismatch"); continue
        rid = r.get("restore_id")
        if not _RID_RE.match(str(rid or "")):
            errors.append(f"restores[{i}]_restore_id_invalid")
        elif rid in ids:
            errors.append(f"restores[{i}]_restore_id_duplicate")
        ids.add(rid)
        if not _NAME_RE.match(str(r.get("package_name") or "")):
            errors.append(f"restores[{i}]_package_name_invalid")
        if not _SHA_RE.match(str(r.get("package_sha256") or "")):
            errors.append(f"restores[{i}]_package_sha_invalid")
        at = _parse_dt(r.get("restored_at"))
        if at is None:
            errors.append(f"restores[{i}]_restored_at_invalid")
        else:
            if times and at <= times[-1]:
                errors.append(f"restores[{i}]_restored_at_not_increasing")
            if checked and at > checked:
                errors.append(f"restores[{i}]_restored_after_checked")
            times.append(at)
        if r.get("target") != "isolated_sandbox":
            errors.append(f"restores[{i}]_target_must_be_isolated_sandbox")
        if r.get("operator") not in SEATS:
            errors.append(f"restores[{i}]_operator_invalid")
        if r.get("verifier") not in SEATS:
            errors.append(f"restores[{i}]_verifier_invalid")
        if r.get("operator") == r.get("verifier"):
            errors.append(f"restores[{i}]_operator_equals_verifier")
        for flag in ("decrypt_ok", "integrity_ok", "cleanup_done"):
            if not isinstance(r.get(flag), bool):
                errors.append(f"restores[{i}]_{flag}_invalid")
        if r.get("cleanup_done") is not True:
            errors.append(f"restores[{i}]_cleanup_not_done")
        dur = r.get("duration_seconds")
        if not isinstance(dur, (int, float)) or isinstance(dur, bool) or dur <= 0:
            errors.append(f"restores[{i}]_duration_invalid")
        result = r.get("result")
        if result not in RESULTS:
            errors.append(f"restores[{i}]_result_invalid")
        elif result == "pass":
            if r.get("decrypt_ok") is not True:
                errors.append(f"restores[{i}]_pass_without_decrypt_ok")
            if r.get("integrity_ok") is not True:
                errors.append(f"restores[{i}]_pass_without_integrity_ok")
            if r.get("recovered_sha256") != r.get("package_sha256"):
                errors.append(f"restores[{i}]_recovered_sha_mismatch")
            rb = r.get("recovered_bytes")
            if not isinstance(rb, int) or isinstance(rb, bool) or rb <= 0:
                errors.append(f"restores[{i}]_recovered_bytes_invalid")
            if r.get("failure_reason") is not None:
                errors.append(f"restores[{i}]_pass_with_failure_reason")
            if at:
                passes.append((at, r.get("package_name")))
        else:
            fail_count += 1
            reason = r.get("failure_reason")
            if not isinstance(reason, str) or len(reason.strip()) < 4:
                errors.append(f"restores[{i}]_fail_without_reason")
            if r.get("integrity_ok") is True and r.get("decrypt_ok") is True:
                errors.append(f"restores[{i}]_fail_claims_all_ok")

    latest_pass_pkg = passes[-1][1] if passes else None
    if doc.get("declared_restore_count") != len(restores):
        errors.append("declared_restore_count_mismatch")
    if doc.get("declared_pass_count") != len(passes):
        errors.append("declared_pass_count_mismatch")
    if doc.get("declared_fail_count") != fail_count:
        errors.append("declared_fail_count_mismatch")
    if doc.get("declared_latest_pass_package") != latest_pass_pkg:
        errors.append("declared_latest_pass_package_mismatch")
    if not passes:
        errors.append("no_successful_restore")
    elif checked and (checked - passes[-1][0]).days > MAX_SUCCESS_AGE_DAYS:
        errors.append("stale_restore_drill")
    # 最新一次演练若失败且其后无成功，公开宣称不许为真
    last_failed = bool(restores) and isinstance(restores[-1], dict) \
        and restores[-1].get("result") == "fail"
    if doc.get("public_claim") is True and (not passes or last_failed
            or "stale_restore_drill" in errors):
        errors.append("public_claim_not_allowed")
    if not isinstance(doc.get("public_claim"), bool):
        errors.append("public_claim_invalid")
    payload = {k: doc.get(k) for k in
               ("register_id", "checked_at", "restores")}
    if doc.get("restores_hash") != _canon_hash(payload):
        errors.append("restores_hash_mismatch")
    return {"ok": not errors, "errors": errors, "warnings": warnings,
            "restore_count": len(restores), "pass_count": len(passes),
            "fail_count": fail_count,
            "latest_pass_package": latest_pass_pkg, **base}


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
