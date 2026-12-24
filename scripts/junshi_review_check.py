#!/usr/bin/env python3
"""Junshi review check: validate REVIEW.json, the independent review record.

军师盲测 v2 复核一道闸: verdict_check 只登记 reviewed_by/reviewed_at
两个字段, appeal_check 管终裁后的申诉; 本件专管 REVIEW.json——
终裁生效前独立复核本身: 复核席须异于终裁席且管线/主席不得自审,
复核范围五项全覆盖不许挑着看, 发现逐条登记严重度与处置,
未关的 blocker/major 不许批过, 批过带注须真有注, 声明计数逐条
对派生, 下一步与结论咬合, 公开宣称不越级.
只校验复核记录, 永不复核/终裁/点灯/翻真数/发布:
VALID_REVIEW != 已终裁 != 已点灯, 真数恒 0/31, price 恒 null.
无 REVIEW.json 实件 (现况) -> HOLD_NOT_RECORDED.
入仓注意改名 scripts/junshi_review_check.py 防撞名; import 同目录
backup_check/ledger_check, 可选 --verdict 互证 verdict_check.
"""
import argparse, json, re, sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import backup_check as bk
import ledger_check as lc
HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
HASH_RE = lc.HASH_RE
REVIEWERS = {"sentinel", "liudi-seat", "55b-referee"}
SCOPE = {"counts_derivation", "role_isolation", "hash_chain",
         "wording_level", "evidence_hashes"}
SEVERITIES = {"blocker", "major", "minor", "note"}
FINDING_STATUSES = {"open", "resolved", "accepted_risk"}
OUTCOMES = {"approved", "approved_with_notes", "changes_requested",
            "rejected"}
STATUSES = {"in_progress", "completed", "withdrawn"}
WORDING = {"internal_only", "team_report", "public_claim"}
NEXT = {"approved": "open_appeal_window",
        "approved_with_notes": "open_appeal_window",
        "changes_requested": "revise_and_rereview",
        "rejected": "void_review"}
ID_RE = re.compile(r"^junshi-blind-v2-review-[1-9][0-9]*$")
VERDICT_ID_RE = re.compile(r"^junshi-blind-v2-verdict-[1-9][0-9]*$")
TOP_KEYS = {"set_id", "review_id", "subject_type", "subject_id",
            "subject_hash", "subject_verdict", "adjudicated_by",
            "reviewer", "requested_at", "reviewed_at", "scope",
            "findings", "finding_counts", "status", "outcome",
            "next_action", "wording_level", "claims", "review_hash",
            "true_number", "price", "synthetic", "flips_true_number"}
FINDING_KEYS = {"severity", "category", "finding_hash", "status",
                "resolution_hash"}
COUNT_KEYS = {"total", "open_blocker", "open_major", "open_minor",
              "open_note", "resolved", "accepted_risk"}
CLAIM_KEYS = {"blind_test_passed", "lit", "true_number_flipped",
              "sellable"}
parse_ts = bk.parse_ts
canon_hash = bk.canon_hash
scan_cred = bk.scan_cred


