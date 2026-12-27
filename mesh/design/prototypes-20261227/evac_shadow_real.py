#!/usr/bin/env python3
"""撤离第2步影子对账真代码 (2026-12-27). 图纸行:撤离第2步会员立唯一源影子对账.
读 JSONL 行 {user_tier,feature,current_allowed,grants?,sales_stopped?,admin?},
会员判定 vs 现行面逐格对, 差异归因, 未归因>0 或零行拒切. 不切流量不双写.
sellable=0 charging=false shadow_only. 用法: --input rows.jsonl | --selftest"""
import argparse, json, sys
TIERS={"free":0,"entry":1,"medium":2,"advanced":3}
FEATURES={"single_chat":("free",0),"data_headlines":("free",0),"skill_center":("free",0),
"task_center":("free",0),"data_source_pick":("entry",0),"multi_device":("entry",0),
"group_chat":("medium",0),"byo_key_ai":("entry",0),"data_api":("medium",0),
"warehouse_upgrade":("entry",0),"agency_resell":("advanced",0),"dev_market":("advanced",0),
"matrix_social":("advanced",1),"call":("advanced",1)}
def verdict(tier,feat,grants=(),stopped=False,admin=False):
    if feat not in FEATURES or tier not in TIERS: return False,"unknown"
    mt,res=FEATURES[feat]
    if res: return False,"reserved_off"
    if stopped and feat not in grants: return False,"sales_stopped"
    if feat in grants or admin: return True,"grant_or_admin"
    ok=TIERS[tier]>=TIERS[mt]; return ok,"tier_ok" if ok else "tier_insufficient"
def attribute(row,shadow,reason):
    if row.get("current_allowed")==shadow: return None
    if FEATURES.get(row.get("feature"),("",0))[1] and row.get("admin"): return "RESERVED_OFF_FACE"
    if row.get("sales_stopped") and row.get("admin"): return "SALES_STOPPED"
    if reason=="tier_insufficient": return "TIER_DRAFT"
    return "UNATTRIBUTED"
def reconcile(rows):
    diffs=[]; unattr=0
    for i,r in enumerate(rows):
        s,reason=verdict(r.get("user_tier"),r.get("feature"),r.get("grants",()),r.get("sales_stopped",False),r.get("admin",False))
        code=attribute(r,s,reason)
        if code:
            diffs.append({"i":i,"feature":r.get("feature"),"shadow":s,"current":r.get("current_allowed"),"code":code})
            unattr+=code=="UNATTRIBUTED"
    return {"rows":len(rows),"diffs":len(diffs),"unattributed":unattr,
            "cutover_allowed":bool(rows) and unattr==0,"sellable":0,"charging":False,"detail":diffs}
def selftest():
    rows=[{"user_tier":"free","feature":"single_chat","current_allowed":True},
          {"user_tier":"free","feature":"data_api","current_allowed":False},
          {"user_tier":"advanced","feature":"matrix_social","current_allowed":True,"admin":True},
          {"user_tier":"entry","feature":"byo_key_ai","current_allowed":True},
          {"user_tier":"medium","feature":"group_chat","current_allowed":True,"sales_stopped":True,"admin":True}]
    r=reconcile(rows); checks=[r["rows"]==5,r["diffs"]==2,r["unattributed"]==0,r["cutover_allowed"],
        reconcile([])["cutover_allowed"]==False,
        reconcile([{"user_tier":"free","feature":"single_chat","current_allowed":False}])["unattributed"]==1,
        verdict("advanced","call",admin=True)==(False,"reserved_off"),
        verdict("free","nope")[0]==False]
    print(f"selftest {sum(checks)}/{len(checks)} rows={r['rows']} diffs={r['diffs']} unattributed={r['unattributed']}")
    return 0 if all(checks) else 1
if __name__=="__main__":
    ap=argparse.ArgumentParser(); ap.add_argument("--selftest",action="store_true"); ap.add_argument("--input")
    a=ap.parse_args()
    if a.selftest: sys.exit(selftest())
    rows=[json.loads(l) for l in open(a.input) if l.strip()] if a.input else []
    print(json.dumps(reconcile(rows),ensure_ascii=False)); sys.exit(0)
