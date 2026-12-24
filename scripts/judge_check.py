#!/usr/bin/env python3
"""Junshi judge check: validate a judgement file. Local only, never judges.

承 JUDGEMENT-PREP 五步的机器闸: 只校验 judgement 与 scores 对平,
不判定、不改阈值、不点灯. 真数恒 0/31, price 恒 null.
缺 judgement 实件 (现况) -> HOLD_NOT_JUDGED, 一格不预填.

判定口径 (封存时定死): 单题 >=70 过线; 整集 >=7/10 过线且无缺题 = 过;
缺题 -> 待补 (不许按已答比例折算); 作废条件 (哈希不符/代答未明标/
三方重叠) -> 不过并登记原因; <7 过 -> 不过. 判定过 != 点灯.

judgement 形态 (主席亲签实件):
{
  "set_id": "junshi-blind-v2", "judge": "deeprhys-chair",
  "judged_at": "ISO时间", "scores_hash": "64位小写sha256",
  "per_question_pass": 70, "set_pass_min": 7,
  "per_question": {"Q1": {"total": 题分, "result": "过"|"不过"|"待补"}, ... Q10},
  "counts": {"pass": n, "fail": n, "pending": n},
  "verdict": "过"|"不过"|"待补", "verdict_reason": "待补/作废必填",
  "void_reason": null | "hash_mismatch"|"proxy_unmarked"|"role_overlap",
  "lights": false
}
给了 scores 时逐题 total/missing 必须与 scores 对平.
"""
import argparse, hashlib, json, re, sys
from datetime import datetime
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
QIDS = [f"Q{i}" for i in range(1, 11)]
VERDICTS = {"过", "不过", "待补"}
VOID_REASONS = {"hash_mismatch", "proxy_unmarked", "role_overlap"}
SEALED_PER_Q = 70
SEALED_SET_MIN = 7
EPS = 1e-6
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
CRED_KEYS = {"api_key","apikey","token","secret","password","credential","credentials","private_key","access_token","refresh_token","authorization","cookie","session"}

def _cred_keys(obj, path=""):
    found=[]
    if isinstance(obj, dict):
        for k,v in obj.items():
            kp=f"{path}.{k}" if path else str(k)
            if str(k).lower() in CRED_KEYS: found.append(kp)
            found += _cred_keys(v, kp)
    elif isinstance(obj, list):
        for i,v in enumerate(obj): found += _cred_keys(v, f"{path}[{i}]")
    return found

def _dt(x):
    if not isinstance(x,str) or not x.strip(): return None
    try: d=datetime.fromisoformat(x.strip().replace("Z","+00:00"))
    except ValueError: return None
    return d if d.tzinfo is not None else None

def _num(x):
    return isinstance(x, (int, float)) and not isinstance(x, bool)

def expected_verdict(counts, void_reason=None):
    if void_reason:
        return "不过"
    if counts["pending"] > 0:
        return "待补"
    return "过" if counts["pass"] >= SEALED_SET_MIN else "不过"

