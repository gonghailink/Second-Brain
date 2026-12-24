#!/usr/bin/env python3
"""CI 产物(artifact)校验（图纸行:CI，只本地）。

与 cache_check（缓存）、release_check（发布）、job/step_check 分工：
本件专管 workflow 上传产物的登记面——必需产物是否真在册、未过期、
保留期合法、摘要/大小/声明数对版、重名不覆盖冒充。
产物对版 != CI 全绿 != 已授权 cancel，永不联网。
合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区,
  "required_artifacts": ["coverage"],
  "artifacts": [{"name": "coverage", "job_id": "test",
    "size_bytes": 123, "file_count": 2, "retention_days": 14,
    "created_at": ISO, "expires_at": ISO,
    "digest_sha256": "64位hex", "if_no_files_found": "error"}],
  "declared_artifact_count": int, "declared_total_bytes": int,
  "synthetic": false, "price": null}
退出 0 对版 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import re
import sys
from datetime import datetime, timedelta
from pathlib import Path

NAME_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]*$")
DIGEST_RE = re.compile(r"^[0-9a-f]{64}$")
IF_NO_FILES = {"error", "warn", "ignore"}
CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "credential", "token", "authorization"}


def _time(value):
    if not isinstance(value, str) or not value.strip():
        return None
    try:
        dt = datetime.fromisoformat(value.strip().replace("Z", "+00:00"))
    except ValueError:
        return None
    return dt if dt.tzinfo is not None else None


def _int(value):
    return isinstance(value, int) and not isinstance(value, bool)


def _has_credential(obj):
    if isinstance(obj, dict):
        return bool(CREDENTIAL_FIELDS & set(obj)) or any(
            _has_credential(v) for v in obj.values())
    if isinstance(obj, list):
        return any(_has_credential(v) for v in obj)
    return False


def check(receipt):
    base = {"ci_green": False, "cancel_authorized": False, "price": None,
            "artifact_count": None, "total_bytes": None,
            "present_artifacts": None, "missing_artifacts": None,
            "expired_artifacts": None}
    if not isinstance(receipt, dict):
        return dict(base, verdict="invalid", errors=["receipt_not_object"], pending=[])
    if _has_credential(receipt):
        return dict(base, verdict="invalid", errors=["credential_field_rejected"], pending=[])
    if receipt.get("price") is not None:
        return dict(base, verdict="invalid", errors=["price_must_be_null"], pending=[])
    if receipt.get("synthetic"):
        return dict(base, verdict="synthetic_not_counted", errors=[], pending=[])
    if receipt.get("ci_green") or receipt.get("cancel_authorized"):
        return dict(base, verdict="invalid", errors=["claim_out_of_scope"], pending=[])

    errors, pending = [], []
    checked_at = _time(receipt.get("checked_at"))
    if checked_at is None:
        errors.append("checked_at_missing_or_no_timezone")

    required_raw = receipt.get("required_artifacts")
    required = []
    if not isinstance(required_raw, list) or not required_raw:
        pending.append("required_artifacts_missing_not_evidence")
    else:
        for item in required_raw:
            if not isinstance(item, str) or not NAME_RE.match(item):
                errors.append("required_artifact_invalid:%s" % item)
            elif item in required:
                errors.append("required_artifact_duplicate:" + item)
            else:
                required.append(item)

    artifacts = receipt.get("artifacts")
    if not isinstance(artifacts, list):
        errors.append("artifacts_missing")
        artifacts = []
    elif not artifacts:
        pending.append("artifacts_empty_not_evidence")

    seen, digests, present, expired = set(), set(), [], []
    total_bytes = 0
    for art in artifacts:
        if not isinstance(art, dict):
            errors.append("artifact_entry_not_object")
            continue
        name = art.get("name")
        if not isinstance(name, str) or not NAME_RE.match(name):
            errors.append("artifact_name_invalid:%s" % name)
            continue
        if name in seen:
            errors.append("artifact_name_duplicate:" + name)
        seen.add(name)
        if not isinstance(art.get("job_id"), str) or not art["job_id"].strip():
            pending.append("job_id_missing:" + name)
        size = art.get("size_bytes")
        if size is None:
            pending.append("size_bytes_missing:" + name)
        elif not _int(size) or size < 0:
            errors.append("size_bytes_invalid:" + name)
        else:
            total_bytes += size
            if size == 0:
                pending.append("artifact_empty:" + name)
        fc = art.get("file_count")
        if fc is not None and (not _int(fc) or fc < 0):
            errors.append("file_count_invalid:" + name)
        elif fc == 0 and art.get("if_no_files_found") == "error":
            errors.append("no_files_but_error_policy:" + name)
        policy = art.get("if_no_files_found")
        if policy is not None and policy not in IF_NO_FILES:
            errors.append("if_no_files_found_invalid:" + name)
        retention = art.get("retention_days")
        if retention is None:
            pending.append("retention_days_missing:" + name)
        elif not _int(retention) or not 1 <= retention <= 90:
            errors.append("retention_days_out_of_range:" + name)
        created, expires = _time(art.get("created_at")), _time(art.get("expires_at"))
        if art.get("created_at") is not None and created is None:
            errors.append("created_at_invalid:" + name)
        if art.get("expires_at") is not None and expires is None:
            errors.append("expires_at_invalid:" + name)
        if created and expires:
            if expires <= created:
                errors.append("expires_not_after_created:" + name)
            elif _int(retention) and expires - created > timedelta(days=retention, hours=1):
                errors.append("expiry_beyond_retention:" + name)
        if created and checked_at and created > checked_at:
            errors.append("created_in_future:" + name)
        is_expired = bool(expires and checked_at and expires <= checked_at)
        if is_expired:
            expired.append(name)
        else:
            present.append(name)
        digest = art.get("digest_sha256")
        if digest is None:
            pending.append("digest_missing:" + name)
        elif not isinstance(digest, str) or not DIGEST_RE.match(digest):
            errors.append("digest_invalid:" + name)
        elif digest in digests:
            errors.append("digest_duplicate:" + name)
        else:
            digests.add(digest)

    missing = sorted(set(required) - set(present))
    for name in missing:
        if name in expired:
            errors.append("required_artifact_expired:" + name)
        else:
            errors.append("required_artifact_missing:" + name)
    for name in sorted(set(present) - set(required)):
        if required:
            pending.append("artifact_present_but_not_required:" + name)

    base.update(artifact_count=len(seen), total_bytes=total_bytes,
                present_artifacts=sorted(present),
                missing_artifacts=missing, expired_artifacts=sorted(expired))
    declared = receipt.get("declared_artifact_count")
    if declared is not None and (not _int(declared) or declared != len(seen)):
        errors.append("declared_artifact_count_mismatch")
    declared_bytes = receipt.get("declared_total_bytes")
    if declared_bytes is not None and (not _int(declared_bytes) or declared_bytes != total_bytes):
        errors.append("declared_total_bytes_mismatch")

    errors, pending = sorted(set(errors)), sorted(set(pending))
    verdict = "invalid" if errors else "pending" if pending else "ok"
    return dict(base, verdict=verdict, errors=errors, pending=pending)


def main(argv=None):
    ap = argparse.ArgumentParser(description="CI 产物校验（只本地）")
    ap.add_argument("--fixture", help="产物回执 JSON 路径")
    ap.add_argument("receipt", nargs="?", help="产物回执 JSON 路径")
    args = ap.parse_args(argv)
    path = args.fixture or args.receipt
    if not path:
        print(json.dumps({"mode": "dry-run-no-network", "ci_green": False,
                          "cancel_authorized": False, "price": None}, ensure_ascii=False))
        return 0
    try:
        receipt = json.loads(Path(path).read_text())
    except (OSError, ValueError) as exc:
        print(json.dumps({"verdict": "unreadable", "error": str(exc),
                          "ci_green": False, "price": None}, ensure_ascii=False))
        return 2
    result = check(receipt)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "ok" else 1


if __name__ == "__main__":
    sys.exit(main())
