"""数据语义三 (batch33 第3线, 2026-12-20) — 双路对照判定面样机。

承 batch30 semantic1 目录卡 + batch31 semantic2 检索, 本片补判定面:
- 假数据变真数据: 官方 != 真, 同一实体同一量纲两路数值对照,
  背离超阈标记, 交集去噪才进可信区; 单路只有官方不背书, 判待补。
- 硬物理量优先: quantity 带 hard=True (用电/港口吞吐等) 的一路
  权重更高, 与软口径背离时以硬量为准标记软口径嫌疑, 不删原文。
- 缺信号当证据: 预期该到的路没到 (expected_routes) 登记缺席,
  缺席本身进判定理由, 不静默当无事。
- 到期对账: 每条判定带 recheck_due, 到期未复核自动降待补并列入
  due 清单 (闹钟磨概率, 不靠记性)。
- 数字必带来源标签: 无 source 数值拒绝; 密钥形态拒绝只许指纹。
未部署未接生产总线; 真语料/真采集源不在本片。
"""
import re, time

VERDICTS=("过","不过","待补")
ROUTES=("official","community","user","derived","hard")
_SECRET=re.compile(r"(sk-[A-Za-z0-9]{16,}|ghp_[A-Za-z0-9]{20,}|-----BEGIN)")

class Semantic3Error(ValueError): pass

def _check(obs):
    if not isinstance(obs,dict): raise Semantic3Error("obs must be dict")
    for f in ("entity","metric","route","value","source","card_id"):
        if obs.get(f) in (None,""): raise Semantic3Error(f"missing {f}")
    if obs["route"] not in ROUTES: raise Semantic3Error("bad route")
    if not isinstance(obs["value"],(int,float)) or isinstance(obs["value"],bool):
        raise Semantic3Error("value must be number")
    if _SECRET.search(str(obs.get("source",""))):
        raise Semantic3Error("secret-like source rejected")

class DualRouteJudge:
    def __init__(self, diverge_pct=20.0, recheck_days=7):
        self.diverge_pct=diverge_pct; self.recheck_secs=recheck_days*86400
        self.judgments=[]; self.audit=[]
    def judge(self, observations, expected_routes=(), now=None):
        now=time.time() if now is None else now
        if not observations: raise Semantic3Error("no observations")
        for o in observations: _check(o)
        keys={(o["entity"],o["metric"]) for o in observations}
        if len(keys)!=1: raise Semantic3Error("one entity+metric per judgment")
        entity,metric=next(iter(keys))
        routes={o["route"] for o in observations}
        missing=[r for r in expected_routes if r not in routes]
        vals=[o["value"] for o in observations]
        hard=[o for o in observations if o["route"]=="hard" or o.get("hard")]
        reasons=[]; verdict="待补"
        if len(routes)<2:
            reasons.append("单路无对照, 不背书")
            if routes=={"official"}: reasons.append("只有官方一路, 官方!=真")
        else:
            lo,hi=min(vals),max(vals)
            base=abs(hi) if hi else 1.0
            spread=(hi-lo)/base*100
            if spread<=self.diverge_pct:
                verdict="过"; reasons.append(f"两路交集一致 spread={spread:.1f}%<={self.diverge_pct}%")
            else:
                verdict="不过"; reasons.append(f"两路背离 spread={spread:.1f}%>{self.diverge_pct}%")
                if hard:
                    hv=hard[0]["value"]
                    suspects=[o["card_id"] for o in observations
                              if o not in hard and abs(o["value"]-hv)/max(abs(hv),1)*100>self.diverge_pct]
                    reasons.append(f"硬物理量={hv} 为准, 嫌疑卡={suspects}")
        if missing:
            reasons.append(f"预期路缺席={missing}, 缺信号当证据")
            if verdict=="过": verdict="待补"
        j={"entity":entity,"metric":metric,"verdict":verdict,"reasons":reasons,
           "cards":[o["card_id"] for o in observations],"routes":sorted(routes),
           "missing_routes":missing,"judged_at":now,"recheck_due":now+self.recheck_secs}
        self.judgments.append(j)
        self.audit.append({"ts":now,"entity":entity,"metric":metric,"verdict":verdict})
        return j
    def due_rechecks(self, now=None):
        now=time.time() if now is None else now
        out=[]
        for j in self.judgments:
            if j["recheck_due"]<=now:
                out.append({**j,"effective_verdict":"待补","overdue_days":round((now-j["recheck_due"])/86400,2)})
        return out
    def stats(self):
        s={v:0 for v in VERDICTS}
        for j in self.judgments: s[j["verdict"]]+=1
        return {"total":len(self.judgments),**s,"audit":len(self.audit)}
