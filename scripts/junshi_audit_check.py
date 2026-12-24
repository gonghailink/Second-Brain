#!/usr/bin/env python3
"""Junshi audit check: validate AUDIT.json, the full-trail audit record.

军师盲测 v2 审计一道闸: review_check 管单件终裁的独立复核,
appeal_check 管终裁后申诉, current_check 管现况宣称句; 本件专管
AUDIT.json——对整条盲测链的一次全量审计: 八个域 (roles/seal/
questions/scores/judgement/verdict/review/ledger) 恰各一行不许挑着
审, 缺件必须明标 missing 不许冒充干净, 审计意见由逐域状态派生
(有 fail=adverse, 无 fail 有 pending/缺件=qualified, 全 pass 在册
=unqualified), 审计席须异于材料准备席且管线不得自审, 重大弱点
由 roles/seal/ledger 三域 fail 派生不听自报, 下次审计日期必备
逾期明报, 公开宣称只许 unqualified.
只校验审计记录, 永不审计/终裁/点灯/翻真数/发布:
VALID_AUDIT != 已终裁 != 已点灯, 真数恒 0/31, price 恒 null.
无 AUDIT.json 实件 (现况) -> HOLD_NOT_RECORDED.
入仓注意改名 scripts/junshi_audit_check.py 防撞名; import 同目录
backup_check/ledger_check, 可选 --review 互证 review_check.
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
AUDITORS = {"sentinel", "55b-referee"}
PREPARERS = {"liudi-seat", "deeprhys-chair", "junshi-pipeline"}
DOMAINS = {"roles", "seal", "questions", "scores", "judgement",
           "verdict", "review", "ledger"}
MATERIAL_DOMAINS = {"roles", "seal", "ledger"}
PRESENCE = {"present", "missing"}
DOMAIN_STATUSES = {"pass", "fail", "pending"}
OPINIONS = {"unqualified", "qualified", "adverse"}
WORDING = {"internal_only", "team_report", "public_claim"}
NEXT = {"unqualified": "schedule_next_audit",
        "qualified": "collect_missing_evidence",
        "adverse": "remediate_and_reaudit"}
ID_RE = re.compile(r"^junshi-blind-v2-audit-[1-9][0-9]*$")
TOP_KEYS = {"set_id", "audit_id", "period_start", "period_end",
            "auditor", "prepared_by", "audited_at", "domains",
            "domain_counts", "opinion", "material_weakness",
            "next_action", "next_audit_due", "wording_level",
            "claims", "audit_hash", "true_number", "price",
            "synthetic", "flips_true_number"}
DOMAIN_KEYS = {"domain", "presence", "status", "evidence_hash",
               "checked_at"}
COUNT_KEYS = {"total", "present", "missing", "pass", "fail", "pending"}
CLAIM_KEYS = {"blind_test_passed", "lit", "true_number_flipped",
              "sellable"}
parse_ts = bk.parse_ts
canon_hash = bk.canon_hash
scan_cred = bk.scan_cred


def check_audit(data, as_of=None, max_age_days=90, review=None):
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
    if not ID_RE.match(str(data.get("audit_id", ""))):
        errs.append("audit_id_bad")
    auditor = data.get("auditor")
    if auditor not in AUDITORS:
        errs.append("auditor_not_independent")
    if data.get("prepared_by") not in PREPARERS:
        errs.append("prepared_by_unknown")
    if auditor is not None and auditor == data.get("prepared_by"):
        errs.append("self_audit")
    now = as_of or datetime.now(timezone.utc)
    start = parse_ts(data.get("period_start"))
    end = parse_ts(data.get("period_end"))
    audited = parse_ts(data.get("audited_at"))
    due = parse_ts(data.get("next_audit_due"))
    if start is None or end is None:
        errs.append("period_bad")
    elif start >= end:
        errs.append("period_inverted")
    if audited is None:
        errs.append("audited_at_bad")
    else:
        if end and audited < end:
            errs.append("audited_before_period_end")
        if audited > now + timedelta(minutes=5):
            errs.append("audited_in_future")
        if now - audited > timedelta(days=max_age_days):
            pending.append("audit_stale")
    if due is None:
        errs.append("next_audit_due_missing")
    elif audited:
        if due <= audited:
            errs.append("next_audit_due_not_after_audit")
        if due - audited > timedelta(days=max_age_days):
            errs.append("next_audit_due_too_far")
        if now > due:
            pending.append("audit_overdue")
    rows = data.get("domains")
    if not isinstance(rows, list):
        errs.append("domains_bad")
        rows = []
    counts = {k: 0 for k in COUNT_KEYS}
    counts["total"] = len(rows)
    seen_domains, seen_hashes = set(), set()
    by_domain = {}
    for i, r in enumerate(rows):
        if not isinstance(r, dict) or set(r) != DOMAIN_KEYS:
            errs.append(f"domain_{i}_keys_bad")
            continue
        dom = r.get("domain")
        if dom not in DOMAINS:
            errs.append(f"domain_{i}_unknown")
            continue
        if dom in seen_domains:
            errs.append("domain_repeated:" + dom)
        seen_domains.add(dom)
        by_domain[dom] = r
        presence, status = r.get("presence"), r.get("status")
        if presence not in PRESENCE:
            errs.append(f"domain_{dom}_presence_unknown")
        else:
            counts[presence] += 1
        if status not in DOMAIN_STATUSES:
            errs.append(f"domain_{dom}_status_unknown")
        else:
            counts[status] += 1
        eh = r.get("evidence_hash")
        if presence == "present":
            if not HASH_RE.match(str(eh or "")):
                errs.append(f"domain_{dom}_evidence_hash_missing")
            elif eh in seen_hashes:
                errs.append("evidence_hash_reused")
            seen_hashes.add(str(eh))
        elif presence == "missing":
            if eh is not None:
                errs.append(f"domain_{dom}_missing_with_evidence")
            if status == "pass":
                errs.append(f"domain_{dom}_missing_cannot_pass")
        checked = parse_ts(r.get("checked_at"))
        if checked is None:
            errs.append(f"domain_{dom}_checked_at_bad")
        else:
            if start and checked < start:
                errs.append(f"domain_{dom}_checked_before_period")
            if audited and checked > audited:
                errs.append(f"domain_{dom}_checked_after_audit")
    if seen_domains != DOMAINS:
        errs.append("domains_incomplete:"
                    + ",".join(sorted(DOMAINS - seen_domains)))
    declared = data.get("domain_counts")
    if not isinstance(declared, dict) or set(declared) != COUNT_KEYS \
            or declared != counts:
        errs.append("domain_counts_drift")
    if counts["fail"]:
        derived = "adverse"
    elif counts["pending"] or counts["missing"]:
        derived = "qualified"
    else:
        derived = "unqualified"
    opinion = data.get("opinion")
    if opinion not in OPINIONS:
        errs.append("opinion_unknown")
    elif opinion != derived:
        errs.append("opinion_drift:derived_" + derived)
    material = any(by_domain.get(d, {}).get("status") == "fail"
                   for d in MATERIAL_DOMAINS)
    if data.get("material_weakness") is not material:
        errs.append("material_weakness_drift")
    if data.get("next_action") != NEXT.get(derived):
        errs.append("next_action_mismatch")
    wording = data.get("wording_level")
    if wording not in WORDING:
        errs.append("wording_level_unknown")
    elif wording == "public_claim" and derived != "unqualified":
        errs.append("public_claim_without_unqualified")
    claims = data.get("claims")
    if not isinstance(claims, dict) or set(claims) != CLAIM_KEYS \
            or not all(isinstance(claims[k], bool) for k in CLAIM_KEYS):
        errs.append("claims_bad")
    else:
        for k in ("lit", "true_number_flipped", "sellable"):
            if claims[k]:
                errs.append(f"overclaim:{k}")
        if claims["blind_test_passed"] and not (
                derived == "unqualified"
                and by_domain.get("verdict", {}).get("status")
                == "pass"):
            errs.append("blind_test_passed_claim_without_clean_audit")
    if review is not None:
        import review_check as rc
        rr = rc.check_review(review, as_of=now)
        if rr["status"] == "invalid":
            errs.append("review_record_invalid")
        row = by_domain.get("review", {})
        if row.get("presence") != "present" \
                or row.get("evidence_hash") != review.get("review_hash"):
            errs.append("review_evidence_drift")
    if data.get("audit_hash") != canon_hash(data, "audit_hash"):
        errs.append("audit_hash_mismatch")
    out_status = "invalid" if errs else ("pending" if pending
                                         else "valid_audit")
    return {"status": out_status, "errors": errs, "pending": pending,
            "opinion": opinion, "derived_opinion": derived,
            "material_weakness": material, "domain_counts": counts,
            **base}


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("path", nargs="?", default=str(ROOT / "AUDIT.json"))
    p.add_argument("--review", default=None)
    p.add_argument("--max-age-days", type=int, default=90)
    a = p.parse_args(argv)
    path = Path(a.path)
    if not path.exists():
        print(json.dumps({"status": "HOLD_NOT_RECORDED", "audits": 0,
                          "true_number": "0/31", "price": None},
                         ensure_ascii=False))
        return 1
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        review = json.loads(Path(a.review).read_text(encoding="utf-8")) \
            if a.review else None
    except (OSError, ValueError) as exc:
        print(json.dumps({"status": "unreadable",
                          "error": type(exc).__name__},
                         ensure_ascii=False))
        return 2
    r = check_audit(data, max_age_days=a.max_age_days, review=review)
    print(json.dumps(r, ensure_ascii=False))
    return 0 if r["status"] == "valid_audit" else 1


if __name__ == "__main__":
    sys.exit(main())
