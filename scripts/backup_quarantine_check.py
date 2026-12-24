#!/usr/bin/env python3
"""备份四证隔离册校验（图纸行:备份，只本地只读，永不联网/删除/解密）。
分工：incidents 管事故事件、integrity 管完整性判定、rotation 管轮换槽位；
本件专管可疑备份包隔离登记——哪一包因何被隔离、谁隔离的、放行没有。
隔离对平 != 已备份 != 可恢复：flips_true_number/restorable 恒 false，
真数仍 0/4，price=null；synthetic 永不计真，空册明报 no_quarantine_register。
口径：quarantine_id/package_hash 唯一；proof_ref 只许 sync/decrypt/keep2/version；
reason_code 只许 hash_mismatch/scan_suspect/source_untrusted/restore_failed/other
且须实文 reason_detail；隔离包 counts_toward_proof 恒 false（隔离包不许充数），
deletion_executed 恒 false（删除保留域，本件不执行不背书）；
status 只许 quarantined/released：released 须 released_at 落在
quarantined_at..checked_at、released_by 只许 deeprhys-chair/user-helmsman
且不得与 quarantined_by 同席、须实文 release_note；
quarantined 不许带放行字段冒充已放行；仍在隔离的逐件警告点名
active_quarantines；声明计数派生对平（bool 冒充 int 判错）；
checked_at 超 36 小时明报 stale_quarantine_register；
quarantine_hash 复算防改口；凭证字段递归拒绝只报字段名不回显；
public_claim 只许册非空、无仍在隔离且无陈旧。
退出码 0 对平无仍在隔离 / 1 无效·仍在隔离·陈旧·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-quarantine-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
RELEASERS = ("deeprhys-chair", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
REASONS = ("hash_mismatch", "scan_suspect", "source_untrusted", "restore_failed", "other")
STATUSES = ("quarantined", "released")
REQUIRED_KEYS = {"quarantine_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","entries","declared_total","declared_quarantined","declared_released","public_claim","quarantine_hash","price"}
ENTRY_KEYS = {"quarantine_id","proof_ref","package_hash","reason_code","reason_detail","quarantined_at","quarantined_by","status","released_at","released_by","release_note","counts_toward_proof","deletion_executed"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key")
_ID_RE = re.compile(r"^quarantine-\d{4}-\d{2}-\d{2}$")
_QID_RE = re.compile(r"^quar-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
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
def quarantine_hash(entries):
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
    if reg["quarantine_version"]!=VERSION: errors.append("quarantine_version_mismatch")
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
        if now-checked>timedelta(hours=36): warnings.append("stale_quarantine_register")
    entries=reg["entries"]
    if not isinstance(entries,list): errors.append("entries_not_list"); return errors,warnings,{}
    if not entries: warnings.append("no_quarantine_register")
    seen_ids=set(); seen_hashes=set()
    counts={"quarantined":0,"released":0}; active=[]
    for i,e in enumerate(entries):
        if not isinstance(e,dict): errors.append(f"entry_not_object:{i}"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"entry_keys_invalid:{i}"); continue
        qid=e["quarantine_id"]
        if not isinstance(qid,str) or not _QID_RE.match(qid): errors.append(f"quarantine_id_invalid:{i}"); continue
        if qid in seen_ids: errors.append(f"quarantine_id_duplicate:{qid}")
        seen_ids.add(qid)
        if e["proof_ref"] not in PROOFS: errors.append(f"proof_ref_invalid:{qid}")
        ph=e["package_hash"]
        if not isinstance(ph,str) or not _HASH_RE.match(ph): errors.append(f"package_hash_invalid:{qid}")
        elif ph in seen_hashes: errors.append(f"package_hash_duplicate:{qid}")
        else: seen_hashes.add(ph)
        if e["reason_code"] not in REASONS: errors.append(f"reason_code_invalid:{qid}")
        if not isinstance(e["reason_detail"],str) or len(e["reason_detail"].strip())<4:
            errors.append(f"reason_detail_required:{qid}")
        if e["quarantined_by"] not in SEATS: errors.append(f"quarantined_by_invalid:{qid}")
        if e["counts_toward_proof"] is not False: errors.append(f"quarantined_must_not_count:{qid}")
        if e["deletion_executed"] is not False: errors.append(f"deletion_executed_forbidden:{qid}")
        qat=_parse_dt(e["quarantined_at"])
        if qat is None: errors.append(f"quarantined_at_invalid:{qid}")
        elif checked and qat>checked: errors.append(f"quarantined_after_checked:{qid}")
        st=e["status"]
        if st not in STATUSES: errors.append(f"status_invalid:{qid}"); continue
        counts[st]+=1
        if st=="quarantined":
            active.append(qid)
            if e["released_at"] is not None or e["released_by"] is not None or e["release_note"] is not None:
                errors.append(f"quarantined_must_not_have_release_fields:{qid}")
        else:
            rat=_parse_dt(e["released_at"])
            if rat is None: errors.append(f"released_at_invalid:{qid}")
            else:
                if qat and rat<qat: errors.append(f"released_before_quarantined:{qid}")
                if checked and rat>checked: errors.append(f"released_after_checked:{qid}")
            if e["released_by"] not in RELEASERS: errors.append(f"releaser_not_authorized:{qid}")
            elif e["released_by"]==e["quarantined_by"]: errors.append(f"releaser_equals_quarantiner:{qid}")
            if not isinstance(e["release_note"],str) or len(e["release_note"].strip())<4:
                errors.append(f"release_note_required:{qid}")
    if active: warnings.append(f"active_quarantines:{sorted(active)}")
    for key,derived in (("declared_total",len(entries)),("declared_quarantined",counts["quarantined"]),
                        ("declared_released",counts["released"])):
        v=reg[key]
        if isinstance(v,bool) or not isinstance(v,int): errors.append(f"{key}_not_int")
        elif v!=derived: errors.append(f"{key}_mismatch:{v}!={derived}")
    if reg["quarantine_hash"]!=quarantine_hash(entries): errors.append("quarantine_hash_mismatch")
    if not isinstance(reg["public_claim"],bool): errors.append("public_claim_not_bool")
    elif reg["public_claim"] is True and (active or not entries or warnings):
        errors.append("public_claim_not_allowed")
    derived={"total":len(entries),**counts,"active_quarantines":sorted(active),
             "true_number":"0/4","restorable":False,"flips_true_number":False,"price":None}
    return errors,warnings,derived
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"status":"no_quarantine_register","true_number":"0/4","restorable":False,"flips_true_number":False,"price":None},ensure_ascii=False)); return 1
    try: reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc: print(json.dumps({"status":"unreadable","error":type(exc).__name__})); return 2
    errors,warnings,derived=check_register(reg)
    ok=not errors and not warnings and derived.get("total",0)>0
    print(json.dumps({"status":"ok" if ok else "not_ok","errors":errors,"warnings":warnings,**derived},ensure_ascii=False))
    return 0 if ok else 1
if __name__=="__main__": sys.exit(main())
