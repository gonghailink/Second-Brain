#!/usr/bin/env python3
"""Junshi risks register check.
军师盲测 v2 风险册: 与 blockers(已发生卡点)/incidents(真事故)/
milestones(闸门进度)分工, 专管未发生的风险登记——类别/概率/
影响/责任席/缓解措施/复查到期。风险 mitigated != 已点灯,
lights_lit 恒 0, 真数恒 0/31, price null, flips false。只校验。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta
from pathlib import Path
REG_RE=re.compile(r"^junshi-blind-v2-risks-([1-9][0-9]*)$")
R_RE=re.compile(r"^junshi-risk-([1-9][0-9]*)$")
HASH_RE=re.compile(r"^[0-9a-f]{64}$")
SEATS={"liudi-seat","deeprhys-chair","sentinel","junshi-pipeline","user-helmsman"}
CATS={"leak","bias","scoring","role_conflict","data","ops"}
STATUSES={"open","mitigating","mitigated","accepted","closed"}
CRED=("token","secret","password","api_key","credential","private_key","passwd")
PLACE={"todo","tbd","xxx","placeholder","待定","占位"}
REG_KEYS={"set_id","registry_id","declared_at","declared_by","risks","declared_counts","registry_hash","true_number","price","synthetic","flips_true_number","lights_lit"}
R_KEYS={"risk_id","title","category","likelihood","impact","owner","status","mitigation","review_due_at","evidence_hash","accepted_by"}
COUNT_KEYS={"total","open","mitigating","mitigated","accepted","closed","high_open","overdue"}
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
    errors,pending,overdue,high=[],[],[],[]
    out=lambda st,counts={}: {"status":st,"errors":errors,"pending":pending,"overdue":overdue,"high_open":high,"counts":counts,"true_number":"0/31","lights_lit":0,"price":None,"flips_true_number":False}
    if not isinstance(reg,dict): errors.append("registry not object"); return out("invalid")
    ck=_cred(reg)
    if ck: errors.append("credential fields rejected: "+",".join(sorted(set(ck))))
    if set(reg)!=REG_KEYS: errors.append(f"registry keys mismatch {sorted(set(reg)^REG_KEYS)}")
    if reg.get("set_id")!="junshi-blind-v2": errors.append("set_id must junshi-blind-v2")
    if not isinstance(reg.get("registry_id"),str) or not REG_RE.match(reg["registry_id"]): errors.append("registry_id bad")
    declared=_dt(reg.get("declared_at")); now=as_of or declared
    if not declared: errors.append("declared_at bad")
    elif declared>datetime.now(declared.tzinfo)+timedelta(minutes=5): errors.append("declared_at future")
    if reg.get("declared_by") not in SEATS-{"junshi-pipeline"}: errors.append("declared_by bad seat")
    if reg.get("true_number")!="0/31": errors.append("true_number must 0/31")
    if reg.get("price") is not None: errors.append("price must null")
    if reg.get("flips_true_number") is not False: errors.append("flips_true_number must false")
    if reg.get("lights_lit")!=0 or isinstance(reg.get("lights_lit"),bool): errors.append("lights_lit must 0")
    if reg.get("synthetic") is True: errors.append("synthetic never counts")
    elif reg.get("synthetic") is not False: errors.append("synthetic must false")
    risks=reg.get("risks")
    if not isinstance(risks,list) or not risks:
        errors.append("no_risks_record"); return out("invalid")
    ids,titles,prev=set(),set(),0
    counts={k:0 for k in COUNT_KEYS}; counts["total"]=len(risks)
    for r in risks:
        if not isinstance(r,dict): errors.append("risk not object"); continue
        if set(r)!=R_KEYS: errors.append(f"risk keys mismatch {sorted(set(r)^R_KEYS)}")
        m=R_RE.match(r["risk_id"]) if isinstance(r.get("risk_id"),str) else None
        if not m: errors.append("risk_id bad"); continue
        n=int(m.group(1))
        if r["risk_id"] in ids: errors.append("duplicate risk_id "+r["risk_id"])
        ids.add(r["risk_id"])
        if n<=prev: errors.append("risk ids must strictly increase")
        prev=n
        if not _real(r.get("title")): errors.append(r["risk_id"]+" title not real")
        elif r["title"].strip().lower() in titles: errors.append("duplicate title")
        else: titles.add(r["title"].strip().lower())
        if r.get("category") not in CATS: errors.append(r["risk_id"]+" category bad")
        for f in ("likelihood","impact"):
            v=r.get(f)
            if isinstance(v,bool) or not isinstance(v,int) or not 1<=v<=5: errors.append(r["risk_id"]+f" {f} must int 1-5")
        if r.get("owner") not in SEATS: errors.append(r["risk_id"]+" owner bad")
        st=r.get("status")
        if st not in STATUSES: errors.append(r["risk_id"]+" status bad"); continue
        counts[st]+=1
        if not _real(r.get("mitigation")): errors.append(r["risk_id"]+" mitigation not real")
        due=_dt(r.get("review_due_at"))
        if not due: errors.append(r["risk_id"]+" review_due_at bad")
        score=(r["likelihood"]*r["impact"]) if all(isinstance(r.get(f),int) and not isinstance(r.get(f),bool) for f in ("likelihood","impact")) else 0
        if st in ("open","mitigating"):
            pending.append(r["risk_id"])
            if r.get("evidence_hash") is not None: errors.append(r["risk_id"]+" open risk must not carry evidence")
            if score>=15: high.append(r["risk_id"])
            if due and now and due<now: overdue.append(r["risk_id"])
        if st in ("mitigated","closed"):
            if not isinstance(r.get("evidence_hash"),str) or not HASH_RE.match(r["evidence_hash"]): errors.append(r["risk_id"]+" mitigated needs evidence_hash")
        if st=="accepted":
            if r.get("accepted_by") not in ("deeprhys-chair","user-helmsman"): errors.append(r["risk_id"]+" accepted only chair/helmsman")
        elif r.get("accepted_by") is not None: errors.append(r["risk_id"]+" accepted_by only when accepted")
    counts["high_open"]=len(high); counts["overdue"]=len(overdue)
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
