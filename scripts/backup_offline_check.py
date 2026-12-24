#!/usr/bin/env python3
"""备份四证离线/气隙副本册校验（图纸行:备份0/4，只本地只读，永不联网/删除/解密）。
分工：replication 管副本份数/区域、redundancy 管冗余度、custody 管保管链、
targets 管目标位置、method 管备份方法；本件专管每证有没有一份真正离线
（断网不可达）的 sealed 副本、介质/存放类别合不合规、定期核验到没到期。
离线齐 != 已备份 != 可恢复：flips_true_number/restorable 恒 false，
真数仍 0/4，price=null；synthetic 永不计真，空册明报 no_offline_register。
口径：offline_id 唯一、package_hash 64hex 全册唯一（同一包不许冒充多证）；
proof_ref 只许 sync/decrypt/keep2/version，四证各须至少一条 sealed、
network_reachable=false 且核验未到期登记才算覆盖，缺证派生 missing_proofs 点名；
media_kind 只许 removable_disk/tape/optical/paper_qr/airgapped_host，
location_class 只许 onsite_safe/offsite_vault/offsite_trusted（只记类别不记地址）；
network_reachable 恒须 false，true 即不算离线且判错；
verify_interval_days 宿主声明 1..365；declared_verify_age_days 须等于派生
(checked_at-last_verified_at) 天数（容差 0.01），declared_due 须等于派生
(age>interval)，藏过期/编未到期都判错；sealed 核验到期逐件进 due_ids
警告且不算覆盖；sealed_at<=last_verified_at<=checked_at 且带时区；
status 只许 sealed/draft/invalid，draft/invalid 须实文 note 且进
attention_ids、不算覆盖，sealed 不许带 note；
checked_at 超 36 小时明报 stale_offline_register；
offline_hash 规范 JSON 复算防改口；凭证字段递归拒绝只报字段名不回显；
public_claim 只许册非空、四证齐、无警告、无错误。
退出码 0 对平四证齐 / 1 无效·缺证·警告·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-offline-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
STATUSES = ("sealed", "draft", "invalid")
MEDIA = ("removable_disk", "tape", "optical", "paper_qr", "airgapped_host")
LOCATIONS = ("onsite_safe", "offsite_vault", "offsite_trusted")
REQUIRED_KEYS = {"offline_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","entries","declared_total","declared_missing_proofs","declared_due","declared_attention","public_claim","offline_hash","price"}
ENTRY_KEYS = {"offline_id","proof_ref","media_kind","location_class","package_hash","sealed_at","last_verified_at","verify_interval_days","declared_verify_age_days","declared_due","network_reachable","status","note","counts_toward_proof","deletion_executed"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key")
_ID_RE = re.compile(r"^offline-\d{4}-\d{2}-\d{2}$")
_OID_RE = re.compile(r"^offline-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
_HASH_RE = re.compile(r"^[0-9a-f]{64}$")
def _parse_dt(t):
    if not isinstance(t,str): return None
    try: dt=datetime.fromisoformat(t.replace("Z","+00:00"))
    except ValueError: return None
    return dt if dt.tzinfo is not None else None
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
    body={k:v for k,v in reg.items() if k!="offline_hash"}
    return hashlib.sha256(json.dumps(body,sort_keys=True,ensure_ascii=False,separators=(",",":")).encode()).hexdigest()
def validate(reg, now=None):
    now = now or datetime.now(CST)
    errors=[]; warnings=[]
    out={"valid":False,"errors":errors,"warnings":warnings,"true_number":"0/4","price":None,
         "flips_true_number":False,"restorable":False,"missing_proofs":[],"due_ids":[],"attention_ids":[]}
    if not isinstance(reg,dict):
        errors.append("register_not_object"); return out
    cred=_credential_fields(reg)
    if cred: errors.append("credential_fields:"+",".join(sorted(cred)))
    if set(reg)!=REQUIRED_KEYS:
        errors.append(f"keys_mismatch:missing={sorted(REQUIRED_KEYS-set(reg))},extra={sorted(set(reg)-REQUIRED_KEYS)}")
    if reg.get("offline_version")!=VERSION: errors.append("bad_version")
    if reg.get("kind")!=KIND: errors.append("bad_kind")
    if not _ID_RE.match(str(reg.get("register_id",""))): errors.append("bad_register_id")
    checked=_parse_dt(reg.get("checked_at"))
    if checked is None: errors.append("bad_checked_at")
    elif checked>now+timedelta(minutes=5): errors.append("checked_at_in_future")
    elif now-checked>timedelta(hours=36): warnings.append("stale_offline_register")
    for f in ("compiled_by","verified_by"):
        if reg.get(f) not in SEATS: errors.append(f"bad_{f}")
    if reg.get("compiled_by")==reg.get("verified_by"): errors.append("compiler_equals_verifier")
    if reg.get("synthetic") is not False: errors.append("synthetic_not_counted")
    if reg.get("price") is not None: errors.append("price_must_be_null")
    entries=reg.get("entries")
    if not isinstance(entries,list):
        errors.append("entries_not_list"); entries=[]
    if not entries: warnings.append("no_offline_register")
    seen_ids=set(); seen_hashes=set(); covered=set(); due=[]; attention=[]
    for i,e in enumerate(entries):
        tag=f"entry[{i}]"
        if not isinstance(e,dict): errors.append(f"{tag}_not_object"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"{tag}_keys_mismatch")
        oid=e.get("offline_id")
        if not _OID_RE.match(str(oid or "")): errors.append(f"{tag}_bad_offline_id")
        elif oid in seen_ids: errors.append(f"{tag}_duplicate_offline_id")
        else: seen_ids.add(oid)
        proof=e.get("proof_ref")
        if proof not in PROOFS: errors.append(f"{tag}_bad_proof_ref")
        if e.get("media_kind") not in MEDIA: errors.append(f"{tag}_bad_media_kind")
        if e.get("location_class") not in LOCATIONS: errors.append(f"{tag}_bad_location_class")
        ph=e.get("package_hash")
        if not _HASH_RE.match(str(ph or "")): errors.append(f"{tag}_bad_package_hash")
        elif ph in seen_hashes: errors.append(f"{tag}_duplicate_package_hash")
        else: seen_hashes.add(ph)
        if e.get("network_reachable") is not False: errors.append(f"{tag}_network_reachable_must_be_false")
        interval=e.get("verify_interval_days")
        if not _is_num(interval) or interval<1 or interval>365: errors.append(f"{tag}_bad_verify_interval_days")
        sealed=_parse_dt(e.get("sealed_at")); verified=_parse_dt(e.get("last_verified_at"))
        age=None; is_due=None
        if sealed is None: errors.append(f"{tag}_bad_sealed_at")
        if verified is None: errors.append(f"{tag}_bad_last_verified_at")
        if sealed is not None and verified is not None and verified<sealed:
            errors.append(f"{tag}_verified_before_sealed")
        if verified is not None and checked is not None:
            if verified>checked: errors.append(f"{tag}_verified_after_checked")
            else:
                age=(checked-verified).total_seconds()/86400.0
                declared_age=e.get("declared_verify_age_days")
                if not _is_num(declared_age) or abs(declared_age-age)>0.01:
                    errors.append(f"{tag}_declared_verify_age_days_mismatch")
                if _is_num(interval):
                    is_due = age>interval
                    if e.get("declared_due") is not is_due:
                        errors.append(f"{tag}_declared_due_mismatch")
        if age is None and not _is_num(e.get("declared_verify_age_days")):
            errors.append(f"{tag}_bad_declared_verify_age_days")
        if is_due is None and e.get("declared_due") not in (True,False):
            errors.append(f"{tag}_bad_declared_due")
        status=e.get("status")
        if status not in STATUSES: errors.append(f"{tag}_bad_status")
        note=e.get("note")
        if status in ("draft","invalid"):
            attention.append(oid)
            if not isinstance(note,str) or not note.strip(): errors.append(f"{tag}_note_required")
        elif status=="sealed":
            if note is not None: errors.append(f"{tag}_sealed_must_not_have_note")
            if is_due is False and e.get("network_reachable") is False:
                if proof in PROOFS: covered.add(proof)
            elif is_due is True:
                due.append(oid)
        if e.get("counts_toward_proof") is not False: errors.append(f"{tag}_counts_toward_proof_must_be_false")
        if e.get("deletion_executed") is not False: errors.append(f"{tag}_deletion_executed_must_be_false")
    missing=[p for p in PROOFS if p not in covered]
    out["missing_proofs"]=missing; out["due_ids"]=due; out["attention_ids"]=attention
    if missing: warnings.append("missing_proofs:"+",".join(missing))
    if due: warnings.append("due:"+",".join(str(x) for x in due))
    if attention: warnings.append("attention:"+",".join(str(x) for x in attention))
    if reg.get("declared_total")!=len(entries): errors.append("declared_total_mismatch")
    if reg.get("declared_missing_proofs")!=missing: errors.append("declared_missing_proofs_mismatch")
    if reg.get("declared_due")!=len(due): errors.append("declared_due_mismatch")
    if reg.get("declared_attention")!=len(attention): errors.append("declared_attention_mismatch")
    claim_ok = bool(entries) and not missing and not warnings and not errors
    if reg.get("public_claim") is True and not claim_ok: errors.append("public_claim_not_allowed")
    if reg.get("public_claim") not in (True,False): errors.append("bad_public_claim")
    if "offline_hash" in reg and reg.get("offline_hash")!=_hash(reg): errors.append("offline_hash_mismatch")
    out["valid"]=not errors and not warnings
    return out
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"valid":False,"warnings":["no_offline_register"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 1
    try:
        reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc:
        print(json.dumps({"valid":False,"errors":[f"unreadable:{type(exc).__name__}"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 2
    out=validate(reg); print(json.dumps(out,ensure_ascii=False)); return 0 if out["valid"] else 1
if __name__=="__main__": sys.exit(main())
