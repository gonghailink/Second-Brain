#!/usr/bin/env python3
"""备份恢复演练册校验（图纸行:备份，只本地只读，永不联网/删除/解密）。
分工：backup_restores 管真实恢复记录，backup_coverage 管资产×四证覆盖；
本件专管恢复演练登记——哪一证、哪包、何时演练、结果与证据。
演练对平 != 已备份 != 可恢复：flips_true_number/restorable 恒 false，
真数仍 0/4，price=null；synthetic 永不计真，空册明报 no_drills_register。
口径：drill_id 唯一；proof_ref 只许 sync/decrypt/keep2/version，四证各须
至少一次 passed 演练，缺证派生 missing_proofs 点名；
passed 须 evidence_hash 64hex 全册唯一+实文 findings+时长>0；
failed/aborted 须实文 findings 且不许带证据冒充通过；
演练不得真删真解密：destructive/decrypts_real 恒 false；
passed 演练超 90 天明报 stale_drills；声明计数派生对平（bool 冒充判错）；
checked_at 超 36 小时明报 stale_drills_register；drills_hash 复算防改口；
凭证字段递归拒绝只报字段名不回显；public_claim 只许四证齐、无陈旧且册非空。
退出码 0 对平四证齐 / 1 无效·缺证·陈旧·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-drills-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
STATUSES = ("passed", "failed", "aborted")
REQUIRED_KEYS = {"drills_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","entries","declared_total","declared_passed","declared_failed","declared_aborted","declared_missing_proofs","public_claim","drills_hash","price"}
ENTRY_KEYS = {"drill_id","package_id","proof_ref","scenario","run_by","started_at","finished_at","status","evidence_hash","findings","destructive","decrypts_real"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key")
_ID_RE = re.compile(r"^drills-\d{4}-\d{2}-\d{2}$")
_DRILL_RE = re.compile(r"^drill-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
_PKG_RE = re.compile(r"^pkg-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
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
def drills_hash(entries):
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
    if reg["drills_version"]!=VERSION: errors.append("drills_version_mismatch")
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
        if now-checked>timedelta(hours=36): warnings.append("stale_drills_register")
    entries=reg["entries"]
    if not isinstance(entries,list): errors.append("entries_not_list"); return errors,warnings,{}
    if not entries: warnings.append("no_drills_register")
    seen=set(); hashes=set(); counts={"passed":0,"failed":0,"aborted":0}
    passed_proofs=set(); stale=[]
    for i,e in enumerate(entries):
        if not isinstance(e,dict): errors.append(f"entry_not_object:{i}"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"entry_keys_invalid:{i}"); continue
        did=e["drill_id"]
        if not isinstance(did,str) or not _DRILL_RE.match(did): errors.append(f"drill_id_invalid:{i}"); continue
        if did in seen: errors.append(f"drill_id_duplicate:{did}")
        seen.add(did)
        if not isinstance(e["package_id"],str) or not _PKG_RE.match(e["package_id"]): errors.append(f"package_id_invalid:{did}")
        if e["proof_ref"] not in PROOFS: errors.append(f"proof_ref_invalid:{did}")
        if not isinstance(e["scenario"],str) or len(e["scenario"].strip())<4: errors.append(f"scenario_required:{did}")
        if e["run_by"] not in SEATS: errors.append(f"run_by_invalid:{did}")
        if e["destructive"] is not False: errors.append(f"destructive_forbidden:{did}")
        if e["decrypts_real"] is not False: errors.append(f"decrypts_real_forbidden:{did}")
        if not isinstance(e["findings"],str) or len(e["findings"].strip())<4: errors.append(f"findings_required:{did}")
        started,finished=_parse_dt(e["started_at"]),_parse_dt(e["finished_at"])
        if started is None: errors.append(f"started_at_invalid:{did}")
        if finished is None: errors.append(f"finished_at_invalid:{did}")
        if started and finished:
            if not finished>started: errors.append(f"finished_not_after_started:{did}")
            if checked and finished>checked: errors.append(f"finished_after_checked:{did}")
        st=e["status"]
        if st not in STATUSES: errors.append(f"status_invalid:{did}"); continue
        counts[st]+=1
        if st=="passed":
            h=e["evidence_hash"]
            if not isinstance(h,str) or not _HASH_RE.match(h): errors.append(f"evidence_hash_required:{did}")
            elif h in hashes: errors.append(f"evidence_hash_duplicate:{did}")
            else: hashes.add(h)
            if e["proof_ref"] in PROOFS: passed_proofs.add(e["proof_ref"])
            if finished and checked and checked-finished>timedelta(days=90): stale.append(did)
        else:
            if e["evidence_hash"] is not None: errors.append(f"nonpassed_must_not_have_evidence:{did}")
    missing_proofs=sorted(set(PROOFS)-passed_proofs)
    if entries and missing_proofs: warnings.append(f"missing_proofs:{missing_proofs}")
    if stale: warnings.append(f"stale_drills:{sorted(stale)}")
    for key,derived in (("declared_total",len(entries)),("declared_passed",counts["passed"]),
                        ("declared_failed",counts["failed"]),("declared_aborted",counts["aborted"]),
                        ("declared_missing_proofs",len(missing_proofs) if entries else 4)):
        v=reg[key]
        if isinstance(v,bool) or not isinstance(v,int): errors.append(f"{key}_not_int")
        elif v!=derived: errors.append(f"{key}_mismatch:{v}!={derived}")
    if reg["drills_hash"]!=drills_hash(entries): errors.append("drills_hash_mismatch")
    if not isinstance(reg["public_claim"],bool): errors.append("public_claim_not_bool")
    elif reg["public_claim"] is True and (missing_proofs or stale or not entries or warnings):
        errors.append("public_claim_not_allowed")
    derived={"total":len(entries),**counts,"missing_proofs":missing_proofs,"stale_drills":sorted(stale),
             "true_number":"0/4","restorable":False,"flips_true_number":False,"price":None}
    return errors,warnings,derived
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"status":"no_drills_register","true_number":"0/4","restorable":False,"flips_true_number":False,"price":None},ensure_ascii=False)); return 1
    try: reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc: print(json.dumps({"status":"unreadable","error":type(exc).__name__})); return 2
    errors,warnings,derived=check_register(reg)
    ok=not errors and not warnings and derived.get("total",0)>0
    print(json.dumps({"status":"ok" if ok else "not_ok","errors":errors,"warnings":warnings,**derived},ensure_ascii=False))
    return 0 if ok else 1
if __name__=="__main__": sys.exit(main())
