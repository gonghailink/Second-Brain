#!/usr/bin/env python3
"""CI job outputs 映射校验（图纸行:CI，只本地）。

与 needs_check（依赖图）、step_check（单个 step 回执）、
env_check（env 声明）分工：本件专管 workflow 全部 job `outputs:`
映射面——每个 output 必须映射到来源 step 的 output、敏感名不许
走 outputs 明文传递、被谁消费要明报、没人消费的 output 明报
pending 不藏。outputs 对版 != CI 全绿 != 已授权 cancel，
永不联网。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "outputs": [{"job_id": "build", "name": "version",
               "source_step_id": "ver", "source_output_name": "version",
               "consumed_by": ["deploy"]}],
  "declared_output_count": int, "declared_consumption_count": int,
  "synthetic": false, "price": null}
退出 0 对版 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import re
import sys
from datetime import datetime
from pathlib import Path

NAME_RE = re.compile(r"^[A-Za-z_][A-Za-z0-9_-]*$")
SENSITIVE_RE = re.compile(
    r"(token|secret|password|passwd|private|credential|api[_-]?key|auth)",
    re.IGNORECASE)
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
            "output_count": None, "consumption_count": None,
            "unconsumed": None}
    if not isinstance(receipt, dict):
        return dict(base, verdict="invalid",
                    errors=["receipt_not_object"], pending=[])
    if _has_credential(receipt):
        return dict(base, verdict="invalid",
                    errors=["credential_field_rejected"], pending=[])
    if receipt.get("price") is not None:
        return dict(base, verdict="invalid",
                    errors=["price_must_be_null"], pending=[])
    if receipt.get("synthetic"):
        return dict(base, verdict="synthetic_not_counted",
                    errors=[], pending=[])
    if receipt.get("ci_green") or receipt.get("cancel_authorized"):
        return dict(base, verdict="invalid",
                    errors=["claim_out_of_scope"], pending=[])

    errors, pending = [], []
    if _time(receipt.get("checked_at")) is None:
        errors.append("checked_at_missing_or_no_timezone")
    if not isinstance(receipt.get("workflow"), str) \
            or not receipt["workflow"].strip():
        pending.append("workflow_missing_not_evidence")

    outputs = receipt.get("outputs")
    if not isinstance(outputs, list):
        errors.append("outputs_missing")
        outputs = []
    elif not outputs:
        pending.append("outputs_empty_not_evidence")

    seen = set()
    consumptions = 0
    unconsumed = []
    for entry in outputs:
        if not isinstance(entry, dict):
            errors.append("output_entry_not_object")
            continue
        job_id = entry.get("job_id")
        name = entry.get("name")
        if not isinstance(job_id, str) or not NAME_RE.match(job_id or ""):
            errors.append("job_id_invalid:%s" % job_id)
            continue
        if not isinstance(name, str) or not NAME_RE.match(name or ""):
            errors.append("output_name_invalid:%s" % name)
            continue
        label = job_id + "." + name
        if (job_id, name) in seen:
            errors.append("output_duplicate:" + label)
        seen.add((job_id, name))
        if SENSITIVE_RE.search(name):
            errors.append("sensitive_output_forbidden:" + label)
        step_id = entry.get("source_step_id")
        src_name = entry.get("source_output_name")
        if step_id is None and src_name is None:
            pending.append("output_unmapped:" + label)
        elif not isinstance(step_id, str) or not NAME_RE.match(step_id or ""):
            errors.append("source_step_id_invalid:" + label)
        elif not isinstance(src_name, str) \
                or not NAME_RE.match(src_name or ""):
            errors.append("source_output_name_invalid:" + label)
        elif SENSITIVE_RE.search(src_name):
            errors.append("sensitive_source_output_forbidden:" + label)
        consumed_by = entry.get("consumed_by")
        if consumed_by is None:
            pending.append("consumed_by_missing:" + label)
            unconsumed.append(label)
            continue
        if not isinstance(consumed_by, list):
            errors.append("consumed_by_not_list:" + label)
            continue
        if not consumed_by:
            pending.append("output_unconsumed:" + label)
            unconsumed.append(label)
        seen_consumers = set()
        for consumer in consumed_by:
            if not isinstance(consumer, str) \
                    or not NAME_RE.match(consumer or ""):
                errors.append("consumer_invalid:" + label)
                continue
            if consumer == job_id:
                errors.append("output_self_consumption:" + label)
            if consumer in seen_consumers:
                errors.append("consumer_duplicate:" + label)
            seen_consumers.add(consumer)
            consumptions += 1

    base.update(output_count=len(outputs),
                consumption_count=consumptions,
                unconsumed=sorted(unconsumed))
    declared = receipt.get("declared_output_count")
    if declared is not None and (not _int(declared)
                                 or declared != len(outputs)):
        errors.append("declared_output_count_mismatch")
    declared_c = receipt.get("declared_consumption_count")
    if declared_c is not None and (not _int(declared_c)
                                   or declared_c != consumptions):
        errors.append("declared_consumption_count_mismatch")

    errors, pending = sorted(set(errors)), sorted(set(pending))
    verdict = "invalid" if errors else "pending" if pending else "ok"
    return dict(base, verdict=verdict, errors=errors, pending=pending)


def main(argv=None):
    ap = argparse.ArgumentParser(description="CI job outputs 校验（只本地）")
    ap.add_argument("--fixture", help="outputs 回执 JSON 路径")
    ap.add_argument("receipt", nargs="?", help="outputs 回执 JSON 路径")
    args = ap.parse_args(argv)
    path = args.fixture or args.receipt
    if not path:
        print(json.dumps({"mode": "dry-run-no-network", "ci_green": False,
                          "cancel_authorized": False, "price": None},
                         ensure_ascii=False))
        return 0
    try:
        receipt = json.loads(Path(path).read_text())
    except (OSError, ValueError) as exc:
        print(json.dumps({"verdict": "unreadable", "error": str(exc),
                          "ci_green": False, "price": None},
                         ensure_ascii=False))
        return 2
    result = check(receipt)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "ok" else 1


if __name__ == "__main__":
    sys.exit(main())