def validate(judgement, scores=None, scores_sha256=None):
    """Return report dict. status: VALID / INVALID / HOLD_NOT_JUDGED."""
    base = {"true_number": "0/31", "price": None, "lights": False}
    if not judgement:
        return {"status": "HOLD_NOT_JUDGED",
                "errors": ["no judgement file (not judged)"],
                "verdict": None, "counts": None, **base}
    errors = []
    for kp in _cred_keys(judgement):
        errors.append(f"credential field forbidden: {kp}")
    if "price" in judgement and judgement.get("price") is not None:
        errors.append("price must be null")
    if "true_number" in judgement and judgement.get("true_number") != "0/31":
        errors.append("true_number claim drift (judgement does not flip 0/31)")
    if judgement.get("_template") is True or judgement.get("template") is True:
        errors.append("template must not masquerade as judgement")
    if judgement.get("set_id") != "junshi-blind-v2":
        errors.append("set_id mismatch")
    if judgement.get("judge") != "deeprhys-chair":
        errors.append("judge must be deeprhys-chair")
    judged_dt = _dt(judgement.get("judged_at"))
    if judged_dt is None:
        errors.append("judged_at must be ISO with timezone")
    if scores_sha256 is not None and judgement.get("scores_hash") != scores_sha256:
        errors.append("scores_hash != scores file sha256 (drift, stop)")
    if scores:
        scored_dt = _dt(scores.get("scored_at"))
        if scores.get("scored_at") is not None and scored_dt is None:
            errors.append("scores.scored_at must be ISO with timezone")
        if judged_dt is not None and scored_dt is not None:
            if judged_dt < scored_dt:
                errors.append("judged_at before scored_at")
            elif judged_dt == scored_dt:
                errors.append("judged_at == scored_at (scoring and judgement must not merge)")
    if not HASH_RE.match(str(judgement.get("scores_hash") or "")):
        errors.append("scores_hash must be 64-char lowercase sha256")
    if judgement.get("per_question_pass") != SEALED_PER_Q:
        errors.append(f"per_question_pass must be sealed {SEALED_PER_Q} (no threshold change)")
    if judgement.get("set_pass_min") != SEALED_SET_MIN:
        errors.append(f"set_pass_min must be sealed {SEALED_SET_MIN} (no threshold change)")
    if judgement.get("lights") is not False:
        errors.append("lights must be false (judgement pass != lighting)")
    void_reason = judgement.get("void_reason")
    if void_reason is not None and void_reason not in VOID_REASONS:
        errors.append(f"void_reason must be null or one of {sorted(VOID_REASONS)}")
        void_reason = None
    verdict = judgement.get("verdict")
    if verdict not in VERDICTS:
        errors.append(f"verdict must be one of {sorted(VERDICTS)}")
    if (verdict == "待补" or void_reason) \
            and not str(judgement.get("verdict_reason") or "").strip():
        errors.append("待补/void requires verdict_reason")

    score_totals, score_missing = {}, set()
    if scores:
        for qid, entry in (scores.get("per_question") or {}).items():
            if isinstance(entry, dict):
                if entry.get("missing") is True:
                    score_missing.add(qid)
                if _num(entry.get("total")):
                    score_totals[qid] = entry["total"]

    per_q = judgement.get("per_question") or {}
    if sorted(per_q, key=lambda s: (len(s), s)) != QIDS:
        errors.append(f"per_question must be exactly Q1..Q10, got {sorted(per_q)}")
    counts = {"pass": 0, "fail": 0, "pending": 0}
    for qid in QIDS:
        entry = per_q.get(qid)
        if not isinstance(entry, dict):
            continue
        total, result = entry.get("total"), entry.get("result")
        missing = entry.get("missing") is True or qid in score_missing
        if result not in VERDICTS:
            errors.append(f"{qid} result must be one of {sorted(VERDICTS)}")
            continue
        if missing:
            want = "待补"
            if _num(total) and abs(total) > EPS:
                errors.append(f"{qid} missing but total != 0")
        elif not _num(total) or not 0 <= total <= 100:
            errors.append(f"{qid} total must be number 0..100")
            continue
        else:
            want = "过" if total >= SEALED_PER_Q else "不过"
        if result != want:
            errors.append(f"{qid} result {result} != {want} (total {total}, pass>={SEALED_PER_Q})")
        if qid in score_totals and _num(total) \
                and abs(total - score_totals[qid]) > EPS:
            errors.append(f"{qid} total {total} != scores total {score_totals[qid]}")
        counts[{"过": "pass", "不过": "fail", "待补": "pending"}[result]] += 1

    if sum(counts.values()) == 10:
        claimed = judgement.get("counts") or {}
        for k in counts:
            if claimed.get(k) != counts[k]:
                errors.append(f"counts.{k} {claimed.get(k)} != recomputed {counts[k]}")
        if verdict in VERDICTS:
            want_v = expected_verdict(counts, void_reason)
            if verdict != want_v:
                errors.append(
                    f"verdict {verdict} inconsistent: counts {counts} "
                    f"void={void_reason} -> {want_v} "
                    f"(mean must not mask pass-count shortfall)")
    return {"status": "INVALID" if errors else "VALID", "errors": errors,
            "verdict": verdict if not errors else None,
            "counts": counts if sum(counts.values()) == 10 else None, **base}

def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("--judgement", default=str(ROOT / "judgement.json"))
    p.add_argument("--scores", help="scores JSON for per-question cross-check")
    p.add_argument("--json", action="store_true")
    a = p.parse_args(argv)
    jp = Path(a.judgement)
    if not jp.exists():
        report = validate(None)
        print(json.dumps(report, ensure_ascii=False) if a.json
              else f"{report['status']} true={report['true_number']}")
        return 1
    try:
        judgement = json.loads(jp.read_text())
        scores = scores_hash = None
        if a.scores:
            raw = Path(a.scores).read_bytes()
            scores = json.loads(raw)
            scores_hash = hashlib.sha256(raw).hexdigest()
    except Exception as e:
        print(f"READ_ERROR {e}")
        return 2
    report = validate(judgement, scores, scores_hash)
    if a.json:
        print(json.dumps(report, ensure_ascii=False, indent=1))
    else:
        print(f"{report['status']} verdict={report['verdict']} "
              f"counts={report['counts']} errors={len(report['errors'])} "
              f"true={report['true_number']}")
        for e in report["errors"]:
            print(" -", e)
    return 0 if report["status"] == "VALID" else 1

if __name__ == "__main__":
    sys.exit(main())
