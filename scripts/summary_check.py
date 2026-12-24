#!/usr/bin/env python3
"""CI workflow step summary 写入声明校验（图纸行:CI，只本地）。

与 command_check（::command:: 工作流命令）、outputs_check
（step 输出声明）、artifact_check（制品上传）分工：本件专管
run 脚本往 $GITHUB_STEP_SUMMARY 写摘要的声明面——追加写
（>>）与覆盖写（>）须分清（覆盖会抹掉同 step 先前摘要）、
单 step 摘要上限 1MiB（超限被截断）、摘要是公开可见面
（写进 secret 即泄漏）、不可信输入插值进 markdown 是注入面、
登记册只带元数据不带摘要正文。summary 对版 != CI 全绿
!= 已授权 cancel，永不联网。合成永不计，凭证字段整单
拒绝不回显。price=null。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"job_id": "test", "step_id": "report",
               "mode": "append", "format": "markdown",
               "bytes": 2048, "heading_present": true,
               "contains_secret": false,
               "interpolates_untrusted_input": false}],
  "declared_entry_count": int, "declared_total_bytes": int,
  "declared_overwrite_count": int,
  "synthetic": false, "price": null}
退出 0 对版 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import sys
from datetime import datetime
from pathlib import Path

CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "secret_value", "credential", "token",
                     "authorization", "summary_content", "content"}
MODES = {"append", "overwrite"}
FORMATS = {"markdown", "html", "plain"}
MAX_STEP_BYTES = 1024 * 1024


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
            "entry_count": None, "total_bytes": None,
            "overwrite_count": None, "modes": None}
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

    entries = receipt.get("entries")
    if not isinstance(entries, list):
        errors.append("entries_missing")
        entries = []
    elif not entries:
        pending.append("entries_empty_not_evidence")

    total_bytes = 0
    overwrite_count = 0
    modes = {}
    seen_steps = {}
    step_bytes = {}
    for idx, entry in enumerate(entries):
        where = "entry_" + str(idx)
        if not isinstance(entry, dict):
            errors.append("entry_not_object:" + where)
            continue
        job = entry.get("job_id")
        step = entry.get("step_id")
        if not isinstance(job, str) or not job.strip():
            errors.append("job_id_missing:" + where)
            job = "?"
        if not isinstance(step, str) or not step.strip():
            errors.append("step_id_missing:" + where)
            step = "?"
        job, step = job.strip(), step.strip()
        where = job + ":" + step
        key = (job, step)

        mode = entry.get("mode")
        if mode not in MODES:
            errors.append("mode_unknown:" + where + ":" + str(mode))
        else:
            modes[mode] = modes.get(mode, 0) + 1
            if mode == "overwrite":
                overwrite_count += 1
                if seen_steps.get(key, 0) > 0:
                    pending.append(
                        "overwrite_wipes_earlier_summary:" + where)
                step_bytes[key] = 0
        seen_steps[key] = seen_steps.get(key, 0) + 1

        fmt = entry.get("format")
        if fmt not in FORMATS:
            errors.append("format_unknown:" + where + ":" + str(fmt))
        elif fmt == "plain":
            pending.append("plain_format_not_rendered:" + where)
        elif fmt == "html" and entry.get("script_present") is True:
            errors.append("script_in_summary_html:" + where)

        size = entry.get("bytes")
        if not _int(size) or size < 0:
            errors.append("bytes_not_nonnegative_int:" + where)
        elif size == 0:
            errors.append("empty_summary_write:" + where)
        else:
            total_bytes += size
            step_bytes[key] = step_bytes.get(key, 0) + size
            if step_bytes[key] > MAX_STEP_BYTES:
                errors.append(
                    "step_summary_over_1mib_truncated:" + where)

        if entry.get("contains_secret") is True:
            errors.append("secret_in_public_summary:" + where)
        elif entry.get("contains_secret") is not False:
            pending.append("contains_secret_not_declared:" + where)
        if entry.get("interpolates_untrusted_input") is True:
            errors.append("markdown_injection_untrusted_input:" + where)
        elif entry.get("interpolates_untrusted_input") is not False:
            pending.append("untrusted_input_not_declared:" + where)
        if entry.get("heading_present") is not True:
            pending.append("heading_missing_not_navigable:" + where)

    base.update(entry_count=len(entries), total_bytes=total_bytes,
                overwrite_count=overwrite_count,
                modes={k: modes[k] for k in sorted(modes)})
    for field, actual in (
            ("declared_entry_count", len(entries)),
            ("declared_total_bytes", total_bytes),
            ("declared_overwrite_count", overwrite_count)):
        declared = receipt.get(field)
        if declared is not None and (not _int(declared)
                                     or declared != actual):
            errors.append(field + "_mismatch")

    errors, pending = sorted(set(errors)), sorted(set(pending))
    verdict = "invalid" if errors else "pending" if pending else "ok"
    return dict(base, verdict=verdict, errors=errors, pending=pending)


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="CI workflow step summary 校验（只本地）")
    ap.add_argument("--fixture", help="summary 回执 JSON 路径")
    ap.add_argument("receipt", nargs="?", help="summary 回执 JSON 路径")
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
