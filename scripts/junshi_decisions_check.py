#!/usr/bin/env python3
"""Junshi decisions register check.
军师盲测 v2 裁定册: 与 letters(信件往来)/milestones(闸门进度)/
questions(题册)分工, 专管主席/掌舵人裁定登记——提议席/裁定席/
结论/理由/证据/取代链/待裁逾期。裁定 approved != 已点灯,
lights_lit 恒 0, 真数恒 0/31, price null, flips false。只校验。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta
from pathlib import Path
REG_RE=re.compile(r"^junshi-blind-v2-decisions-([1-9][0-9]*)$")
D_RE=re.compile(r"^junshi-decision-([1-9][0-9]*)$")
HASH_RE=re.compile(r"^[0-9a-f]{64}$")
SEATS={"liudi-seat","deeprhys-chair","sentinel","junshi-pipeline","user-helmsman"}
DECIDERS={"deeprhys-chair","user-helmsman"}
TOPICS={"promotion","authoring","scoring","roles","dispatch","light","registry","other"}
STATUSES={"pending","approved","rejected","deferred","superseded"}
CRED=("token","secret","password","api_key","credential","private_key","passwd")
PLACE={"todo","tbd","xxx","placeholder","待定","占位"}
REG_KEYS={"set_id","registry_id","declared_at","declared_by","decisions","declared_counts","registry_hash","true_number","price","synthetic","flips_true_number","lights_lit"}
D_KEYS={"decision_id","title","topic","proposed_by","decided_by","status","rationale","decided_at","due_at","revisit_due_at","supersedes","evidence_hash","contains_answer_key","contains_sealed_content"}
COUNT_KEYS={"total","pending","approved","rejected","deferred","superseded","overdue"}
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
    errors,pending,overdue=[],[],[]
    out=lambda st,counts={}: {"status":st,"errors":errors,"pending":pending,"overdue":overdue,"counts":counts,"true_number":"0/31","lights_lit":0,"price":None,"flips_true_number":False}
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
    decisions=reg.get("decisions")
    if not isinstance(decisions,list) or not decisions:
        errors.append("no_decisions_record"); return out("invalid")
    ids,titles,evidence,prev,by_id=set(),set(),set(),0,{}
    counts={k:0 for k in COUNT_KEYS}; counts["total"]=len(decisions)
    for d in decisions:
        if not isinstance(d,dict): errors.append("decision not object"); continue
        if set(d)!=D_KEYS: errors.append(f"decision keys mismatch {sorted(set(d)^D_KEYS)}")
        m=D_RE.match(d["decision_id"]) if isinstance(d.get("decision_id"),str) else None
        if not m: errors.append("decision_id bad"); continue
        n=int(m.group(1)); did=d["decision_id"]
        if did in ids: errors.append("duplicate decision_id "+did)
        ids.add(did); by_id[did]=d
        if n<=prev: errors.append("decision ids must strictly increase")
        prev=n
        if not _real(d.get("title")): errors.append(did+" title not real")
        elif d["title"].strip().lower() in titles: errors.append("duplicate title")
        else: titles.add(d["title"].strip().lower())
        if d.get("topic") not in TOPICS: errors.append(did+" topic bad")
        if d.get("proposed_by") not in SEATS-{"junshi-pipeline"}: errors.append(did+" proposed_by bad seat")
        if d.get("contains_answer_key") is not False: errors.append(did+" contains_answer_key must false")
        if d.get("contains_sealed_content") is not False: errors.append(did+" contains_sealed_content must false")
        st=d.get("status")
        if st not in STATUSES: errors.append(did+" status bad"); continue
        counts[st]+=1
        due=_dt(d.get("due_at")); decided=_dt(d.get("decided_at")); revisit=_dt(d.get("revisit_due_at"))
        if not due: errors.append(did+" due_at bad")
        if st=="pending":
            pending.append(did)
            if d.get("decided_by") is not None or d.get("decided_at") is not None: errors.append(did+" pending must not carry decider/time")
            if d.get("rationale") is not None: errors.append(did+" pending must not carry rationale")
            if d.get("evidence_hash") is not None: errors.append(did+" pending must not carry evidence")
            if d.get("revisit_due_at") is not None: errors.append(did+" revisit only when deferred")
            if due and now and due<now: overdue.append(did)
        else:
            if d.get("decided_by") not in DECIDERS: errors.append(did+" decided only chair/helmsman")
            if not decided: errors.append(did+" decided_at bad")
            elif declared and decided>declared: errors.append(did+" decided_at after declared_at")
            if not _real(d.get("rationale")): errors.append(did+" rationale not real")
        if st=="approved":
            eh=d.get("evidence_hash")
            if not isinstance(eh,str) or not HASH_RE.match(eh): errors.append(did+" approved needs evidence_hash")
            elif eh in evidence: errors.append(did+" duplicate evidence_hash")
            else: evidence.add(eh)
        elif st in ("rejected","deferred") and d.get("evidence_hash") is not None:
            errors.append(did+" evidence only when approved/superseded")
        if st=="deferred":
            if not revisit: errors.append(did+" deferred needs revisit_due_at")
            elif decided and revisit<=decided: errors.append(did+" revisit must be after decided_at")
            if revisit and now and revisit<now: overdue.append(did)
        elif st!="pending" and d.get("revisit_due_at") is not None:
            errors.append(did+" revisit only when deferred")
        sup=d.get("supersedes")
        if sup is not None:
            sm=D_RE.match(sup) if isinstance(sup,str) else None
            if not sm or int(sm.group(1))>=n: errors.append(did+" supersedes must point earlier decision")
            elif sup not in by_id: errors.append(did+" supersedes unknown decision")
            elif by_id[sup].get("status")!="superseded": errors.append(did+" superseded target must be superseded")
    pointed={d.get("supersedes") for d in decisions if isinstance(d,dict)}
    for d in decisions:
        if isinstance(d,dict) and d.get("status")=="superseded" and d.get("decision_id") not in pointed:
            errors.append(str(d.get("decision_id"))+" superseded without successor")
    counts["overdue"]=len(overdue)
    dc=reg.get("declared_counts")
    if not isinstance(dc,dict) or set(dc)!=COUNT_KEYS: errors.append("declared_counts keys mismatch")
    else:
        for k in COUNT_KEYS:
            if isinstance(dc[k],bool) or dc[k]!=counts[k]: errors.append(f"declared {k} {dc[k]} != derived {counts[k]}")
    if reg.get("registry_hash")!=registry_digest(reg): errors.append("registry_hash mismatch")
    if errors: return out("invalid",counts)
    if pending or overdue: return out("pending",counts)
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
