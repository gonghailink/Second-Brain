#!/usr/bin/env python3
"""CI 前端包体积预算门声明校验（图纸行:CI，只本地）。

与 benchmark_check（单点性能基准）、load_check（负载）、
artifact_check（制品登记）分工：本件专管 bundle size 面——
构建产物包字节数有没有超预算、gzip 压缩率派生复算、相对基线
体积增长派生复算、分块数有没有被藏、预算棘轮（只许收紧）、
观察陈旧。包体积声明对版 != 用户真加载快 != CI 全绿 !=
已授权 cancel，永不联网。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"target": "cockpit-web",
               "tool": "size-limit",
               "bundle_bytes": 420000, "gzip_bytes": 126000,
               "declared_gzip_ratio_pct": 30.0,
               "max_bundle_bytes": 500000,
               "baseline_max_bundle_bytes": 500000,
               "baseline_bundle_bytes": 400000,
               "declared_growth_pct": 5.0,
               "max_growth_pct": 10,
               "baseline_max_growth_pct": 10,
               "chunks": 6, "max_chunks": 12,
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
                     "bundle_token", "authorization", "access_key",
                     "session_token", "private_key"}
TOOLS = {"size-limit", "bundlewatch", "webpack-bundle-analyzer",
         "source-map-explorer", "esbuild-metafile",
         "rollup-plugin-visualizer", "lighthouse"}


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


def _threshold(e, name, baseline_name, lax_over, p, errors, pending):
    limit = e.get(name)
    if not _num(limit) or limit < 0:
        errors.append(p + "_" + name + "_invalid")
        return None
    if lax_over is not None and limit > lax_over:
        pending.append(p + "_" + name + "_too_lax")
    baseline = e.get(baseline_name)
    if baseline is not None:
        if not _num(baseline) or baseline < 0:
            errors.append(p + "_" + baseline_name + "_invalid")
        elif limit > baseline:
            pending.append(p + "_" + name + "_loosened_ratchet_broken")
    return limit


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
        pending.append("no_bundle_size_entries")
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
        entry_over = False
        bundle = e.get("bundle_bytes")
        gzip = e.get("gzip_bytes")
        if not _int(bundle) or bundle <= 0:
            errors.append(p + "_bundle_bytes_invalid")
            bundle = None
        if not _int(gzip) or gzip < 0:
            errors.append(p + "_gzip_bytes_invalid")
            gzip = None
        if bundle is not None and gzip is not None:
            if gzip > bundle:
                errors.append(p + "_gzip_over_bundle")
            else:
                ratio = gzip * 100.0 / bundle
                declared = e.get("declared_gzip_ratio_pct")
                if not _num(declared) or declared < 0 or declared > 100:
                    errors.append(p + "_declared_gzip_ratio_pct_invalid")
                elif abs(declared - ratio) > 0.1:
                    errors.append(
                        p + "_declared_gzip_ratio_mismatch_derived")
                if ratio > 90:
                    pending.append(p + "_gzip_ratio_suspiciously_high")
        max_bundle = _threshold(e, "max_bundle_bytes",
                                "baseline_max_bundle_bytes", 10000000,
                                p, errors, pending)
        if bundle is not None and max_bundle is not None and \
                bundle > max_bundle:
            entry_over = True
            pending.append(p + "_bundle_over_budget")
        baseline_bundle = e.get("baseline_bundle_bytes")
        growth = None
        if not _int(baseline_bundle) or baseline_bundle <= 0:
            errors.append(p + "_baseline_bundle_bytes_invalid")
            baseline_bundle = None
        if bundle is not None and baseline_bundle is not None:
            growth = (bundle - baseline_bundle) * 100.0 / baseline_bundle
            declared_growth = e.get("declared_growth_pct")
            if not _num(declared_growth):
                errors.append(p + "_declared_growth_pct_invalid")
            elif abs(declared_growth - growth) > 0.1:
                errors.append(p + "_declared_growth_mismatch_derived")
        max_growth = _threshold(e, "max_growth_pct",
                                "baseline_max_growth_pct", 20,
                                p, errors, pending)
        if growth is not None and max_growth is not None and \
                growth > max_growth:
            entry_over = True
            pending.append(p + "_growth_over_limit")
        if entry_over:
            over += 1
        chunks = e.get("chunks")
        max_chunks = e.get("max_chunks")
        if not _int(chunks) or chunks < 1:
            errors.append(p + "_chunks_invalid")
            chunks = None
        if not _int(max_chunks) or max_chunks < 1:
            errors.append(p + "_max_chunks_invalid")
            max_chunks = None
        if chunks is not None and max_chunks is not None and \
                chunks > max_chunks:
            pending.append(p + "_chunks_over_limit_not_hidden")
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
                    errors.append(
                        p + "_declared_age_hours_mismatch_derived")
                max_age = e.get("max_age_hours")
                if not _num(max_age) or max_age < 1 or max_age > 720:
                    errors.append(p + "_max_age_hours_invalid")
                elif age > max_age:
                    pending.append(p + "_observation_stale")
    if not _int(receipt.get("declared_entry_count")) or \
            receipt.get("declared_entry_count") != len(entries):
        errors.append("declared_entry_count_mismatch")
    if not _int(receipt.get("declared_over_count")) or \
            receipt.get("declared_over_count") != over:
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
