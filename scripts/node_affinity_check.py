#!/usr/bin/env python3
"""CI node_affinity NodeAffinity持久卷纪律声明校验（图纸行:CI，只本地）。

节点亲和未满足/选择器错配冒充落点可靠是假绿。确需例外走白名单逐个登记，两类独有项零容忍。
声明对版 != 真已治理 != CI 全绿 != 已授权 cancel，永不联网。
合成永不计，凭证字段整单拒绝不回显。price=null。
退出 0 对版 / 1 不过·待补 / 2 读不了。
"""
import argparse
import json
import sys
from datetime import datetime
from pathlib import Path

CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "secret_value", "credential", "token", "jwt",
                     "node_affinity_token", "authorization", "access_key",
                     "session_token", "private_key", "github_token"}
KINDS = ['required', 'preferred', 'node_selector', 'label', 'operator', 'values', 'weight', 'review']


def _time(v):
    if not isinstance(v, str) or not v.strip():
        return None
    try:
        dt = datetime.fromisoformat(v.strip().replace("Z", "+00:00"))
    except ValueError:
        return None
    return dt if dt.tzinfo is not None else None


def _int(v):
    return isinstance(v, int) and not isinstance(v, bool)


def _num(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool)


def _has_credential(o):
    if isinstance(o, dict):
        return bool(CREDENTIAL_FIELDS & set(o)) or any(
            _has_credential(v) for v in o.values())
    if isinstance(o, list):
        return any(_has_credential(v) for v in o)
    return False


def check(receipt):
    base = {"ci_green": False, "cancel_authorized": False,
            "price": None, "entry_count": None, "over_count": None}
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
            errors.append(p + "_not_object"); continue
        target = e.get("target")
        if not isinstance(target, str) or not target.strip():
            errors.append(p + "_target_invalid")
        elif target in seen:
            errors.append(p + "_target_duplicate")
        else:
            seen.add(target)
        counts, ok = {}, True
        for name in ("node_affinity_rules_total", "satisfied_node_affinity_rules", "unsatisfied_node_affinity_rules", "allowlisted_unsatisfied_node_affinity_rules",
                     "node_selector_mismatches", "required_node_affinity_violations"):
            val = e.get(name); counts[name] = val
            if not _int(val) or val < 0:
                errors.append(p + "_" + name + "_invalid"); ok = False
        entry_over = False
        if ok:
            total = counts["node_affinity_rules_total"]; good = counts["satisfied_node_affinity_rules"]
            bad = counts["unsatisfied_node_affinity_rules"]; allow = counts["allowlisted_unsatisfied_node_affinity_rules"]
            x1 = counts["node_selector_mismatches"]; x2 = counts["required_node_affinity_violations"]
            if good + bad != total:
                errors.append(p + "_accounting_mismatch")
            if allow > bad:
                errors.append(p + "_allowlisted_over_bad")
            if x1 > total:
                errors.append(p + "_node_selector_mismatches_over_total")
            if x2 > total:
                errors.append(p + "_required_node_affinity_violations_over_total")
            if total == 0:
                pending.append(p + "_zero_total_no_evidence")
            gr = good * 100.0 / total if total else 100.0
            br = bad * 100.0 / total if total else 0.0
            d = e.get("declared_satisfied_node_affinity_rules_rate_pct")
            if not _num(d) or abs(d - gr) > 0.01:
                errors.append(p + "_declared_matched_rate_mismatch")
            d = e.get("declared_unsatisfied_node_affinity_rules_rate_pct")
            if not _num(d) or abs(d - br) > 0.01:
                errors.append(p + "_declared_unmatched_rate_mismatch")
            cap = e.get("max_unallowlisted_unsatisfied_node_affinity_rules")
            if not _int(cap) or cap < 0:
                errors.append(p + "_cap_invalid")
            else:
                if cap > 0:
                    pending.append(p + "_cap_too_lax")
                if bad - allow > cap:
                    entry_over = True
                    pending.append(p + "_unallowlisted_over_cap")
            if x1 > 0:
                entry_over = True
                pending.append(p + "_node_selector_mismatches_present")
            if x2 > 0:
                entry_over = True
                pending.append(p + "_required_node_affinity_violations_present")
            floor = e.get("min_satisfied_node_affinity_rules_rate_pct")
            if not _num(floor) or floor < 0 or floor > 100:
                errors.append(p + "_floor_invalid")
            else:
                if floor < 90:
                    pending.append(p + "_floor_too_lax")
                if total and gr < floor:
                    entry_over = True
                    pending.append(p + "_under_floor")
                bl = e.get("baseline_min_satisfied_node_affinity_rules_rate_pct")
                if not _num(bl) or bl < 0 or bl > 100:
                    errors.append(p + "_baseline_invalid")
                elif floor < bl:
                    pending.append(p + "_ratchet_loosened")
        kinds = e.get("node_affinity_kinds_scanned")
        if not isinstance(kinds, list):
            errors.append(p + "_kinds_invalid")
        elif not kinds:
            pending.append(p + "_kinds_empty")
        else:
            if len(set(kinds)) != len(kinds):
                errors.append(p + "_kinds_duplicate")
            if any(k not in KINDS for k in kinds):
                errors.append(p + "_kinds_unknown")
        if entry_over:
            over += 1
        observed = _time(e.get("observed_at"))
        if observed is None:
            errors.append(p + "_observed_at_invalid")
        elif checked is not None:
            age = (checked - observed).total_seconds() / 3600.0
            if age < 0:
                errors.append(p + "_observed_in_future")
            da = e.get("declared_age_hours")
            if not _num(da) or abs(da - age) > 0.01:
                errors.append(p + "_declared_age_mismatch")
            ma = e.get("max_age_hours")
            if not _num(ma) or ma < 1 or ma > 720:
                errors.append(p + "_max_age_hours_invalid")
            elif age > ma:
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
    ap = argparse.ArgumentParser(); ap.add_argument("receipt", nargs="?")
    args = ap.parse_args(argv)
    if not args.receipt:
        print(json.dumps({"verdict": "pending",
                          "note": "dry-run-no-network",
                          "ci_green": False,
                          "cancel_authorized": False, "price": None}))
        return 1
    try:
        receipt = json.loads(Path(args.receipt).read_text())
    except (OSError, ValueError):
        print(json.dumps({"verdict": "invalid",
                          "errors": ["receipt_unreadable"],
                          "ci_green": False,
                          "cancel_authorized": False, "price": None}))
        return 2
    result = check(receipt)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "valid" else 1


if __name__ == "__main__":
    sys.exit(main())
