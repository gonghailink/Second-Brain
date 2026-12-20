import sys, pathlib
sys.path.insert(0,str(pathlib.Path(__file__).parent))
from semantic4 import *

CARDS=[{"card_id":"c1","excerpt":"港口吞吐上升","source":"hard:port"},
       {"card_id":"c2","excerpt":"用电量平稳","source":"hard:power"}]
QS=[{"qid":"q1","question":"港口如何","category":"cat01","user_lang":"zh",
     "expect":{"verdict":"pass","cards":["c1"]}},
    {"qid":"q2","question":"未知事","category":"cat02","user_lang":"en",
     "expect":{"verdict":"pending","cards":[]}}]
def good(q,cards):
    if q["qid"]=="q1": return {"text":"港口吞吐上升[c1]。","cards":["c1"],"verdict":"pass"}
    return {"text":"待补,无证据。","cards":[],"verdict":"pending"}
def bad(q,cards):
    return {"text":"编造结论[c9]。另一句无引用。","cards":["c2"],"verdict":"pass"}

def t(name,fn):
    fn(); print("ok",name)

def main():
    r=run_blind(QS,CARDS,good)
    t("good-metrics",lambda:(_ for _ in ()).throw(AssertionError(r)) if not(
        r["verdict"]=="pass" and r["metrics"]["hit_rate"]==1.0
        and r["metrics"]["refusal_acc"]==1.0 and r["metrics"]["fake_cites"]==0) else None)
    t("by-coords",lambda:(_ for _ in ()).throw(AssertionError) if not(
        set(r["by_category"])=={"cat01","cat02"} and set(r["by_user_lang"])=={"zh","en"}) else None)
    rb=run_blind(QS,CARDS,bad)
    t("bad-fake-cite",lambda:(_ for _ in ()).throw(AssertionError(rb)) if not(
        rb["verdict"]=="fail" and rb["metrics"]["fake_cites"]>=1
        and rb["metrics"]["hit_rate"]==0.0) else None)
    rp=run_blind(QS,CARDS,good,min_cards=9)
    t("corpus-pending",lambda:(_ for _ in ()).throw(AssertionError) if not(
        rp["verdict"]=="pending" and rp["metrics"] is None) else None)
    rm=run_blind(QS,CARDS,good,mention_only_ids=["c1","c2"])
    t("mention-only-pending",lambda:(_ for _ in ()).throw(AssertionError) if rm["verdict"]!="pending" else None)
    t("regression-pass",lambda:(_ for _ in ()).throw(AssertionError) if regression_gate(r,r)["verdict"]!="pass" else None)
    t("regression-fail",lambda:(_ for _ in ()).throw(AssertionError) if regression_gate(rb,r)["verdict"]!="fail" else None)
    t("regression-pending",lambda:(_ for _ in ()).throw(AssertionError) if regression_gate(r,rp)["verdict"]!="pending" else None)
    for badq in ({"qid":"x","question":"?","expect":{"verdict":"pending","cards":["c1"]}},
                 {"qid":"x","question":"?","expect":{"verdict":"pass","cards":[]}},
                 {"qid":"x","question":"api_key=abc123456789012345","expect":{"verdict":"pass","cards":["c1"]}}):
        try: validate_question(badq); raise SystemExit("should reject")
        except Reject: pass
    print("ok bad-question-rejected")
    q=validate_question({"qid":"q9","question":"?","expect":{"verdict":"pass","cards":["c1"]}})
    t("coords-unknown-not-inferred",lambda:(_ for _ in ()).throw(AssertionError) if not(
        q["country"]==q["user_lang"]==q["orig_lang"]=="unknown") else None)
    print("10/10 passed")
if __name__=="__main__": main()
