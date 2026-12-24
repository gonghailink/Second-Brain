#!/usr/bin/env python3
"""备份四证冗余副本册校验（图纸行:备份，只本地只读，永不联网/删除/解密）。
分工：custody 管保管链、archive 管冷存索引、rotation 管轮换槽位；
本件专管每证副本冗余——几份副本、散在几个故障域、副本哈希是否一致、
有没有陈旧副本被拿来充数。冗余对平 != 已备份 != 可恢复：
flips_true_number/restorable 恒 false，真数仍 0/4，price=null；
synthetic 永不计真，空册明报 no_redundancy_register。
口径：copy_id 唯一；proof_ref 只许 sync/decrypt/keep2/version，四证各须
至少 2 份 verified 副本且散在至少 2 个故障域（failure_domain），缺证/
单域派生 missing_proofs/single_domain_proofs 点名；同证 verified 副本
package_hash 须一致（不一致判错，防拿不同包充冗余）；status 只许
verified/stale/unverified，stale/unverified 不计冗余且逐件警告点名；
同证同故障域 verified 副本至多 1 份（同域两份不算分散，判错）；
location_ref 只许不透明代号不许路径/URL（防泄存放位置）；
counts_toward_proof/deletion_executed 恒 false（副本登记不充证、删除
保留域本件不执行不背书）；verified_at 不晚于 checked_at，verified
副本超 7 天未复核明报 stale_verified_copies；声明计数派生对平（bool
冒充 int 判错）；checked_at 超 36 小时明报 stale_redundancy_register；
redundancy_hash 复算防改口；凭证字段递归拒绝只报字段名不回显；
public_claim 只许册非空、四证齐双域、无警告。
退出码 0 对平四证双域 / 1 无效·缺证·单域·陈旧·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-redundancy-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
STATUSES = ("verified", "stale", "unverified")
REQUIRED_KEYS = {"redundancy_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","entries","declared_total","declared_verified","declared_stale","declared_unverified","public_claim","redundancy_hash","price"}
ENTRY_KEYS = {"copy_id","proof_ref","failure_domain","location_ref","package_hash","status","verified_at","counts_toward_proof","deletion_executed"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key")
_ID_RE = re.compile(r"^redundancy-\d{4}-\d{2}-\d{2}$")
_CID_RE = re.compile(r"^copy-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
_DOMAIN_RE = re.compile(r"^[a-z][a-z0-9_-]{2,31}$")
_LOC_RE = re.compile(r"^loc-[A-Za-z0-9][A-Za-z0-9_-]{2,31}$")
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
def redundancy_hash(entries):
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
    if reg["redundancy_version"]!=VERSION: errors.append("redundancy_version_mismatch")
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
        if now-checked>timedelta(hours=36): warnings.append("stale_redundancy_register")
    entries=reg["entries"]
    if not isinstance(entries,list): errors.append("entries_not_list"); return errors,warnings,{}
    if not entries: warnings.append("no_redundancy_register")
    seen_ids=set(); counts={"verified":0,"stale":0,"unverified":0}
    verified_domains={p:set() for p in PROOFS}; verified_hash={p:set() for p in PROOFS}
    attention=[]; stale_verified=[]
    for i,e in enumerate(entries):
        if not isinstance(e,dict): errors.append(f"entry_not_object:{i}"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"entry_keys_invalid:{i}"); continue
        cid=e["copy_id"]
        if not isinstance(cid,str) or not _CID_RE.match(cid): errors.append(f"copy_id_invalid:{i}"); continue
        if cid in seen_ids: errors.append(f"copy_id_duplicate:{cid}")
        seen_ids.add(cid)
        if e["proof_ref"] not in PROOFS: errors.append(f"proof_ref_invalid:{cid}")
        if not isinstance(e["failure_domain"],str) or not _DOMAIN_RE.match(e["failure_domain"]):
            errors.append(f"failure_domain_invalid:{cid}")
        if not isinstance(e["location_ref"],str) or not _LOC_RE.match(e["location_ref"]):
            errors.append(f"location_ref_must_be_opaque_code:{cid}")
        if not isinstance(e["package_hash"],str) or not _HASH_RE.match(e["package_hash"]):
            errors.append(f"package_hash_invalid:{cid}")
        if e["counts_toward_proof"] is not False: errors.append(f"copy_must_not_count:{cid}")
        if e["deletion_executed"] is not False: errors.append(f"deletion_executed_forbidden:{cid}")
        st=e["status"]
        if st not in STATUSES: errors.append(f"status_invalid:{cid}"); continue
        counts[st]+=1
        verified_at=_parse_dt(e["verified_at"]) if e["verified_at"] is not None else None
        if st=="verified":
            if verified_at is None: errors.append(f"verified_at_required:{cid}")
            else:
                if checked and verified_at>checked: errors.append(f"verified_after_checked:{cid}")
                if checked and checked-verified_at>timedelta(days=7): stale_verified.append(cid)
            if e["proof_ref"] in PROOFS and isinstance(e["failure_domain"],str):
                if e["failure_domain"] in verified_domains[e["proof_ref"]]:
                    errors.append(f"duplicate_verified_copy_same_domain:{cid}")
                verified_domains[e["proof_ref"]].add(e["failure_domain"])
                if isinstance(e["package_hash"],str):
                    verified_hash[e["proof_ref"]].add(e["package_hash"])
        else:
            attention.append(cid)
            if st=="unverified" and e["verified_at"] is not None:
                errors.append(f"unverified_must_not_have_verified_at:{cid}")
            if st=="stale" and verified_at is None:
                errors.append(f"stale_requires_verified_at:{cid}")
    for p in PROOFS:
        if len(verified_hash[p])>1: errors.append(f"verified_copies_hash_mismatch:{p}")
    missing_proofs=[p for p in PROOFS if not verified_domains[p]]
    single_domain=[p for p in PROOFS if len(verified_domains[p])==1]
    if missing_proofs: warnings.append(f"missing_proofs:{missing_proofs}")
    if single_domain: warnings.append(f"single_domain_proofs:{single_domain}")
    if attention: warnings.append(f"attention_copies:{sorted(attention)}")
    if stale_verified: warnings.append(f"stale_verified_copies:{sorted(stale_verified)}")
    for key,derived in (("declared_total",len(entries)),("declared_verified",counts["verified"]),
                        ("declared_stale",counts["stale"]),("declared_unverified",counts["unverified"])):
        v=reg[key]
        if isinstance(v,bool) or not isinstance(v,int): errors.append(f"{key}_not_int")
        elif v!=derived: errors.append(f"{key}_mismatch:{v}!={derived}")
    if reg["redundancy_hash"]!=redundancy_hash(entries): errors.append("redundancy_hash_mismatch")
    if not isinstance(reg["public_claim"],bool): errors.append("public_claim_not_bool")
    elif reg["public_claim"] is True and (missing_proofs or single_domain or not entries or warnings):
        errors.append("public_claim_not_allowed")
    derived={"total":len(entries),**counts,
             "verified_domains":{p:sorted(verified_domains[p]) for p in PROOFS},
             "missing_proofs":missing_proofs,"single_domain_proofs":single_domain,
             "attention_copies":sorted(attention),
             "true_number":"0/4","restorable":False,"flips_true_number":False,"price":None}
    return errors,warnings,derived
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"status":"no_redundancy_register","true_number":"0/4","restorable":False,"flips_true_number":False,"price":None},ensure_ascii=False)); return 1
    try: reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc: print(json.dumps({"status":"unreadable","error":type(exc).__name__})); return 2
    errors,warnings,derived=check_register(reg)
    ok=not errors and not warnings and derived.get("total",0)>0
    print(json.dumps({"status":"ok" if ok else "not_ok","errors":errors,"warnings":warnings,**derived},ensure_ascii=False))
    return 0 if ok else 1
if __name__=="__main__": sys.exit(main())
