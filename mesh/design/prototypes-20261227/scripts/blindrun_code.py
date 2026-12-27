#!/usr/bin/env python3
"""盲测实跑代码 (local preparation, not deployed, sellable=0).

Blind-run harness: questions sealed by hash before run, candidate sees
questions only (answer key never in candidate payload), denominator
frozen, missing = miss,异席 judge, no peeking / no rerun tuning.
"""
import hashlib, json, unicodedata

def _h(x): return hashlib.sha256(json.dumps(x, ensure_ascii=False, sort_keys=True).encode()).hexdigest()
def _norm(s):
    s = unicodedata.normalize("NFKC", str(s)).lower()
    return "".join(c for c in s if c.isalnum())

class BlindRun:
    def __init__(self, questions, answers, *, author, config=None):
        cfg = config or {}
        self.pass_line = cfg.get("pass_line", 0.80)
        self.min_q = cfg.get("min_questions", 30)
        self.author = author
        self.questions = list(questions); self.answers = dict(answers)
        self.q_hash = _h(self.questions); self.a_hash = _h(self.answers)
        self.ran = False; self.candidate_payload = None
    def seal(self):
        f = []
        if len(self.questions) < self.min_q: f.append("too_few_questions")
        ids = [q.get("id") for q in self.questions]
        if len(set(ids)) != len(ids) or None in ids: f.append("dup_or_missing_id")
        if set(ids) != set(self.answers): f.append("answer_mismatch")
        if any(not str(v).strip() for v in self.answers.values()): f.append("empty_answer")
        return {"sealed": not f, "findings": f, "q_hash": self.q_hash, "a_hash": self.a_hash,
                "denominator": len(self.questions)}
    def payload_for_candidate(self):
        # blindness: strip any answer-like fields, never leak key
        out = []
        for q in self.questions:
            out.append({"id": q["id"], "question": q.get("question", "")})
        self.candidate_payload = out
        blob = json.dumps(out, ensure_ascii=False)
        leaked = [i for i, a in self.answers.items() if _norm(a) and _norm(a) in _norm(blob)]
        return {"payload": out, "leaked_answer_ids": leaked, "blind": not leaked}
    def run(self, candidate_answers, *, judge, params_hash, frozen_params_hash):
        if self.ran: return {"ok": False, "reason": "rerun_forbidden_no_tuning"}
        if judge == self.author: return {"ok": False, "reason": "same_seat_judge"}
        if params_hash != frozen_params_hash: return {"ok": False, "reason": "params_not_frozen"}
        s = self.seal()
        if not s["sealed"]: return {"ok": False, "reason": "not_sealed", "findings": s["findings"]}
        p = self.payload_for_candidate()
        if not p["blind"]: return {"ok": False, "reason": "answer_leak_in_payload"}
        self.ran = True
        cand = dict(candidate_answers or {})
        per = []
        for q in self.questions:
            i = q["id"]; got = cand.get(i, "")
            hit = bool(_norm(got)) and (_norm(got) == _norm(self.answers[i]) or _norm(self.answers[i]) in _norm(got))
            per.append({"id": i, "hit": hit, "missing": i not in cand})
        hits = sum(1 for x in per if x["hit"]); den = len(self.questions)
        score = hits / den if den else 0
        return {"ok": True, "hits": hits, "denominator": den, "score": round(score, 4),
                "pass": score >= self.pass_line, "per_question": per,
                "sellable": 0, "charging": False, "true_number_flipped": False}

def _fixture(n=32):
    qs = [{"id": f"q{i}", "question": f"问题{i}的答案是什么", "answer": f"秘密{i}"} for i in range(n)]
    ans = {f"q{i}": f"秘密{i}" for i in range(n)}
    return qs, ans

def evolve():
    attacks = []
    qs, ans = _fixture()
    # leak: answer embedded in question text
    qs2 = [dict(q) for q in qs]; qs2[0]["question"] += ans["q0"]
    attacks.append(BlindRun(qs2, ans, author="a").payload_for_candidate()["blind"] is False)
    r = BlindRun(qs, ans, author="a")
    attacks.append(r.run(ans, judge="a", params_hash="p", frozen_params_hash="p")["ok"] is False)
    r = BlindRun(qs, ans, author="a")
    attacks.append(r.run(ans, judge="b", params_hash="x", frozen_params_hash="p")["ok"] is False)
    r = BlindRun(qs[:10], {k: ans[k] for k in list(ans)[:10]}, author="a")
    attacks.append(r.seal()["sealed"] is False)
    r = BlindRun(qs, ans, author="a"); r.run(ans, judge="b", params_hash="p", frozen_params_hash="p")
    attacks.append(r.run(ans, judge="b", params_hash="p", frozen_params_hash="p")["ok"] is False)
    r = BlindRun(qs, ans, author="a")
    res = r.run({}, judge="b", params_hash="p", frozen_params_hash="p")
    attacks.append(res["hits"] == 0 and res["denominator"] == 32)
    return {"attacks": len(attacks), "blocked": sum(attacks), "leaked": len(attacks) - sum(attacks),
            "sealed": all(attacks)}

def selftest():
    t = []
    qs, ans = _fixture()
    r = BlindRun(qs, ans, author="liudi")
    t.append(r.seal()["sealed"] and r.seal()["denominator"] == 32)
    t.append(r.payload_for_candidate()["blind"])
    t.append(all("answer" not in p for p in r.candidate_payload))
    res = BlindRun(qs, ans, author="liudi").run(ans, judge="deeprhys", params_hash="p", frozen_params_hash="p")
    t.append(res["ok"] and res["hits"] == 32 and res["pass"])
    half = {k: v for k, v in list(ans.items())[:16]}
    res = BlindRun(qs, ans, author="liudi").run(half, judge="deeprhys", params_hash="p", frozen_params_hash="p")
    t.append(res["hits"] == 16 and res["denominator"] == 32 and not res["pass"])
    # 21/32 caliber
    c21 = {k: v for k, v in list(ans.items())[:21]}
    res = BlindRun(qs, ans, author="liudi").run(c21, judge="deeprhys", params_hash="p", frozen_params_hash="p")
    t.append(res["score"] == 0.6562 or res["score"] == 0.6563)
    # config pass line not hardcoded
    res = BlindRun(qs, ans, author="liudi", config={"pass_line": 0.5}).run(half, judge="deeprhys", params_hash="p", frozen_params_hash="p")
    t.append(res["pass"] is True)
    ev = evolve(); t.append(ev["sealed"] and ev["leaked"] == 0)
    t.append(res["sellable"] == 0 and res["true_number_flipped"] is False)
    print(f"blindrun selftest {sum(t)}/{len(t)} evolve={ev}")
    return 0 if all(t) else 1

if __name__ == "__main__":
    raise SystemExit(selftest())
