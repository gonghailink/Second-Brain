#!/usr/bin/env python3
"""CI 只读复取结果呈核校验（图纸行:CI，只本地）。

承主席令 2026-12-24 17:08 与 REFETCH-RESULT-REVIEW-TEMPLATE：
只读复取全量（双闸 --execute --i-am-chair 主席亲跑），cancel 候选
呈主席核后另令，未授权 cancel。本件只校验复取回执落档前一道闸：
对平三数、分类合计、候选不混最新 main/v*、呈核结论与 cancel 令
分开。复取校验过 != 候选已核 != 已授权 cancel != 已处置
!= CI 全绿，本件永不判全绿、永不联网、永不 cancel。合成永不计。

输入 JSON：{"fetched_at": ISO带时区, "executor": "chair",
  "gates": {"execute": true, "i_am_chair": true},
  "workflow": "ci.yml", "status": "queued", "per_page": 100,
  "pages": int, "total_count": int, "listed": int, "unlisted": int,
  "baseline_queued": 809, "delta_vs_baseline": int,
  "latest_main_id": int|null,
  "candidate_ids": [int], "candidate_rows": [{"id","head_branch"}],
  "keep_latest_main": int, "keep_v_star_ids": [int],
  "keep_other": [{"id": int, "reason": str}],
  "review_conclusion": "行|不行|待补|null",
  "cancel_authorized": false, "cancel_order": null,
  "disposition_trace": false, "synthetic": false, "price": null}
退出 0 呈核就绪 / 1 不过或待补 / 2 读不了。price=null。
"""
import argparse
import json
import math
import sys
from datetime import datetime
from pathlib import Path

BASELINE_QUEUED = 809
PER_PAGE = 100
CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "credential", "token"}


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


