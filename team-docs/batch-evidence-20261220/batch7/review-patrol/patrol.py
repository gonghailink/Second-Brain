"""审核巡查阈值样机：违规梯队判定（警告→限流/关高级开关→冻结只读→封号），本地原型未部署。"""
TIERS=["ok","warn","limit","freeze","ban"]
def judge(score, repeat=0, severe=False):
    """score 0-100 风险分；repeat 历史违规次数；severe 严重违法直达冻结。"""
    if severe: return "freeze"
    s=score+repeat*10
    if s>=90: return "ban"
    if s>=70: return "freeze"
    if s>=50: return "limit"
    if s>=30: return "warn"
    return "ok"
def patrol(items):
    """items: list of dict(id,score,repeat,severe) -> 逐项判定+汇总，留痕字段齐。"""
    out=[]
    for it in items:
        t=judge(it.get("score",0),it.get("repeat",0),it.get("severe",False))
        out.append({"id":it["id"],"tier":t,"appealable":t!="ok","trace":f"score={it.get('score',0)} repeat={it.get('repeat',0)} severe={it.get('severe',False)}"})
    summary={t:sum(1 for o in out if o["tier"]==t) for t in TIERS}
    return out,summary
if __name__=="__main__":
    demo=[{"id":"a","score":10},{"id":"b","score":35},{"id":"c","score":55},{"id":"d","score":75},{"id":"e","score":95},{"id":"f","score":5,"severe":True},{"id":"g","score":20,"repeat":2}]
    out,s=patrol(demo); print(out); print(s)
