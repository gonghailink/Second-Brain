#!/usr/bin/env python3
"""Junshi owner check: validate stage owner/backup assignment registry.

军师盲测 v2 阶段责任登记一道闸: stage_check 管单步推进该谁做,
blocker_check 管卡点有主; 本件专管 OWNERS.json 本身——11 阶段每段
有主有备、主备异席、关键段钉死席位、认领有回执、移交有链.
只校验, 永不认领/移交/推进/点灯/翻真数: VALID_OWNERS != 已开工,
真数恒 0/31, price 恒 null. 入仓注意语义线已有 scripts/owner_check.py,
本件须改名如 scripts/junshi_owner_check.py.
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import ledger_check as lc
HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
HASH_RE = lc.HASH_RE
STAGES = ["roles","capability","authoring_order","questions","seal","dispatch","submit","unseal","scores","judgement","lights"]
SEATS = {"user-helmsman","deeprhys-chair","liudi-seat","sentinel","junshi-pipeline"}
# 钉死席位: 出题六弟/答题管线/评分判定点灯主席/开封哨兵见证
PINNED = {"questions":"liudi-seat","submit":"junshi-pipeline","scores":"deeprhys-chair","judgement":"deeprhys-chair","lights":"deeprhys-chair","unseal":"sentinel","seal":"deeprhys-chair"}
ID_RE = re.compile(r"^junshi-blind-v2-owners-[1-9][0-9]*$")
PLACEHOLDER_RE = re.compile(r"^(todo|tbd|pending|待定|待补|占位|xxx+|\.+|-+)$", re.I)
TOP_KEYS = {"set_id","registry_id","declared_at","declared_by","assignments","declared_assigned","declared_acked","registry_hash","true_number","price","synthetic","flips_true_number"}
ENTRY_KEYS = {"stage","owner","backup","acked_at","ack_hash","transfers"}
TRANSFER_KEYS = {"from_seat","to_seat","at","reason","evidence_hash"}
CRED_RE = re.compile(r"(token|secret|password|passwd|api[_-]?key|credential|private[_-]?key|access[_-]?key)", re.I)

def parse_ts(v):
    if not isinstance(v,str): return None
    try:
        d=datetime.fromisoformat(v.replace("Z","+00:00"))
    except ValueError: return None
    return d if d.tzinfo else None

def canon_hash(obj, drop):
    c={k:v for k,v in obj.items() if k!=drop}
    return hashlib.sha256(json.dumps(c,ensure_ascii=False,sort_keys=True,separators=(",",":")).encode()).hexdigest()

def scan_cred(obj, path=""):
    hits=[]
    if isinstance(obj,dict):
        for k,v in obj.items():
            if CRED_RE.search(str(k)): hits.append(f"{path}.{k}" if path else str(k))
            hits+=scan_cred(v, f"{path}.{k}" if path else str(k))
    elif isinstance(obj,list):
        for i,v in enumerate(obj): hits+=scan_cred(v,f"{path}[{i}]")
    return hits

def check_owner(data, as_of=None, max_age_days=7):
    errs=[]; pending=[]
    if not isinstance(data,dict): return {"status":"invalid","errors":["not_object"],"true_number":"0/31","price":None,"flips_true_number":False}
    cred=scan_cred(data)
    if cred: errs.append("credential_fields:"+",".join(sorted(cred)))
    extra=set(data)-TOP_KEYS
    if extra: errs.append("unknown_fields:"+",".join(sorted(extra)))
    if data.get("synthetic") is True: errs.append("synthetic_not_counted")
    if data.get("flips_true_number") not in (None,False): errs.append("flips_claimed")
    if data.get("price") is not None: errs.append("price_not_null")
    if data.get("true_number")!="0/31": errs.append("true_number_not_0_31")
    if data.get("set_id")!="junshi-blind-v2": errs.append("set_id_mismatch")
    if not ID_RE.match(str(data.get("registry_id",""))): errs.append("registry_id_bad")
    if data.get("declared_by")!="deeprhys-chair": errs.append("declared_by_not_chair")
    declared=parse_ts(data.get("declared_at"))
    if declared is None: errs.append("declared_at_bad")
    now=as_of or datetime.now(timezone.utc)
    if declared:
        if declared>now+timedelta(minutes=5): errs.append("declared_in_future")
        elif now-declared>timedelta(days=max_age_days): pending.append("stale_owners")
    assigns=data.get("assignments")
    if not isinstance(assigns,list): assigns=[]; errs.append("assignments_not_list")
    seen=[]; acked=0
    for a in assigns:
        if not isinstance(a,dict): errs.append("assignment_not_object"); continue
        ex=set(a)-ENTRY_KEYS
        if ex: errs.append("assignment_unknown:"+",".join(sorted(ex)))
        st=a.get("stage"); seen.append(st)
        if st not in STAGES: errs.append(f"stage_unknown:{st}"); continue
        owner,backup=a.get("owner"),a.get("backup")
        if owner not in SEATS: errs.append(f"owner_unknown:{st}")
        if backup not in SEATS: errs.append(f"backup_unknown:{st}")
        if owner and owner==backup: errs.append(f"owner_eq_backup:{st}")
        if owner=="user-helmsman": errs.append(f"helmsman_not_stage_owner:{st}")
        if st in PINNED and owner!=PINNED[st]: errs.append(f"pinned_owner_mismatch:{st}")
        # 独立性: 出题人不得备评分, 答题管线不得备开封/评分
        if st in ("scores","judgement") and backup in ("liudi-seat","junshi-pipeline"): errs.append(f"backup_not_independent:{st}")
        if st=="unseal" and backup=="junshi-pipeline": errs.append("backup_not_independent:unseal")
        ack=parse_ts(a.get("acked_at")) if a.get("acked_at") else None
        if a.get("acked_at") and ack is None: errs.append(f"acked_at_bad:{st}")
        if ack:
            acked+=1
            if declared and ack<declared: errs.append(f"ack_before_declared:{st}")
            if ack>now+timedelta(minutes=5): errs.append(f"ack_in_future:{st}")
            if not HASH_RE.match(str(a.get("ack_hash",""))): errs.append(f"ack_hash_bad:{st}")
        elif a.get("ack_hash"): errs.append(f"ack_hash_without_ack:{st}")
        else: pending.append(f"unacked:{st}")
        transfers=a.get("transfers",[])
        if not isinstance(transfers,list): errs.append(f"transfers_not_list:{st}"); transfers=[]
        cur=owner; last=None
        for t in transfers:
            if not isinstance(t,dict): errs.append(f"transfer_not_object:{st}"); continue
            ex=set(t)-TRANSFER_KEYS
            if ex: errs.append("transfer_unknown:"+",".join(sorted(ex)))
            if t.get("from_seat")!=cur: errs.append(f"transfer_chain_broken:{st}")
            if t.get("to_seat") not in SEATS or t.get("to_seat")==cur: errs.append(f"transfer_to_bad:{st}")
            if st in PINNED and t.get("to_seat")!=PINNED[st]: errs.append(f"transfer_breaks_pin:{st}")
            at=parse_ts(t.get("at"))
            if at is None: errs.append(f"transfer_at_bad:{st}")
            elif last and at<=last: errs.append(f"transfer_time_order:{st}")
            if at: last=at
            reason=str(t.get("reason","")).strip()
            if len(reason)<4 or PLACEHOLDER_RE.match(reason): errs.append(f"transfer_reason_bad:{st}")
            if not HASH_RE.match(str(t.get("evidence_hash",""))): errs.append(f"transfer_evidence_bad:{st}")
            cur=t.get("to_seat")
    if seen!=STAGES: errs.append("stages_not_exact_11_in_order")
    if data.get("declared_assigned")!=len(assigns): errs.append("declared_assigned_mismatch")
    if data.get("declared_acked")!=acked: errs.append("declared_acked_mismatch")
    if data.get("registry_hash")!=canon_hash(data,"registry_hash"): errs.append("registry_hash_mismatch")
    status="invalid" if errs else ("pending" if pending else "valid_owners")
    return {"status":status,"errors":errs,"pending":pending,"assigned":len(assigns),"acked":acked,"true_number":"0/31","price":None,"flips_true_number":False}

def main(argv=None):
    p=argparse.ArgumentParser(); p.add_argument("path",nargs="?",default=str(ROOT/"OWNERS.json")); p.add_argument("--max-age-days",type=int,default=7)
    a=p.parse_args(argv)
    try: data=json.loads(Path(a.path).read_text(encoding="utf-8"))
    except FileNotFoundError:
        print("HOLD_NOT_RECORDED missing=3 true=0/31"); return 1
    except Exception as e:
        print(f"unreadable {type(e).__name__}"); return 2
    r=check_owner(data,max_age_days=a.max_age_days); print(json.dumps(r,ensure_ascii=False,sort_keys=True))
    return 0 if r["status"]=="valid_owners" else 1
if __name__=="__main__": raise SystemExit(main())
