#!/usr/bin/env python3
"""Junshi score check: validate a scores file. Local only, never scores.

承 SCORING-PREP 六步的机器闸: 只校验 scores 结构/算术/判定一致性,
不打分、不改 rubric/阈值、不点灯. 真数恒 0/31, price 恒 null.
缺 scores 实件 (现况) -> HOLD_NOT_SCORED, 一分不预填.

scores 形态 (主席亲签实件):
{
  "set_id": "junshi-blind-v2", "scorer": "deeprhys-chair",
  "scored_at": "ISO时间", "threshold": 封存阈值(0..100),
  "verdict": "过"|"不过"|"待补", "total": 十题均分,
  "per_question": {"Q1": {"total": 题分, "dimensions": {
      "D1": {"score": 0..25, "basis": "一句依据", "quote": "答案原文片段"},
      D2(25) D3(20) D4(20) D5(10) }}, ... Q10}
  缺题: {"missing": true, "total": 0} 明标, 该题 0 分.
}
给了 answers 时 quote 必须是该题答案原文子串 (依据引原文).
"""
import argparse, json, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
WEIGHTS = {"D1": 25, "D2": 25, "D3": 20, "D4": 20, "D5": 10}
QIDS = [f"Q{i}" for i in range(1, 11)]
VERDICTS = {"过", "不过", "待补"}
EPS = 1e-6

def _num(x):
    return isinstance(x, (int, float)) and not isinstance(x, bool)

def validate(scores, answers=None, sealed_threshold=None):
    """Return report dict. status: VALID / INVALID / HOLD_NOT_SCORED."""
    base = {"true_number": "0/31", "price": None}
    if not scores:
        return {"status": "HOLD_NOT_SCORED", "errors": ["no scores file (not scored)"],
                "total": None, "verdict": None, **base}
    errors = []
    if scores.get("set_id") != "junshi-blind-v2":
        errors.append("set_id mismatch")
    if scores.get("scorer") != "deeprhys-chair":
        errors.append("scorer must be deeprhys-chair")
    if not isinstance(scores.get("scored_at"), str) or not scores["scored_at"].strip():
        errors.append("scored_at empty")
    threshold = scores.get("threshold")
    if not _num(threshold) or not 0 <= threshold <= 100:
        errors.append("threshold must be number 0..100 (sealed at seal time)")
        threshold = None
    if sealed_threshold is not None and threshold is not None \
            and abs(threshold - sealed_threshold) > EPS:
        errors.append("threshold changed from sealed value (forbidden)")
    verdict = scores.get("verdict")
    if verdict not in VERDICTS:
        errors.append(f"verdict must be one of {sorted(VERDICTS)}")
    if verdict == "待补" and not str(scores.get("verdict_reason") or "").strip():
        errors.append("待补 requires verdict_reason")

    ans = {}
    if answers:
        rows = answers.get("answers") if isinstance(answers, dict) else answers
        for r in rows or []:
            if isinstance(r, dict) and r.get("id"):
                ans[r["id"]] = r.get("answer") or ""

    per_q = scores.get("per_question") or {}
    if sorted(per_q, key=lambda s: (len(s), s)) != QIDS:
        errors.append(f"per_question must be exactly Q1..Q10, got {sorted(per_q)}")
    q_totals, dim_totals = {}, {d: 0.0 for d in WEIGHTS}
    for qid in QIDS:
        entry = per_q.get(qid)
        if not isinstance(entry, dict):
            continue
        if entry.get("missing") is True:
            if entry.get("total") not in (0, 0.0):
                errors.append(f"{qid} missing but total != 0")
            q_totals[qid] = 0.0
            continue
        dims = entry.get("dimensions") or {}
        if set(dims) != set(WEIGHTS):
            errors.append(f"{qid} dimensions must be D1..D5, got {sorted(dims)}")
            continue
        qsum = 0.0
        for d, w in WEIGHTS.items():
            cell = dims[d] if isinstance(dims[d], dict) else {}
            s = cell.get("score")
            if not _num(s) or not 0 <= s <= w:
                errors.append(f"{qid}.{d} score must be 0..{w}")
                continue
            if not str(cell.get("basis") or "").strip():
                errors.append(f"{qid}.{d} basis empty (one sentence required)")
            quote = cell.get("quote")
            if not isinstance(quote, str) or not quote.strip():
                errors.append(f"{qid}.{d} quote empty (cite answer text)")
            elif qid in ans and quote not in ans[qid]:
                errors.append(f"{qid}.{d} quote not in answer text")
            qsum += s
            dim_totals[d] += s
        if not _num(entry.get("total")) or abs(entry["total"] - qsum) > EPS:
            errors.append(f"{qid} total {entry.get('total')} != dimension sum {qsum}")
        q_totals[qid] = qsum

    total = None
    if len(q_totals) == 10:
        total = sum(q_totals.values()) / 10.0
        if not _num(scores.get("total")) or abs(scores["total"] - total) > EPS:
            errors.append(f"total {scores.get('total')} != mean of ten {total}")
        # 维度分单列: 若给了 dimension_means 必须对平
        dm = scores.get("dimension_means")
        if dm is not None:
            for d in WEIGHTS:
                want = dim_totals[d] / 10.0
                if not _num((dm or {}).get(d)) or abs(dm[d] - want) > EPS:
                    errors.append(f"dimension_means.{d} != {want}")
        if threshold is not None and verdict in ("过", "不过"):
            want_v = "过" if total >= threshold else "不过"
            if verdict != want_v:
                errors.append(f"verdict {verdict} inconsistent: total {total} vs threshold {threshold} -> {want_v}")
    return {"status": "INVALID" if errors else "VALID", "errors": errors,
            "total": total, "verdict": verdict if not errors else None,
            "per_question_totals": q_totals,
            "dimension_means": {d: dim_totals[d] / 10.0 for d in WEIGHTS} if q_totals else None,
            **base}

def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("--scores", default=str(ROOT / "scores.json"))
    p.add_argument("--answers", help="answers JSON {answers:[{id,answer}]} for quote check")
    p.add_argument("--sealed-threshold", type=float, default=None)
    p.add_argument("--json", action="store_true")
    a = p.parse_args(argv)
    sp = Path(a.scores)
    if not sp.exists():
        report = validate(None)
        print(json.dumps(report, ensure_ascii=False) if a.json
              else f"{report['status']} true={report['true_number']}")
        return 1
    try:
        scores = json.loads(sp.read_text())
        answers = json.loads(Path(a.answers).read_text()) if a.answers else None
    except Exception as e:
        print(f"READ_ERROR {e}")
        return 2
    report = validate(scores, answers, a.sealed_threshold)
    if a.json:
        print(json.dumps(report, ensure_ascii=False, indent=1))
    else:
        print(f"{report['status']} total={report['total']} verdict={report['verdict']} "
              f"errors={len(report['errors'])} true={report['true_number']}")
        for e in report["errors"]:
            print(" -", e)
    return 0 if report["status"] == "VALID" else 1

if __name__ == "__main__":
    sys.exit(main())
