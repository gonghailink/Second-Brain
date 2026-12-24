#!/usr/bin/env python3
"""Junshi blind runner: gate-checked answer collection. Local only.

Refuses to run while signing gates are missing, questions are unissued,
or prompts leak rubric material. Collects answers only; never scores,
never lights the true number (stays 0/31), price stays null.
"""
import argparse, json, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
LAYERS = {"Q1":"personal","Q2":"personal","Q3":"personal","Q4":"private_company",
          "Q5":"private_company","Q6":"private_company","Q7":"listed_company",
          "Q8":"listed_company","Q9":"nation","Q10":"nation"}
LEAK_KEYS = {"rubric","criteria","dimension","dimensions","weight","weights","score","scoring"}

def signing_missing(roles):
    missing = []
    cand = (roles.get("roles") or {}).get("candidate") or {}
    if not cand.get("registered_at"): missing.append("G1 candidate.registered_at")
    if cand.get("isolation_attested") is not True: missing.append("G2 candidate.isolation_attested")
    oc = roles.get("overlap_check") or {}
    if oc.get("pairwise_distinct") is not True: missing.append("G3 overlap_check.pairwise_distinct")
    if oc.get("checked_by") != "sentinel" or not oc.get("checked_at"): missing.append("G4 overlap_check")
    ca = roles.get("chair_approval") or {}
    if ca.get("approved_by") != "deeprhys-chair" or not ca.get("approved_at"): missing.append("G5 chair_approval")
    return missing

def validate_questions(data):
    errors = []
    if data.get("set_id") != "junshi-blind-v2": errors.append("set_id mismatch")
    qs = data.get("questions") or []
    ids = [q.get("id") for q in qs]
    if ids != list(LAYERS): errors.append(f"question ids must be Q1..Q10 in order, got {ids}")
    for q in qs:
        qid = q.get("id")
        if q.get("layer") != LAYERS.get(qid): errors.append(f"{qid} layer mismatch")
        if not isinstance(q.get("prompt"), str) or not q["prompt"].strip():
            errors.append(f"{qid} prompt empty (not issued)")
        if q.get("synthetic") is not True: errors.append(f"{qid} synthetic must be true")
        leaked = LEAK_KEYS & set(q.keys())
        if leaked: errors.append(f"{qid} leaks rubric keys {sorted(leaked)}")
    return errors

def run(roles, questions, answer_fn):
    """answer_fn(question_dict) -> str. Returns report; HOLD collects nothing."""
    missing = signing_missing(roles)
    if missing:
        return {"status":"HOLD_SIGNING_GATES","missing_gates":missing,"answers":[],
                "true_number":"0/31","price":None}
    errors = validate_questions(questions)
    if errors:
        return {"status":"HOLD_QUESTIONS","errors":errors,"answers":[],
                "true_number":"0/31","price":None}
    answers = []
    for q in questions["questions"]:
        text = answer_fn(q)
        if not isinstance(text, str) or not text.strip():
            return {"status":"HOLD_EMPTY_ANSWER","at":q["id"],"answers":answers,
                    "true_number":"0/31","price":None}
        answers.append({"id":q["id"],"layer":q["layer"],"answer":text})
    return {"status":"COLLECTED_NOT_SCORED","answers":answers,"count":len(answers),
            "true_number":"0/31","price":None}

def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("--roles", default=str(ROOT/"ROLES.draft.json"))
    p.add_argument("--questions", default=str(ROOT/"questions.template.json"))
    p.add_argument("--answers", help="JSON file {Q1: text, ...}; omit for dry-run HOLD check")
    p.add_argument("--json", action="store_true")
    a = p.parse_args(argv)
    try:
        roles = json.loads(Path(a.roles).read_text())
        questions = json.loads(Path(a.questions).read_text())
        supplied = json.loads(Path(a.answers).read_text()) if a.answers else {}
    except Exception as e:
        print(f"READ_ERROR {e}"); return 2
    report = run(roles, questions, lambda q: supplied.get(q["id"], ""))
    if a.json: print(json.dumps(report, ensure_ascii=False, indent=1))
    else: print(f"{report['status']} answers={len(report['answers'])} true={report['true_number']}")
    return 0 if report["status"] == "COLLECTED_NOT_SCORED" else 1

if __name__ == "__main__":
    sys.exit(main())
