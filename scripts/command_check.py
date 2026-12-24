#!/usr/bin/env python3
"""CI workflow command 声明校验（图纸行:CI，只本地）。

与 alarm_check（告警回执）、step_check（单个 step 回执）、
secrets_check（secrets 引用面）分工：本件专管 run 脚本里
`::command::` 工作流命令声明面——已停用的 set-output/
save-state（GitHub 已禁用、用了即报错，须改 GITHUB_OUTPUT/
GITHUB_STATE 文件）、group/endgroup 配对、add-mask 不得
明文写值且不得先回显后遮罩、error/warning/notice 注解
属性（line/col/endLine）合法、stop-commands 必须恢复
（不恢复后续命令全被吞）、命令里插值不可信输入是命令
注入面。command 对版 != CI 全绿 != 已授权 cancel，永不联网。
合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"job_id": "test", "command": "error",
               "message_present": true,
               "properties": {"file": "src/a.py", "line": 10,
                              "col": 3, "end_line": 12},
               "interpolates_untrusted_input": false},
              {"job_id": "test", "command": "group",
               "message_present": true},
              {"job_id": "test", "command": "endgroup"},
              {"job_id": "test", "command": "add-mask",
               "masked_source": "secret",
               "value_echoed_before_mask": false},
              {"job_id": "test", "command": "stop-commands",
               "token_source": "generated", "resumed": true}],
  "declared_entry_count": int, "declared_group_count": int,
  "declared_annotation_count": int,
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
                     "authorization", "masked_value", "mask_value"}

ANNOTATIONS = {"error", "warning", "notice"}
KNOWN = ANNOTATIONS | {"debug", "group", "endgroup", "add-mask",
                       "stop-commands", "set-output", "save-state",
                       "set-env", "add-path"}
DEPRECATED = {
    "set-output": "use GITHUB_OUTPUT file",
    "save-state": "use GITHUB_STATE file",
    "set-env": "use GITHUB_ENV file",
    "add-path": "use GITHUB_PATH file",
}
PROPERTY_KEYS = {"file", "line", "col", "end_line", "end_col", "title"}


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
            "entry_count": None, "group_count": None,
            "annotation_count": None, "commands": None}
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

    group_count = 0
    annotation_count = 0
    commands = {}
    open_groups = {}
    for idx, entry in enumerate(entries):
        where = "entry_" + str(idx)
        if not isinstance(entry, dict):
            errors.append("entry_not_object:" + where)
            continue
        job = entry.get("job_id")
        if not isinstance(job, str) or not job.strip():
            errors.append("job_id_missing:" + where)
            job = "?"
        job = job.strip()
        command = entry.get("command")
        if not isinstance(command, str) or not command.strip():
            errors.append("command_missing:" + where)
            continue
        command = command.strip().lower()
        where = job + ":" + command
        commands[command] = commands.get(command, 0) + 1
        if command not in KNOWN:
            errors.append("command_unknown_silently_ignored:" + where)
            continue
        if command in DEPRECATED:
            errors.append("command_deprecated_disabled:" + where
                          + ":" + DEPRECATED[command].replace(" ", "_"))
            continue
        if entry.get("interpolates_untrusted_input") is True:
            errors.append("command_injection_untrusted_input:" + where)
        elif not isinstance(entry.get("interpolates_untrusted_input"),
                            bool) and command in ANNOTATIONS | {"group"}:
            pending.append("untrusted_input_not_declared:" + where)

        if command in ANNOTATIONS or command in ("debug", "group"):
            if command in ANNOTATIONS:
                annotation_count += 1
            if entry.get("message_present") is not True:
                errors.append("message_missing:" + where)
        if command == "debug" and entry.get("expected_visible") is True:
            pending.append(
                "debug_hidden_without_step_debug_flag:" + where)

        if command == "group":
            group_count += 1
            open_groups[job] = open_groups.get(job, 0) + 1
        elif command == "endgroup":
            if open_groups.get(job, 0) <= 0:
                errors.append("endgroup_without_group:" + where)
            else:
                open_groups[job] -= 1
        elif command == "add-mask":
            source = entry.get("masked_source")
            if source == "literal":
                errors.append("mask_value_literal_in_workflow:" + where)
            elif source not in ("secret", "generated"):
                pending.append("masked_source_not_declared:" + where)
            if entry.get("value_echoed_before_mask") is True:
                errors.append("value_echoed_before_mask:" + where)
            elif entry.get("value_echoed_before_mask") is not False:
                pending.append("echo_before_mask_not_declared:" + where)
        elif command == "stop-commands":
            if entry.get("token_source") == "literal":
                errors.append("stop_token_literal_guessable:" + where)
            elif entry.get("token_source") != "generated":
                pending.append("stop_token_source_not_declared:" + where)
            if entry.get("resumed") is not True:
                pending.append(
                    "stop_commands_not_resumed_swallows_rest:" + where)

        props = entry.get("properties")
        if props is not None:
            if command not in ANNOTATIONS:
                errors.append("properties_on_non_annotation:" + where)
            elif not isinstance(props, dict):
                errors.append("properties_not_object:" + where)
            else:
                for key in props:
                    if key not in PROPERTY_KEYS:
                        errors.append("property_unknown:" + where
                                      + ":" + str(key))
                for key in ("line", "col", "end_line", "end_col"):
                    value = props.get(key)
                    if value is not None and (not _int(value)
                                              or value < 1):
                        errors.append("property_not_positive_int:"
                                      + where + ":" + key)
                if props.get("col") is not None \
                        and props.get("line") is None:
                    errors.append("col_without_line:" + where)
                if _int(props.get("line")) \
                        and _int(props.get("end_line")) \
                        and props["end_line"] < props["line"]:
                    errors.append("end_line_before_line:" + where)
                if props.get("line") is not None \
                        and not (isinstance(props.get("file"), str)
                                 and props["file"].strip()):
                    pending.append("annotation_line_without_file:"
                                   + where)

    for job, depth in sorted(open_groups.items()):
        if depth > 0:
            pending.append("group_not_closed:" + job
                           + ":depth_" + str(depth))

    base.update(entry_count=len(entries), group_count=group_count,
                annotation_count=annotation_count,
                commands={k: commands[k] for k in sorted(commands)})
    for field, actual in (
            ("declared_entry_count", len(entries)),
            ("declared_group_count", group_count),
            ("declared_annotation_count", annotation_count)):
        declared = receipt.get(field)
        if declared is not None and (not _int(declared)
                                     or declared != actual):
            errors.append(field + "_mismatch")

    errors, pending = sorted(set(errors)), sorted(set(pending))
    verdict = "invalid" if errors else "pending" if pending else "ok"
    return dict(base, verdict=verdict, errors=errors, pending=pending)


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="CI workflow command 校验（只本地）")
    ap.add_argument("--fixture", help="command 回执 JSON 路径")
    ap.add_argument("receipt", nargs="?", help="command 回执 JSON 路径")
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
