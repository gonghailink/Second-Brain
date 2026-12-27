#!/usr/bin/env python3
"""撤离第4步驾驶舱回路: 选档->mock支付落账->等级派生->自动开开关->总线验票.
四系统; 支付=会员同一系统; 权限开关在会员; 总线只拉线验票; 只在驾驶舱买;
会员地址不外露; 真支付拒绝; sellable=0 charging=false. 本地mock不部署."""
import sys
DEFAULT_CATALOG={"free":0,"entry":1500,"medium":3500,"advanced":7000}
SWITCH_REQ={"data_entry":"entry","task_center":"medium","call":"OFF_RESERVED","strategist_api":"NEVER_SOLD"}
class MemberLoop:
    def __init__(self,catalog=None,sales_stopped=True):
        self.catalog=dict(catalog or DEFAULT_CATALOG); self.sales_stopped=sales_stopped
        self.tier="free"; self.ledger=[]; self.seen=set(); self.grace_until=None
    def select(self,tier,surface="cockpit",address_exposed=False):
        if surface!="cockpit": return {"ok":False,"reason":"cockpit_only"}
        if address_exposed: return {"ok":False,"reason":"address_must_not_be_exposed"}
        if tier not in self.catalog: return {"ok":False,"reason":"unknown_tier"}
        return {"ok":True,"tier":tier,"price_cents":self.catalog[tier],"price_source":"catalog","mock":True,"sellable":0}
    def pay_event(self,event_id,tier,kind="mock",verified=True):
        if kind!="mock": return {"ok":False,"reason":"real_payment_rejected"}
        if not verified: return {"ok":False,"reason":"unverified_no_change"}
        if event_id in self.seen: return {"ok":True,"reason":"duplicate_idempotent","ledger_len":len(self.ledger),"tier":self.tier}
        self.seen.add(event_id); self.ledger.append({"event_id":event_id,"tier":tier,"kind":kind})  # 先落账
        self.tier=tier  # 再派生等级自动开开关
        return {"ok":True,"tier":tier,"ledger_len":len(self.ledger),"switch_opened":True,"switch_owner":"membership"}
    def verdict(self,switch):
        req=SWITCH_REQ.get(switch)
        if req is None: return {"ok":False,"judge":"membership","reason":"unknown_switch"}
        if req=="OFF_RESERVED": return {"ok":False,"judge":"membership","reason":"off_reserved"}
        if req=="NEVER_SOLD": return {"ok":False,"judge":"membership","reason":"never_sold"}
        order=list(self.catalog); ok=order.index(self.tier)>=order.index(req)
        return {"ok":ok,"judge":"membership","tier":self.tier,"reason":"allowed" if ok else "tier_insufficient"}
    def refund(self,event_id,grace_days=7):
        if event_id in self.seen: return {"ok":True,"reason":"duplicate_idempotent"}
        self.seen.add(event_id); self.ledger.append({"event_id":event_id,"kind":"refund"})
        self.grace_until=grace_days; return {"ok":True,"grace_days":grace_days,"tier_kept":self.tier}
    def expire(self):
        self.tier="free"; self.grace_until=None; return {"ok":True,"tier":"free","reason":"downgrade_not_delete"}
def bus_verify(verdict):
    if not verdict or verdict.get("judge")!="membership": return {"ok":False,"reason":"fail_closed","bus_role":"wiring_only"}
    return {"ok":bool(verdict["ok"]),"reason":verdict["reason"],"bus_role":"wiring_only","permission_owner":"membership"}
def selftest():
    c=[]; m=MemberLoop()
    c.append(m.select("medium")["price_cents"]==3500)
    c.append(m.select("medium",surface="external")["ok"]==False)
    c.append(m.select("medium",address_exposed=True)["ok"]==False)
    c.append(m.pay_event("e1","medium",kind="real")["ok"]==False and m.tier=="free")
    c.append(m.pay_event("e2","medium")["switch_opened"]==True and m.tier=="medium")
    c.append(m.pay_event("e2","advanced")["reason"]=="duplicate_idempotent" and m.tier=="medium")
    c.append(bus_verify(m.verdict("task_center"))["ok"]==True)
    c.append(bus_verify(m.verdict("call"))["ok"]==False)
    c.append(bus_verify(m.verdict("strategist_api"))["ok"]==False)
    c.append(bus_verify(None)["ok"]==False)
    c.append(m.refund("r1")["grace_days"]==7 and m.tier=="medium")
    c.append(m.expire()["tier"]=="free" and bus_verify(m.verdict("data_entry"))["ok"]==False)
    print(f"selftest {sum(c)}/{len(c)} sellable=0 charging=false mock_only=true")
    return 0 if all(c) else 1
if __name__=="__main__": sys.exit(selftest() if "--selftest" in sys.argv else 0)
