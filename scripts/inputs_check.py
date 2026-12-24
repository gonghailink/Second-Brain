#!/usr/bin/env python3
"""CI inputs 输入声明校验（图纸行:CI，只本地）。

与 trigger_check/event_check（触发事件面）、secrets_check
（secrets 引用面）分工：本件专管一个 workflow 全部
`on.workflow_dispatch.inputs` 与 `on.workflow_call.inputs`
声明面——输入名、类型、必填、默认值、choice 选项对不对。
GitHub 语义：dispatch 支持 string/choice/boolean/number/
environment，call 只支持 string/boolean/number；choice 必须
给 options 且默认值须在 options 内，非 choice 带 options 是
无效声明；必填又给默认值自相矛盾判 pending 不冒充对版；
dispatch 输入值会进日志，名字像 password/token/secret 的
明文输入判错（该走 secrets）；同名输入在 dispatch 与 call
两面类型不一致是接口漂移判 pending。inputs 对版 != CI 全绿
!= 已授权 cancel，永不联网。合成永不计，凭证字段整单拒绝
不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"name": "target", "source": "dispatch"|"call",
               "type": "string"|"choice"|"boolean"|"number"|
                       "environment",
               "required": bool, "description_present": bool,
               "default": 任意或 null(无默认),
               "options": [str] 或 null}],
  "declared_entry_count": int, "declared_required_count": int,
  "declared_choice_count": int,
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
                     "credential", "token", "authorization"}
SOURCES = {"dispatch", "call"}
DISPATCH_TYPES = {"string", "choice", "boolean", "number",
                  "environment"}
CALL_TYPES = {"string", "boolean", "number"}
NAME_RE = re.compile(r"^[A-Za-z_][A-Za-z0-9_-]*$")
SENSITIVE_NAME = re.compile(r"password|passwd|token|secret|api_?key",
                            re.IGNORECASE)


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
            "entry_count": None, "required_count": None,
            "choice_count": None, "inputs": None}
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

    required_count = 0
    choice_count = 0
    inputs = {}
    seen = set()
    types_by_name = {}
    for entry in entries:
        if not isinstance(entry, dict):
            errors.append("entry_not_object")
            continue
        name = entry.get("name")
        source = entry.get("source")
        if not isinstance(name, str) or not NAME_RE.match(name or ""):
            errors.append("input_name_invalid:" + str(name))
            continue
        if source not in SOURCES:
            errors.append("source_invalid:" + name)
            continue
        key = (source, name)
        if key in seen:
            errors.append("input_duplicate:" + source + ":" + name)
        seen.add(key)
        inputs.setdefault(source, []).append(name)
        if SENSITIVE_NAME.search(name):
            errors.append("sensitive_plain_input_use_secrets:" + name)

        itype = entry.get("type")
        allowed = DISPATCH_TYPES if source == "dispatch" else CALL_TYPES
        if itype not in allowed:
            errors.append("type_invalid_for_" + source + ":" + name)
            continue
        types_by_name.setdefault(name, set()).add(itype)
        if itype == "choice":
            choice_count += 1

        required = entry.get("required")
        if not isinstance(required, bool):
            errors.append("required_not_bool:" + name)
            required = False
        if required:
            required_count += 1
        if entry.get("description_present") is not True:
            pending.append("description_missing:" + source + ":" + name)

        default = entry.get("default")
        options = entry.get("options")
        if itype == "choice":
            if not isinstance(options, list) or not options:
                errors.append("choice_without_options:" + name)
                options = []
            elif len(set(map(str, options))) != len(options):
                errors.append("choice_options_duplicate:" + name)
            if default is not None and default not in options:
                errors.append("choice_default_not_in_options:" + name)
        elif options is not None:
            errors.append("options_on_non_choice:" + name)

        if default is not None:
            if required:
                pending.append("required_with_default_contradiction:"
                               + source + ":" + name)
            if isinstance(default, str) and "${{" in default:
                pending.append("expression_default_unaudited:" + name)
            elif itype == "boolean" and not isinstance(default, bool):
                errors.append("boolean_default_not_bool:" + name)
            elif itype == "number" and not (
                    isinstance(default, (int, float))
                    and not isinstance(default, bool)):
                errors.append("number_default_not_number:" + name)
            elif itype in ("string", "environment") \
                    and not isinstance(default, str):
                errors.append("string_default_not_string:" + name)

    for name, types in types_by_name.items():
        if len(types) > 1:
            pending.append("input_type_drift_between_sources:" + name)

    base.update(entry_count=len(entries),
                required_count=required_count,
                choice_count=choice_count,
                inputs={k: sorted(v) for k, v in sorted(inputs.items())})
    for field, actual in (
            ("declared_entry_count", len(entries)),
            ("declared_required_count", required_count),
            ("declared_choice_count", choice_count)):
        declared = receipt.get(field)
        if declared is not None and (not _int(declared)
                                     or declared != actual):
            errors.append(field + "_mismatch")

    errors, pending = sorted(set(errors)), sorted(set(pending))
    verdict = "invalid" if errors else "pending" if pending else "ok"
    return dict(base, verdict=verdict, errors=errors, pending=pending)


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="CI inputs 输入声明校验（只本地）")
    ap.add_argument("--fixture", help="inputs 回执 JSON 路径")
    ap.add_argument("receipt", nargs="?", help="inputs 回执 JSON 路径")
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
