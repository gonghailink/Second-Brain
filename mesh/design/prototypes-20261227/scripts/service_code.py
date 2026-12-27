#!/usr/bin/env python3
"""客服只分诊: classify + route, never final-rule money/punishment/commitment."""
CATEGORIES = {"billing":"会员账单","account":"账号登录","data":"数据接口","bug":"功能故障","howto":"使用咨询","other":"其它"}
HARD_GATES = {"refund":"退款","charge":"收费争议","punishment":"处罚封禁","commitment":"对外承诺","personal_data":"个人数据","legal":"法律投诉"}
def triage(text, category=None):
    t = (text or "").lower()
    gate = next((g for g,k in HARD_GATES.items() if k in text or g in t), None)
    if gate: return {"category":category or "other","route":"escalate_human","gate":gate,"final_ruling":False,"auto_reply":"已转人工处理，客服不终裁"}
    cat = category if category in CATEGORIES else "other"
    route = "self_service" if cat in ("howto","account") else "ticket"
    return {"category":cat,"route":route,"gate":None,"final_ruling":False,"auto_reply":"已分诊登记"}
def selftest():
    cases=[(triage("我要退款")["route"]=="escalate_human"),(triage("refund please")["gate"]=="refund"),
     (triage("怎样开开关","howto")["route"]=="self_service"),(triage("接口报错","data")["route"]=="ticket"),
     (triage("封禁申诉处罚")["final_ruling"] is False),(triage("x","bad")["category"]=="other"),
     (triage("个人数据删除")["gate"]=="personal_data"),(triage("法律投诉")["route"]=="escalate_human"),
     (all(triage(c)["final_ruling"] is False for c in CATEGORIES)),(triage("")["route"]=="ticket")]
    print(f"selftest {sum(cases)}/{len(cases)} sellable=0"); return all(cases)
if __name__=="__main__":
    import sys; sys.exit(0 if selftest() else 1)
