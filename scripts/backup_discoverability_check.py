"""备份四证可发现性册校验（图纸行:备份0/4，只本地只读，永不联网/删除/解密）。专管备份副本有没有真可被发现定位、不可发现项有没有藏、漏项与最长滞后有没有超限、零项冒充测过。与catalog/indexing分工，本面只管可发现性本身。只判定登记，永不执行备份/恢复/删除/解密。可发现性达标 != 已备份 != 可恢复：flips_true_number/restorable 恒 false，真数仍 0/4，price=null；synthetic 永不计真，空册明报 no_discoverability_register。退出码 0/1/2。"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-discoverability-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
STATUSES = ("verified", "draft", "invalid")
REQUIRED_KEYS = {"discoverability_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","min_discoverability_pct","max_missed_pct","max_delay_minutes","max_age_hours","entries","declared_total","declared_missing_proofs","declared_attention","declared_unready","public_claim","discoverability_hash","price"}
ENTRY_KEYS = {"discoverability_id","proof_ref","discoverability_set_hash","discoverability_receipt_hash","discoverability_items_total","compliant_discoverability_items","expected_discoverability_checks","completed_discoverability_checks","longest_discoverability_minutes","declared_discoverability_pct","declared_missed_pct","declared_uncompliant_discoverability_items","measured_at","declared_age_hours","status","note","counts_toward_proof","deletion_executed"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key","discoverability_key","item_key","database_url")
_ID_RE = re.compile(r"^discoverability-\d{4}-\d{2}-\d{2}$")
_EID_RE = re.compile(r"^discoverability-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
_HASH_RE = re.compile(r"^[0-9a-f]{64}$")
def _parse_dt(t):
    if not isinstance(t,str): return None
    try: dt=datetime.fromisoformat(t.replace("Z","+00:00"))
    except ValueError: return None
    return dt if dt.tzinfo is not None else None
def _is_int(v): return isinstance(v,int) and not isinstance(v,bool)
def _is_num(v): return (isinstance(v,(int,float)) and not isinstance(v,bool))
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
    body={k:v for k,v in reg.items() if k!="discoverability_hash"}
    return hashlib.sha256(json.dumps(body,sort_keys=True,ensure_ascii=False,separators=(",",":")).encode()).hexdigest()
def validate(reg, now=None):
    now = now or datetime.now(CST)
    errors=[]; warnings=[]
    out={"valid":False,"errors":errors,"warnings":warnings,"true_number":"0/4","price":None,
         "flips_true_number":False,"restorable":False,"missing_proofs":[],"attention_ids":[],"unready_ids":[]}
    if not isinstance(reg,dict):
        errors.append("register_not_item"); return out
    cred=_credential_fields(reg)
    if cred: errors.append("credential_fields:"+",".join(sorted(cred)))
    if set(reg)!=REQUIRED_KEYS:
        errors.append(f"keys_mismatch:missing={sorted(REQUIRED_KEYS-set(reg))},extra={sorted(set(reg)-REQUIRED_KEYS)}")
    if reg.get("discoverability_version")!=VERSION: errors.append("bad_version")
    if reg.get("kind")!=KIND: errors.append("bad_kind")
    if not _ID_RE.match(str(reg.get("register_id",""))): errors.append("bad_register_id")
    checked=_parse_dt(reg.get("checked_at"))
    if checked is None: errors.append("bad_checked_at")
    elif checked>now+timedelta(minutes=5): errors.append("checked_at_in_future")
    elif now-checked>timedelta(hours=36): warnings.append("stale_discoverability_register")
    for f in ("compiled_by","verified_by"):
        if reg.get(f) not in SEATS: errors.append(f"bad_{f}")
    if reg.get("compiled_by")==reg.get("verified_by"): errors.append("compiler_equals_verifier")
    if reg.get("synthetic") is not False: errors.append("synthetic_not_counted")
    if reg.get("price") is not None: errors.append("price_must_be_null")
    min_discoverability=reg.get("min_discoverability_pct")
    if not _is_num(min_discoverability) or not 90<=min_discoverability<=100:
        errors.append("bad_min_discoverability_pct"); min_discoverability=None
    max_missed=reg.get("max_missed_pct")
    if not _is_num(max_missed) or not 0<=max_missed<=10:
        errors.append("bad_max_missed_pct"); max_missed=None
    max_delay=reg.get("max_delay_minutes")
    if not _is_int(max_delay) or not 1<=max_delay<=1440:
        errors.append("bad_max_delay_minutes"); max_delay=None
    max_age=reg.get("max_age_hours")
    if not _is_int(max_age) or not 1<=max_age<=720:
        errors.append("bad_max_age_hours"); max_age=None
    entries=reg.get("entries")
    if not isinstance(entries,list):
        errors.append("entries_not_list"); entries=[]
    if not entries: warnings.append("no_discoverability_register")
    seen_ids=set(); seen_discoverability=set(); seen_rep=set()
    attention=[]; unready=[]; covered=set()
    for i,e in enumerate(entries):
        tag=f"entry[{i}]"
        if not isinstance(e,dict): errors.append(f"{tag}_not_item"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"{tag}_keys_mismatch")
        eid=e.get("discoverability_id")
        if not _EID_RE.match(str(eid or "")): errors.append(f"{tag}_bad_discoverability_id")
        elif eid in seen_ids: errors.append(f"{tag}_duplicate_discoverability_id")
        else: seen_ids.add(eid)
        proof=e.get("proof_ref")
        if proof not in PROOFS: errors.append(f"{tag}_bad_proof_ref")
        ah=e.get("discoverability_set_hash")
        if not _HASH_RE.match(str(ah or "")): errors.append(f"{tag}_bad_discoverability_set_hash")
        elif ah in seen_discoverability: errors.append(f"{tag}_duplicate_discoverability_set_hash")
        else: seen_discoverability.add(ah)
        rh=e.get("discoverability_receipt_hash")
        if not _HASH_RE.match(str(rh or "")): errors.append(f"{tag}_bad_discoverability_receipt_hash")
        elif rh in seen_rep: errors.append(f"{tag}_duplicate_discoverability_receipt_hash")
        else: seen_rep.add(rh)
        if ah is not None and ah==rh: errors.append(f"{tag}_receipt_equals_discoverability_set")
        total=e.get("discoverability_items_total"); discoverability=e.get("compliant_discoverability_items")
        expected=e.get("expected_discoverability_checks"); received=e.get("completed_discoverability_checks")
        delay=e.get("longest_discoverability_minutes")
        if not _is_int(total) or total<1: errors.append(f"{tag}_discoverability_items_total_must_be_positive"); total=None
        if not _is_int(discoverability) or discoverability<0: errors.append(f"{tag}_bad_compliant_discoverability_items"); discoverability=None
        elif total is not None and discoverability>total: errors.append(f"{tag}_discoverability_exceeds_total")
        if not _is_int(expected) or expected<1: errors.append(f"{tag}_expected_discoverability_checks_must_be_positive"); expected=None
        if not _is_int(received) or received<0: errors.append(f"{tag}_bad_completed_discoverability_checks"); received=None
        elif expected is not None and received>expected: errors.append(f"{tag}_received_exceeds_expected")
        if not _is_int(delay) or delay<0: errors.append(f"{tag}_bad_longest_discoverability_minutes"); delay=None
        discoverability_pct=None; missed_pct=None; unverified=None
        if total is not None and discoverability is not None and expected is not None and received is not None:
            discoverability_pct=discoverability*100/total
            missed_pct=(expected-received)*100/expected
            unverified=total-discoverability
            for field,val in (("declared_discoverability_pct",discoverability_pct),("declared_missed_pct",missed_pct)):
                dv=e.get(field)
                if not _is_num(dv) or abs(dv-val)>0.1:
                    errors.append(f"{tag}_{field}_mismatch")
            if e.get("declared_uncompliant_discoverability_items")!=unverified:
                errors.append(f"{tag}_declared_uncompliant_discoverability_items_mismatch")
        measured=_parse_dt(e.get("measured_at")); age=None
        if measured is None: errors.append(f"{tag}_bad_measured_at")
        elif checked is not None:
            if measured>checked: errors.append(f"{tag}_measured_after_checked")
            else:
                age=int((checked-measured).total_seconds())//3600
                if e.get("declared_age_hours")!=age:
                    errors.append(f"{tag}_declared_age_hours_mismatch")
        status=e.get("status")
        if status not in STATUSES: errors.append(f"{tag}_bad_status")
        note=e.get("note")
        if status in ("draft","invalid"):
            attention.append(eid)
            if not isinstance(note,str) or not note.strip(): errors.append(f"{tag}_note_required")
        elif status=="verified":
            if note is not None: errors.append(f"{tag}_verified_must_not_have_note")
            ready=(discoverability_pct is not None and min_discoverability is not None and discoverability_pct>=min_discoverability
                   and missed_pct is not None and max_missed is not None and missed_pct<=max_missed
                   and unverified==0
                   and delay is not None and max_delay is not None and delay<=max_delay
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
    if "discoverability_hash" in reg and reg.get("discoverability_hash")!=_hash(reg): errors.append("discoverability_hash_mismatch")
    out["valid"]=not errors and not warnings
    return out
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"valid":False,"warnings":["no_discoverability_register"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 1
    try:
        reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc:
        print(json.dumps({"valid":False,"errors":[f"unreadable:{type(exc).__name__}"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 2
    out=validate(reg); print(json.dumps(out,ensure_ascii=False)); return 0 if out["valid"] else 1
if __name__=="__main__": sys.exit(main())
