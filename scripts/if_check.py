#!/usr/bin/env python3
"""CI if 条件声明校验（图纸行:CI，只本地）。

与 needs_check（依赖图）、continue_on_error_check（失败遮蔽）、
step_check/job_check（单个回执）分工：本件专管一个 workflow
全部 job/step 的 `if:` 条件声明面——secrets 上下文在 if 里
不可用、job 级 if 用 matrix 上下文无效（矩阵展开前求值）、
关键检查只在 failure()/cancelled() 时跑等于成功路径永不跑、
critical 配 always() 遮蔽取消须明报 pending、未知表达式
函数与括号/表达式定界不配平判错。if 对版 != CI 全绿 !=
已授权 cancel，永不联网。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"scope": "job"|"step", "job_id": str,
               "step_id": str|null, "condition": str|null,
               "critical": bool}],
  "declared_entry_count": int, "declared_condition_count": int,
  "synthetic": false, "price": null}
condition null = 未声明（默认 success()）。
退出 0 对版 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import re
import sys
from datetime import datetime
from pathlib import Path

SCOPES = {"job", "step"}
KNOWN_FUNCTIONS = {"success", "failure", "cancelled", "always",
                   "contains", "startswith", "endswith", "format",
                   "join", "tojson", "fromjson", "hashfiles"}
CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "credential", "token", "authorization"}
FUNC_RE = re.compile(r"([A-Za-z_][A-Za-z0-9_]*)\s*\(")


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


def _strip_expr(cond):
    """去掉可选 ${{ }} 包裹；定界不配平返回 None。"""
    text = cond.strip()
    opens, closes = text.count("${{"), text.count("}}")
    if opens != closes or opens > 1:
        return None
    if opens == 1:
        if not (text.startswith("${{") and text.endswith("}}")):
            return None
        text = text[3:-2].strip()
    return text


def _balanced(text):
    depth = 0
    in_str = False
    for ch in text:
        if ch == "'":
            in_str = not in_str
        elif not in_str:
            if ch == "(":
                depth += 1
            elif ch == ")":
                depth -= 1
                if depth < 0:
                    return False
    return depth == 0 and not in_str


def check(receipt):
    base = {"ci_green": False, "cancel_authorized": False, "price": None,
            "entry_count": None, "condition_count": None,
            "always_critical": None}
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

    conditions = 0
    always_critical = []
    seen = set()
    for entry in entries:
        if not isinstance(entry, dict):
            errors.append("entry_not_object")
            continue
        scope = entry.get("scope")
        job_id = entry.get("job_id")
        step_id = entry.get("step_id")
        if scope not in SCOPES:
            errors.append("scope_invalid")
            continue
        if not isinstance(job_id, str) or not job_id.strip():
            errors.append("job_id_missing")
            continue
        if scope == "step" and (not isinstance(step_id, str)
                                or not step_id.strip()):
            errors.append("step_id_missing:" + job_id)
            continue
        if scope == "job" and step_id is not None:
            errors.append("job_scope_with_step_id:" + job_id)
            continue
        label = job_id if scope == "job" else job_id + "/" + step_id
        key = (scope, job_id, step_id)
        if key in seen:
            errors.append("entry_duplicate:" + label)
        seen.add(key)
        critical = entry.get("critical")
        if not isinstance(critical, bool):
            errors.append("critical_not_bool:" + label)
            critical = False
        cond = entry.get("condition")
        if cond is None:
            continue
        if not isinstance(cond, str) or not cond.strip():
            errors.append("condition_empty:" + label)
            continue
        conditions += 1
        expr = _strip_expr(cond)
        if expr is None or not expr:
            errors.append("condition_delimiter_unbalanced:" + label)
            continue
        if not _balanced(expr):
            errors.append("condition_parens_unbalanced:" + label)
        low = expr.lower()
        if "secrets." in low:
            errors.append("secrets_context_in_if:" + label)
        if scope == "job" and "matrix." in low:
            errors.append("matrix_context_in_job_if:" + label)
        for func in FUNC_RE.findall(expr):
            if func.lower() not in KNOWN_FUNCTIONS:
                errors.append("unknown_function:" + label + ":" + func)
        compact = re.sub(r"\s+", "", low)
        if critical and compact in ("failure()", "cancelled()"):
            errors.append("critical_never_on_success:" + label)
        if critical and "always()" in compact:
            always_critical.append(label)
            pending.append("critical_always_masks_cancel:" + label)

    base.update(entry_count=len(entries), condition_count=conditions,
                always_critical=sorted(always_critical))
    declared = receipt.get("declared_entry_count")
    if declared is not None and (not _int(declared)
                                 or declared != len(entries)):
        errors.append("declared_entry_count_mismatch")
    declared_cond = receipt.get("declared_condition_count")
    if declared_cond is not None and (not _int(declared_cond)
                                      or declared_cond != conditions):
        errors.append("declared_condition_count_mismatch")

    errors, pending = sorted(set(errors)), sorted(set(pending))
    verdict = "invalid" if errors else "pending" if pending else "ok"
    return dict(base, verdict=verdict, errors=errors, pending=pending)


def main(argv=None):
    ap = argparse.ArgumentParser(description="CI if 条件校验（只本地）")
    ap.add_argument("--fixture", help="if 回执 JSON 路径")
    ap.add_argument("receipt", nargs="?", help="if 回执 JSON 路径")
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
