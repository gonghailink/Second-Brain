#!/usr/bin/env python3
"""Junshi access register check.
军师盲测 v2 访问册: 与 owners(责任席)/handoffs(交接)/risks(风险)
分工, 专管谁能碰哪类材料——授权/级别/到期/撤销。管线永不
碰题册与密封(防泄题)。访问对版 != 已点灯, lights_lit 恒 0,
真数恒 0/31, price null, flips false。只校验, 不联网。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta
from pathlib import Path
REG_RE=re.compile(r"^junshi-blind-v2-access-([1-9][0-9]*)$")
G_RE=re.compile(r"^junshi-grant-([1-9][0-9]*)$")
SEATS={"liudi-seat","deeprhys-chair","sentinel","junshi-pipeline","user-helmsman"}
RES={"questions","seal","answers","scores","verdict","registry"}
LEVELS={"read","write","approve"}
STATUSES={"active","revoked","expired"}
# 资源写/批权限的责任席: 出题六弟, 密封哨兵, 答题管线, 评分/裁定主席
WRITE_OWNER={"questions":"liudi-seat","seal":"sentinel","answers":"junshi-pipeline","scores":"deeprhys-chair","verdict":"deeprhys-chair","registry":"deeprhys-chair"}
CRED=("token","secret","password","api_key","credential","private_key","passwd")
PLACE={"todo","tbd","xxx","placeholder","待定","占位"}
REG_KEYS={"set_id","registry_id","declared_at","declared_by","grants","declared_counts","registry_hash","true_number","price","synthetic","flips_true_number","lights_lit"}
G_KEYS={"grant_id","subject","resource","level","granted_by","granted_at","expires_at","status","revoked_by","revoked_at","revoke_reason","contains_sealed_content"}
COUNT_KEYS={"total","active","revoked","expired","overdue_active"}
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
    out=lambda st,counts={}: {"status":st,"errors":errors,"pending":pending,"overdue_active":overdue,"counts":counts,"true_number":"0/31","lights_lit":0,"price":None,"flips_true_number":False}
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
    grants=reg.get("grants")
    if not isinstance(grants,list) or not grants:
        errors.append("no_access_record"); return out("invalid")
    ids,tuples,prev=set(),set(),0
    counts={k:0 for k in COUNT_KEYS}; counts["total"]=len(grants)
    for g in grants:
        if not isinstance(g,dict): errors.append("grant not object"); continue
        if set(g)!=G_KEYS: errors.append(f"grant keys mismatch {sorted(set(g)^G_KEYS)}")
        m=G_RE.match(g["grant_id"]) if isinstance(g.get("grant_id"),str) else None
        if not m: errors.append("grant_id bad"); continue
        n=int(m.group(1)); gid=g["grant_id"]
        if gid in ids: errors.append("duplicate grant_id "+gid)
        ids.add(gid)
        if n<=prev: errors.append("grant ids must strictly increase")
        prev=n
        subj,res,lv=g.get("subject"),g.get("resource"),g.get("level")
        if subj not in SEATS: errors.append(gid+" subject bad")
        if res not in RES: errors.append(gid+" resource bad")
        if lv not in LEVELS: errors.append(gid+" level bad")
        # 防泄题: 管线永不碰题册/密封, 任何级别
        if subj=="junshi-pipeline" and res in ("questions","seal"):
            errors.append(gid+" pipeline must never access questions/seal")
        # 写/批只给责任席 (主席/掌舵人可批)
        if res in WRITE_OWNER and lv=="write" and subj!=WRITE_OWNER[res]:
            errors.append(gid+f" write {res} only {WRITE_OWNER[res]}")
        if lv=="approve" and subj not in ("deeprhys-chair","user-helmsman"):
            errors.append(gid+" approve only chair/helmsman")
        if g.get("granted_by") not in ("deeprhys-chair","user-helmsman"):
            errors.append(gid+" granted_by must chair/helmsman")
        if g.get("granted_by")==subj and subj not in ("deeprhys-chair","user-helmsman"):
            errors.append(gid+" no self grant")
        ga,ea=_dt(g.get("granted_at")),_dt(g.get("expires_at"))
        if not ga: errors.append(gid+" granted_at bad")
        if not ea: errors.append(gid+" expires_at bad (no permanent grant)")
        elif ga and ea<=ga: errors.append(gid+" expires_at must after granted_at")
        if g.get("contains_sealed_content") is not False:
            errors.append(gid+" contains_sealed_content must explicit false")
        st=g.get("status")
        if st not in STATUSES: errors.append(gid+" status bad"); continue
        counts[st]+=1
        if st=="active":
            if g.get("revoked_by") is not None or g.get("revoked_at") is not None or g.get("revoke_reason") is not None:
                errors.append(gid+" active must not carry revoke fields")
            key=(subj,res,lv)
            if key in tuples: errors.append(gid+" duplicate active grant tuple")
            tuples.add(key)
            if ea and now and ea<now:
                overdue.append(gid); pending.append(gid)
        elif st=="revoked":
            if g.get("revoked_by") not in ("deeprhys-chair","user-helmsman","sentinel"):
                errors.append(gid+" revoked_by bad")
            ra=_dt(g.get("revoked_at"))
            if not ra: errors.append(gid+" revoked_at bad")
            elif ga and ra<ga: errors.append(gid+" revoked before granted")
            if not _real(g.get("revoke_reason")): errors.append(gid+" revoke_reason not real")
        elif st=="expired":
            if ea and now and ea>now: errors.append(gid+" expired before expires_at")
            if g.get("revoked_by") is not None or g.get("revoke_reason") is not None:
                errors.append(gid+" expired is not revoked")
    counts["overdue_active"]=len(overdue)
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
