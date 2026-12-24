#!/usr/bin/env python3
"""CI workflow 清单回执校验（图纸行:CI，只本地）。

与 trigger_check（该不该触发）、event_check（事件回执）、
job_check（单 job）分工：专管 workflow 清单本身——path 须
.github/workflows/*.yml|yaml、name 非空不重名、state 只认
active/disabled_manually/disabled_inactivity、triggers 非空且
在已知集合、schedule 触发须带 cron、workflow_call/reusable
须标 reusable、permissions 不得 write-all（最小权限，write-all
判错）、disabled 却有近 7 天 run 判 pending 点名（禁用未生效
或回执过期）、active 却 90 天无 run 判 pending 点名（疑似
僵尸 workflow）、声明总数/active/disabled/trigger 计数与派生
对版。清单对版 != CI 全绿 != 已授权 cancel/禁用/删除，
永不联网。合成永不计，凭证字段整单拒绝不回显。price=null。
退出 0 对版 / 1 不过·待补 / 2 读不了。
"""
import argparse, json, re, sys
from datetime import datetime, timedelta
from pathlib import Path
CRED={"token_value","api_key","password","secret","credential","token","authorization"}
STATES={"active","disabled_manually","disabled_inactivity"}
TRIGGERS={"push","pull_request","workflow_dispatch","schedule","release","workflow_run","workflow_call","issues","issue_comment","repository_dispatch"}
PATH_RE=re.compile(r"^\.github/workflows/[A-Za-z0-9._-]+\.(yml|yaml)$")
def _time(v):
    if not isinstance(v,str): return None
    try: dt=datetime.fromisoformat(v.strip().replace("Z","+00:00"))
    except ValueError: return None
    return dt if dt.tzinfo else None
def _cred(o):
    if isinstance(o,dict): return bool(CRED & set(o)) or any(_cred(v) for v in o.values())
    if isinstance(o,list): return any(_cred(v) for v in o)
    return False
def check(r):
    errors,pending=[],[]
    out={"verdict":"fail","errors":errors,"pending":pending,"total_count":0,"active_count":0,"disabled_count":0,"trigger_counts":{},"disabled_but_ran_ids":[],"stale_active_ids":[],"ci_green":False,"cancel_authorized":False,"disable_authorized":False,"price":None}
    if not isinstance(r,dict): errors.append("receipt_not_object"); return out
    if _cred(r): errors.append("credential_field_present"); return out
    if r.get("price") is not None: errors.append("price_not_null")
    if r.get("cancel_authorized") is True: errors.append("cancel_claimed_authorized")
    if r.get("disable_authorized") is True: errors.append("disable_claimed_authorized")
    if r.get("synthetic") is True: errors.append("synthetic_not_counted")
    elif r.get("synthetic") is not False: errors.append("synthetic_not_declared_false")
    checked=_time(r.get("checked_at"))
    if checked is None: errors.append("checked_at_invalid")
    wfs=r.get("workflows")
    if not isinstance(wfs,list): errors.append("workflows_not_list"); wfs=[]
    if not wfs: pending.append("no_workflows_in_receipt")
    ids,names,paths=[],[],[]
    trig_counts={}; active=disabled=0; dbr=[]; stale=[]
    for i,w in enumerate(wfs):
        tag="workflow_%d"%i
        if not isinstance(w,dict): errors.append(tag+"_not_object"); continue
        wid=w.get("id")
        if not isinstance(wid,(str,int)) or str(wid).strip()=="": errors.append(tag+"_id_invalid"); continue
        wid=str(wid); tag="workflow_"+wid; ids.append(wid)
        name=w.get("name")
        if not isinstance(name,str) or not name.strip(): errors.append(tag+"_name_invalid")
        else: names.append(name.strip().lower())
        path=w.get("path")
        if not isinstance(path,str) or not PATH_RE.match(path): errors.append(tag+"_path_shape_invalid")
        else: paths.append(path)
        state=w.get("state")
        if state not in STATES: errors.append(tag+"_state_invalid"); state=None
        elif state=="active": active+=1
        else: disabled+=1
        trig=w.get("triggers")
        if not isinstance(trig,list) or not trig: errors.append(tag+"_triggers_empty"); trig=[]
        for t in trig:
            if t not in TRIGGERS: errors.append(tag+"_trigger_unknown_"+str(t))
            else: trig_counts[t]=trig_counts.get(t,0)+1
        if len(trig)!=len(set(map(str,trig))): errors.append(tag+"_triggers_duplicate")
        if "schedule" in trig and not (isinstance(w.get("cron"),str) and w["cron"].strip()):
            errors.append(tag+"_schedule_without_cron")
        if "workflow_call" in trig and w.get("reusable") is not True:
            errors.append(tag+"_workflow_call_not_reusable")
        perm=w.get("permissions")
        if perm=="write-all": errors.append(tag+"_permissions_write_all")
        elif perm is not None and perm not in ("read-all","none") and not isinstance(perm,dict):
            errors.append(tag+"_permissions_invalid")
        last=_time(w.get("last_run_at")) if w.get("last_run_at") else None
        if w.get("last_run_at") and last is None: errors.append(tag+"_last_run_at_invalid")
        if last and checked and last>checked: errors.append(tag+"_last_run_in_future")
        if last and checked and state and state!="active" and checked-last<=timedelta(days=7):
            dbr.append(wid)
        if checked and state=="active" and (last is None or checked-last>timedelta(days=90)):
            stale.append(wid)
    if len(ids)!=len(set(ids)): errors.append("duplicate_workflow_ids")
    if len(names)!=len(set(names)): errors.append("duplicate_workflow_names")
    if len(paths)!=len(set(paths)): errors.append("duplicate_workflow_paths")
    out.update(total_count=len(set(ids)),active_count=active,disabled_count=disabled,trigger_counts=dict(sorted(trig_counts.items())),disabled_but_ran_ids=sorted(dbr),stale_active_ids=sorted(stale))
    if dbr: pending.append("disabled_workflow_ran_recently")
    if stale: pending.append("active_workflow_no_recent_run")
    for k,v in [("declared_total_count",len(set(ids))),("declared_active_count",active),("declared_disabled_count",disabled)]:
        if r.get(k)!=v: errors.append(k+"_mismatch")
    if r.get("declared_trigger_counts")!=trig_counts: errors.append("declared_trigger_counts_mismatch")
    out["verdict"]="fail" if errors else ("pending" if pending else "pass")
    return out
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"mode":"dry-run-no-network","ci_green":False,"cancel_authorized":False,"price":None})); return 0
    try: r=json.loads(Path(a.path).read_text())
    except Exception:
        print(json.dumps({"verdict":"unreadable","price":None})); return 2
    res=check(r); print(json.dumps(res,ensure_ascii=False))
    return 0 if res["verdict"]=="pass" else 1
if __name__=="__main__": sys.exit(main())
