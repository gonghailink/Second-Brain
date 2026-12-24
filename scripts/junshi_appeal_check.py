#!/usr/bin/env python3
"""Junshi appeal check: validate APPEAL.json against a verdict.

军师盲测 v2 申诉一道闸: verdict_check 管主席终裁记录本身 (含申诉窗
appeal_until), 本件专管 APPEAL.json——对终裁的申诉记录: 申诉须在
申诉窗内立案不许过期补票, 立案席与裁决席异席 (管线不许自诉自审,
主席不许申诉自己终裁), 理由码必备、新证据理由须真带新证据哈希,
推翻终裁须产生新终裁 id 不许原地改口, 维持/驳回不许偷换终裁,
未裁决不许公开宣称, 通过不冒充已点灯/已翻真数/可售.
只校验申诉记录, 永不裁决/点灯/翻真数/发布:
VALID_APPEAL != 申诉成立 != 已点灯, 真数恒 0/31, price 恒 null.
无 APPEAL.json 实件 (现况) -> HOLD_NOT_RECORDED.
入仓注意改名 scripts/junshi_appeal_check.py 防撞名; import 同目录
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
APPELLANTS = {"liudi-seat", "sentinel", "55b-referee"}
GROUNDS = {"new_evidence", "scoring_error", "role_overlap",
           "hash_mismatch", "procedure_breach"}
STATUSES = {"filed", "under_review", "upheld", "overturned",
            "dismissed", "withdrawn"}
TERMINAL = {"upheld", "overturned", "dismissed", "withdrawn"}
DECIDED = {"upheld", "overturned", "dismissed"}
WORDING = {"internal_only", "team_report", "public_claim"}
ID_RE = re.compile(r"^junshi-blind-v2-appeal-[1-9][0-9]*$")
VERDICT_ID_RE = re.compile(r"^junshi-blind-v2-verdict-[1-9][0-9]*$")
TOP_KEYS = {"set_id", "appeal_id", "verdict_id", "verdict_hash",
            "filed_by", "filed_at", "appeal_until", "grounds",
            "grounds_hash", "new_evidence_hashes", "requested_outcome",
            "status", "decided_by", "decided_at", "decision_reason_hash",
            "resulting_verdict_id", "wording_level", "claims",
            "appeal_hash", "true_number", "price", "synthetic",
            "flips_true_number"}
CLAIM_KEYS = {"blind_test_passed", "lit", "true_number_flipped", "sellable"}
parse_ts = bk.parse_ts
canon_hash = bk.canon_hash
scan_cred = bk.scan_cred


def check_appeal(data, as_of=None, max_undecided_days=14, verdict=None):
    errs, pending = [], []
    base = {"true_number": "0/31", "price": None, "flips_true_number": False,
            "lit_cells": 0}
    if not isinstance(data, dict):
        return {"status": "invalid", "errors": ["not_object"], "pending": [],
                **base}
    cred = scan_cred(data)
    if cred:
        errs.append("credential_or_content_fields:" + ",".join(sorted(cred)))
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
    if not ID_RE.match(str(data.get("appeal_id", ""))):
        errs.append("appeal_id_bad")
    if not VERDICT_ID_RE.match(str(data.get("verdict_id", ""))):
        errs.append("verdict_id_bad")
    if not HASH_RE.match(str(data.get("verdict_hash") or "")):
        errs.append("verdict_hash_missing")
    filer = data.get("filed_by")
    if filer not in APPELLANTS:
        errs.append("filed_by_not_appellant")
    now = as_of or datetime.now(timezone.utc)
    filed = parse_ts(data.get("filed_at"))
    window = parse_ts(data.get("appeal_until"))
    decided = parse_ts(data.get("decided_at"))
    if filed is None:
        errs.append("filed_at_bad")
    if window is None:
        errs.append("appeal_until_bad")
    if filed and filed > now + timedelta(minutes=5):
        errs.append("filed_in_future")
    if filed and window and filed > window:
        errs.append("filed_after_appeal_window_closes")
    grounds = data.get("grounds")
    if not isinstance(grounds, list) or not grounds \
            or not all(g in GROUNDS for g in grounds):
        errs.append("grounds_bad_or_empty")
        grounds = []
    elif len(set(grounds)) != len(grounds):
        errs.append("grounds_repeated")
    if not HASH_RE.match(str(data.get("grounds_hash") or "")):
        errs.append("grounds_hash_missing")
    evidence = data.get("new_evidence_hashes")
    if not isinstance(evidence, list) \
            or not all(HASH_RE.match(str(h)) for h in evidence):
        errs.append("new_evidence_hashes_bad")
        evidence = []
    elif len(set(evidence)) != len(evidence):
        errs.append("new_evidence_hash_reused")
    if "new_evidence" in grounds and not evidence:
        errs.append("new_evidence_ground_without_evidence")
    if data.get("grounds_hash") in evidence:
        errs.append("grounds_hash_reused_as_evidence")
    if data.get("verdict_hash") in evidence:
        errs.append("verdict_hash_reused_as_evidence")
    if data.get("requested_outcome") not in ("overturn", "rerun", "void"):
        errs.append("requested_outcome_unknown")
    status = data.get("status")
    if status not in STATUSES:
        errs.append("status_unknown")
    resulting = data.get("resulting_verdict_id")
    if status in DECIDED:
        if data.get("decided_by") != "deeprhys-chair":
            errs.append("decided_by_not_chair")
        if data.get("decided_by") == filer:
            errs.append("self_decision")
        if decided is None:
            errs.append("decided_at_missing")
        elif filed and decided < filed:
            errs.append("decided_before_filed")
        elif decided > now + timedelta(minutes=5):
            errs.append("decided_in_future")
        if not HASH_RE.match(str(data.get("decision_reason_hash") or "")):
            errs.append("decision_reason_hash_missing")
        if data.get("decision_reason_hash") == data.get("grounds_hash"):
            errs.append("decision_reason_same_as_grounds")
    if status == "overturned":
        if not VERDICT_ID_RE.match(str(resulting or "")):
            errs.append("overturned_without_resulting_verdict")
        elif resulting == data.get("verdict_id"):
            errs.append("overturned_same_verdict_id")
    elif resulting is not None:
        errs.append("resulting_verdict_without_overturn")
    if status in ("filed", "under_review"):
        pending.append("appeal_undecided")
        if decided is not None or data.get("decided_by") is not None:
            errs.append("undecided_with_decision_fields")
        if filed and now - filed > timedelta(days=max_undecided_days):
            pending.append("appeal_stale_undecided")
    if status == "withdrawn" and decided is not None:
        errs.append("withdrawn_with_decision_time")
    wording = data.get("wording_level")
    if wording not in WORDING:
        errs.append("wording_level_unknown")
    elif wording == "public_claim" and status not in DECIDED:
        errs.append("public_claim_before_decision")
    claims = data.get("claims")
    if not isinstance(claims, dict) or set(claims) != CLAIM_KEYS \
            or not all(isinstance(claims[k], bool) for k in CLAIM_KEYS):
        errs.append("claims_bad")
    else:
        for k in ("lit", "true_number_flipped", "sellable"):
            if claims[k]:
                errs.append(f"overclaim:{k}")
        if claims["blind_test_passed"] and status != "overturned":
            errs.append("blind_test_passed_claim_without_overturn")
    if verdict is not None:
        import verdict_check as vc
        vr = vc.check_verdict(verdict, as_of=now)
        if vr["status"] == "invalid":
            errs.append("verdict_record_invalid")
        if verdict.get("verdict_id") != data.get("verdict_id"):
            errs.append("verdict_id_drift")
        if verdict.get("verdict_hash") != data.get("verdict_hash"):
            errs.append("verdict_hash_drift")
        if verdict.get("appeal_until") != data.get("appeal_until"):
            errs.append("appeal_window_drift")
        reviewed = parse_ts(verdict.get("reviewed_at"))
        if filed and reviewed and filed < reviewed:
            errs.append("filed_before_verdict_reviewed")
        if filer == verdict.get("adjudicated_by"):
            errs.append("chair_appeals_own_verdict")
    if data.get("appeal_hash") != canon_hash(data, "appeal_hash"):
        errs.append("appeal_hash_mismatch")
    out_status = "invalid" if errs else ("pending" if pending
                                         else "valid_appeal")
    return {"status": out_status, "errors": errs, "pending": pending,
            "appeal_status": status, "grounds": grounds, **base}


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("path", nargs="?", default=str(ROOT / "APPEAL.json"))
    p.add_argument("--verdict", default=None)
    p.add_argument("--max-undecided-days", type=int, default=14)
    a = p.parse_args(argv)
    path = Path(a.path)
    if not path.exists():
        print(json.dumps({"status": "HOLD_NOT_RECORDED", "appeals": 0,
                          "true_number": "0/31", "price": None},
                         ensure_ascii=False))
        return 1
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        verdict = json.loads(Path(a.verdict).read_text(encoding="utf-8")) \
            if a.verdict else None
    except (OSError, ValueError) as exc:
        print(json.dumps({"status": "unreadable", "error": type(exc).__name__},
                         ensure_ascii=False))
        return 2
    r = check_appeal(data, max_undecided_days=a.max_undecided_days,
                     verdict=verdict)
    print(json.dumps(r, ensure_ascii=False))
    return 0 if r["status"] == "valid_appeal" else 1


if __name__ == "__main__":
    sys.exit(main())
