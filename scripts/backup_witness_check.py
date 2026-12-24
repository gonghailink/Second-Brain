#!/usr/bin/env python3
"""备份四证恢复见证册校验（图纸行:备份0/4，只本地只读，永不联网/删除/解密）。
分工：audit 管审计、review 管评审、evidence 管证据本身；
本件专管四证备份包的恢复/解密有没有独立见证人亲眼见证——
见证人独不独立、见证方式是不是只看日志、独立见证人数够不够、
见证有没有过期，防操作者自证自核、只看日志冒充亲眼见证、
声明独立占比自己说了算、多年前的见证冒充当前兜底。
见证齐 != 已备份 != 可恢复：flips_true_number/restorable 恒 false，
真数仍 0/4，price=null；synthetic 永不计真，空册明报 no_witness_register。
口径：witness_id 唯一；proof_ref 只许 sync/decrypt/keep2/version，
四证各须至少一条 sealed 且见证达标才算覆盖，缺证派生 missing_proofs 点名；
package_hash/attestation_hash 64hex 各自全册唯一且不得相同
（见证凭据哈希不许拿包哈希充数，四证不许共用同一见证登记）；
witness_role 只许 independent-auditor/second-seat/operator-self/automated-only，
后两者非独立永不覆盖；observation_method 只许
live-restore-observed/live-decrypt-observed/hash-compare-observed/log-review-only，
只看日志永不覆盖；
witnesses_present 1-9、witnesses_independent 0-9 整数（bool 冒充判错），
独立数超在场数判错；独立占比派生复算——declared_independent_share_pct
须等于 independent*100/present（容差 0.1）；
sealed 覆盖须见证人独立且方式非只看日志
且 witnesses_independent>=宿主声明 min_witnesses（2-5）
且见证年龄不超宿主声明 max_attestation_age_days（7-365），
否则逐件进 unwitnessed_ids 警告且不算覆盖，恰等于下限/上限算覆盖；
attested_at 带时区、不晚于 checked_at，
declared_age_days 须等于派生整天数；
status 只许 sealed/draft/invalid，draft/invalid 须实文 note 且进
attention_ids、不算覆盖，sealed 不许带 note；
counts_toward_proof/deletion_executed 恒 false；
checked_at 超 36 小时明报 stale_witness_register；
witness_hash 规范 JSON 复算防改口；凭证字段递归拒绝只报字段名不回显；
public_claim 只许册非空、四证齐、无警告、无错误。
退出码 0 对平四证齐 / 1 无效·缺证·警告·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-witness-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
STATUSES = ("sealed", "draft", "invalid")
INDEPENDENT = ("independent-auditor", "second-seat")
NON_INDEPENDENT = ("operator-self", "automated-only")
LIVE_METHODS = ("live-restore-observed", "live-decrypt-observed", "hash-compare-observed")
WEAK_METHODS = ("log-review-only",)
REQUIRED_KEYS = {"witness_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","min_witnesses","max_attestation_age_days","entries","declared_total","declared_missing_proofs","declared_attention","declared_unwitnessed","public_claim","witness_hash","price"}
ENTRY_KEYS = {"witness_id","proof_ref","package_hash","attestation_hash","witness_role","observation_method","witnesses_present","witnesses_independent","declared_independent_share_pct","attested_at","declared_age_days","status","note","counts_toward_proof","deletion_executed"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key","witness_key","attestation_key")
_ID_RE = re.compile(r"^witness-\d{4}-\d{2}-\d{2}$")
_EID_RE = re.compile(r"^wit-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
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
    body={k:v for k,v in reg.items() if k!="witness_hash"}
    return hashlib.sha256(json.dumps(body,sort_keys=True,ensure_ascii=False,separators=(",",":")).encode()).hexdigest()
def _share_pct(e):
    present=e.get("witnesses_present"); indep=e.get("witnesses_independent")
    if not _is_int(present) or not _is_int(indep) or present<=0: return None
    return indep*100.0/present
def validate(reg, now=None):
    now = now or datetime.now(CST)
    errors=[]; warnings=[]
    out={"valid":False,"errors":errors,"warnings":warnings,"true_number":"0/4","price":None,
         "flips_true_number":False,"restorable":False,"missing_proofs":[],"attention_ids":[],"unwitnessed_ids":[]}
    if not isinstance(reg,dict):
        errors.append("register_not_object"); return out
    cred=_credential_fields(reg)
    if cred: errors.append("credential_fields:"+",".join(sorted(cred)))
    if set(reg)!=REQUIRED_KEYS:
        errors.append(f"keys_mismatch:missing={sorted(REQUIRED_KEYS-set(reg))},extra={sorted(set(reg)-REQUIRED_KEYS)}")
    if reg.get("witness_version")!=VERSION: errors.append("bad_version")
    if reg.get("kind")!=KIND: errors.append("bad_kind")
    if not _ID_RE.match(str(reg.get("register_id",""))): errors.append("bad_register_id")
    checked=_parse_dt(reg.get("checked_at"))
    if checked is None: errors.append("bad_checked_at")
    elif checked>now+timedelta(minutes=5): errors.append("checked_at_in_future")
    elif now-checked>timedelta(hours=36): warnings.append("stale_witness_register")
    for f in ("compiled_by","verified_by"):
        if reg.get(f) not in SEATS: errors.append(f"bad_{f}")
    if reg.get("compiled_by")==reg.get("verified_by"): errors.append("compiler_equals_verifier")
    if reg.get("synthetic") is not False: errors.append("synthetic_not_counted")
    if reg.get("price") is not None: errors.append("price_must_be_null")
    min_witnesses=reg.get("min_witnesses")
    if not _is_int(min_witnesses) or not 2<=min_witnesses<=5:
        errors.append("bad_min_witnesses"); min_witnesses=None
    max_age=reg.get("max_attestation_age_days")
    if not _is_int(max_age) or not 7<=max_age<=365:
        errors.append("bad_max_attestation_age_days"); max_age=None
    entries=reg.get("entries")
    if not isinstance(entries,list):
        errors.append("entries_not_list"); entries=[]
    if not entries: warnings.append("no_witness_register")
    seen_ids=set(); seen_pkg=set(); seen_att=set()
    attention=[]; unwitnessed=[]; covered=set()
    for i,e in enumerate(entries):
        tag=f"entry[{i}]"
        if not isinstance(e,dict): errors.append(f"{tag}_not_object"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"{tag}_keys_mismatch")
        eid=e.get("witness_id")
        if not _EID_RE.match(str(eid or "")): errors.append(f"{tag}_bad_witness_id")
        elif eid in seen_ids: errors.append(f"{tag}_duplicate_witness_id")
        else: seen_ids.add(eid)
        proof=e.get("proof_ref")
        if proof not in PROOFS: errors.append(f"{tag}_bad_proof_ref")
        ph=e.get("package_hash")
        if not _HASH_RE.match(str(ph or "")): errors.append(f"{tag}_bad_package_hash")
        elif ph in seen_pkg: errors.append(f"{tag}_duplicate_package_hash")
        else: seen_pkg.add(ph)
        ah=e.get("attestation_hash")
        if not _HASH_RE.match(str(ah or "")): errors.append(f"{tag}_bad_attestation_hash")
        elif ah in seen_att: errors.append(f"{tag}_duplicate_attestation_hash")
        else: seen_att.add(ah)
        if ph is not None and ph==ah: errors.append(f"{tag}_attestation_equals_package")
        role=e.get("witness_role")
        if role not in INDEPENDENT+NON_INDEPENDENT: errors.append(f"{tag}_bad_witness_role")
        method=e.get("observation_method")
        if method not in LIVE_METHODS+WEAK_METHODS: errors.append(f"{tag}_bad_observation_method")
        present=e.get("witnesses_present"); indep=e.get("witnesses_independent")
        if not _is_int(present) or not 1<=present<=9: errors.append(f"{tag}_bad_witnesses_present")
        if not _is_int(indep) or not 0<=indep<=9: errors.append(f"{tag}_bad_witnesses_independent")
        if _is_int(present) and _is_int(indep) and indep>present: errors.append(f"{tag}_independent_exceeds_present")
        share=_share_pct(e)
        declared_share=e.get("declared_independent_share_pct")
        if share is not None and (not _is_num(declared_share) or abs(declared_share-share)>0.1):
            errors.append(f"{tag}_declared_independent_share_pct_mismatch")
        attested=_parse_dt(e.get("attested_at"))
        age_days=None
        if attested is None: errors.append(f"{tag}_bad_attested_at")
        elif checked is not None and attested>checked: errors.append(f"{tag}_attested_after_checked")
        elif checked is not None:
            age_days=(checked-attested).days
            if e.get("declared_age_days")!=age_days:
                errors.append(f"{tag}_declared_age_days_mismatch")
        status=e.get("status")
        if status not in STATUSES: errors.append(f"{tag}_bad_status")
        note=e.get("note")
        if status in ("draft","invalid"):
            attention.append(eid)
            if not isinstance(note,str) or not note.strip(): errors.append(f"{tag}_note_required")
        elif status=="sealed":
            if note is not None: errors.append(f"{tag}_sealed_must_not_have_note")
            ready = (role in INDEPENDENT and method in LIVE_METHODS
                     and _is_int(indep) and min_witnesses is not None and indep>=min_witnesses
                     and age_days is not None and max_age is not None and age_days<=max_age)
            if not ready:
                unwitnessed.append(eid)
            elif proof in PROOFS:
                covered.add(proof)
        if e.get("counts_toward_proof") is not False: errors.append(f"{tag}_counts_toward_proof_must_be_false")
        if e.get("deletion_executed") is not False: errors.append(f"{tag}_deletion_executed_must_be_false")
    missing=[p for p in PROOFS if p not in covered]
    out["missing_proofs"]=missing; out["attention_ids"]=attention; out["unwitnessed_ids"]=unwitnessed
    if missing: warnings.append("missing_proofs:"+",".join(missing))
    if attention: warnings.append("attention:"+",".join(str(x) for x in attention))
    if unwitnessed: warnings.append("unwitnessed:"+",".join(str(x) for x in unwitnessed))
    if reg.get("declared_total")!=len(entries): errors.append("declared_total_mismatch")
    if reg.get("declared_missing_proofs")!=missing: errors.append("declared_missing_proofs_mismatch")
    if reg.get("declared_attention")!=len(attention): errors.append("declared_attention_mismatch")
    if reg.get("declared_unwitnessed")!=len(unwitnessed): errors.append("declared_unwitnessed_mismatch")
    claim_ok = bool(entries) and not missing and not warnings and not errors
    if reg.get("public_claim") is True and not claim_ok: errors.append("public_claim_not_allowed")
    if reg.get("public_claim") not in (True,False): errors.append("bad_public_claim")
    if "witness_hash" in reg and reg.get("witness_hash")!=_hash(reg): errors.append("witness_hash_mismatch")
    out["valid"]=not errors and not warnings
    return out
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"valid":False,"warnings":["no_witness_register"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 1
    try:
        reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc:
        print(json.dumps({"valid":False,"errors":[f"unreadable:{type(exc).__name__}"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 2
    out=validate(reg); print(json.dumps(out,ensure_ascii=False)); return 0 if out["valid"] else 1
if __name__=="__main__": sys.exit(main())