def check_review(data, as_of=None, max_age_days=30,
                 max_in_progress_days=14, verdict=None):
    errs, pending = [], []
    base = {"true_number": "0/31", "price": None,
            "flips_true_number": False, "lit_cells": 0}
    if not isinstance(data, dict):
        return {"status": "invalid", "errors": ["not_object"],
                "pending": [], **base}
    cred = scan_cred(data)
    if cred:
        errs.append("credential_or_content_fields:"
                    + ",".join(sorted(cred)))
    extra = set(data) - TOP_KEYS
    if extra:
        errs.append("unknown_fields:" + ",".join(sorted(extra)))
    if data.get("synthetic") is True:
        errs.append("synthetic_not_counted")
    if data.get("flips_true_number") not in (None, False):
        errs.append("flips_claimed")
    if data.get("price") is not None:
        errs.append("price_not_null")
    if data.get("true_number") != "0/31":
        errs.append("true_number_not_0_31")
    if data.get("set_id") != "junshi-blind-v2":
        errs.append("set_id_mismatch")
    if not ID_RE.match(str(data.get("review_id", ""))):
        errs.append("review_id_bad")
    if data.get("subject_type") != "verdict":
        errs.append("subject_type_not_verdict")
    if not VERDICT_ID_RE.match(str(data.get("subject_id", ""))):
        errs.append("subject_id_bad")
    if not HASH_RE.match(str(data.get("subject_hash") or "")):
        errs.append("subject_hash_missing")
    if data.get("subject_verdict") not in ("过", "不过", "待补", "作废"):
        errs.append("subject_verdict_unknown")
    reviewer = data.get("reviewer")
    if reviewer not in REVIEWERS:
        errs.append("reviewer_not_independent")
    if reviewer is not None and reviewer == data.get("adjudicated_by"):
        errs.append("self_review")
    if data.get("adjudicated_by") != "deeprhys-chair":
        errs.append("adjudicated_by_not_chair")
    now = as_of or datetime.now(timezone.utc)
    requested = parse_ts(data.get("requested_at"))
    reviewed = parse_ts(data.get("reviewed_at"))
    if requested is None:
        errs.append("requested_at_bad")
    elif requested > now + timedelta(minutes=5):
        errs.append("requested_in_future")
    scope = data.get("scope")
    if not isinstance(scope, list) \
            or not all(s in SCOPE for s in scope):
        errs.append("scope_bad")
        scope = []
    elif len(set(scope)) != len(scope):
        errs.append("scope_repeated")
    elif set(scope) != SCOPE:
        errs.append("scope_incomplete:"
                    + ",".join(sorted(SCOPE - set(scope))))
    findings = data.get("findings")
    if not isinstance(findings, list):
        errs.append("findings_bad")
        findings = []
    seen_hashes = set()
    counts = {k: 0 for k in COUNT_KEYS}
    counts["total"] = len(findings)
    for i, f in enumerate(findings):
        if not isinstance(f, dict) or set(f) != FINDING_KEYS:
            errs.append(f"finding_{i}_keys_bad")
            continue
        sev, fst = f.get("severity"), f.get("status")
        if sev not in SEVERITIES:
            errs.append(f"finding_{i}_severity_unknown")
        if fst not in FINDING_STATUSES:
            errs.append(f"finding_{i}_status_unknown")
        if f.get("category") not in SCOPE:
            errs.append(f"finding_{i}_category_outside_scope")
        fh = str(f.get("finding_hash") or "")
        if not HASH_RE.match(fh):
            errs.append(f"finding_{i}_hash_missing")
        elif fh in seen_hashes:
            errs.append("finding_hash_reused")
        seen_hashes.add(fh)
        if fh == data.get("subject_hash"):
            errs.append("finding_hash_same_as_subject")
        rh = f.get("resolution_hash")
        if fst == "open":
            if rh is not None:
                errs.append(f"finding_{i}_open_with_resolution")
            if sev in SEVERITIES:
                counts["open_" + sev] += 1
        elif fst in ("resolved", "accepted_risk"):
            counts[fst] += 1
            if not HASH_RE.match(str(rh or "")):
                errs.append(f"finding_{i}_resolution_hash_missing")
            elif rh == fh:
                errs.append(f"finding_{i}_resolution_same_as_finding")
            if fst == "accepted_risk" and sev in ("blocker", "major"):
                errs.append(f"finding_{i}_accepted_risk_too_severe")
    declared = data.get("finding_counts")
    if not isinstance(declared, dict) or set(declared) != COUNT_KEYS \
            or declared != counts:
        errs.append("finding_counts_drift")
    status, outcome = data.get("status"), data.get("outcome")
    if status not in STATUSES:
        errs.append("status_unknown")
    open_severe = counts["open_blocker"] + counts["open_major"]
    open_any = sum(counts["open_" + s] for s in SEVERITIES)
    if status == "completed":
        if outcome not in OUTCOMES:
            errs.append("outcome_unknown")
        if reviewed is None:
            errs.append("reviewed_at_missing")
        else:
            if requested and reviewed < requested:
                errs.append("reviewed_before_requested")
            if reviewed > now + timedelta(minutes=5):
                errs.append("reviewed_in_future")
            if now - reviewed > timedelta(days=max_age_days):
                pending.append("review_stale")
        if outcome in ("approved", "approved_with_notes") \
                and open_severe:
            errs.append("approved_with_open_severe_findings")
        if outcome == "approved" and open_any:
            errs.append("approved_with_open_findings")
        if outcome == "approved_with_notes" and not (
                counts["open_minor"] + counts["open_note"]
                + counts["accepted_risk"]):
            errs.append("approved_with_notes_without_notes")
        if outcome == "changes_requested" and not open_severe:
            errs.append("changes_requested_without_open_severe")
        if data.get("next_action") != NEXT.get(outcome):
            errs.append("next_action_mismatch")
    elif status == "in_progress":
        pending.append("review_in_progress")
        if outcome is not None or reviewed is not None:
            errs.append("in_progress_with_outcome_fields")
        if data.get("next_action") != "complete_review":
            errs.append("next_action_mismatch")
        if requested and now - requested > timedelta(
                days=max_in_progress_days):
            pending.append("review_stale_in_progress")
    elif status == "withdrawn":
        if outcome is not None:
            errs.append("withdrawn_with_outcome")
        if data.get("next_action") != "none":
            errs.append("next_action_mismatch")
    wording = data.get("wording_level")
    if wording not in WORDING:
        errs.append("wording_level_unknown")
    elif wording == "public_claim" and not (
            status == "completed"
            and outcome in ("approved", "approved_with_notes")):
        errs.append("public_claim_without_approval")
    claims = data.get("claims")
    if not isinstance(claims, dict) or set(claims) != CLAIM_KEYS \
            or not all(isinstance(claims[k], bool) for k in CLAIM_KEYS):
        errs.append("claims_bad")
    else:
        for k in ("lit", "true_number_flipped", "sellable"):
            if claims[k]:
                errs.append(f"overclaim:{k}")
        if claims["blind_test_passed"] and not (
                data.get("subject_verdict") == "过"
                and outcome in ("approved", "approved_with_notes")):
            errs.append("blind_test_passed_claim_without_approved_pass")
    if verdict is not None:
        import verdict_check as vc
        vr = vc.check_verdict(verdict, as_of=now)
        if vr["status"] == "invalid":
            errs.append("verdict_record_invalid")
        if verdict.get("verdict_id") != data.get("subject_id"):
            errs.append("subject_id_drift")
        if verdict.get("verdict_hash") != data.get("subject_hash"):
            errs.append("subject_hash_drift")
        if verdict.get("verdict") != data.get("subject_verdict"):
            errs.append("subject_verdict_drift")
        if verdict.get("reviewed_by") != reviewer:
            errs.append("reviewer_drift")
        if verdict.get("reviewed_at") != data.get("reviewed_at"):
            errs.append("reviewed_at_drift")
        if verdict.get("adjudicated_by") != data.get("adjudicated_by"):
            errs.append("adjudicated_by_drift")
    if data.get("review_hash") != canon_hash(data, "review_hash"):
        errs.append("review_hash_mismatch")
    out_status = "invalid" if errs else ("pending" if pending
                                         else "valid_review")
    return {"status": out_status, "errors": errs, "pending": pending,
            "review_status": status, "outcome": outcome,
            "finding_counts": counts, **base}


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("path", nargs="?", default=str(ROOT / "REVIEW.json"))
    p.add_argument("--verdict", default=None)
    p.add_argument("--max-age-days", type=int, default=30)
    a = p.parse_args(argv)
    path = Path(a.path)
    if not path.exists():
        print(json.dumps({"status": "HOLD_NOT_RECORDED", "reviews": 0,
                          "true_number": "0/31", "price": None},
                         ensure_ascii=False))
        return 1
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        verdict = json.loads(Path(a.verdict).read_text(encoding="utf-8")) \
            if a.verdict else None
    except (OSError, ValueError) as exc:
        print(json.dumps({"status": "unreadable",
                          "error": type(exc).__name__},
                         ensure_ascii=False))
        return 2
    r = check_review(data, max_age_days=a.max_age_days, verdict=verdict)
    print(json.dumps(r, ensure_ascii=False))
    return 0 if r["status"] == "valid_review" else 1


if __name__ == "__main__":
    sys.exit(main())
