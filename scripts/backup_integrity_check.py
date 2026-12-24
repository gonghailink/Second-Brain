#!/usr/bin/env python3
"""备份四证完整性校验册（图纸行:备份，只本地只读，永不联网/删除/解密）。
分工：backup_snapshot 管包快照，backup_evidence 管证据件；
本件专管完整性复算登记——每证的包期望哈希与实测哈希对不对得上。
完整性对平 != 已备份 != 可恢复：flips_true_number/restorable 恒 false，
真数仍 0/4，price=null；synthetic 永不计真，空册明报 no_integrity_register。
口径：check_id 唯一；proof_ref 只许 sync/decrypt/keep2/version，四证各须
至少一条 match，缺证派生 missing_proofs 点名；algorithm 只许 sha256；
expected/observed 须 64hex 小写；result 由两哈希派生复算（等=match、
不等=mismatch、observed 为 null=unchecked），声明与派生不符判错，
mismatch/unchecked 逐件点名判 not_ok 不藏；同证同 package_hash 只许一条
防重复登记冒充多证；verified_at 不晚于 checked_at；
声明计数派生对平（bool 冒充 int 判错）；
checked_at 超 36 小时明报 stale_integrity_register；integrity_hash 复算防改口；
凭证字段递归拒绝只报字段名不回显；
public_claim 只许册非空、四证齐 match、无 mismatch/unchecked 且无陈旧。
退出码 0 对平四证齐 / 1 无效·缺证·不一致·未查·陈旧·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-integrity-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
RESULTS = ("match", "mismatch", "unchecked")
REQUIRED_KEYS = {"integrity_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","entries","declared_total","declared_match","declared_mismatch","declared_unchecked","public_claim","integrity_hash","price"}
ENTRY_KEYS = {"check_id","proof_ref","package_hash","expected_hash","observed_hash","algorithm","result","verified_at","note"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key")
_ID_RE = re.compile(r"^integrity-\d{4}-\d{2}-\d{2}$")
_CHECK_RE = re.compile(r"^integrity-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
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
def integrity_hash(entries):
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
    if reg["integrity_version"]!=VERSION: errors.append("integrity_version_mismatch")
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
        if now-checked>timedelta(hours=36): warnings.append("stale_integrity_register")
    entries=reg["entries"]
    if not isinstance(entries,list): errors.append("entries_not_list"); return errors,warnings,{}
    if not entries: warnings.append("no_integrity_register")
    seen=set(); seen_pkg=set(); counts={"match":0,"mismatch":0,"unchecked":0}
    matched_proofs=set(); bad=[]
    for i,e in enumerate(entries):
        if not isinstance(e,dict): errors.append(f"entry_not_object:{i}"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"entry_keys_invalid:{i}"); continue
        cid=e["check_id"]
        if not isinstance(cid,str) or not _CHECK_RE.match(cid): errors.append(f"check_id_invalid:{i}"); continue
        if cid in seen: errors.append(f"check_id_duplicate:{cid}")
        seen.add(cid)
        if e["proof_ref"] not in PROOFS: errors.append(f"proof_ref_invalid:{cid}")
        for f in ("package_hash","expected_hash"):
            if not isinstance(e[f],str) or not _HASH_RE.match(e[f]): errors.append(f"{f}_invalid:{cid}")
        if e["observed_hash"] is not None and (not isinstance(e["observed_hash"],str) or not _HASH_RE.match(e["observed_hash"])):
            errors.append(f"observed_hash_invalid:{cid}")
        if e["algorithm"]!="sha256": errors.append(f"algorithm_invalid:{cid}")
        pkg=(e["proof_ref"],e["package_hash"])
        if pkg in seen_pkg: errors.append(f"duplicate_package_for_proof:{cid}")
        seen_pkg.add(pkg)
        if e["observed_hash"] is None: derived_result="unchecked"
        elif e["observed_hash"]==e["expected_hash"]: derived_result="match"
        else: derived_result="mismatch"
        if e["result"] not in RESULTS: errors.append(f"result_invalid:{cid}"); continue
        if e["result"]!=derived_result: errors.append(f"result_mismatch_derived:{cid}:{e['result']}!={derived_result}")
        counts[derived_result]+=1
        if derived_result=="match" and e["proof_ref"] in PROOFS: matched_proofs.add(e["proof_ref"])
        if derived_result!="match": bad.append(cid)
        verified=_parse_dt(e["verified_at"])
        if derived_result=="unchecked":
            if e["verified_at"] is not None: errors.append(f"unchecked_must_not_have_verified_at:{cid}")
            if not isinstance(e["note"],str) or len(e["note"].strip())<4: errors.append(f"unchecked_note_required:{cid}")
        else:
            if verified is None: errors.append(f"verified_at_invalid:{cid}")
            elif checked and verified>checked: errors.append(f"verified_after_checked:{cid}")
            if derived_result=="mismatch" and (not isinstance(e["note"],str) or len(e["note"].strip())<4):
                errors.append(f"mismatch_note_required:{cid}")
    missing_proofs=sorted(set(PROOFS)-matched_proofs)
    if entries and missing_proofs: warnings.append(f"missing_proofs:{missing_proofs}")
    if bad: warnings.append(f"integrity_not_match:{sorted(bad)}")
    for key,derived in (("declared_total",len(entries)),("declared_match",counts["match"]),
                        ("declared_mismatch",counts["mismatch"]),("declared_unchecked",counts["unchecked"])):
        v=reg[key]
        if isinstance(v,bool) or not isinstance(v,int): errors.append(f"{key}_not_int")
        elif v!=derived: errors.append(f"{key}_mismatch:{v}!={derived}")
    if reg["integrity_hash"]!=integrity_hash(entries): errors.append("integrity_hash_mismatch")
    if not isinstance(reg["public_claim"],bool): errors.append("public_claim_not_bool")
    elif reg["public_claim"] is True and (missing_proofs or bad or not entries or warnings):
        errors.append("public_claim_not_allowed")
    derived={"total":len(entries),**counts,"missing_proofs":missing_proofs,
             "true_number":"0/4","restorable":False,"flips_true_number":False,"price":None}
    return errors,warnings,derived
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"status":"no_integrity_register","true_number":"0/4","restorable":False,"flips_true_number":False,"price":None},ensure_ascii=False)); return 1
    try: reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc: print(json.dumps({"status":"unreadable","error":type(exc).__name__})); return 2
    errors,warnings,derived=check_register(reg)
    ok=not errors and not warnings and derived.get("total",0)>0
    print(json.dumps({"status":"ok" if ok else "not_ok","errors":errors,"warnings":warnings,**derived},ensure_ascii=False))
    return 0 if ok else 1
if __name__=="__main__": sys.exit(main())
