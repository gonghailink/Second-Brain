#!/usr/bin/env python3
"""备份四证密钥托管册校验（图纸行:备份0/4，只本地只读，永不联网/删除/解密）。
分工：custody 管密钥谁保管、rotation 管轮换、entropy 管熵源；
本件专管四证备份包的恢复密钥托管兜底——门限 m-of-n 够不够、
托管方独不独立、释放条件是不是单人说了算、有没有定期验存，
防单人单份托管冒充可恢复兜底、托管方与运营方同体、
声明容错份数自己说了算、托管多年从未验存已失效还称兜底在。
托管齐 != 已备份 != 可恢复：flips_true_number/restorable 恒 false，
真数仍 0/4，price=null；synthetic 永不计真，空册明报 no_escrow_register。
口径：escrow_id 唯一；proof_ref 只许 sync/decrypt/keep2/version，
四证各须至少一条 sealed 且托管达标才算覆盖，缺证派生 missing_proofs 点名；
package_hash/deposit_hash 64hex 各自全册唯一且不得相同
（托管凭据哈希不许拿包哈希充数，四证不许共用同一托管登记）；
custodian_type 只许 independent-agent/notary/team-member/same-operator，
后两者非独立永不覆盖；release_trigger 只许
owner-incapacity/quorum-vote/court-order/single-operator/always-available，
后两者单人可取永不覆盖；
shares_total 2-9、shares_required 1-9 整数（bool 冒充判错），
required 超 total 判错；容错份数派生复算——declared_tolerance
须等于 total-required；sealed 覆盖须 required>=宿主声明 min_quorum（2-5）
且 tolerance>=1（丢一份仍可恢复）且托管方独立且释放非单人
且验存年龄不超宿主声明 max_verification_age_days（30-365），
否则逐件进 unready_ids 警告且不算覆盖，恰等于下限/上限算覆盖；
last_verified_at 带时区、不晚于 checked_at，
declared_age_days 须等于派生整天数；
status 只许 sealed/draft/invalid，draft/invalid 须实文 note 且进
attention_ids、不算覆盖，sealed 不许带 note；
counts_toward_proof/deletion_executed 恒 false；
checked_at 超 36 小时明报 stale_escrow_register；
escrow_hash 规范 JSON 复算防改口；凭证字段递归拒绝只报字段名不回显；
public_claim 只许册非空、四证齐、无警告、无错误。
退出码 0 对平四证齐 / 1 无效·缺证·警告·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-escrow-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
STATUSES = ("sealed", "draft", "invalid")
INDEPENDENT = ("independent-agent", "notary")
NON_INDEPENDENT = ("team-member", "same-operator")
SAFE_TRIGGERS = ("owner-incapacity", "quorum-vote", "court-order")
UNSAFE_TRIGGERS = ("single-operator", "always-available")
REQUIRED_KEYS = {"escrow_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","min_quorum","max_verification_age_days","entries","declared_total","declared_missing_proofs","declared_attention","declared_unready","public_claim","escrow_hash","price"}
ENTRY_KEYS = {"escrow_id","proof_ref","package_hash","deposit_hash","custodian_type","release_trigger","shares_total","shares_required","declared_tolerance","last_verified_at","declared_age_days","status","note","counts_toward_proof","deletion_executed"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key","key_share","share_value","escrow_key")
_ID_RE = re.compile(r"^escrow-\d{4}-\d{2}-\d{2}$")
_EID_RE = re.compile(r"^esc-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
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
    body={k:v for k,v in reg.items() if k!="escrow_hash"}
    return hashlib.sha256(json.dumps(body,sort_keys=True,ensure_ascii=False,separators=(",",":")).encode()).hexdigest()
def _tolerance(e):
    n=e.get("shares_total"); m=e.get("shares_required")
    if not _is_int(n) or not _is_int(m): return None
    return n-m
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
    if reg.get("escrow_version")!=VERSION: errors.append("bad_version")
    if reg.get("kind")!=KIND: errors.append("bad_kind")
    if not _ID_RE.match(str(reg.get("register_id",""))): errors.append("bad_register_id")
    checked=_parse_dt(reg.get("checked_at"))
    if checked is None: errors.append("bad_checked_at")
    elif checked>now+timedelta(minutes=5): errors.append("checked_at_in_future")
    elif now-checked>timedelta(hours=36): warnings.append("stale_escrow_register")
    for f in ("compiled_by","verified_by"):
        if reg.get(f) not in SEATS: errors.append(f"bad_{f}")
    if reg.get("compiled_by")==reg.get("verified_by"): errors.append("compiler_equals_verifier")
    if reg.get("synthetic") is not False: errors.append("synthetic_not_counted")
    if reg.get("price") is not None: errors.append("price_must_be_null")
    min_quorum=reg.get("min_quorum")
    if not _is_int(min_quorum) or not 2<=min_quorum<=5:
        errors.append("bad_min_quorum"); min_quorum=None
    max_age=reg.get("max_verification_age_days")
    if not _is_int(max_age) or not 30<=max_age<=365:
        errors.append("bad_max_verification_age_days"); max_age=None
    entries=reg.get("entries")
    if not isinstance(entries,list):
        errors.append("entries_not_list"); entries=[]
    if not entries: warnings.append("no_escrow_register")
    seen_ids=set(); seen_pkg=set(); seen_dep=set()
    attention=[]; unready=[]; covered=set()
    for i,e in enumerate(entries):
        tag=f"entry[{i}]"
        if not isinstance(e,dict): errors.append(f"{tag}_not_object"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"{tag}_keys_mismatch")
        eid=e.get("escrow_id")
        if not _EID_RE.match(str(eid or "")): errors.append(f"{tag}_bad_escrow_id")
        elif eid in seen_ids: errors.append(f"{tag}_duplicate_escrow_id")
        else: seen_ids.add(eid)
        proof=e.get("proof_ref")
        if proof not in PROOFS: errors.append(f"{tag}_bad_proof_ref")
        ph=e.get("package_hash")
        if not _HASH_RE.match(str(ph or "")): errors.append(f"{tag}_bad_package_hash")
        elif ph in seen_pkg: errors.append(f"{tag}_duplicate_package_hash")
        else: seen_pkg.add(ph)
        dh=e.get("deposit_hash")
        if not _HASH_RE.match(str(dh or "")): errors.append(f"{tag}_bad_deposit_hash")
        elif dh in seen_dep: errors.append(f"{tag}_duplicate_deposit_hash")
        else: seen_dep.add(dh)
        if ph is not None and ph==dh: errors.append(f"{tag}_deposit_equals_package")
        custodian=e.get("custodian_type")
        if custodian not in INDEPENDENT+NON_INDEPENDENT: errors.append(f"{tag}_bad_custodian_type")
        trigger=e.get("release_trigger")
        if trigger not in SAFE_TRIGGERS+UNSAFE_TRIGGERS: errors.append(f"{tag}_bad_release_trigger")
        n=e.get("shares_total"); m=e.get("shares_required")
        if not _is_int(n) or not 2<=n<=9: errors.append(f"{tag}_bad_shares_total")
        if not _is_int(m) or not 1<=m<=9: errors.append(f"{tag}_bad_shares_required")
        if _is_int(n) and _is_int(m) and m>n: errors.append(f"{tag}_required_exceeds_total")
        tol=_tolerance(e)
        if tol is not None and e.get("declared_tolerance")!=tol:
            errors.append(f"{tag}_declared_tolerance_mismatch")
        verified=_parse_dt(e.get("last_verified_at"))
        age_days=None
        if verified is None: errors.append(f"{tag}_bad_last_verified_at")
        elif checked is not None and verified>checked: errors.append(f"{tag}_verified_after_checked")
        elif checked is not None:
            age_days=(checked-verified).days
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
            ready = (_is_int(m) and min_quorum is not None and m>=min_quorum
                     and tol is not None and tol>=1
                     and custodian in INDEPENDENT and trigger in SAFE_TRIGGERS
                     and age_days is not None and max_age is not None and age_days<=max_age)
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
    if unready: warnings.append("unready_escrow:"+",".join(str(x) for x in unready))
    if reg.get("declared_total")!=len(entries): errors.append("declared_total_mismatch")
    if reg.get("declared_missing_proofs")!=missing: errors.append("declared_missing_proofs_mismatch")
    if reg.get("declared_attention")!=len(attention): errors.append("declared_attention_mismatch")
    if reg.get("declared_unready")!=len(unready): errors.append("declared_unready_mismatch")
    claim_ok = bool(entries) and not missing and not warnings and not errors
    if reg.get("public_claim") is True and not claim_ok: errors.append("public_claim_not_allowed")
    if reg.get("public_claim") not in (True,False): errors.append("bad_public_claim")
    if "escrow_hash" in reg and reg.get("escrow_hash")!=_hash(reg): errors.append("escrow_hash_mismatch")
    out["valid"]=not errors and not warnings
    return out
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"valid":False,"warnings":["no_escrow_register"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 1
    try:
        reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc:
        print(json.dumps({"valid":False,"errors":[f"unreadable:{type(exc).__name__}"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 2
    out=validate(reg); print(json.dumps(out,ensure_ascii=False)); return 0 if out["valid"] else 1
if __name__=="__main__": sys.exit(main())
