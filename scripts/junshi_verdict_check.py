#!/usr/bin/env python3
"""Junshi verdict check: validate VERDICT.json, the final adjudication record.

军师盲测 v2 终裁一道闸: judge_check 管逐题判定, score_check 管打分,
result_check 管结果宣称句, lights_check 管点灯验收; 本件专管
VERDICT.json 本身——主席终裁那件记录: verdict 必须由 counts/void 派生
对版不许自报, 终裁与复核异席, 异议必须登记哈希不许藏, 置信严格
(0,1) 绝对确信拒绝, 证伪条件必备, 申诉窗未过不许生效宣称,
supersedes 链防改口, 措辞不越级, 通过不冒充已点灯/已翻真数/可售.
只校验终裁记录, 永不判定/点灯/翻真数/发布:
VALID_VERDICT != 已点灯 != 已翻数, 真数恒 0/31, price 恒 null.
无 VERDICT.json 实件 (现况) -> HOLD_NOT_RECORDED.
入仓注意改名 scripts/junshi_verdict_check.py 防撞名; import 同目录
backup_check/ledger_check, 可选 --result 互证 result_check.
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
VOID_REASONS = {"hash_mismatch", "proxy_unmarked", "role_overlap"}
REVIEWERS = {"sentinel", "liudi-seat", "55b-referee"}
ID_RE = re.compile(r"^junshi-blind-v2-verdict-[1-9][0-9]*$")
TOP_KEYS = {"set_id", "verdict_id", "verdict", "counts", "void_reason",
            "adjudicated_by", "adjudicated_at", "reviewed_by", "reviewed_at",
            "dissent_hash", "confidence", "falsification_hash",
            "reason_hash", "evidence_hashes", "appeal_until",
            "effective_at", "supersedes", "wording_level", "claims",
            "verdict_hash", "true_number", "price", "synthetic",
            "flips_true_number"}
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


def check_verdict(data, as_of=None, max_age_days=30, result=None):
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
    if not ID_RE.match(str(data.get("verdict_id", ""))):
        errs.append("verdict_id_bad")
    if data.get("adjudicated_by") != "deeprhys-chair":
        errs.append("adjudicated_by_not_chair")
    reviewer = data.get("reviewed_by")
    if reviewer not in REVIEWERS:
        errs.append("reviewed_by_not_independent_reviewer")
    if reviewer == data.get("adjudicated_by"):
        errs.append("self_review")
    now = as_of or datetime.now(timezone.utc)
    adjudicated = parse_ts(data.get("adjudicated_at"))
    reviewed = parse_ts(data.get("reviewed_at"))
    appeal = parse_ts(data.get("appeal_until"))
    effective = parse_ts(data.get("effective_at"))
    for name, val in (("adjudicated_at", adjudicated),
                      ("reviewed_at", reviewed),
                      ("appeal_until", appeal)):
        if val is None:
            errs.append(name + "_bad")
    if adjudicated and adjudicated > now + timedelta(minutes=5):
        errs.append("adjudicated_in_future")
    if adjudicated and reviewed and reviewed < adjudicated:
        errs.append("reviewed_before_adjudicated")
    if reviewed and appeal and appeal < reviewed:
        errs.append("appeal_window_closes_before_review")
    if appeal and appeal - (reviewed or appeal) > timedelta(days=30):
        errs.append("appeal_window_too_long")
    if effective is not None:
        if appeal and effective < appeal:
            errs.append("effective_before_appeal_window_closes")
        if effective > now + timedelta(minutes=5):
            pending.append("verdict_not_yet_effective")
    elif appeal and now < appeal:
        pending.append("appeal_window_open")
    if adjudicated and now - adjudicated > timedelta(days=max_age_days) \
            and effective is None:
        pending.append("stale_verdict_not_effective")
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
    elif verdict != expected_verdict(counts, void):
        errs.append("verdict_mismatch:declared=%s:derived=%s"
                    % (verdict, expected_verdict(counts, void)))
    conf = data.get("confidence")
    if not _num(conf) or not 0 < conf < 1:
        errs.append("confidence_not_strictly_between_0_1")
    elif verdict == "待补" and conf > 0.8:
        errs.append("pending_verdict_overconfident")
    for name in ("reason_hash", "falsification_hash"):
        if not HASH_RE.match(str(data.get(name) or "")):
            errs.append(name + "_missing")
    dissent = data.get("dissent_hash")
    if dissent is not None and not HASH_RE.match(str(dissent)):
        errs.append("dissent_hash_bad")
    if dissent is not None and dissent == data.get("reason_hash"):
        errs.append("dissent_same_as_reason")
    evidence = data.get("evidence_hashes")
    if not isinstance(evidence, list) or len(evidence) < 2 \
            or not all(HASH_RE.match(str(h)) for h in evidence):
        errs.append("evidence_hashes_bad_or_too_few")
        evidence = []
    elif len(set(evidence)) != len(evidence):
        errs.append("evidence_hash_reused")
    sup = data.get("supersedes")
    if sup is not None and not ID_RE.match(str(sup)):
        errs.append("supersedes_bad")
    if sup is not None and sup == data.get("verdict_id"):
        errs.append("supersedes_self")
    wording = data.get("wording_level")
    if wording not in WORDING:
        errs.append("wording_level_unknown")
    elif wording == "public_claim" and verdict != "过":
        errs.append("public_claim_without_pass")
    elif wording == "public_claim" and void:
        errs.append("public_claim_voided")
    elif wording == "public_claim" and effective is None:
        errs.append("public_claim_before_effective")
    claims = data.get("claims")
    if not isinstance(claims, dict) or set(claims) != CLAIM_KEYS \
            or not all(isinstance(claims[k], bool) for k in CLAIM_KEYS):
        errs.append("claims_bad")
    else:
        if claims["blind_test_passed"] is not (verdict == "过" and not void):
            errs.append("blind_test_passed_claim_mismatch")
        for k in ("lit", "true_number_flipped", "sellable"):
            if claims[k]:
                errs.append(f"overclaim:{k}")
    if result is not None:
        import result_check as rc
        rr = rc.check_result(result, as_of=now)
        if rr["status"] == "invalid":
            errs.append("result_declaration_invalid")
        if result.get("verdict") != verdict:
            errs.append("verdict_drift_from_result")
        if result.get("counts") != counts:
            errs.append("counts_drift_from_result")
        if result.get("void_reason") != void:
            errs.append("void_reason_drift_from_result")
    if data.get("verdict_hash") != canon_hash(data, "verdict_hash"):
        errs.append("verdict_hash_mismatch")
    status = "invalid" if errs else ("pending" if pending else "valid_verdict")
    return {"status": status, "errors": errs, "pending": pending,
            "verdict": verdict, "counts": counts, "wording_level": wording,
            **base}


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("path", nargs="?", default=str(ROOT / "VERDICT.json"))
    p.add_argument("--result", default=None)
    p.add_argument("--max-age-days", type=int, default=30)
    a = p.parse_args(argv)
    path = Path(a.path)
    if not path.exists():
        print(json.dumps({"status": "HOLD_NOT_RECORDED", "verdicts": 0,
                          "true_number": "0/31", "price": None},
                         ensure_ascii=False))
        return 1
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        result = json.loads(Path(a.result).read_text(encoding="utf-8")) \
            if a.result else None
    except (OSError, ValueError) as exc:
        print(json.dumps({"status": "unreadable", "error": type(exc).__name__},
                         ensure_ascii=False))
        return 2
    r = check_verdict(data, max_age_days=a.max_age_days, result=result)
    print(json.dumps(r, ensure_ascii=False))
    return 0 if r["status"] == "valid_verdict" else 1


if __name__ == "__main__":
    sys.exit(main())
