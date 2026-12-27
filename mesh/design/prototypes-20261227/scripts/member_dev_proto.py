#!/usr/bin/env python3
"""会员系统开发施工包样机: 档位/支付/权限开关/目录唯一源/驾驶舱内购买. 本地不部署不收费."""
TIERS={"free":{"cents":0,"quota_mb":4},"entry":{"cents":1500,"quota_mb":300},"medium":{"cents":3500,"quota_mb":1024},"advanced":{"cents":7000,"quota_mb":10240}}
SWITCHES={"data_entry":"entry","task_center":"medium","call":"OFF_RESERVED","strategist_api":"NEVER_SOLD"}
def catalog(): return {k:dict(v) for k,v in TIERS.items()}
def judge(tier,switch,sellable=0):
    if switch not in SWITCHES: return (False,"unknown_switch")
    req=SWITCHES[switch]
    if req=="OFF_RESERVED": return (False,"off_reserved")
    if req=="NEVER_SOLD": return (False,"never_sold")
    order=list(TIERS)
    if order.index(tier)<order.index(req): return (False,"tier_insufficient")
    return (True,"allowed")
def purchase(surface,event,sellable=0):
    if surface!="cockpit": return (False,"cockpit_only")
    if sellable!=1: return (False,"sellable_locked")
    if event.get("kind")!="mock": return (False,"real_payment_rejected")
    return (True,"mock_ok")
def selftest():
    c=[]
    c.append(catalog()["medium"]["cents"]==3500)
    c.append(judge("free","data_entry")[0]==False)
    c.append(judge("entry","data_entry")[0]==True)
    c.append(judge("advanced","call")==(False,"off_reserved"))
    c.append(judge("advanced","strategist_api")==(False,"never_sold"))
    c.append(purchase("external",{"kind":"mock"},1)[0]==False)
    c.append(purchase("cockpit",{"kind":"real"},1)[0]==False)
    c.append(purchase("cockpit",{"kind":"mock"},0)[0]==False)
    print(f"selftest {sum(c)}/{len(c)} sellable=0 charging=false")
    return 0 if all(c) else 1
if __name__=="__main__":
    import sys; sys.exit(selftest() if "--selftest" in sys.argv else 0)
