#!/usr/bin/env python3
"""Junshi result check: validate RESULT.json, the result declaration.

军师盲测 v2 结果声明一道闸: score_check 管打分, judge_check 管逐题判定,
lights_check 管点灯验收, current_check 管现况声明; 本件专管 RESULT.json
本身——判定之后对外/对内宣称结果的那句话: verdict 与 counts 派生对版,
措辞等级不越级 (待补/不过不许公开宣称通过), 通过不冒充已点灯/已翻
真数/可售, 下一步与 verdict 咬合, scores/judgement/outputs 三哈希互异
防一份冒充三件. 只校验声明, 永不判定/点灯/翻真数/发布:
VALID_RESULT != 已点灯 != 已翻数, 真数恒 0/31, price 恒 null.
无 RESULT.json 实件 (现况) -> HOLD_NOT_RECORDED.
入仓注意改名 scripts/junshi_result_check.py 防撞名; import 同目录
backup_check/ledger_check, 可选 --judgement 互证 judge_check.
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
VERDICTS = {"过", "不过", "待补"}
WORDING = {"internal_only", "team_report", "public_claim"}
NEXT_STEPS = {"lights_review", "rerun_questions", "complete_missing",
              "void_review"}
VOID_REASONS = {"hash_mismatch", "proxy_unmarked", "role_overlap"}
ID_RE = re.compile(r"^junshi-blind-v2-result-[1-9][0-9]*$")
TOP_KEYS = {"set_id", "result_id", "declared_at", "declared_by", "verdict",
            "verdict_reason_hash", "void_reason", "counts", "total_score",
            "threshold", "per_question_pass", "set_pass_min", "scores_hash",
            "judgement_hash", "outputs_hash", "scored_at", "judged_at",
            "wording_level", "claims", "next_step", "result_hash",
            "true_number", "price", "synthetic", "flips_true_number"}
COUNT_KEYS = {"pass", "fail", "pending", "missing"}
CLAIM_KEYS = {"blind_test_passed", "lit", "true_number_flipped", "sellable"}
parse_ts = bk.parse_ts
canon_hash = bk.canon_hash
scan_cred = bk.scan_cred


def _int(v):
    return isinstance(v, int) and not isinstance(v, bool)


def _num(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool)


def expected_verdict(counts, void_reason=None):
    if void_reason:
        return "不过"
    if counts.get("pending", 0) > 0 or counts.get("missing", 0) > 0:
        return "待补"
    return "过" if counts.get("pass", 0) >= 7 else "不过"


def expected_next(verdict, void_reason=None):
    if void_reason:
        return "void_review"
    return {"过": "lights_review", "不过": "rerun_questions",
            "待补": "complete_missing"}.get(verdict)


def check_result(data, as_of=None, max_age_days=30, judgement=None):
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
    if not ID_RE.match(str(data.get("result_id", ""))):
        errs.append("result_id_bad")
    if data.get("declared_by") != "deeprhys-chair":
        errs.append("declared_by_not_chair")
    now = as_of or datetime.now(timezone.utc)
    declared = parse_ts(data.get("declared_at"))
    scored = parse_ts(data.get("scored_at"))
    judged = parse_ts(data.get("judged_at"))
    for name, val in (("declared_at", declared), ("scored_at", scored),
                      ("judged_at", judged)):
        if val is None:
            errs.append(name + "_bad")
    if declared:
        if declared > now + timedelta(minutes=5):
            errs.append("declared_in_future")
        elif now - declared > timedelta(days=max_age_days):
            pending.append("stale_result_declaration")
    if scored and judged and judged < scored:
        errs.append("judged_before_scored")
    if judged and declared and declared < judged:
        errs.append("declared_before_judged")
    if data.get("per_question_pass") != 70:
        errs.append("per_question_pass_not_sealed_70")
    if data.get("set_pass_min") != 7:
        errs.append("set_pass_min_not_sealed_7")
    threshold = data.get("threshold")
    if not _num(threshold) or not 0 <= threshold <= 100:
        errs.append("threshold_bad")
        threshold = None
    total = data.get("total_score")
    if total is not None and (not _num(total) or not 0 <= total <= 100):
        errs.append("total_score_bad")
        total = None
    counts = data.get("counts")
    if not isinstance(counts, dict) or set(counts) != COUNT_KEYS \
            or not all(_int(counts[k]) and 0 <= counts[k] <= 10
                       for k in COUNT_KEYS):
        errs.append("counts_bad")
        counts = {k: 0 for k in COUNT_KEYS}
    elif sum(counts.values()) != 10:
        errs.append("counts_not_10_questions")
    void = data.get("void_reason")
    if void is not None and void not in VOID_REASONS:
        errs.append("void_reason_unknown")
        void = None
    verdict = data.get("verdict")
    if verdict not in VERDICTS:
        errs.append("verdict_unknown")
    else:
        want = expected_verdict(counts, void)
        if verdict != want:
            errs.append(f"verdict_mismatch:declared={verdict}:derived={want}")
        if data.get("next_step") != expected_next(verdict, void):
            errs.append("next_step_mismatch:" + str(data.get("next_step")))
    if data.get("next_step") not in NEXT_STEPS:
        errs.append("next_step_unknown")
    reason = data.get("verdict_reason_hash")
    if verdict in ("不过", "待补"):
        if not HASH_RE.match(str(reason or "")):
            errs.append("verdict_reason_hash_missing")
    elif reason is not None and not HASH_RE.match(str(reason)):
        errs.append("verdict_reason_hash_bad")
    if verdict == "过" and total is None:
        errs.append("pass_without_total_score")
    if verdict == "过" and threshold is not None and total is not None \
            and total < threshold:
        errs.append("pass_total_below_threshold")
    hashes = {}
    for name in ("scores_hash", "judgement_hash", "outputs_hash"):
        h = str(data.get(name, ""))
        if not HASH_RE.match(h):
            errs.append(name + "_bad")
        hashes[name] = h
    if len(set(hashes.values())) != 3:
        errs.append("artifact_hash_reused")
    wording = data.get("wording_level")
    if wording not in WORDING:
        errs.append("wording_level_unknown")
    elif wording == "public_claim" and verdict != "过":
        errs.append("public_claim_without_pass")
    elif wording == "public_claim" and void:
        errs.append("public_claim_voided")
    elif wording == "team_report" and void:
        pending.append("voided_result_team_report_only_after_review")
    claims = data.get("claims")
    if not isinstance(claims, dict) or set(claims) != CLAIM_KEYS \
            or not all(isinstance(claims[k], bool) for k in CLAIM_KEYS):
        errs.append("claims_bad")
        claims = {}
    else:
        if claims["blind_test_passed"] is not (verdict == "过" and not void):
            errs.append("blind_test_passed_claim_mismatch")
        for k in ("lit", "true_number_flipped", "sellable"):
            if claims[k]:
                errs.append(f"overclaim:{k}")
    if judgement is not None:
        import judge_check as jc
        jr = jc.validate(judgement)
        if jr["status"] != "VALID":
            errs.append("judgement_registry_invalid")
        if judgement.get("verdict") != verdict:
            errs.append("verdict_drift_from_judgement")
        jc_counts = judgement.get("counts") or {}
        for k in ("pass", "fail"):
            if jc_counts.get(k) != counts.get(k):
                errs.append(f"counts_drift_from_judgement:{k}")
        # judge 的 pending 含缺题, 本件拆 pending/missing 两数对平
        if jc_counts.get("pending") != counts["pending"] + counts["missing"]:
            errs.append("counts_drift_from_judgement:pending")
        if judgement.get("void_reason") != void:
            errs.append("void_reason_drift_from_judgement")
        if canon_hash(judgement, "judgement_hash") != hashes["judgement_hash"] \
                and judgement.get("judgement_hash") != hashes["judgement_hash"]:
            errs.append("judgement_hash_drift")
    if data.get("result_hash") != canon_hash(data, "result_hash"):
        errs.append("result_hash_mismatch")
    status = "invalid" if errs else ("pending" if pending else "valid_result")
    return {"status": status, "errors": errs, "pending": pending,
            "verdict": verdict, "counts": counts, "wording_level": wording,
            "next_step": data.get("next_step"), **base}


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("path", nargs="?", default=str(ROOT / "RESULT.json"))
    p.add_argument("--judgement", default=None)
    p.add_argument("--max-age-days", type=int, default=30)
    a = p.parse_args(argv)
    path = Path(a.path)
    if not path.exists():
        print(json.dumps({"status": "HOLD_NOT_RECORDED", "results": 0,
                          "true_number": "0/31", "price": None},
                         ensure_ascii=False))
        return 1
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        judgement = json.loads(Path(a.judgement).read_text(encoding="utf-8")) \
            if a.judgement else None
    except (OSError, ValueError) as exc:
        print(json.dumps({"status": "unreadable", "error": type(exc).__name__},
                         ensure_ascii=False))
        return 2
    r = check_result(data, max_age_days=a.max_age_days, judgement=judgement)
    print(json.dumps(r, ensure_ascii=False))
    return 0 if r["status"] == "valid_result" else 1


if __name__ == "__main__":
    sys.exit(main())
