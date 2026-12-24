#!/usr/bin/env python3
"""备份四证恢复目标册校验（图纸行:备份，只本地只读，永不联网/删除/解密）。
分工：backup_schedule 管何时跑，backup_drills 管演练登记，backup_restores 管真实恢复；
本件专管 RPO/RTO 目标——每证最多丢多久数据、最多多久恢复、实测是否达标。
目标对平 != 已备份 != 可恢复：flips_true_number/restorable 恒 false，
真数仍 0/4，price=null；synthetic 永不计真，空册明报 no_objectives_register。
口径：objective_id 唯一；proof_ref 只许 sync/decrypt/keep2/version，四证各须
至少一条，缺证派生 missing_proofs 点名；目标分钟正整数不超 30 天；
状态由实测派生复算：双实测不超目标=met、任一超=breached、任一未测=unmeasured，
声明状态与派生不符判错（超标不许标 met 藏、未测不许标 met 冒充）；
有实测须 evidence_hash 64hex 全册唯一+measured_at 不晚于 checked_at；
全未测不许带证据/实测时刻冒充测过；breached/unmeasured 逐件点名警告；
声明计数派生对平（bool 冒充 int 判错）；checked_at 超 36 小时明报
stale_objectives_register；objectives_hash 复算防改口；凭证字段递归拒绝
只报字段名不回显；public_claim 只许册非空、四证齐、全部 met 且无陈旧。
退出码 0 对平四证齐全达标 / 1 无效·缺证·超标·未测·陈旧·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-objectives-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
STATUSES = ("met", "breached", "unmeasured")
MAX_MINUTES = 30 * 24 * 60
REQUIRED_KEYS = {"objectives_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","entries","declared_total","declared_met","declared_breached","declared_unmeasured","declared_missing_proofs","public_claim","objectives_hash","price"}
ENTRY_KEYS = {"objective_id","proof_ref","asset","owner_seat","rpo_target_minutes","rpo_measured_minutes","rto_target_minutes","rto_measured_minutes","status","measured_at","evidence_hash"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key")
_ID_RE = re.compile(r"^objectives-\d{4}-\d{2}-\d{2}$")
_OBJ_RE = re.compile(r"^obj-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
_HASH_RE = re.compile(r"^[0-9a-f]{64}$")
def _parse_dt(t):
    if not isinstance(t,str): return None
    try: dt=datetime.fromisoformat(t.replace("Z","+00:00"))
    except ValueError: return None
    return dt if dt.tzinfo is not None else None
def _is_int(v): return isinstance(v,int) and not isinstance(v,bool)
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
def objectives_hash(entries):
    canon=json.dumps(entries,ensure_ascii=False,sort_keys=True,separators=(",",":"))
    return hashlib.sha256(canon.encode("utf-8")).hexdigest()
def derive_status(e):
    rpo,rto=e["rpo_measured_minutes"],e["rto_measured_minutes"]
    if rpo is None or rto is None: return "unmeasured"
    if rpo>e["rpo_target_minutes"] or rto>e["rto_target_minutes"]: return "breached"
    return "met"
def check_register(reg,now=None):
    errors,warnings=[],[]; now=now or datetime.now(CST)
    if not isinstance(reg,dict): return ["register_not_object"],warnings,{}
    creds=_credential_fields(reg)
    if creds: errors.append(f"credential_fields_rejected:{sorted(creds)}")
    extra=sorted(set(reg)-REQUIRED_KEYS); missing=sorted(REQUIRED_KEYS-set(reg))
    if extra: errors.append(f"extra_keys:{extra}")
    if missing: errors.append(f"missing_keys:{missing}"); return errors,warnings,{}
    if reg["objectives_version"]!=VERSION: errors.append("objectives_version_mismatch")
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
        if now-checked>timedelta(hours=36): warnings.append("stale_objectives_register")
    entries=reg["entries"]
    if not isinstance(entries,list): errors.append("entries_not_list"); return errors,warnings,{}
    if not entries: warnings.append("no_objectives_register")
    seen=set(); hashes=set(); counts={"met":0,"breached":0,"unmeasured":0}
    covered=set(); breached=[]; unmeasured=[]
    for i,e in enumerate(entries):
        if not isinstance(e,dict): errors.append(f"entry_not_object:{i}"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"entry_keys_invalid:{i}"); continue
        oid=e["objective_id"]
        if not isinstance(oid,str) or not _OBJ_RE.match(oid): errors.append(f"objective_id_invalid:{i}"); continue
        if oid in seen: errors.append(f"objective_id_duplicate:{oid}")
        seen.add(oid)
        if e["proof_ref"] not in PROOFS: errors.append(f"proof_ref_invalid:{oid}")
        else: covered.add(e["proof_ref"])
        if not isinstance(e["asset"],str) or len(e["asset"].strip())<4: errors.append(f"asset_required:{oid}")
        if e["owner_seat"] not in SEATS: errors.append(f"owner_seat_invalid:{oid}")
        ok=True
        for key in ("rpo_target_minutes","rto_target_minutes"):
            v=e[key]
            if not _is_int(v) or not 1<=v<=MAX_MINUTES: errors.append(f"{key}_invalid:{oid}"); ok=False
        for key in ("rpo_measured_minutes","rto_measured_minutes"):
            v=e[key]
            if v is not None and (not _is_int(v) or v<0): errors.append(f"{key}_invalid:{oid}"); ok=False
        if e["status"] not in STATUSES: errors.append(f"status_invalid:{oid}"); ok=False
        if not ok: continue
        derived_status=derive_status(e); counts[derived_status]+=1
        if e["status"]!=derived_status: errors.append(f"status_mismatch:{oid}:{e['status']}!={derived_status}")
        if derived_status=="breached": breached.append(oid)
        if derived_status=="unmeasured": unmeasured.append(oid)
        any_measured=e["rpo_measured_minutes"] is not None or e["rto_measured_minutes"] is not None
        if any_measured:
            h=e["evidence_hash"]
            if not isinstance(h,str) or not _HASH_RE.match(h): errors.append(f"evidence_hash_required:{oid}")
            elif h in hashes: errors.append(f"evidence_hash_duplicate:{oid}")
            else: hashes.add(h)
            measured=_parse_dt(e["measured_at"])
            if measured is None: errors.append(f"measured_at_invalid:{oid}")
            elif checked and measured>checked: errors.append(f"measured_after_checked:{oid}")
        else:
            if e["evidence_hash"] is not None: errors.append(f"unmeasured_must_not_have_evidence:{oid}")
            if e["measured_at"] is not None: errors.append(f"unmeasured_must_not_have_measured_at:{oid}")
    missing_proofs=sorted(set(PROOFS)-covered) if entries else sorted(PROOFS)
    if entries and missing_proofs: warnings.append(f"missing_proofs:{missing_proofs}")
    if breached: warnings.append(f"breached_objectives:{sorted(breached)}")
    if unmeasured: warnings.append(f"unmeasured_objectives:{sorted(unmeasured)}")
    for key,derived in (("declared_total",len(entries)),("declared_met",counts["met"]),
                        ("declared_breached",counts["breached"]),("declared_unmeasured",counts["unmeasured"]),
                        ("declared_missing_proofs",len(missing_proofs) if entries else 4)):
        v=reg[key]
        if isinstance(v,bool) or not isinstance(v,int): errors.append(f"{key}_not_int")
        elif v!=derived: errors.append(f"{key}_mismatch:{v}!={derived}")
    if reg["objectives_hash"]!=objectives_hash(entries): errors.append("objectives_hash_mismatch")
    if not isinstance(reg["public_claim"],bool): errors.append("public_claim_not_bool")
    elif reg["public_claim"] is True and (missing_proofs or breached or unmeasured or not entries or warnings):
        errors.append("public_claim_not_allowed")
    derived={"total":len(entries),**counts,"missing_proofs":missing_proofs,
             "breached_objectives":sorted(breached),"unmeasured_objectives":sorted(unmeasured),
             "true_number":"0/4","restorable":False,"flips_true_number":False,"price":None}
    return errors,warnings,derived
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"status":"no_objectives_register","true_number":"0/4","restorable":False,"flips_true_number":False,"price":None},ensure_ascii=False)); return 1
    try: reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc: print(json.dumps({"status":"unreadable","error":type(exc).__name__})); return 2
    errors,warnings,derived=check_register(reg)
    ok=not errors and not warnings and derived.get("total",0)>0
    print(json.dumps({"status":"ok" if ok else "not_ok","errors":errors,"warnings":warnings,**derived},ensure_ascii=False))
    return 0 if ok else 1
if __name__=="__main__": sys.exit(main())
