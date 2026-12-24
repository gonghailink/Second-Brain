"""备份四证指纹册校验（图纸行:备份0/4，只本地只读，永不联网/删除/解密）。
分工：checksum 管逐对象校验和、merkle 管树根、manifest 管清单、integrity 管完整性；
本件专管备份指纹登记——每证指纹有没有真对上、错配/缺失有没有藏、
对上率自己说了算、零对象冒充验过指纹。
只判定登记，永不执行备份/恢复/删除/解密。
指纹对版 != 已备份 != 可恢复：flips/restorable 恒 false，真数 0/4，price=null。
口径：fingerprint_id 唯一；proof_ref 只许 sync/decrypt/keep2/version，
四证各须至少一条 sealed 且指纹达标才覆盖，缺证派生 missing_proofs；
archive_hash/fingerprint_hash 64hex 各自唯一且不得相同；
object_count 须为正（零对象不许冒充验过，本面独有），
matched/mismatched/missing 非负且三者之和必须等于 object_count
（对象不许凭空消失，本面独有），bool 冒充判错；
三派生复算 matched/mismatched/missing 百分比（容差0.1）；
sealed 覆盖须 matched_pct>=min_matched_pct(95-100)
且 mismatched==0 且 missing==0（错配缺失零容忍闸，本面独有）
且年龄<=max_age_hours(1-720)，恰等界限算覆盖，否则 unready 警告；
draft/invalid 须实文 note 进 attention；counts/deletion 恒 false；
checked_at 超36h stale；fingerprint_hash 规范JSON复算；凭证字段递归拒绝；
public_claim 只许非空四证齐无警告无错误。退出码0/1/2。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-fingerprint-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
STATUSES = ("sealed", "draft", "invalid")
REQUIRED_KEYS = {"fingerprint_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","min_matched_pct","max_age_hours","entries","declared_total","declared_missing_proofs","declared_attention","declared_unready","public_claim","fingerprint_hash","price"}
ENTRY_KEYS = {"fingerprint_id","proof_ref","archive_hash","entry_fingerprint_hash","object_count","matched_count","mismatched_count","missing_count","declared_matched_pct","declared_mismatched_pct","declared_missing_pct","measured_at","declared_age_hours","status","note","counts_toward_proof","deletion_executed"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key","fingerprint_key","archive_key","database_url")
_ID_RE = re.compile(r"^fingerprint-\d{4}-\d{2}-\d{2}$")
_EID_RE = re.compile(r"^fingerprint-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
_HASH_RE = re.compile(r"^[0-9a-f]{64}$")
def _parse_dt(t):
    if not isinstance(t,str): return None
    try: dt=datetime.fromisoformat(t.replace("Z","+00:00"))
    except ValueError: return None
    return dt if dt.tzinfo is not None else None
def _is_int(v): return isinstance(v,int) and not isinstance(v,bool)
def _is_num(v): return isinstance(v,(int,float)) and not isinstance(v,bool)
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
def _hash(reg):
    body={k:v for k,v in reg.items() if k!="fingerprint_hash"}
    return hashlib.sha256(json.dumps(body,sort_keys=True,ensure_ascii=False,separators=(",",":")).encode()).hexdigest()
def validate(reg, now=None):
    now = now or datetime.now(CST)
    errors=[]; warnings=[]
    out={"valid":False,"errors":errors,"warnings":warnings,"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False,"missing_proofs":[],"attention_ids":[],"unready_ids":[]}
    if not isinstance(reg,dict):
        errors.append("register_not_object"); return out
    cred=_credential_fields(reg)
    if cred: errors.append("credential_fields:"+",".join(sorted(cred)))
    if set(reg)!=REQUIRED_KEYS:
        errors.append(f"keys_mismatch:missing={sorted(REQUIRED_KEYS-set(reg))},extra={sorted(set(reg)-REQUIRED_KEYS)}")
    if reg.get("fingerprint_version")!=VERSION: errors.append("bad_version")
    if reg.get("kind")!=KIND: errors.append("bad_kind")
    if not _ID_RE.match(str(reg.get("register_id",""))): errors.append("bad_register_id")
    checked=_parse_dt(reg.get("checked_at"))
    if checked is None: errors.append("bad_checked_at")
    elif checked>now+timedelta(minutes=5): errors.append("checked_at_in_future")
    elif now-checked>timedelta(hours=36): warnings.append("stale_fingerprint_register")
    for f in ("compiled_by","verified_by"):
        if reg.get(f) not in SEATS: errors.append(f"bad_{f}")
    if reg.get("compiled_by")==reg.get("verified_by"): errors.append("compiler_equals_verifier")
    if reg.get("synthetic") is not False: errors.append("synthetic_not_counted")
    if reg.get("price") is not None: errors.append("price_must_be_null")
    min_matched=reg.get("min_matched_pct")
    if not _is_num(min_matched) or not 95<=min_matched<=100:
        errors.append("bad_min_matched_pct"); min_matched=None
    max_age=reg.get("max_age_hours")
    if not _is_int(max_age) or not 1<=max_age<=720:
        errors.append("bad_max_age_hours"); max_age=None
    entries=reg.get("entries")
    if not isinstance(entries,list):
        errors.append("entries_not_list"); entries=[]
    if not entries: warnings.append("no_fingerprint_register")
    seen_ids=set(); seen_arch=set(); seen_fp=set()
    attention=[]; unready=[]; covered=set()
    for i,e in enumerate(entries):
        tag=f"entry[{i}]"
        if not isinstance(e,dict): errors.append(f"{tag}_not_object"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"{tag}_keys_mismatch")
        eid=e.get("fingerprint_id")
        if not _EID_RE.match(str(eid or "")): errors.append(f"{tag}_bad_fingerprint_id")
        elif eid in seen_ids: errors.append(f"{tag}_duplicate_fingerprint_id")
        else: seen_ids.add(eid)
        proof=e.get("proof_ref")
        if proof not in PROOFS: errors.append(f"{tag}_bad_proof_ref")
        ah=e.get("archive_hash")
        if not _HASH_RE.match(str(ah or "")): errors.append(f"{tag}_bad_archive_hash")
        elif ah in seen_arch: errors.append(f"{tag}_duplicate_archive_hash")
        else: seen_arch.add(ah)
        fh=e.get("entry_fingerprint_hash")
        if not _HASH_RE.match(str(fh or "")): errors.append(f"{tag}_bad_entry_fingerprint_hash")
        elif fh in seen_fp: errors.append(f"{tag}_duplicate_entry_fingerprint_hash")
        else: seen_fp.add(fh)
        if ah is not None and ah==fh: errors.append(f"{tag}_fingerprint_equals_archive")
        total=e.get("object_count"); matched=e.get("matched_count")
        mismatched=e.get("mismatched_count"); missing_c=e.get("missing_count")
        if not _is_int(total) or total<1: errors.append(f"{tag}_object_count_must_be_positive"); total=None
        for name,val in (("matched_count",matched),("mismatched_count",mismatched),("missing_count",missing_c)):
            if not _is_int(val) or val<0: errors.append(f"{tag}_bad_{name}")
        matched_pct=None
        if total is not None and all(_is_int(v) and v>=0 for v in (matched,mismatched,missing_c)):
            if matched+mismatched+missing_c!=total: errors.append(f"{tag}_objects_not_accounted")
            matched_pct=matched*100/total
            for field,val in (("declared_matched_pct",matched_pct),("declared_mismatched_pct",mismatched*100/total),("declared_missing_pct",missing_c*100/total)):
                dv=e.get(field)
                if not _is_num(dv) or abs(dv-val)>0.1: errors.append(f"{tag}_{field}_mismatch")
        measured=_parse_dt(e.get("measured_at")); age=None
        if measured is None: errors.append(f"{tag}_bad_measured_at")
        elif checked is not None:
            if measured>checked: errors.append(f"{tag}_measured_after_checked")
            else:
                age=int((checked-measured).total_seconds())//3600
                if e.get("declared_age_hours")!=age: errors.append(f"{tag}_declared_age_hours_mismatch")
        status=e.get("status")
        if status not in STATUSES: errors.append(f"{tag}_bad_status")
        note=e.get("note")
        if status in ("draft","invalid"):
            attention.append(eid)
            if not isinstance(note,str) or not note.strip(): errors.append(f"{tag}_note_required")
        elif status=="sealed":
            if note is not None: errors.append(f"{tag}_sealed_must_not_have_note")
            ready=(matched_pct is not None and min_matched is not None and matched_pct>=min_matched
                   and mismatched==0 and missing_c==0
                   and age is not None and max_age is not None and age<=max_age)
            if not ready: unready.append(eid)
            elif proof in PROOFS: covered.add(proof)
        if e.get("counts_toward_proof") is not False: errors.append(f"{tag}_counts_toward_proof_must_be_false")
        if e.get("deletion_executed") is not False: errors.append(f"{tag}_deletion_executed_must_be_false")
    missing=[p for p in PROOFS if p not in covered]
    out["missing_proofs"]=missing; out["attention_ids"]=attention; out["unready_ids"]=unready
    if missing: warnings.append("missing_proofs:"+",".join(missing))
    if attention: warnings.append("attention:"+",".join(str(x) for x in attention))
    if unready: warnings.append("unready:"+",".join(str(x) for x in unready))
    if reg.get("declared_total")!=len(entries): errors.append("declared_total_mismatch")
    if reg.get("declared_missing_proofs")!=missing: errors.append("declared_missing_proofs_mismatch")
    if reg.get("declared_attention")!=len(attention): errors.append("declared_attention_mismatch")
    if reg.get("declared_unready")!=len(unready): errors.append("declared_unready_mismatch")
    claim_ok=bool(entries) and not missing and not warnings and not errors
    if reg.get("public_claim") is True and not claim_ok: errors.append("public_claim_not_allowed")
    if reg.get("public_claim") not in (True,False): errors.append("bad_public_claim")
    if "fingerprint_hash" in reg and reg.get("fingerprint_hash")!=_hash(reg): errors.append("fingerprint_hash_mismatch")
    out["valid"]=not errors and not warnings
    return out
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"valid":False,"warnings":["no_fingerprint_register"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 1
    try: reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc:
        print(json.dumps({"valid":False,"errors":[f"unreadable:{type(exc).__name__}"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 2
    out=validate(reg); print(json.dumps(out,ensure_ascii=False)); return 0 if out["valid"] else 1
if __name__=="__main__": sys.exit(main())
