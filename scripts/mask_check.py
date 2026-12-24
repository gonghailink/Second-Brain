#!/usr/bin/env python3
"""CI 日志脱敏 mask 声明校验（图纸行:CI，只本地）。

与 secrets_check（静态密钥面）、env_check（环境变量面）分工：
本件专管 ::add-mask:: 日志脱敏声明面——只许掩引用不许掩字面值
（字面值写进 workflow 等于已泄）、须在首次使用前掩、多行值
须逐行掩、过短值掩了也挡不住。
mask 声明对版 != 日志真无泄漏 != CI 全绿 != 已授权 cancel，
永不联网。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"job_id": "build", "step_id": "login",
               "source_kind": "secret_ref", "ref_name": "API_TOKEN",
               "mask_timing": "before_first_use",
               "multiline": false, "split_lines_masked": false,
               "echo_after_mask": false, "value_length": 32}],
  "declared_entry_count": int, "declared_secret_ref_count": int,
  "synthetic": false, "price": null}
退出 0 对版 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import re
import sys
from datetime import datetime
from pathlib import Path

CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "secret_value", "credential", "token", "jwt",
                     "mask_value", "masked_value", "authorization",
                     "access_key", "session_token", "private_key"}
SOURCE_KINDS = {"secret_ref", "env_ref", "generated_ref", "literal"}
TIMINGS = {"before_first_use", "after_use", "unknown"}
REF_NAME = re.compile(r"^[A-Za-z_][A-Za-z0-9_.-]*$")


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
            "entry_count": None, "secret_ref_count": None}
    if not isinstance(receipt, dict):
        return dict(base, verdict="invalid",
                    errors=["receipt_not_object"], pending=[])
    if _has_credential(receipt):
        return dict(base, verdict="invalid",
                    errors=["credential_field_present"], pending=[])
    errors, pending = [], []
    if receipt.get("synthetic") is not False:
        errors.append("synthetic_not_false")
    if receipt.get("price") is not None:
        errors.append("price_not_null")
    if receipt.get("ci_green"):
        errors.append("ci_green_claimed")
    if receipt.get("cancel_authorized"):
        errors.append("cancel_authorized_claimed")
    if _time(receipt.get("checked_at")) is None:
        errors.append("checked_at_invalid")
    wf = receipt.get("workflow")
    if not isinstance(wf, str) or not wf.endswith((".yml", ".yaml")):
        errors.append("workflow_invalid")
    entries = receipt.get("entries")
    if not isinstance(entries, list):
        return dict(base, verdict="invalid",
                    errors=errors + ["entries_not_list"], pending=pending)
    if not entries:
        pending.append("no_mask_entries")
    seen = set()
    secret_refs = 0
    for i, e in enumerate(entries):
        p = f"entry[{i}]"
        if not isinstance(e, dict):
            errors.append(p + "_not_object")
            continue
        job, step = e.get("job_id"), e.get("step_id")
        if not isinstance(job, str) or not job.strip():
            errors.append(p + "_job_id_invalid")
        if not isinstance(step, str) or not step.strip():
            errors.append(p + "_step_id_invalid")
        kind = e.get("source_kind")
        if kind not in SOURCE_KINDS:
            errors.append(p + "_source_kind_invalid")
        elif kind == "literal":
            errors.append(p + "_literal_mask_value_in_workflow")
        elif kind == "secret_ref":
            secret_refs += 1
        ref = e.get("ref_name")
        if not isinstance(ref, str) or not REF_NAME.match(ref or ""):
            if isinstance(ref, str) and "${{" in ref:
                pending.append(p + "_ref_is_expression_unaudited")
            else:
                errors.append(p + "_ref_name_invalid")
        timing = e.get("mask_timing")
        if timing not in TIMINGS:
            errors.append(p + "_mask_timing_invalid")
        elif timing == "after_use":
            errors.append(p + "_masked_after_first_use_already_leaked")
        elif timing == "unknown":
            pending.append(p + "_mask_timing_unknown")
        for flag in ("multiline", "split_lines_masked", "echo_after_mask"):
            if not isinstance(e.get(flag), bool):
                errors.append(p + "_" + flag + "_not_bool")
        if e.get("multiline") is True and e.get("split_lines_masked") is not True:
            pending.append(p + "_multiline_not_split_masked")
        if e.get("echo_after_mask") is True:
            pending.append(p + "_echo_after_mask")
        length = e.get("value_length")
        if not _int(length) or length < 0:
            errors.append(p + "_value_length_invalid")
        elif length < 4:
            pending.append(p + "_value_too_short_to_mask")
        key = (job, step, ref)
        if key in seen:
            errors.append(p + "_duplicate_mask_entry")
        seen.add(key)
    if not _int(receipt.get("declared_entry_count")) or \
            receipt.get("declared_entry_count") != len(entries):
        errors.append("declared_entry_count_mismatch")
    if not _int(receipt.get("declared_secret_ref_count")) or \
            receipt.get("declared_secret_ref_count") != secret_refs:
        errors.append("declared_secret_ref_count_mismatch")
    verdict = "invalid" if errors else ("pending" if pending else "ok")
    return dict(base, verdict=verdict, errors=errors, pending=pending,
                entry_count=len(entries), secret_ref_count=secret_refs)


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("path", nargs="?")
    args = ap.parse_args(argv)
    if not args.path:
        print(json.dumps({"verdict": "pending", "mode": "dry-run-no-network",
                          "ci_green": False, "cancel_authorized": False,
                          "price": None, "pending": ["no_receipt"]}))
        return 1
    try:
        receipt = json.loads(Path(args.path).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        print(json.dumps({"verdict": "invalid", "ci_green": False,
                          "cancel_authorized": False, "price": None,
                          "errors": ["unreadable"], "pending": []}))
        return 2
    result = check(receipt)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "ok" else 1


if __name__ == "__main__":
    sys.exit(main())
