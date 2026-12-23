"""客服分诊路由样机（本地，未部署）。
三权分立：客服只分诊不终裁钱/处罚；审核只标记；业务只执行工单。
路由表：类目 -> (目的地, 优先级, 是否人工终裁)
"""
from dataclasses import dataclass, asdict
import re

ROUTES = {
    "appeal_ban":   ("appeal_brain_first_check", "P1", True),   # 大脑初核->团队终裁->严重升级掌舵人
    "billing":      ("billing_human_review",     "P1", True),   # 钱永不AI终裁
    "refund":       ("billing_human_review",     "P1", True),
    "abuse_report": ("sentinel_review_mark",     "P1", False),  # 审核只标记不操作
    "account":      ("account_support",          "P2", False),
    "data_privacy": ("data_sovereignty_desk",    "P1", True),
    "technical":    ("business_workorder",       "P2", False),
    "feature":      ("product_feedback",         "P3", False),
    "general":      ("general_reception",        "P3", False),
}
KEYWORDS = {
    "appeal_ban": ["封号","冻结","申诉","误封","ban","appeal","suspend"],
    "refund": ["退款","退钱","refund"],
    "billing": ["收费","扣费","会员","付款","账单","billing","charge","payment"],
    "abuse_report": ["举报","骚扰","违规","诈骗","abuse","report","scam"],
    "data_privacy": ["删除我的数据","隐私","导出数据","delete my data","privacy","export"],
    "account": ["登录","密码","账号","注册","login","password","account"],
    "technical": ["报错","打不开","崩溃","bug","error","crash","无法使用"],
    "feature": ["建议","希望增加","功能","feature","suggestion"],
}
ORDER = ["appeal_ban","refund","billing","abuse_report","data_privacy","account","technical","feature"]

@dataclass
class Triage:
    category: str; destination: str; priority: str; human_final: bool
    confidence: float; matched: list; language: str; audit: dict

def detect_lang(text):
    return "zh" if re.search(r"[\u4e00-\u9fff]", text) else "en"

def triage(text: str) -> Triage:
    t = (text or "").strip()
    if not t:
        raise ValueError("empty message")
    low = t.lower(); matched=[]
    for cat in ORDER:
        hits=[k for k in KEYWORDS[cat] if k.lower() in low]
        if hits:
            dest,prio,human = ROUTES[cat]
            return Triage(cat,dest,prio,human,min(0.6+0.15*len(hits),0.95),hits,detect_lang(t),
                          {"route_table":"v1","ai_final_decision":False,"trace":"ledger"})
    dest,prio,human = ROUTES["general"]
    return Triage("general",dest,prio,human,0.4,[],detect_lang(t),
                  {"route_table":"v1","ai_final_decision":False,"trace":"ledger"})

if __name__ == "__main__":
    import sys, json
    print(json.dumps(asdict(triage(" ".join(sys.argv[1:]) or "你好")), ensure_ascii=False))
