#!/usr/bin/env python3
"""CI API 契约测试门声明校验（图纸行:CI，只本地）。

与 e2e_check（关键用户旅程）、smoke_check（部署后探活）、
affected_check（受影响测试选择）分工：本件专管 contract 面——
消费者/提供者契约有没有真验证、破坏性变更有没有被藏、跳过
有没有冒充通过、通过率派生复算不许自己说了算、门槛只许收紧
（棘轮）、观察陈旧。契约声明对版 != 接口真兼容 != CI 全绿
!= 已授权 cancel，永不联网。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"target": "second-brain", "tool": "pact",
               "provider": "gw-bus", "provider_version": "1.2.0",
               "consumer_count": 3,
               "contracts_total": 20, "verified": 20, "skipped": 0,
               "declared_failed": 0,
               "declared_pass_rate_pct": 100.0,
               "breaking_changes": 0, "major_version_bump": false,
               "min_pass_rate_pct": 100,
               "baseline_min_pass_rate_pct": 100,
               "observed_at": ISO带时区,
               "declared_age_hours": 2.0, "max_age_hours": 24}],
  "declared_entry_count": int, "declared_over_count": int,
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
                     "contract_token", "authorization", "access_key",
                     "session_token", "private_key"}
TOOLS = {"pact", "spring-cloud-contract", "dredd", "schemathesis",
         "openapi-diff", "redocly", "buf", "oasdiff"}
SEMVER = re.compile(r"^\d+\.\d+\.\d+$")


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
        pending.append("no_contract_entries")
    seen = set()
    over = 0
    for i, e in enumerate(entries):
        p = f"entry[{i}]"
        if not isinstance(e, dict):
            errors.append(p + "_not_object")
            continue
        target = e.get("target")
        if not isinstance(target, str) or not target.strip():
            errors.append(p + "_target_invalid")
        elif target in seen:
            errors.append(p + "_duplicate_target")
        seen.add(target)
        if e.get("tool") not in TOOLS:
            errors.append(p + "_tool_invalid")
        provider = e.get("provider")
        if not isinstance(provider, str) or not provider.strip():
            errors.append(p + "_provider_invalid")
        version = e.get("provider_version")
        if not isinstance(version, str) or not SEMVER.match(version):
            errors.append(p + "_provider_version_invalid")
        consumers = e.get("consumer_count")
        if not _int(consumers) or consumers < 1:
            errors.append(p + "_consumer_count_invalid")
            consumers = None
        total = e.get("contracts_total")
        if not _int(total) or total <= 0:
            errors.append(p + "_contracts_total_invalid")
            total = None
        elif total < 3:
            pending.append(p + "_too_few_contracts_not_a_gate")
        if consumers is not None and total is not None and consumers > total:
            pending.append(p + "_consumers_exceed_contracts_unverified")
        verified = e.get("verified")
        if not _int(verified) or verified < 0:
            errors.append(p + "_verified_invalid")
            verified = None
        skipped = e.get("skipped")
        if not _int(skipped) or skipped < 0:
            errors.append(p + "_skipped_invalid")
            skipped = None
        pass_rate = None
        if total is not None and verified is not None and skipped is not None:
            if verified + skipped > total:
                errors.append(p + "_verified_plus_skipped_over_total")
            else:
                failed = total - verified - skipped
                declared_failed = e.get("declared_failed")
                if not _int(declared_failed) or declared_failed != failed:
                    errors.append(p + "_declared_failed_mismatch_derived")
                if failed > 0:
                    pending.append(p + "_contracts_failed")
            if skipped > 0:
                pending.append(p + "_contracts_skipped_unverified")
            pass_rate = verified * 100.0 / total
            declared_rate = e.get("declared_pass_rate_pct")
            if not _num(declared_rate) or declared_rate < 0 or declared_rate > 100:
                errors.append(p + "_declared_pass_rate_pct_invalid")
            elif abs(declared_rate - pass_rate) > 0.1:
                errors.append(p + "_declared_pass_rate_pct_mismatch_derived")
        breaking = e.get("breaking_changes")
        if not _int(breaking) or breaking < 0:
            errors.append(p + "_breaking_changes_invalid")
            breaking = None
        bump = e.get("major_version_bump")
        if not isinstance(bump, bool):
            errors.append(p + "_major_version_bump_invalid")
            bump = None
        if breaking is not None and breaking > 0:
            pending.append(p + "_breaking_changes_present")
            if bump is False:
                errors.append(p + "_breaking_without_major_version_bump")
        if breaking == 0 and bump is True:
            pending.append(p + "_major_bump_without_breaking_unexplained")
        min_rate = e.get("min_pass_rate_pct")
        if not _num(min_rate) or min_rate < 50 or min_rate > 100:
            errors.append(p + "_min_pass_rate_pct_invalid")
            min_rate = None
        elif min_rate < 90:
            pending.append(p + "_min_pass_rate_too_lax")
        if pass_rate is not None and min_rate is not None and pass_rate < min_rate:
            over += 1
            pending.append(p + "_pass_rate_below_threshold")
        baseline = e.get("baseline_min_pass_rate_pct")
        if baseline is not None:
            if not _num(baseline) or baseline < 0 or baseline > 100:
                errors.append(p + "_baseline_min_pass_rate_pct_invalid")
            elif min_rate is not None and min_rate < baseline:
                pending.append(p + "_threshold_loosened_ratchet_broken")
        observed_at = _time(e.get("observed_at"))
        if observed_at is None:
            errors.append(p + "_observed_at_invalid")
        elif checked is not None:
            if observed_at > checked:
                errors.append(p + "_observed_at_in_future")
            else:
                age = (checked - observed_at).total_seconds() / 3600.0
                declared_age = e.get("declared_age_hours")
                if not _num(declared_age) or declared_age < 0:
                    errors.append(p + "_declared_age_hours_invalid")
                elif abs(declared_age - age) > 0.01:
                    errors.append(p + "_declared_age_hours_mismatch_derived")
                max_age = e.get("max_age_hours")
                if not _num(max_age) or max_age < 1 or max_age > 720:
                    errors.append(p + "_max_age_hours_invalid")
                elif age > max_age:
                    pending.append(p + "_observation_stale")
    if not _int(receipt.get("declared_entry_count")) or receipt.get("declared_entry_count") != len(entries):
        errors.append("declared_entry_count_mismatch")
    if not _int(receipt.get("declared_over_count")) or receipt.get("declared_over_count") != over:
        errors.append("declared_over_count_mismatch")
    verdict = "invalid" if errors else ("pending" if pending else "ok")
    return dict(base, verdict=verdict, errors=errors, pending=pending,
                entry_count=len(entries), over_count=over)


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("path", nargs="?")
    args = ap.parse_args(argv)
    if not args.path:
        print(json.dumps({"verdict": "pending",
                          "mode": "dry-run-no-network",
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
