#!/usr/bin/env python3
"""CI shell 声明校验（图纸行:CI，只本地）。

与 step_check（单个 step 回执）、workflow_check（workflow 登记）、
os_check（操作系统覆盖）分工：本件专管 workflow 全部 run step 的
shell 面——defaults.run.shell 与 step 级 shell 的有效值、与 runner
OS 的兼容性。未声明 shell 时 GitHub 按 OS 取不同默认（Windows 是
pwsh、其余 bash），回执里不写明就不算证据；cmd/powershell 只在
Windows、sh 不在 Windows；uses step 带 shell 是无效配置；自定义
shell 模板须含 {0} 且未经审计只判 pending 不冒充对版。
shell 对版 != CI 全绿 != 已授权 cancel，永不联网。
合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "default_shell": "bash" 或 null,
  "steps": [{"job_id": "test", "step_id": "build", "os": "linux",
             "shell": "bash" 或 null(继承默认), "run_present": true}],
  "declared_step_count": int, "declared_explicit_shell_count": int,
  "synthetic": false, "price": null}
退出 0 对版 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import sys
from datetime import datetime
from pathlib import Path

KNOWN_SHELLS = {"bash", "pwsh", "python", "sh", "cmd", "powershell"}
WINDOWS_ONLY = {"cmd", "powershell"}
NON_WINDOWS_ONLY = {"sh"}
OSES = {"linux", "macos", "windows"}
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


def _classify_shell(shell):
    """返回 (kind, name): kind in known/custom/invalid。"""
    if not isinstance(shell, str) or not shell or shell != shell.strip():
        return "invalid", shell
    if shell in KNOWN_SHELLS:
        return "known", shell
    if "{0}" in shell and "\n" not in shell:
        return "custom", shell
    return "invalid", shell


def check(receipt):
    base = {"ci_green": False, "cancel_authorized": False, "price": None,
            "step_count": None, "explicit_shell_count": None,
            "effective_shells": None}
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
    if _time(receipt.get("checked_at")) is None:
        errors.append("checked_at_missing_or_no_timezone")
    if not isinstance(receipt.get("workflow"), str) or not receipt["workflow"].strip():
        pending.append("workflow_missing_not_evidence")

    default_shell = receipt.get("default_shell")
    default_kind = None
    if default_shell is not None:
        default_kind, _ = _classify_shell(default_shell)
        if default_kind == "invalid":
            errors.append("default_shell_invalid:%s" % default_shell)
        elif default_kind == "custom":
            pending.append("default_shell_custom_unaudited:" + default_shell)

    steps = receipt.get("steps")
    if not isinstance(steps, list):
        errors.append("steps_missing")
        steps = []
    elif not steps:
        pending.append("steps_empty_not_evidence")

    explicit = 0
    effective = set()
    seen = set()
    for entry in steps:
        if not isinstance(entry, dict):
            errors.append("step_entry_not_object")
            continue
        job_id, step_id = entry.get("job_id"), entry.get("step_id")
        label = "%s/%s" % (job_id, step_id)
        if not isinstance(job_id, str) or not job_id.strip() \
                or not isinstance(step_id, str) or not step_id.strip():
            errors.append("step_identity_missing:" + label)
            continue
        if label in seen:
            errors.append("step_duplicate:" + label)
        seen.add(label)
        os_name = entry.get("os")
        if os_name not in OSES:
            errors.append("os_unknown:%s:%s" % (label, os_name))
            continue
        run_present = entry.get("run_present")
        if not isinstance(run_present, bool):
            errors.append("run_present_not_bool:" + label)
            continue
        shell = entry.get("shell")
        if shell is not None:
            explicit += 1
            if not run_present:
                errors.append("shell_on_uses_step:" + label)
        if not run_present:
            continue
        eff = shell if shell is not None else default_shell
        if eff is None:
            pending.append("shell_undeclared_os_default_not_evidence:" + label)
            continue
        kind, name = _classify_shell(eff)
        if kind == "invalid":
            errors.append("shell_invalid:%s:%s" % (label, eff))
            continue
        effective.add(name)
        if kind == "custom":
            if shell is not None:
                pending.append("shell_custom_unaudited:%s:%s" % (label, eff))
            continue
        if name in WINDOWS_ONLY and os_name != "windows":
            errors.append("shell_windows_only:%s:%s_on_%s" % (label, name, os_name))
        if name in NON_WINDOWS_ONLY and os_name == "windows":
            errors.append("shell_not_on_windows:%s:%s" % (label, name))

    base.update(step_count=len(steps), explicit_shell_count=explicit,
                effective_shells=sorted(effective))
    declared = receipt.get("declared_step_count")
    if declared is not None and (not _int(declared) or declared != len(steps)):
        errors.append("declared_step_count_mismatch")
    declared_explicit = receipt.get("declared_explicit_shell_count")
    if declared_explicit is not None and (not _int(declared_explicit)
                                          or declared_explicit != explicit):
        errors.append("declared_explicit_shell_count_mismatch")

    errors, pending = sorted(set(errors)), sorted(set(pending))
    verdict = "invalid" if errors else "pending" if pending else "ok"
    return dict(base, verdict=verdict, errors=errors, pending=pending)


def main(argv=None):
    ap = argparse.ArgumentParser(description="CI shell 声明校验（只本地）")
    ap.add_argument("--fixture", help="shell 回执 JSON 路径")
    ap.add_argument("receipt", nargs="?", help="shell 回执 JSON 路径")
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
                          "ci_green": False, "price": None}, ensure_ascii=False))
        return 2
    result = check(receipt)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "ok" else 1


if __name__ == "__main__":
    sys.exit(main())
