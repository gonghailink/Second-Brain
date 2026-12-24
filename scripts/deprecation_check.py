#!/usr/bin/env python3
"""CI 弃用/EOL 组件声明校验（图纸行:CI，只本地）。

与 version_check（版本登记）、pin_check（版本钉住）、
annotation_check（运行注解）分工：本件专管弃用面——workflow
里还在用的 action/runner 镜像/运行时有没有已被上游弃用或
已过 EOL、弃用警告有没有被压掉藏起来、弃用件有没有迁移
计划覆盖、派生率（弃用率/迁移覆盖率）有没有自己说了算、
门槛棘轮（只许收紧）、观察陈旧。
弃用声明对版 != 组件真没弃用 != CI 全绿 != 已授权 cancel，
永不联网。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"target": "second-brain", "kind": "action",
               "total_components": 40, "deprecated_components": 2,
               "declared_deprecated_rate_pct": 5.0,
               "eol_components": 0, "max_eol": 0,
               "max_deprecated": 5, "baseline_max_deprecated": 5,
               "with_migration_plan": 2,
               "declared_migration_coverage_pct": 100.0,
               "min_migration_coverage_pct": 100,
               "baseline_min_migration_coverage_pct": 100,
               "warnings_suppressed": false,
               "observed_at": ISO带时区,
               "declared_age_hours": 2.0, "max_age_hours": 72}],
  "declared_entry_count": int, "declared_over_count": int,
  "synthetic": false, "price": null}
退出 0 对版 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import sys
from datetime import datetime
from pathlib import Path

CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "secret_value", "credential", "token", "jwt",
                     "deprecation_token", "authorization", "access_key",
                     "session_token", "private_key"}
KINDS = {"action", "runner_image", "runtime", "language",
         "tool", "api", "base_image"}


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


def _num(value):
    return (isinstance(value, (int, float))
            and not isinstance(value, bool))


def _has_credential(obj):
    if isinstance(obj, dict):
        return bool(CREDENTIAL_FIELDS & set(obj)) or any(
            _has_credential(v) for v in obj.values())
    if isinstance(obj, list):
        return any(_has_credential(v) for v in obj)
    return False


def check(receipt):
    base = {"ci_green": False, "cancel_authorized": False, "price": None,
            "entry_count": None, "over_count": None}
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
    checked = _time(receipt.get("checked_at"))
    if checked is None:
        errors.append("checked_at_invalid")
    wf = receipt.get("workflow")
    if not isinstance(wf, str) or not wf.endswith((".yml", ".yaml")):
        errors.append("workflow_invalid")
    entries = receipt.get("entries")
    if not isinstance(entries, list):
        return dict(base, verdict="invalid",
                    errors=errors + ["entries_not_list"], pending=pending)
    if not entries:
        pending.append("entries_empty_no_evidence")
    seen, over = set(), 0
    for i, e in enumerate(entries):
        p = "entry%d" % i
        if not isinstance(e, dict):
            errors.append(p + "_not_object")
            continue
        target = e.get("target")
        if not isinstance(target, str) or not target.strip():
            errors.append(p + "_target_invalid")
        elif target in seen:
            errors.append(p + "_target_duplicate")
        else:
            seen.add(target)
        if e.get("kind") not in KINDS:
            errors.append(p + "_kind_not_whitelisted")
        counts = {}
        counts_ok = True
        for name in ("total_components", "deprecated_components",
                     "eol_components", "with_migration_plan"):
            val = e.get(name)
            counts[name] = val
            if not _int(val) or val < 0:
                errors.append(p + "_" + name + "_invalid")
                counts_ok = False
        if _int(counts["total_components"]) and counts["total_components"] == 0:
            errors.append(p + "_total_components_zero")
            counts_ok = False
        entry_over = False
        if counts_ok:
            total = counts["total_components"]
            dep = counts["deprecated_components"]
            eol = counts["eol_components"]
            plan = counts["with_migration_plan"]
            # 一致性闸：EOL 是弃用的子集，迁移计划只数弃用件，
            # 零弃用必零计划（不许拿计划数充门面）。
            if dep > total:
                errors.append(p + "_deprecated_exceeds_total")
            if eol > dep:
                errors.append(p + "_eol_exceeds_deprecated")
            if plan > dep:
                errors.append(p + "_migration_plan_exceeds_deprecated")
            if dep == 0 and plan > 0:
                errors.append(p + "_plan_but_zero_deprecated")
            # 双派生复算：弃用率、迁移覆盖率不许自己说了算；
            # 零弃用时覆盖率恒 100。
            rate = dep * 100.0 / total
            declared_rate = e.get("declared_deprecated_rate_pct")
            if not _num(declared_rate) or abs(declared_rate - rate) > 0.01:
                errors.append(p + "_declared_deprecated_rate_mismatch")
            coverage = plan * 100.0 / dep if dep else 100.0
            declared_cov = e.get("declared_migration_coverage_pct")
            if not _num(declared_cov) or abs(declared_cov - coverage) > 0.01:
                errors.append(p + "_declared_migration_coverage_mismatch")
            # EOL 零容忍闸：上限只许为零，放宽 pending；
            # 已过 EOL 还在用计 over 并点名。
            max_eol = e.get("max_eol")
            if not _int(max_eol) or max_eol < 0:
                errors.append(p + "_max_eol_invalid")
            else:
                if max_eol > 0:
                    pending.append(p + "_max_eol_too_lax")
                if eol > max_eol:
                    entry_over = True
                    pending.append(p + "_eol_components_present")
            # 弃用件上限闸：太松（>20）pending，棘轮只许收紧。
            max_dep = e.get("max_deprecated")
            if not _int(max_dep) or max_dep < 0:
                errors.append(p + "_max_deprecated_invalid")
            else:
                if max_dep > 20:
                    pending.append(p + "_max_deprecated_too_lax")
                baseline = e.get("baseline_max_deprecated")
                if baseline is not None:
                    if not _int(baseline) or baseline < 0:
                        errors.append(p + "_baseline_max_deprecated_invalid")
                    elif max_dep > baseline:
                        pending.append(p + "_max_deprecated_loosened_ratchet_broken")
                if dep > max_dep:
                    entry_over = True
                    pending.append(p + "_deprecated_over")
            # 迁移覆盖下限闸：下限 <50 太松 pending，
            # 较 baseline 降低即棘轮被破（下限只许收紧变大）；
            # 有弃用件且覆盖低于下限计 over。
            min_cov = e.get("min_migration_coverage_pct")
            if not _num(min_cov) or min_cov < 0 or min_cov > 100:
                errors.append(p + "_min_migration_coverage_invalid")
            else:
                if min_cov < 50:
                    pending.append(p + "_min_migration_coverage_too_lax")
                baseline_cov = e.get("baseline_min_migration_coverage_pct")
                if baseline_cov is not None:
                    if not _num(baseline_cov) or baseline_cov < 0 or baseline_cov > 100:
                        errors.append(p + "_baseline_min_migration_coverage_invalid")
                    elif min_cov < baseline_cov:
                        pending.append(p + "_min_migration_coverage_loosened_ratchet_broken")
                if dep > 0 and coverage < min_cov:
                    entry_over = True
                    pending.append(p + "_migration_coverage_below_min")
        # 压警告藏弃用闸：弃用警告被抑制 pending 点名计 over，
        # 看不见警告不算没弃用。
        suppressed = e.get("warnings_suppressed")
        if not isinstance(suppressed, bool):
            errors.append(p + "_warnings_suppressed_invalid")
        elif suppressed:
            pending.append(p + "_deprecation_warnings_suppressed")
            entry_over = True
        if entry_over:
            over += 1
        observed = _time(e.get("observed_at"))
        max_age = e.get("max_age_hours")
        if observed is None:
            errors.append(p + "_observed_at_invalid")
        elif checked is not None:
            age = (checked - observed).total_seconds() / 3600.0
            if age < 0:
                errors.append(p + "_observed_in_future")
            declared_age = e.get("declared_age_hours")
            if not _num(declared_age) or abs(declared_age - age) > 0.01:
                errors.append(p + "_declared_age_mismatch")
            if not _num(max_age) or max_age < 1 or max_age > 720:
                errors.append(p + "_max_age_hours_invalid")
            elif age > max_age:
                pending.append(p + "_observation_stale")
    if receipt.get("declared_entry_count") != len(entries):
        errors.append("declared_entry_count_mismatch")
    if receipt.get("declared_over_count") != over:
        errors.append("declared_over_count_mismatch")
    if over:
        pending.append("over_threshold_entries_present")
    verdict = "invalid" if errors else ("pending" if pending else "valid")
    return dict(base, verdict=verdict, errors=errors, pending=pending,
                entry_count=len(entries), over_count=over)


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("receipt", nargs="?")
    args = ap.parse_args(argv)
    if not args.receipt:
        print(json.dumps({"verdict": "pending",
                          "note": "dry-run-no-network",
                          "ci_green": False,
                          "cancel_authorized": False,
                          "price": None}))
        return 1
    try:
        receipt = json.loads(Path(args.receipt).read_text())
    except (OSError, ValueError):
        print(json.dumps({"verdict": "invalid",
                          "errors": ["receipt_unreadable"],
                          "ci_green": False,
                          "cancel_authorized": False,
                          "price": None}))
        return 2
    result = check(receipt)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "valid" else 1


if __name__ == "__main__":
    sys.exit(main())
