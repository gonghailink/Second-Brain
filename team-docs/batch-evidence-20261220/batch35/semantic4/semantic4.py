"""数据语义四: 盲测评估台 (batch35).

承 semantic1 目录卡 / semantic2 检索 grounding / semantic3 双路判定.
本片不做新检索, 只做可复现盲测: 题集校验 -> 逐题跑答题器(可插拔)
-> 指标(命中/引用覆盖/拒答正确/判定一致) -> 分坐标拆分 -> 回归闸.
语料不足诚实判待补, 不编造分数; 无标签数字与密钥形态拒绝入题.
"""
import re, hashlib, json
from collections import defaultdict

VERDICTS={"pass","fail","pending"}  # 过/不过/待补
SECRET_RE=re.compile(r"(sk-[A-Za-z0-9]{16,}|api[_-]?key\s*[:=]|password\s*[:=]|bearer\s+[A-Za-z0-9._-]{16,})",re.I)
CITE_RE=re.compile(r"\[([A-Za-z0-9_\-]+)\]")

class Reject(ValueError): pass

def _check_secret(obj):
    if SECRET_RE.search(json.dumps(obj,ensure_ascii=False)):
        raise Reject("secret-like value rejected; fingerprint only")

def validate_question(q):
    _check_secret(q)
    for f in ("qid","question","expect"):
        if not q.get(f): raise Reject(f"missing {f}")
    exp=q["expect"]
    if exp.get("verdict") not in VERDICTS: raise Reject("bad expect.verdict")
    if exp["verdict"]=="pending" and exp.get("cards"):
        raise Reject("pending/refusal question must not expect cards")
    if exp["verdict"]!="pending" and not exp.get("cards"):
        raise Reject("answerable question needs expected cards")
    # 三坐标分开登记, 不推断: 缺了就标 unknown, 不从问题文本猜
    return {"qid":q["qid"],"question":q["question"],
            "country":q.get("country","unknown"),
            "user_lang":q.get("user_lang","unknown"),
            "orig_lang":q.get("orig_lang","unknown"),
            "category":q.get("category","unknown"),
            "expect_cards":list(exp.get("cards",[])),
            "expect_verdict":exp["verdict"]}

def validate_corpus(cards, min_cards=1, mention_only_ids=()):
    """语料门: 真卡不足或全是 mention-only -> 待补, 不跑假分数."""
    _check_secret(cards)
    real=[c for c in cards if c.get("card_id") not in set(mention_only_ids)
          and c.get("excerpt") and c.get("source")]
    if len(real)<min_cards:
        return {"verdict":"pending","reason":f"real cards {len(real)} < min {min_cards}",
                "real":len(real),"total":len(cards)}
    return {"verdict":"pass","real":len(real),"total":len(cards)}

def score_one(q, ans):
    """ans: {text, cards:[ids in rank order], verdict}"""
    _check_secret(ans)
    if ans.get("verdict") not in VERDICTS: raise Reject("bad answer verdict")
    cited=CITE_RE.findall(ans.get("text",""))
    sentences=[s for s in re.split(r"[。！？.!?]+",ans.get("text","")) if s.strip()]
    exp=set(q["expect_cards"]); got=list(ans.get("cards",[]))
    hit = bool(exp & set(got)) if exp else None
    recall = (len(exp & set(got))/len(exp)) if exp else None
    # 引用覆盖: 有实质句必须句句带引用; 拒答(pending)不要求引用但不许带假引用卡
    if q["expect_verdict"]=="pending":
        cite_cov = 1.0 if not cited else 0.0
        refusal_ok = ans["verdict"]=="pending"
    else:
        cited_sents=sum(1 for s in sentences if CITE_RE.search(s))
        cite_cov = cited_sents/len(sentences) if sentences else 0.0
        refusal_ok = None
    fake_cites=[c for c in cited if c not in set(got)]
    return {"qid":q["qid"],"hit":hit,"recall":recall,
            "cite_coverage":round(cite_cov,4),"fake_cites":fake_cites,
            "verdict_ok":ans["verdict"]==q["expect_verdict"],
            "refusal_ok":refusal_ok,
            "category":q["category"],"user_lang":q["user_lang"]}

def run_blind(questions, cards, answerer, min_cards=1, mention_only_ids=()):
    gate=validate_corpus(cards,min_cards,mention_only_ids)
    qs=[validate_question(q) for q in questions]
    if len({q["qid"] for q in qs})!=len(qs): raise Reject("duplicate qid")
    if gate["verdict"]!="pass":
        return {"verdict":"pending","gate":gate,"n_questions":len(qs),
                "metrics":None,"note":"corpus insufficient; no fabricated score"}
    rows=[score_one(q,answerer(q,cards)) for q in qs]
    def agg(rs):
        ans=[r for r in rs if r["hit"] is not None]
        ref=[r for r in rs if r["refusal_ok"] is not None]
        return {"n":len(rs),
          "hit_rate":round(sum(r["hit"] for r in ans)/len(ans),4) if ans else None,
          "recall":round(sum(r["recall"] for r in ans)/len(ans),4) if ans else None,
          "cite_coverage":round(sum(r["cite_coverage"] for r in rs)/len(rs),4) if rs else None,
          "verdict_acc":round(sum(r["verdict_ok"] for r in rs)/len(rs),4) if rs else None,
          "refusal_acc":round(sum(r["refusal_ok"] for r in ref)/len(ref),4) if ref else None,
          "fake_cites":sum(len(r["fake_cites"]) for r in rs)}
    by_cat=defaultdict(list); by_lang=defaultdict(list)
    for r in rows: by_cat[r["category"]].append(r); by_lang[r["user_lang"]].append(r)
    m=agg(rows)
    run_id=hashlib.sha256(json.dumps(
        {"q":[q["qid"] for q in qs],"c":sorted(c.get("card_id","") for c in cards)},
        sort_keys=True).encode()).hexdigest()[:12]
    verdict="pass" if (m["fake_cites"]==0 and (m["cite_coverage"] or 0)>=0.99) else "fail"
    return {"verdict":verdict,"run_id":run_id,"gate":gate,"n_questions":len(qs),
            "metrics":m,"by_category":{k:agg(v) for k,v in sorted(by_cat.items())},
            "by_user_lang":{k:agg(v) for k,v in sorted(by_lang.items())},
            "rows":rows}

def regression_gate(current, baseline, max_drop=0.02):
    """回归闸: 任一核心指标跌超阈或出现假引用 -> 不过; 基线待补则待补."""
    if not baseline or baseline.get("metrics") is None or current.get("metrics") is None:
        return {"verdict":"pending","reason":"baseline/current pending; cannot gate"}
    drops={}
    for k in ("hit_rate","recall","cite_coverage","verdict_acc","refusal_acc"):
        b,c=baseline["metrics"].get(k),current["metrics"].get(k)
        if b is not None and c is not None and b-c>max_drop: drops[k]=round(b-c,4)
    if current["metrics"]["fake_cites"]>0: drops["fake_cites"]=current["metrics"]["fake_cites"]
    return {"verdict":"fail" if drops else "pass","drops":drops,"max_drop":max_drop}
