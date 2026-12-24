#!/usr/bin/env python3
"""备份四证不可变锁册校验（图纸行:备份，只本地只读，永不联网/删除/解密）。
分工：retention 管保留期、rotation 管槽位轮换、custody 管钥匙保管；
本件专管不可变锁登记——哪一证的包被什么锁锁住、锁到何时、
谁有权提前释放。锁登记对平 != 已备份 != 可恢复：
flips_true_number/restorable 恒 false，真数仍 0/4，price=null；
synthetic 永不计真，空册明报 no_immutability_register。
口径：lock_id/package_hash 唯一；proof_ref 只许 sync/decrypt/keep2/version，
四证各须至少一包 locked，缺证派生 missing_proofs 点名；
lock_mode 只许 governance/compliance/legal_hold：
compliance 锁到期前任何人不得释放（释放字段必须空、到期只能 expired）；
governance 提前释放只许主席/掌舵人批准且须实文理由；
legal_hold 无到期日（lock_until 恒 null），释放只许掌舵人批准；
locked 包 lock_until 必须晚于 checked_at（legal_hold 除外），
expired 必须已到期且非 legal_hold；每证最新一包必须 locked；
声明计数派生对平（bool 冒充 int 判错）；
checked_at 超 36 小时明报 stale_immutability_register；
immutability_hash 复算防改口；凭证字段递归拒绝只报字段名不回显；
public_claim 只许册非空、四证齐锁且无陈旧。
退出码 0 对平四证齐锁 / 1 无效·缺证·陈旧·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-immutability-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
MODES = ("governance", "compliance", "legal_hold")
STATUSES = ("locked", "released", "expired")
REQUIRED_KEYS = {"immutability_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","entries","declared_total","declared_locked","declared_released","declared_expired","public_claim","immutability_hash","price"}
ENTRY_KEYS = {"lock_id","proof_ref","package_hash","lock_mode","locked_at","lock_until","status","release_approved_by","release_reason"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key")
_ID_RE = re.compile(r"^immutability-\d{4}-\d{2}-\d{2}$")
_LOCK_RE = re.compile(r"^lock-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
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
def immutability_hash(entries):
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
    if reg["immutability_version"]!=VERSION: errors.append("immutability_version_mismatch")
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
        if now-checked>timedelta(hours=36): warnings.append("stale_immutability_register")
    entries=reg["entries"]
    if not isinstance(entries,list): errors.append("entries_not_list"); return errors,warnings,{}
    if not entries: warnings.append("no_immutability_register")
    seen_locks=set(); seen_hashes=set()
    counts={"locked":0,"released":0,"expired":0}
    locked_proofs=set(); newest={}
    for i,e in enumerate(entries):
        if not isinstance(e,dict): errors.append(f"entry_not_object:{i}"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"entry_keys_invalid:{i}"); continue
        lid=e["lock_id"]
        if not isinstance(lid,str) or not _LOCK_RE.match(lid): errors.append(f"lock_id_invalid:{i}"); continue
        if lid in seen_locks: errors.append(f"lock_id_duplicate:{lid}")
        seen_locks.add(lid)
        if e["proof_ref"] not in PROOFS: errors.append(f"proof_ref_invalid:{lid}")
        mode=e["lock_mode"]
        if mode not in MODES: errors.append(f"lock_mode_invalid:{lid}")
        ph=e["package_hash"]
        if not isinstance(ph,str) or not _HASH_RE.match(ph): errors.append(f"package_hash_invalid:{lid}")
        elif ph in seen_hashes: errors.append(f"package_hash_duplicate:{lid}")
        else: seen_hashes.add(ph)
        locked_at=_parse_dt(e["locked_at"])
        if locked_at is None: errors.append(f"locked_at_invalid:{lid}")
        elif checked and locked_at>checked: errors.append(f"locked_after_checked:{lid}")
        until=None
        if mode=="legal_hold":
            if e["lock_until"] is not None: errors.append(f"legal_hold_must_not_have_until:{lid}")
        else:
            until=_parse_dt(e["lock_until"])
            if until is None: errors.append(f"lock_until_invalid:{lid}")
            elif locked_at and until<=locked_at: errors.append(f"lock_until_not_after_locked:{lid}")
            elif locked_at and until-locked_at>timedelta(days=3650): errors.append(f"lock_too_long:{lid}")
        st=e["status"]
        if st not in STATUSES: errors.append(f"status_invalid:{lid}"); continue
        counts[st]+=1
        approver=e["release_approved_by"]; reason=e["release_reason"]
        if st=="locked":
            if approver is not None or reason is not None: errors.append(f"locked_must_not_have_release_fields:{lid}")
            if until is not None and checked and until<=checked: errors.append(f"locked_but_until_passed:{lid}")
            if e["proof_ref"] in PROOFS: locked_proofs.add(e["proof_ref"])
        elif st=="expired":
            if mode=="legal_hold": errors.append(f"legal_hold_cannot_expire:{lid}")
            if approver is not None or reason is not None: errors.append(f"expired_must_not_have_release_fields:{lid}")
            if until is not None and checked and until>checked: errors.append(f"expired_but_until_future:{lid}")
        else:  # released
            if not isinstance(reason,str) or len(reason.strip())<4: errors.append(f"release_reason_required:{lid}")
            if mode=="compliance": errors.append(f"compliance_cannot_be_released:{lid}")
            elif mode=="legal_hold":
                if approver!="user-helmsman": errors.append(f"legal_hold_release_helmsman_only:{lid}")
            elif mode=="governance":
                if approver not in ("deeprhys-chair","user-helmsman"): errors.append(f"governance_release_approver_invalid:{lid}")
        if locked_at and e["proof_ref"] in PROOFS:
            cur=newest.get(e["proof_ref"])
            if cur is None or locked_at>cur[0]: newest[e["proof_ref"]]=(locked_at,lid,st)
    for proof,(locked_at,lid,st) in sorted(newest.items()):
        if st!="locked": errors.append(f"newest_not_locked:{proof}:{lid}")
    missing_proofs=sorted(set(PROOFS)-locked_proofs)
    if entries and missing_proofs: warnings.append(f"missing_proofs:{missing_proofs}")
    for key,derived in (("declared_total",len(entries)),("declared_locked",counts["locked"]),
                        ("declared_released",counts["released"]),
                        ("declared_expired",counts["expired"])):
        v=reg[key]
        if isinstance(v,bool) or not isinstance(v,int): errors.append(f"{key}_not_int")
        elif v!=derived: errors.append(f"{key}_mismatch:{v}!={derived}")
    if reg["immutability_hash"]!=immutability_hash(entries): errors.append("immutability_hash_mismatch")
    if not isinstance(reg["public_claim"],bool): errors.append("public_claim_not_bool")
    elif reg["public_claim"] is True and (missing_proofs or not entries or warnings):
        errors.append("public_claim_not_allowed")
    derived={"total":len(entries),**counts,"missing_proofs":missing_proofs,
             "true_number":"0/4","restorable":False,"flips_true_number":False,"price":None}
    return errors,warnings,derived
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"status":"no_immutability_register","true_number":"0/4","restorable":False,"flips_true_number":False,"price":None},ensure_ascii=False)); return 1
    try: reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc: print(json.dumps({"status":"unreadable","error":type(exc).__name__})); return 2
    errors,warnings,derived=check_register(reg)
    ok=not errors and not warnings and derived.get("total",0)>0
    print(json.dumps({"status":"ok" if ok else "not_ok","errors":errors,"warnings":warnings,**derived},ensure_ascii=False))
    return 0 if ok else 1
if __name__=="__main__": sys.exit(main())