def check(receipt):
    base = {"ci_green": False, "price": None, "cancel_authorized": False,
            "ready_to_present": False}
    if not isinstance(receipt, dict):
        return dict(base, verdict="invalid", errors=["receipt_not_object"])
    if CREDENTIAL_FIELDS & set(receipt):
        return dict(base, verdict="invalid",
                    errors=["credential_field_rejected"])
    if receipt.get("synthetic"):
        return dict(base, verdict="synthetic_not_counted",
                    errors=["synthetic_receipt_not_refetch"])
    if receipt.get("price") is not None:
        return dict(base, verdict="invalid", errors=["price_must_be_null"])
    errors, pending = [], []
    if _time(receipt.get("fetched_at")) is None:
        pending.append("fetched_at_missing_or_naive")
    if receipt.get("executor") != "chair":
        errors.append("executor_must_be_chair")
    gates = receipt.get("gates") or {}
    if not (isinstance(gates, dict) and gates.get("execute") is True
            and gates.get("i_am_chair") is True):
        errors.append("double_gate_missing")
    if receipt.get("workflow", "ci.yml") != "ci.yml":
        errors.append("workflow_must_be_ci_yml")
    if receipt.get("status", "queued") != "queued":
        errors.append("status_must_be_queued")
    if receipt.get("per_page", PER_PAGE) != PER_PAGE:
        errors.append("per_page_drift")
    if receipt.get("baseline_queued", BASELINE_QUEUED) != BASELINE_QUEUED:
        errors.append("baseline_drift")
    total, listed = receipt.get("total_count"), receipt.get("listed")
    if not _int(total) or total < 0 or not _int(listed) or listed < 0:
        pending.append("reconcile_counts_missing")
        total = listed = None
    unlisted = None
    if total is not None:
        if listed > total:
            errors.append("listed_exceeds_total")
        unlisted = total - listed
        if receipt.get("unlisted", unlisted) != unlisted:
            errors.append("unlisted_mismatch")
        if unlisted > 0:
            pending.append("incomplete_unlisted_%d" % unlisted)
        if receipt.get("delta_vs_baseline", total - BASELINE_QUEUED) \
                != total - BASELINE_QUEUED:
            errors.append("delta_mismatch")
        pages = receipt.get("pages")
        want_pages = max(1, math.ceil(total / PER_PAGE)) if total else 1
        if not _int(pages):
            pending.append("pages_missing")
        elif pages < want_pages:
            errors.append("pages_insufficient_for_total")
    cand_ids = receipt.get("candidate_ids")
    if not isinstance(cand_ids, list) or not all(_int(i) for i in cand_ids):
        pending.append("candidate_ids_missing")
        cand_ids = []
    if len(set(cand_ids)) != len(cand_ids):
        errors.append("duplicate_candidate_id")
    latest = receipt.get("latest_main_id")
    if latest is not None and latest in cand_ids:
        errors.append("latest_main_in_candidates")
    rows = receipt.get("candidate_rows") or []
    if isinstance(rows, list):
        for row in rows:
            if isinstance(row, dict) and str(
                    row.get("head_branch") or "").startswith("v"):
                errors.append("v_star_in_candidates")
                break
    keep_latest = receipt.get("keep_latest_main", 0)
    keep_v = receipt.get("keep_v_star_ids") or []
    keep_other = receipt.get("keep_other") or []
    if not _int(keep_latest) or keep_latest < 0:
        errors.append("keep_latest_bad")
        keep_latest = 0
    if latest is not None and keep_latest != 1:
        errors.append("keep_latest_must_be_one")
    if not isinstance(keep_v, list) or not all(_int(i) for i in keep_v):
        errors.append("keep_v_star_bad")
        keep_v = []
    if not isinstance(keep_other, list):
        errors.append("keep_other_bad")
        keep_other = []
    for item in keep_other:
        if not isinstance(item, dict) or not _int(item.get("id")) \
                or not str(item.get("reason") or "").strip():
            errors.append("keep_other_without_reason")
            break
    keep_ids = ([latest] if latest is not None else []) + list(keep_v) \
        + [i.get("id") for i in keep_other if isinstance(i, dict)]
    if set(cand_ids) & set(keep_ids):
        errors.append("candidate_keep_overlap")
    if listed is not None:
        classified = len(cand_ids) + keep_latest + len(keep_v) \
            + len(keep_other)
        if classified != listed:
            errors.append("classification_sum_mismatch")
    conclusion = receipt.get("review_conclusion")
    if conclusion not in (None, "行", "不行", "待补"):
        errors.append("review_conclusion_bad")
    if conclusion == "待补":
        pending.append("review_pending")
    if conclusion == "行" and unlisted:
        errors.append("review_pass_but_incomplete")
    order = receipt.get("cancel_order")
    authorized = bool(receipt.get("cancel_authorized"))
    if authorized and not (isinstance(order, dict)
                           and order.get("issued_by") == "chair"
                           and _time(order.get("issued_at")) is not None):
        errors.append("cancel_authorized_without_chair_order")
    if receipt.get("disposition_trace") and not authorized:
        errors.append("disposition_without_chair_order")
    verdict = "invalid" if errors else ("pending" if pending else "pass")
    return dict(base, verdict=verdict, errors=errors, pending=pending,
                total_count=total, listed=listed, unlisted=unlisted,
                candidate_count=len(cand_ids),
                ready_to_present=(verdict == "pass"),
                cancel_authorized=authorized and not errors)


def main(argv=None):
    ap = argparse.ArgumentParser(description="CI refetch receipt check")
    ap.add_argument("--fixture", help="receipt JSON path; omit = dry run")
    args = ap.parse_args(argv)
    if not args.fixture:
        print(json.dumps({"mode": "dry-run-no-network", "ci_green": False,
                          "baseline_queued": BASELINE_QUEUED,
                          "cancel_authorized": False, "price": None}))
        return 0
    try:
        receipt = json.loads(Path(args.fixture).read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        print("unreadable: %s" % exc, file=sys.stderr)
        return 2
    result = check(receipt)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "pass" else 1


if __name__ == "__main__":
    raise SystemExit(main())
