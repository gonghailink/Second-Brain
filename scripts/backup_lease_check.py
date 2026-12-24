#!/usr/bin/env python3
"""备份四证恢复租约册校验（图纸行:备份0/4，只本地只读，永不联网/删除/解密）。
分工：fencing 管旧写入者围栏、custody 管谁保管、restores 管恢复记录；
本件专管四证备份包恢复时的独占租约——同一包同时只许一个恢复者持租，
防两席同时恢复互相覆盖、过期租约冒充仍独占、续租无限拖住不放、
声明剩余时长自己说了算。租约齐 != 已备份 != 可恢复：
flips_true_number/restorable 恒 false，真数仍 0/4，price=null；
synthetic 永不计真，空册明报 no_lease_register。
口径：lease_id 唯一；proof_ref 只许 sync/decrypt/keep2/version，
四证各须至少一条 sealed 且租约达标才算覆盖，缺证派生 missing_proofs 点名；
package_hash/lease_receipt_hash 64hex 各自全册唯一且不得相同；
holder 只许已知席位；concurrent_holders 正整数（bool 冒充判错），
sealed 覆盖须 concurrent_holders==1（独占，多持租即不算覆盖）；
acquired_at/expires_at 带时区、expires>acquired 且 acquired 不晚于 checked_at，
declared_lease_hours 须等于派生整小时数（expires-acquired），
declared_remaining_hours 须等于派生整小时数（expires-checked_at，可为负=已过期）；
sealed 覆盖须剩余 >= 宿主声明 min_remaining_hours（1-720）
且 renewals <= 宿主声明 max_renewals（0-20）
且租约总长 <= 宿主声明 max_lease_hours（1-2160），
否则逐件进 unready_ids 警告且不算覆盖，恰等于界限算覆盖；
renewals 非负整数；status 只许 sealed/draft/invalid，
draft/invalid 须实文 note 且进 attention_ids、不算覆盖，sealed 不许带 note；
counts_toward_proof/deletion_executed 恒 false；
checked_at 超 36 小时明报 stale_lease_register；
lease_hash 规范 JSON 复算防改口；凭证字段递归拒绝只报字段名不回显；
public_claim 只许册非空、四证齐、无警告、无错误。
退出码 0 对平四证齐 / 1 无效·缺证·警告·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-lease-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
STATUSES = ("sealed", "draft", "invalid")
REQUIRED_KEYS = {"lease_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","min_remaining_hours","max_renewals","max_lease_hours","entries","declared_total","declared_missing_proofs","declared_attention","declared_unready","public_claim","lease_hash","price"}
ENTRY_KEYS = {"lease_id","proof_ref","package_hash","lease_receipt_hash","holder","concurrent_holders","acquired_at","expires_at","declared_lease_hours","declared_remaining_hours","renewals","status","note","counts_toward_proof","deletion_executed"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key","lease_key","receipt_key")
_ID_RE = re.compile(r"^lease-\d{4}-\d{2}-\d{2}$")
_EID_RE = re.compile(r"^lse-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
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
def _hash(reg):
    body={k:v for k,v in reg.items() if k!="lease_hash"}
    return hashlib.sha256(json.dumps(body,sort_keys=True,ensure_ascii=False,separators=(",",":")).encode()).hexdigest()
def _whole_hours(delta):
    secs=int(delta.total_seconds())
    return secs//3600 if secs>=0 else -((-secs+3599)//3600)
def validate(reg, now=None):
    now = now or datetime.now(CST)
    errors=[]; warnings=[]
    out={"valid":False,"errors":errors,"warnings":warnings,"true_number":"0/4","price":None,
         "flips_true_number":False,"restorable":False,"missing_proofs":[],"attention_ids":[],"unready_ids":[]}
    if not isinstance(reg,dict):
        errors.append("register_not_object"); return out
    cred=_credential_fields(reg)
    if cred: errors.append("credential_fields:"+",".join(sorted(cred)))
    if set(reg)!=REQUIRED_KEYS:
        errors.append(f"keys_mismatch:missing={sorted(REQUIRED_KEYS-set(reg))},extra={sorted(set(reg)-REQUIRED_KEYS)}")
    if reg.get("lease_version")!=VERSION: errors.append("bad_version")
    if reg.get("kind")!=KIND: errors.append("bad_kind")
    if not _ID_RE.match(str(reg.get("register_id",""))): errors.append("bad_register_id")
    checked=_parse_dt(reg.get("checked_at"))
    if checked is None: errors.append("bad_checked_at")
    elif checked>now+timedelta(minutes=5): errors.append("checked_at_in_future")
    elif now-checked>timedelta(hours=36): warnings.append("stale_lease_register")
    for f in ("compiled_by","verified_by"):
        if reg.get(f) not in SEATS: errors.append(f"bad_{f}")
    if reg.get("compiled_by")==reg.get("verified_by"): errors.append("compiler_equals_verifier")
    if reg.get("synthetic") is not False: errors.append("synthetic_not_counted")
    if reg.get("price") is not None: errors.append("price_must_be_null")
    min_rem=reg.get("min_remaining_hours")
    if not _is_int(min_rem) or not 1<=min_rem<=720:
        errors.append("bad_min_remaining_hours"); min_rem=None
    max_ren=reg.get("max_renewals")
    if not _is_int(max_ren) or not 0<=max_ren<=20:
        errors.append("bad_max_renewals"); max_ren=None
    max_lease=reg.get("max_lease_hours")
    if not _is_int(max_lease) or not 1<=max_lease<=2160:
        errors.append("bad_max_lease_hours"); max_lease=None
    entries=reg.get("entries")
    if not isinstance(entries,list):
        errors.append("entries_not_list"); entries=[]
    if not entries: warnings.append("no_lease_register")
    seen_ids=set(); seen_pkg=set(); seen_rep=set()
    attention=[]; unready=[]; covered=set()
    for i,e in enumerate(entries):
        tag=f"entry[{i}]"
        if not isinstance(e,dict): errors.append(f"{tag}_not_object"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"{tag}_keys_mismatch")
        eid=e.get("lease_id")
        if not _EID_RE.match(str(eid or "")): errors.append(f"{tag}_bad_lease_id")
        elif eid in seen_ids: errors.append(f"{tag}_duplicate_lease_id")
        else: seen_ids.add(eid)
        proof=e.get("proof_ref")
        if proof not in PROOFS: errors.append(f"{tag}_bad_proof_ref")
        ph=e.get("package_hash")
        if not _HASH_RE.match(str(ph or "")): errors.append(f"{tag}_bad_package_hash")
        elif ph in seen_pkg: errors.append(f"{tag}_duplicate_package_hash")
        else: seen_pkg.add(ph)
        rh=e.get("lease_receipt_hash")
        if not _HASH_RE.match(str(rh or "")): errors.append(f"{tag}_bad_lease_receipt_hash")
        elif rh in seen_rep: errors.append(f"{tag}_duplicate_lease_receipt_hash")
        else: seen_rep.add(rh)
        if ph is not None and ph==rh: errors.append(f"{tag}_receipt_equals_package")
        if e.get("holder") not in SEATS: errors.append(f"{tag}_bad_holder")
        conc=e.get("concurrent_holders")
        if not _is_int(conc) or conc<=0:
            errors.append(f"{tag}_bad_concurrent_holders"); conc=None
        renewals=e.get("renewals")
        if not _is_int(renewals) or renewals<0:
            errors.append(f"{tag}_bad_renewals"); renewals=None
        acquired=_parse_dt(e.get("acquired_at")); expires=_parse_dt(e.get("expires_at"))
        lease_hours=None; remaining=None
        if acquired is None: errors.append(f"{tag}_bad_acquired_at")
        elif checked is not None and acquired>checked: errors.append(f"{tag}_acquired_after_checked")
        if expires is None: errors.append(f"{tag}_bad_expires_at")
        if acquired is not None and expires is not None:
            if expires<=acquired: errors.append(f"{tag}_expires_not_after_acquired")
            else:
                lease_hours=_whole_hours(expires-acquired)
                if e.get("declared_lease_hours")!=lease_hours:
                    errors.append(f"{tag}_declared_lease_hours_mismatch")
        if expires is not None and checked is not None:
            remaining=_whole_hours(expires-checked)
            if e.get("declared_remaining_hours")!=remaining:
                errors.append(f"{tag}_declared_remaining_hours_mismatch")
        status=e.get("status")
        if status not in STATUSES: errors.append(f"{tag}_bad_status")
        note=e.get("note")
        if status in ("draft","invalid"):
            attention.append(eid)
            if not isinstance(note,str) or not note.strip(): errors.append(f"{tag}_note_required")
        elif status=="sealed":
            if note is not None: errors.append(f"{tag}_sealed_must_not_have_note")
            ready = (conc==1
                     and remaining is not None and min_rem is not None and remaining>=min_rem
                     and renewals is not None and max_ren is not None and renewals<=max_ren
                     and lease_hours is not None and max_lease is not None and lease_hours<=max_lease)
            if not ready:
                unready.append(eid)
            elif proof in PROOFS:
                covered.add(proof)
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
    claim_ok = bool(entries) and not missing and not warnings and not errors
    if reg.get("public_claim") is True and not claim_ok: errors.append("public_claim_not_allowed")
    if reg.get("public_claim") not in (True,False): errors.append("bad_public_claim")
    if "lease_hash" in reg and reg.get("lease_hash")!=_hash(reg): errors.append("lease_hash_mismatch")
    out["valid"]=not errors and not warnings
    return out
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"valid":False,"warnings":["no_lease_register"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 1
    try:
        reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc:
        print(json.dumps({"valid":False,"errors":[f"unreadable:{type(exc).__name__}"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 2
    out=validate(reg); print(json.dumps(out,ensure_ascii=False)); return 0 if out["valid"] else 1
if __name__=="__main__": sys.exit(main())
