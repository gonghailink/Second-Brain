#!/usr/bin/env python3
"""备份四证轮换册校验（图纸行:备份，只本地只读，永不联网/删除/解密）。
分工：retention 管保留期、keep2 管留最新2包、schedule 管何时跑；
本件专管轮换登记——哪一证的包占哪一档槽位、各档有没有超上限、
最新包有没有被误标过期候选。本件只登记判定，永不执行删除。
轮换对平 != 已备份 != 可恢复：flips_true_number/restorable 恒 false，
真数仍 0/4，price=null；synthetic 永不计真，空册明报 no_rotation_register。
口径：slot_id/package_hash 唯一；proof_ref 只许 sync/decrypt/keep2/version，
四证各须至少一包 retained/protected，缺证派生 missing_proofs 点名；
tier 只许 daily/weekly/monthly，各档 retained+protected 不超册内声明上限，
超限明报 over_cap_tiers；每证最新一包必须 protected，不许标过期候选；
expired_candidate 须实文 expire_reason 且不许 protected，
retained/protected 不许带 expire_reason；deletion_executed 恒 false，
真删过一律判错（删除是保留域，本件不执行也不背书）；
created_at 不晚于 checked_at；声明计数派生对平（bool 冒充 int 判错）；
checked_at 超 36 小时明报 stale_rotation_register；rotation_hash 复算防改口；
凭证字段递归拒绝只报字段名不回显；
public_claim 只许册非空、无缺证、无超限且无陈旧。
退出码 0 对平四证齐无超限 / 1 无效·缺证·超限·陈旧·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-rotation-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
TIERS = ("daily", "weekly", "monthly")
STATUSES = ("retained", "protected", "expired_candidate")
REQUIRED_KEYS = {"rotation_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","caps","entries","declared_total","declared_retained","declared_protected","declared_expired_candidates","public_claim","rotation_hash","price"}
ENTRY_KEYS = {"slot_id","proof_ref","tier","package_hash","created_at","status","expire_reason","deletion_executed"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key")
_ID_RE = re.compile(r"^rotation-\d{4}-\d{2}-\d{2}$")
_SLOT_RE = re.compile(r"^slot-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
_HASH_RE = re.compile(r"^[0-9a-f]{64}$")
def _parse_dt(t):
    if not isinstance(t,str): return None
    try: dt=datetime.fromisoformat(t.replace("Z","+00:00"))
    except ValueError: return None
    return dt if dt.tzinfo is not None else None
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
def rotation_hash(entries):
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
    if reg["rotation_version"]!=VERSION: errors.append("rotation_version_mismatch")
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
        if now-checked>timedelta(hours=36): warnings.append("stale_rotation_register")
    caps=reg["caps"]
    if not isinstance(caps,dict) or set(caps)!=set(TIERS):
        errors.append("caps_invalid"); caps={}
    else:
        for tier in TIERS:
            v=caps[tier]
            if isinstance(v,bool) or not isinstance(v,int) or v<1: errors.append(f"cap_invalid:{tier}")
    entries=reg["entries"]
    if not isinstance(entries,list): errors.append("entries_not_list"); return errors,warnings,{}
    if not entries: warnings.append("no_rotation_register")
    seen_slots=set(); seen_hashes=set()
    counts={"retained":0,"protected":0,"expired_candidate":0}
    tier_kept={tier:0 for tier in TIERS}
    kept_proofs=set(); newest={}
    for i,e in enumerate(entries):
        if not isinstance(e,dict): errors.append(f"entry_not_object:{i}"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"entry_keys_invalid:{i}"); continue
        sid=e["slot_id"]
        if not isinstance(sid,str) or not _SLOT_RE.match(sid): errors.append(f"slot_id_invalid:{i}"); continue
        if sid in seen_slots: errors.append(f"slot_id_duplicate:{sid}")
        seen_slots.add(sid)
        if e["proof_ref"] not in PROOFS: errors.append(f"proof_ref_invalid:{sid}")
        if e["tier"] not in TIERS: errors.append(f"tier_invalid:{sid}")
        ph=e["package_hash"]
        if not isinstance(ph,str) or not _HASH_RE.match(ph): errors.append(f"package_hash_invalid:{sid}")
        elif ph in seen_hashes: errors.append(f"package_hash_duplicate:{sid}")
        else: seen_hashes.add(ph)
        created=_parse_dt(e["created_at"])
        if created is None: errors.append(f"created_at_invalid:{sid}")
        elif checked and created>checked: errors.append(f"created_after_checked:{sid}")
        if e["deletion_executed"] is not False: errors.append(f"deletion_executed_forbidden:{sid}")
        st=e["status"]
        if st not in STATUSES: errors.append(f"status_invalid:{sid}"); continue
        counts[st]+=1
        if st=="expired_candidate":
            if not isinstance(e["expire_reason"],str) or len(e["expire_reason"].strip())<4:
                errors.append(f"expire_reason_required:{sid}")
        else:
            if e["expire_reason"] is not None: errors.append(f"kept_must_not_have_expire_reason:{sid}")
            if e["tier"] in TIERS: tier_kept[e["tier"]]+=1
            if e["proof_ref"] in PROOFS: kept_proofs.add(e["proof_ref"])
        if created and e["proof_ref"] in PROOFS:
            cur=newest.get(e["proof_ref"])
            if cur is None or created>cur[0]: newest[e["proof_ref"]]=(created,sid,st)
    for proof,(created,sid,st) in sorted(newest.items()):
        if st!="protected": errors.append(f"newest_not_protected:{proof}:{sid}")
    missing_proofs=sorted(set(PROOFS)-kept_proofs)
    if entries and missing_proofs: warnings.append(f"missing_proofs:{missing_proofs}")
    over_cap=sorted(tier for tier in TIERS if tier in caps and isinstance(caps.get(tier),int)
                    and not isinstance(caps.get(tier),bool) and tier_kept[tier]>caps[tier])
    if over_cap: warnings.append(f"over_cap_tiers:{over_cap}")
    for key,derived in (("declared_total",len(entries)),("declared_retained",counts["retained"]),
                        ("declared_protected",counts["protected"]),
                        ("declared_expired_candidates",counts["expired_candidate"])):
        v=reg[key]
        if isinstance(v,bool) or not isinstance(v,int): errors.append(f"{key}_not_int")
        elif v!=derived: errors.append(f"{key}_mismatch:{v}!={derived}")
    if reg["rotation_hash"]!=rotation_hash(entries): errors.append("rotation_hash_mismatch")
    if not isinstance(reg["public_claim"],bool): errors.append("public_claim_not_bool")
    elif reg["public_claim"] is True and (missing_proofs or over_cap or not entries or warnings):
        errors.append("public_claim_not_allowed")
    derived={"total":len(entries),**counts,"tier_kept":tier_kept,
             "missing_proofs":missing_proofs,"over_cap_tiers":over_cap,
             "true_number":"0/4","restorable":False,"flips_true_number":False,"price":None}
    return errors,warnings,derived
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"status":"no_rotation_register","true_number":"0/4","restorable":False,"flips_true_number":False,"price":None},ensure_ascii=False)); return 1
    try: reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc: print(json.dumps({"status":"unreadable","error":type(exc).__name__})); return 2
    errors,warnings,derived=check_register(reg)
    ok=not errors and not warnings and derived.get("total",0)>0
    print(json.dumps({"status":"ok" if ok else "not_ok","errors":errors,"warnings":warnings,**derived},ensure_ascii=False))
    return 0 if ok else 1
if __name__=="__main__": sys.exit(main())
