#!/usr/bin/env python3
"""CI id 唯一与引用完整性校验（图纸行:CI，只本地）。

与 job_check（单个 job 回执）、step_check（单个 step 回执）、
outputs_check（输出声明）分工：本件专管一个 workflow 全部
job id / step id 的命名面——job id 全局唯一、step id 在所属
job 内唯一、step 所属 job 必须真实存在、被引用（outputs/if
引用）的 step 必须有 id。重名 id 会让 needs/outputs 引用串话，
无 id 却声称被引用是悬空引用。id 对版 != CI 全绿 != 已授权
cancel，永不联网。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"scope": "job"|"step", "job_id": "test",
               "id": "test"|"checkout"|null, "referenced": bool}],
  "declared_entry_count": int, "declared_job_count": int,
  "declared_step_count": int, "synthetic": false, "price": null}
退出 0 对版 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import re
import sys
from datetime import datetime
from pathlib import Path

CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "credential", "token", "authorization"}
ID_RE = re.compile(r"^[A-Za-z_][A-Za-z0-9_-]*$")
SCOPES = {"job", "step"}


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
    errors, pending = [], []
    if not isinstance(receipt, dict):
        return {"verdict": "invalid", "errors": ["receipt_not_object"],
                "pending": [], "ci_green": False,
                "cancel_authorized": False, "price": None}
    if _has_credential(receipt):
        errors.append("credential_field_present")
    if receipt.get("synthetic") is not False:
        errors.append("synthetic_not_false")
    if receipt.get("price") is not None:
        errors.append("price_not_null")
    if receipt.get("ci_green"):
        errors.append("ci_green_claim_rejected")
    if receipt.get("cancel_authorized"):
        errors.append("cancel_claim_rejected")
    if _time(receipt.get("checked_at")) is None:
        errors.append("checked_at_invalid")
    wf = receipt.get("workflow")
    if not isinstance(wf, str) or not wf.strip():
        errors.append("workflow_missing")
    entries = receipt.get("entries")
    if not isinstance(entries, list):
        errors.append("entries_not_list")
        entries = []
    if not entries:
        pending.append("no_id_entries")
    job_ids, step_keys = [], []
    jobs = steps = 0
    for i, e in enumerate(entries):
        if not isinstance(e, dict):
            errors.append(f"entry_{i}_not_object")
            continue
        scope, job_id, ident = e.get("scope"), e.get("job_id"), e.get("id")
        ref = e.get("referenced")
        if scope not in SCOPES:
            errors.append(f"entry_{i}_scope_invalid")
            continue
        if not isinstance(ref, bool):
            errors.append(f"entry_{i}_referenced_not_bool")
        if scope == "job":
            jobs += 1
            if not isinstance(ident, str) or not ID_RE.match(ident or ""):
                errors.append(f"entry_{i}_job_id_invalid")
                continue
            if job_id != ident:
                errors.append(f"entry_{i}_job_id_mismatch")
            if ident in job_ids:
                errors.append(f"duplicate_job_id:{ident}")
            job_ids.append(ident)
        else:
            steps += 1
            if not isinstance(job_id, str) or not ID_RE.match(job_id or ""):
                errors.append(f"entry_{i}_step_job_id_invalid")
                continue
            if ident is None:
                if ref:
                    errors.append(f"entry_{i}_referenced_without_id")
                continue
            if not isinstance(ident, str) or not ID_RE.match(ident):
                errors.append(f"entry_{i}_step_id_invalid")
                continue
            key = (job_id, ident)
            if key in step_keys:
                errors.append(f"duplicate_step_id:{job_id}.{ident}")
            step_keys.append(key)
    for i, e in enumerate(entries):
        if isinstance(e, dict) and e.get("scope") == "step":
            if e.get("job_id") not in job_ids:
                errors.append(f"entry_{i}_step_job_not_found")
    if jobs == 0 and entries:
        pending.append("no_job_entries")
    for field, actual in (("declared_entry_count", len(entries)),
                          ("declared_job_count", jobs),
                          ("declared_step_count", steps)):
        declared = receipt.get(field)
        if not _int(declared) or declared != actual:
            errors.append(f"{field}_mismatch")
    verdict = "invalid" if errors else ("pending" if pending else "ok")
    return {"verdict": verdict, "errors": errors, "pending": pending,
            "job_count": jobs, "step_count": steps,
            "ci_green": False, "cancel_authorized": False, "price": None}


def main(argv=None):
    parser = argparse.ArgumentParser()
    parser.add_argument("path", nargs="?")
    args = parser.parse_args(argv)
    if not args.path:
        print(json.dumps({"verdict": "pending",
                          "pending": ["dry-run-no-network"],
                          "ci_green": False, "cancel_authorized": False,
                          "price": None}))
        return 1
    try:
        receipt = json.loads(Path(args.path).read_text())
    except (OSError, ValueError):
        print(json.dumps({"verdict": "unreadable", "ci_green": False,
                          "cancel_authorized": False, "price": None}))
        return 2
    result = check(receipt)
    print(json.dumps(result))
    return 0 if result["verdict"] == "ok" else 1


if __name__ == "__main__":
    sys.exit(main())
