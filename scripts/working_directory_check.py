#!/usr/bin/env python3
"""CI working-directory 声明校验（图纸行:CI，只本地）。

与 shell_check（shell 面）、env_check（env 面）、step_check
（单个 step 回执）分工：本件专管一个 workflow 全部
`working-directory` 声明面——defaults.run.working-directory
与 step 级覆盖的有效值。绝对路径/盘符/家目录 ~ 让回执绑死
某台 runner 不可复现，`..` 段逃出仓库根判错，uses step 带
working-directory 是无效配置（只对 run 生效），表达式路径
未经审计判 pending 不冒充对版，关键检查步未声明有效目录
（既无 step 级也无 defaults）判 pending 点名——跑在仓库根
还是子目录没证据。working-directory 对版 != CI 全绿 !=
已授权 cancel，永不联网。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "defaults_working_directory": str|null,
  "entries": [{"job_id": str, "step_id": str,
               "kind": "run"|"uses",
               "working_directory": str|null,
               "critical": bool}],
  "declared_entry_count": int, "declared_override_count": int,
  "synthetic": false, "price": null}
退出 0 对版 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import re
import sys
from datetime import datetime
from pathlib import Path

KINDS = {"run", "uses"}
CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "credential", "token", "authorization"}
DRIVE_RE = re.compile(r"^[A-Za-z]:[\\/]")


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


def _path_errors(path, label):
    """相对路径纪律：绝对/盘符/~/..逃逸/反斜杠判错，表达式 pending。"""
    errors, pending = [], []
    text = path.strip()
    if "${{" in text or "}}" in text:
        pending.append("expression_path_unaudited:" + label)
        return errors, pending
    if text.startswith(("/", "\\")) or DRIVE_RE.match(text):
        errors.append("absolute_path_not_reproducible:" + label)
    if text == "~" or text.startswith("~/") or text.startswith("~\\"):
        errors.append("home_path_not_reproducible:" + label)
    if "\\" in text:
        errors.append("backslash_path:" + label)
    segments = [s for s in text.split("/") if s not in ("", ".")]
    if ".." in segments:
        errors.append("parent_escape:" + label)
    if not segments and text not in (".", "./"):
        errors.append("path_empty_after_normalize:" + label)
    return errors, pending


def check(receipt):
    base = {"ci_green": False, "cancel_authorized": False, "price": None,
            "entry_count": None, "override_count": None,
            "effective": None}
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

    defaults = receipt.get("defaults_working_directory")
    if defaults is not None:
        if not isinstance(defaults, str) or not defaults.strip():
            errors.append("defaults_working_directory_empty")
            defaults = None
        else:
            e, p = _path_errors(defaults, "defaults")
            errors += e
            pending += p

    entries = receipt.get("entries")
    if not isinstance(entries, list):
        errors.append("entries_missing")
        entries = []
    elif not entries:
        pending.append("entries_empty_not_evidence")

    overrides = 0
    effective = {}
    seen = set()
    for entry in entries:
        if not isinstance(entry, dict):
            errors.append("entry_not_object")
            continue
        job_id, step_id = entry.get("job_id"), entry.get("step_id")
        if not isinstance(job_id, str) or not job_id.strip() \
                or not isinstance(step_id, str) or not step_id.strip():
            errors.append("job_or_step_id_missing")
            continue
        label = job_id + "/" + step_id
        if label in seen:
            errors.append("entry_duplicate:" + label)
        seen.add(label)
        kind = entry.get("kind")
        if kind not in KINDS:
            errors.append("kind_invalid:" + label)
            continue
        critical = entry.get("critical")
        if not isinstance(critical, bool):
            errors.append("critical_not_bool:" + label)
            critical = False
        wd = entry.get("working_directory")
        if wd is not None:
            if not isinstance(wd, str) or not wd.strip():
                errors.append("working_directory_empty:" + label)
                wd = None
            else:
                overrides += 1
                if kind == "uses":
                    errors.append("uses_step_with_working_directory:"
                                  + label)
                e, p = _path_errors(wd, label)
                errors += e
                pending += p
        if kind == "run":
            eff = wd if wd is not None else defaults
            effective[label] = eff
            if critical and eff is None:
                pending.append("critical_no_effective_directory:" + label)

    base.update(entry_count=len(entries), override_count=overrides,
                effective=effective)
    declared = receipt.get("declared_entry_count")
    if declared is not None and (not _int(declared)
                                 or declared != len(entries)):
        errors.append("declared_entry_count_mismatch")
    declared_ov = receipt.get("declared_override_count")
    if declared_ov is not None and (not _int(declared_ov)
                                    or declared_ov != overrides):
        errors.append("declared_override_count_mismatch")

    errors, pending = sorted(set(errors)), sorted(set(pending))
    verdict = "invalid" if errors else "pending" if pending else "ok"
    return dict(base, verdict=verdict, errors=errors, pending=pending)


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="CI working-directory 校验（只本地）")
    ap.add_argument("--fixture", help="working-directory 回执 JSON 路径")
    ap.add_argument("receipt", nargs="?",
                    help="working-directory 回执 JSON 路径")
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
