#!/usr/bin/env python3
"""Junshi backup check: validate sealed-artifact backup registry.

军师盲测 v2 密封实件备份登记一道闸: registry_check 管全链实件索引,
history_check 管观测史, owner_check 管阶段责任; 本件专管 BACKUPS.json
本身——每件密封实件有几份备份副本, 副本哈希与原件对平, 异地异席
存放, 恢复演练有回执. 只校验, 永不备份/恢复/解密/点灯/翻真数:
VALID_BACKUPS != 已恢复, 真数恒 0/31, price 恒 null.
入仓注意备份线已有 scripts/backup_*_check.py, 本件须改名如
scripts/junshi_backup_check.py 防撞名; import 同目录 ledger_check.
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import ledger_check as lc
HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
HASH_RE = lc.HASH_RE
SEATS = {"user-helmsman","deeprhys-chair","liudi-seat","sentinel","junshi-pipeline"}
# 须备份的密封实件类别 (与 registry 阶段实件对齐, 明文内容永不入登记)
KINDS = {"roles","questions","seal","dispatch","submit","unseal","scores","judgement","lights","ledger"}
STORES = {"github-shelf","r2-cold","local-vault","artifacts"}
ID_RE = re.compile(r"^junshi-blind-v2-backups-[1-9][0-9]*$")
PLACEHOLDER_RE = re.compile(r"^(todo|tbd|pending|待定|待补|占位|xxx+|\.+|-+)$", re.I)
TOP_KEYS = {"set_id","registry_id","declared_at","declared_by","backups","declared_artifacts","declared_copies","registry_hash","true_number","price","synthetic","flips_true_number"}
ENTRY_KEYS = {"kind","artifact_hash","artifact_bytes","copies"}
COPY_KEYS = {"store","holder","copy_hash","copy_bytes","backed_up_at","restore_drill_at","restore_hash","encrypted"}
CRED_RE = re.compile(r"(token|secret|password|passwd|api[_-]?key|credential|private[_-]?key|access[_-]?key|plaintext|content|answer_text)", re.I)

def parse_ts(v):
    if not isinstance(v,str): return None
    try: d=datetime.fromisoformat(v.replace("Z","+00:00"))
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

def check_backup(data, as_of=None, max_age_days=7, min_copies=2):
    errs=[]; pending=[]
    if not isinstance(data,dict): return {"status":"invalid","errors":["not_object"],"true_number":"0/31","price":None,"flips_true_number":False}
    cred=scan_cred(data)
    if cred: errs.append("credential_or_content_fields:"+",".join(sorted(cred)))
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
        elif now-declared>timedelta(days=max_age_days): pending.append("stale_backups")
    backups=data.get("backups")
    if not isinstance(backups,list): backups=[]; errs.append("backups_not_list")
    if not backups and not errs: pending.append("no_backups_recorded")
    seen_kinds=set(); seen_hash=set(); total_copies=0
    for b in backups:
        if not isinstance(b,dict): errs.append("backup_not_object"); continue
        ex=set(b)-ENTRY_KEYS
        if ex: errs.append("backup_unknown:"+",".join(sorted(ex)))
        kind=b.get("kind")
        if kind not in KINDS: errs.append(f"kind_unknown:{kind}"); continue
        if kind in seen_kinds: errs.append(f"kind_duplicate:{kind}")
        seen_kinds.add(kind)
        ah=str(b.get("artifact_hash",""))
        if not HASH_RE.match(ah): errs.append(f"artifact_hash_bad:{kind}")
        elif ah in seen_hash: errs.append(f"artifact_hash_reused:{kind}")
        seen_hash.add(ah)
        ab=b.get("artifact_bytes")
        if not isinstance(ab,int) or isinstance(ab,bool) or ab<=0: errs.append(f"artifact_bytes_bad:{kind}")
        copies=b.get("copies")
        if not isinstance(copies,list): errs.append(f"copies_not_list:{kind}"); copies=[]
        total_copies+=len(copies)
        if len(copies)<min_copies: pending.append(f"under_copied:{kind}:{len(copies)}/{min_copies}")
        stores=set(); holders=set(); drilled=0
        for c in copies:
            if not isinstance(c,dict): errs.append(f"copy_not_object:{kind}"); continue
            ex=set(c)-COPY_KEYS
            if ex: errs.append("copy_unknown:"+",".join(sorted(ex)))
            if c.get("store") not in STORES: errs.append(f"store_unknown:{kind}")
            stores.add(c.get("store")); holders.add(c.get("holder"))
            if c.get("holder") not in SEATS: errs.append(f"holder_unknown:{kind}")
            # 密封实件副本哈希/字节须与原件逐字对平, 不许备份成另一件
            if c.get("copy_hash")!=ah: errs.append(f"copy_hash_mismatch:{kind}")
            if c.get("copy_bytes")!=ab: errs.append(f"copy_bytes_mismatch:{kind}")
            if c.get("encrypted") is not True: errs.append(f"copy_not_encrypted:{kind}")
            at=parse_ts(c.get("backed_up_at"))
            if at is None: errs.append(f"backed_up_at_bad:{kind}")
            elif at>now+timedelta(minutes=5): errs.append(f"backed_up_in_future:{kind}")
            drill=parse_ts(c.get("restore_drill_at")) if c.get("restore_drill_at") else None
            if c.get("restore_drill_at") and drill is None: errs.append(f"drill_at_bad:{kind}")
            if drill:
                drilled+=1
                if at and drill<at: errs.append(f"drill_before_backup:{kind}")
                if c.get("restore_hash")!=ah: errs.append(f"restore_hash_mismatch:{kind}")
            elif c.get("restore_hash"): errs.append(f"restore_hash_without_drill:{kind}")
        # 双份须异地异席, 同店同席两份不算冗余
        if len(copies)>=2 and len(stores)<2: errs.append(f"copies_same_store:{kind}")
        if len(copies)>=2 and len(holders)<2: errs.append(f"copies_same_holder:{kind}")
        if copies and drilled==0: pending.append(f"never_restore_drilled:{kind}")
    if data.get("declared_artifacts")!=len(backups): errs.append("declared_artifacts_mismatch")
    if data.get("declared_copies")!=total_copies: errs.append("declared_copies_mismatch")
    if data.get("registry_hash")!=canon_hash(data,"registry_hash"): errs.append("registry_hash_mismatch")
    status="invalid" if errs else ("pending" if pending else "valid_backups")
    return {"status":status,"errors":errs,"pending":pending,"artifacts":len(backups),"copies":total_copies,"true_number":"0/31","price":None,"flips_true_number":False}

def main(argv=None):
    p=argparse.ArgumentParser(); p.add_argument("path",nargs="?",default=str(ROOT/"BACKUPS.json")); p.add_argument("--max-age-days",type=int,default=7); p.add_argument("--min-copies",type=int,default=2)
    a=p.parse_args(argv)
    try: data=json.loads(Path(a.path).read_text(encoding="utf-8"))
    except FileNotFoundError:
        print("HOLD_NOT_RECORDED missing=3 true=0/31"); return 1
    except Exception as e:
        print(f"unreadable {type(e).__name__}"); return 2
    r=check_backup(data,max_age_days=a.max_age_days,min_copies=a.min_copies); print(json.dumps(r,ensure_ascii=False,sort_keys=True))
    return 0 if r["status"]=="valid_backups" else 1
if __name__=="__main__": raise SystemExit(main())
