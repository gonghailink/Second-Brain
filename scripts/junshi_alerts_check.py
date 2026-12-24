#!/usr/bin/env python3
"""Junshi alerts register check.
军师盲测 v2 告警册: 与 risks(风险)/incidents(事故)/deadlines(期限)
分工, 专管闸门告警的提出/确认/升级/解除。告警对版 != 已点灯,
lights_lit 恒 0, 真数恒 0/31, price null, flips false。只校验不联网。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta
from pathlib import Path
REG_RE=re.compile(r"^junshi-blind-v2-alerts-([1-9][0-9]*)$")
A_RE=re.compile(r"^junshi-alert-([1-9][0-9]*)$")
SEATS={"liudi-seat","deeprhys-chair","sentinel","junshi-pipeline","user-helmsman"}
SOURCES={"roles","seal","questions","scoring","registry","dispatch","backup","other"}
SEVERITIES={"info","warn","critical"}
STATUSES={"open","acknowledged","escalated","resolved"}
CRED=("token","secret","password","api_key","credential","private_key","passwd")
PLACE={"todo","tbd","xxx","placeholder","待定","占位"}
REG_KEYS={"set_id","registry_id","declared_at","declared_by","alerts","declared_counts","registry_hash","true_number","price","synthetic","flips_true_number","lights_lit"}
A_KEYS={"alert_id","source","severity","raised_by","raised_at","summary","status","ack_by","ack_at","resolved_by","resolved_at","resolution","contains_sealed_content"}
COUNT_KEYS={"total","open","acknowledged","escalated","resolved","unacked_critical"}
def _dt(x):
    if not isinstance(x,str): return None
    try: d=datetime.fromisoformat(x.replace("Z","+00:00"))
    except ValueError: return None
    return d if d.tzinfo else None
def _real(x,n=6): return isinstance(x,str) and len(x.strip())>=n and x.strip().lower() not in PLACE
def _cred(o):
    f=[]
    if isinstance(o,dict):
        for k,v in o.items():
            if any(c in str(k).lower() for c in CRED): f.append(str(k))
            f+=_cred(v)
    elif isinstance(o,list):
        for v in o: f+=_cred(v)
    return f
def registry_digest(reg):
    body={k:v for k,v in reg.items() if k!="registry_hash"}
    return hashlib.sha256(json.dumps(body,sort_keys=True,ensure_ascii=False,separators=(",",":")).encode()).hexdigest()
def check_registry(reg,as_of=None):
    errors,pending,unacked=[],[],[]
    out=lambda st,counts={}: {"status":st,"errors":errors,"pending":pending,"unacked_critical":unacked,"counts":counts,"true_number":"0/31","lights_lit":0,"price":None,"flips_true_number":False}
    if not isinstance(reg,dict): errors.append("registry not object"); return out("invalid")
    ck=_cred(reg)
    if ck: errors.append("credential fields rejected: "+",".join(sorted(set(ck))))
    if set(reg)!=REG_KEYS: errors.append(f"registry keys mismatch {sorted(set(reg)^REG_KEYS)}")
    if reg.get("set_id")!="junshi-blind-v2": errors.append("set_id must junshi-blind-v2")
    if not isinstance(reg.get("registry_id"),str) or not REG_RE.match(reg["registry_id"]): errors.append("registry_id bad")
    declared=_dt(reg.get("declared_at")); now=as_of or declared
    if not declared: errors.append("declared_at bad")
    elif declared>datetime.now(declared.tzinfo)+timedelta(minutes=5): errors.append("declared_at future")
    if reg.get("declared_by") not in ("deeprhys-chair","user-helmsman"): errors.append("declared_by must chair/helmsman")
    if reg.get("true_number")!="0/31": errors.append("true_number must 0/31")
    if reg.get("price") is not None: errors.append("price must null")
    if reg.get("flips_true_number") is not False: errors.append("flips_true_number must false")
    if reg.get("lights_lit")!=0 or isinstance(reg.get("lights_lit"),bool): errors.append("lights_lit must 0")
    if reg.get("synthetic") is True: errors.append("synthetic never counts")
    elif reg.get("synthetic") is not False: errors.append("synthetic must false")
    alerts=reg.get("alerts")
    if not isinstance(alerts,list) or not alerts:
        errors.append("no_alert_record"); return out("invalid")
    ids,prev=set(),0
    counts={k:0 for k in COUNT_KEYS}; counts["total"]=len(alerts)
    for a in alerts:
        if not isinstance(a,dict): errors.append("alert not object"); continue
        if set(a)!=A_KEYS: errors.append(f"alert keys mismatch {sorted(set(a)^A_KEYS)}")
        m=A_RE.match(a["alert_id"]) if isinstance(a.get("alert_id"),str) else None
        if not m: errors.append("alert_id bad"); continue
        n=int(m.group(1)); aid=a["alert_id"]
        if aid in ids: errors.append("duplicate alert_id "+aid)
        ids.add(aid)
        if n<=prev: errors.append("alert ids must strictly increase")
        prev=n
        if a.get("source") not in SOURCES: errors.append(aid+" source bad")
        if a.get("severity") not in SEVERITIES: errors.append(aid+" severity bad")
        if a.get("raised_by") not in SEATS: errors.append(aid+" raised_by bad")
        # 管线不许对题册/密封告警细节 (防泄题面)
        if a.get("raised_by")=="junshi-pipeline" and a.get("source") in ("questions","seal"):
            errors.append(aid+" pipeline must not alert on questions/seal")
        if not _real(a.get("summary")): errors.append(aid+" summary not real")
        ra=_dt(a.get("raised_at"))
        if not ra: errors.append(aid+" raised_at bad")
        elif declared and ra>declared: errors.append(aid+" raised after declared")
        if a.get("contains_sealed_content") is not False:
            errors.append(aid+" contains_sealed_content must explicit false")
        st=a.get("status")
        if st not in STATUSES: errors.append(aid+" status bad"); continue
        counts[st]+=1
        ack_by,ack_at=a.get("ack_by"),_dt(a.get("ack_at"))
        if st=="open":
            if ack_by is not None or a.get("ack_at") is not None: errors.append(aid+" open must not carry ack")
            if a.get("severity")=="critical":
                unacked.append(aid); pending.append(aid)
        else:
            if ack_by not in SEATS: errors.append(aid+" ack_by bad")
            if ack_by==a.get("raised_by") and ack_by not in ("deeprhys-chair","user-helmsman"):
                errors.append(aid+" no self ack")
            if not ack_at: errors.append(aid+" ack_at bad")
            elif ra and ack_at<ra: errors.append(aid+" ack before raised")
        if st=="escalated":
            if ack_by not in ("deeprhys-chair","user-helmsman","sentinel"):
                errors.append(aid+" escalated ack only chair/helmsman/sentinel")
            pending.append(aid)
        if st=="resolved":
            if a.get("resolved_by") not in ("deeprhys-chair","user-helmsman","sentinel","liudi-seat"):
                errors.append(aid+" resolved_by bad")
            if a.get("resolved_by")=="junshi-pipeline": errors.append(aid+" pipeline must not resolve")
            resa=_dt(a.get("resolved_at"))
            if not resa: errors.append(aid+" resolved_at bad")
            elif ack_at and resa<ack_at: errors.append(aid+" resolved before ack")
            if not _real(a.get("resolution")): errors.append(aid+" resolution not real")
        else:
            if a.get("resolved_by") is not None or a.get("resolved_at") is not None or a.get("resolution") is not None:
                errors.append(aid+" unresolved must not carry resolution")
    counts["unacked_critical"]=len(unacked)
    dc=reg.get("declared_counts")
    if not isinstance(dc,dict) or set(dc)!=COUNT_KEYS: errors.append("declared_counts keys mismatch")
    else:
        for k in COUNT_KEYS:
            if isinstance(dc[k],bool) or dc[k]!=counts[k]: errors.append(f"declared {k} {dc[k]} != derived {counts[k]}")
    if reg.get("registry_hash")!=registry_digest(reg): errors.append("registry_hash mismatch")
    if errors: return out("invalid",counts)
    if pending: return out("pending",counts)
    return out("ok",counts)
def main(argv=None):
    p=argparse.ArgumentParser(); p.add_argument("path",nargs="?"); a=p.parse_args(argv)
    if not a.path:
        print(json.dumps({"status":"HOLD_NOT_RECORDED","true_number":"0/31","lights_lit":0,"price":None,"flips_true_number":False},ensure_ascii=False)); return 1
    try: reg=json.loads(Path(a.path).read_text())
    except Exception as e: print(json.dumps({"status":"unreadable","error":str(e)})); return 2
    r=check_registry(reg); print(json.dumps(r,ensure_ascii=False,indent=2))
    return 0 if r["status"]=="ok" else 1
if __name__=="__main__": sys.exit(main())
