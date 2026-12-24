#!/usr/bin/env python3
"""备份保管链校验（图纸行:备份，只本地只读，永不联网/删除/解密）。
分工：backup_owners 管责任席，backup_contacts 管联系面，backup_archive 管归档登记；
本件专管加密包保管链——包在谁手里、交接是否连续、封条是否完好。
保管链对平 != 已备份 != 可恢复：flips_true_number/restorable 恒 false，
真数仍 0/4，price=null；synthetic 永不计真，空册明报 no_custody_register。
口径：custody_id 唯一；每包交接按时递增且后一棒 from_seat 必须等于前一棒
to_seat（断链点名）；from!=to；package_hash 64hex 且同包恒定（换包冒充判错）；
seal_intact 必须 bool，破封须实文 note 且 public_claim 禁止；
purpose 只许 store/verify/return；声明总数/包数/破封数派生对平；
checked_at 超 36 小时明报 stale_custody_register；custody_hash 复算防改口；
凭证字段递归拒绝只报字段名不回显。退出码 0 对平 / 1 无效·断链·破封·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-custody-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PURPOSES = ("store", "verify", "return")
REQUIRED_KEYS = {"custody_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","entries","declared_total","declared_packages","declared_broken_seals","public_claim","custody_hash","price"}
ENTRY_KEYS = {"custody_id","package_id","package_hash","from_seat","to_seat","transferred_at","seal_intact","purpose","note"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key")
_ID_RE = re.compile(r"^custody-\d{4}-\d{2}-\d{2}$"); _C_RE = re.compile(r"^custody-\d{4,}$")
_HASH_RE = re.compile(r"^[0-9a-f]{64}$"); _PLACEHOLDERS = {"","todo","tbd","n/a","none","待定","无"}
def _parse_dt(t):
    if not isinstance(t,str): return None
    try: dt=datetime.fromisoformat(t.replace("Z","+00:00"))
    except ValueError: return None
    return dt if dt.tzinfo is not None else None
def _real_text(v): return isinstance(v,str) and v.strip().lower() not in _PLACEHOLDERS and len(v.strip())>=4
def _credential_fields(obj,path=""):
    found=[]
    if isinstance(obj,dict):
        for k,v in obj.items():
            p=f"{path}.{k}" if path else str(k)
            if any(h in str(k).lower() for h in CREDENTIAL_HINTS): found.append(p)
            found+=_credential_fields(v,p)
    elif isinstance(obj,list):
        for i,v in enumerate(obj): found+=_credential_fields(v,f"{path}[{i}]")
    return found
def custody_hash(entries):
    canon=json.dumps(entries,ensure_ascii=False,sort_keys=True,separators=(",",":"))
    return hashlib.sha256(canon.encode("utf-8")).hexdigest()
def check_register(reg,now=None):
    errors,warnings=[],[]; now=now or datetime.now(CST)
    if not isinstance(reg,dict): return ["register_not_object"],warnings,{}
    creds=_credential_fields(reg)
    if creds: errors.append(f"credential_fields_rejected:{sorted(creds)}")
    extra=sorted(set(reg)-REQUIRED_KEYS); missing=sorted(REQUIRED_KEYS-set(reg))
    if extra: errors.append(f"extra_keys:{extra}")
    if missing: errors.append(f"missing_keys:{missing}"); return errors,warnings,{}
    if reg["custody_version"]!=VERSION: errors.append("custody_version_mismatch")
    if reg["kind"]!=KIND: errors.append("kind_mismatch")
    if not isinstance(reg["register_id"],str) or not _ID_RE.match(reg["register_id"]): errors.append("register_id_invalid")
    if reg["price"] is not None: errors.append("price_must_be_null")
    if reg["synthetic"] is not False: errors.append("synthetic_never_counts")
    if reg["compiled_by"] not in SEATS or reg["verified_by"] not in SEATS: errors.append("seat_invalid")
    elif reg["compiled_by"]==reg["verified_by"]: errors.append("compiler_equals_verifier")
    checked=_parse_dt(reg["checked_at"])
    if checked is None: errors.append("checked_at_invalid")
    else:
        if checked>now+timedelta(minutes=5): errors.append("checked_at_in_future")
        if now-checked>timedelta(hours=36): warnings.append("stale_custody_register")
    entries=reg["entries"]
    if not isinstance(entries,list): errors.append("entries_not_list"); return errors,warnings,{}
    if not entries: warnings.append("no_custody_register")
    seen=set(); packages={}; broken=0
    for i,e in enumerate(entries):
        if not isinstance(e,dict): errors.append(f"entry_not_object:{i}"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"entry_keys_invalid:{i}"); continue
        cid=e["custody_id"]
        if not isinstance(cid,str) or not _C_RE.match(cid): errors.append(f"custody_id_invalid:{i}")
        elif cid in seen: errors.append(f"custody_id_duplicate:{cid}")
        seen.add(cid)
        if not _real_text(e["package_id"]): errors.append(f"package_id_invalid:{cid}")
        if not isinstance(e["package_hash"],str) or not _HASH_RE.match(e["package_hash"]): errors.append(f"package_hash_invalid:{cid}")
        if e["from_seat"] not in SEATS or e["to_seat"] not in SEATS: errors.append(f"seat_invalid:{cid}")
        elif e["from_seat"]==e["to_seat"]: errors.append(f"self_transfer:{cid}")
        if e["purpose"] not in PURPOSES: errors.append(f"purpose_invalid:{cid}")
        t=_parse_dt(e["transferred_at"])
        if t is None: errors.append(f"transferred_at_invalid:{cid}")
        elif checked and t>checked: errors.append(f"transferred_after_checked:{cid}")
        if not isinstance(e["seal_intact"],bool): errors.append(f"seal_intact_not_bool:{cid}")
        elif e["seal_intact"] is False:
            broken+=1
            if not _real_text(e["note"]): errors.append(f"broken_seal_note_required:{cid}")
        elif e["note"] is not None and not _real_text(e["note"]): errors.append(f"note_invalid:{cid}")
        packages.setdefault(e["package_id"],[]).append((t,e))
    holders={}
    for pid,items in packages.items():
        hashes={e["package_hash"] for _,e in items}
        if len(hashes)>1: errors.append(f"package_hash_changed:{pid}")
        timed=[(t,e) for t,e in items if t is not None]
        timed.sort(key=lambda x:x[0])
        for (t1,e1),(t2,e2) in zip(timed,timed[1:]):
            if t2<=t1: errors.append(f"transfer_time_not_increasing:{e2['custody_id']}")
            if e2["from_seat"]!=e1["to_seat"]: errors.append(f"custody_chain_broken:{e2['custody_id']}")
        if timed: holders[pid]=timed[-1][1]["to_seat"]
    for key,derived in (("declared_total",len(entries)),("declared_packages",len(packages)),("declared_broken_seals",broken)):
        v=reg[key]
        if isinstance(v,bool) or not isinstance(v,int): errors.append(f"{key}_not_int")
        elif v!=derived: errors.append(f"{key}_mismatch:{v}!={derived}")
    if reg["custody_hash"]!=custody_hash(entries): errors.append("custody_hash_mismatch")
    if reg["public_claim"] is True and (broken or not entries or warnings): errors.append("public_claim_not_allowed")
    elif not isinstance(reg["public_claim"],bool): errors.append("public_claim_not_bool")
    derived={"total":len(entries),"packages":len(packages),"broken_seals":broken,"current_holders":holders,"true_number":"0/4","restorable":False,"flips_true_number":False,"price":None}
    return errors,warnings,derived
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"status":"no_custody_register","true_number":"0/4","restorable":False,"flips_true_number":False,"price":None},ensure_ascii=False)); return 1
    try: reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc: print(json.dumps({"status":"unreadable","error":type(exc).__name__})); return 2
    errors,warnings,derived=check_register(reg)
    ok=not errors and not warnings and derived.get("total",0)>0 and derived.get("broken_seals",1)==0
    print(json.dumps({"status":"ok" if ok else "not_ok","errors":errors,"warnings":warnings,**derived},ensure_ascii=False))
    return 0 if ok else 1
if __name__=="__main__": sys.exit(main())
