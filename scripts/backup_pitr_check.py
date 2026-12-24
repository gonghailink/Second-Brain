#!/usr/bin/env python3
"""备份四证 PITR 时间点恢复窗册校验（图纸行:备份0/4，只本地只读，永不联网/删除/解密）。
分工：checkpoints 管快照点登记、consistency 管一致性等级、restores 管恢复记录、
windows 管备份时间窗排期；本件专管时间点恢复（PITR）窗——基础备份之后
日志段（WAL/archive）连续不断、可恢复窗够长、恢复粒度够细，
防日志段缺口藏着不报、窗长/覆盖率自己说了算、拿旧窗冒充当前可恢复、
最早可恢复点早于基础备份（无根之窗）。
PITR 窗齐 != 已备份 != 可恢复：flips_true_number/restorable 恒 false，
真数仍 0/4，price=null；synthetic 永不计真，空册明报 no_pitr_register。
口径：pitr_id 唯一；proof_ref 只许 sync/decrypt/keep2/version，
四证各须至少一条 sealed 且 PITR 达标才算覆盖，缺证派生 missing_proofs；
package_hash/pitr_receipt_hash 64hex 各自全册唯一且不得相同；
base_backup_at <= earliest_recoverable_at < latest_recoverable_at <= checked_at，
三时戳带时区；declared_window_hours 须等于派生整小时（latest-earliest），
declared_age_hours 须等于派生整小时（checked-latest）；
wal_segments_expected 正整数、wal_segments_present 非负整数（bool 冒充判错），
present 不许超 expected；declared_missing_segments 须等于 expected-present，
declared_coverage_pct 须等于派生百分比（容差 0.1）；
recovery_granularity_minutes 正整数；
sealed 覆盖须 missing==0（日志段零缺口）且 coverage >= 宿主 min_coverage_pct（50-100）
且 window_hours >= 宿主 min_window_hours（1-720）
且 granularity <= 宿主 max_granularity_minutes（1-1440）
且 age_hours <= 宿主 max_age_hours（1-720），恰等于界限算覆盖，
否则逐件进 unready_ids 警告且不算覆盖；
status 只许 sealed/draft/invalid，draft/invalid 须实文 note 进 attention_ids；
counts_toward_proof/deletion_executed 恒 false；
checked_at 超 36 小时明报 stale_pitr_register；
pitr_hash 规范 JSON 复算；凭证字段递归拒绝只报字段名；
public_claim 只许册非空、四证齐、无警告、无错误。
退出码 0 对平四证齐 / 1 无效·缺证·警告·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-pitr-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
STATUSES = ("sealed", "draft", "invalid")
REQUIRED_KEYS = {"pitr_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","min_coverage_pct","min_window_hours","max_granularity_minutes","max_age_hours","entries","declared_total","declared_missing_proofs","declared_attention","declared_unready","public_claim","pitr_hash","price"}
ENTRY_KEYS = {"pitr_id","proof_ref","package_hash","pitr_receipt_hash","base_backup_at","earliest_recoverable_at","latest_recoverable_at","declared_window_hours","declared_age_hours","wal_segments_expected","wal_segments_present","declared_missing_segments","declared_coverage_pct","recovery_granularity_minutes","status","note","counts_toward_proof","deletion_executed"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key","pitr_key","receipt_key")
_ID_RE = re.compile(r"^pitr-\d{4}-\d{2}-\d{2}$")
_EID_RE = re.compile(r"^pitr-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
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
    body={k:v for k,v in reg.items() if k!="pitr_hash"}
    return hashlib.sha256(json.dumps(body,sort_keys=True,ensure_ascii=False,separators=(",",":")).encode()).hexdigest()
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
    if reg.get("pitr_version")!=VERSION: errors.append("bad_version")
    if reg.get("kind")!=KIND: errors.append("bad_kind")
    if not _ID_RE.match(str(reg.get("register_id",""))): errors.append("bad_register_id")
    checked=_parse_dt(reg.get("checked_at"))
    if checked is None: errors.append("bad_checked_at")
    elif checked>now+timedelta(minutes=5): errors.append("checked_at_in_future")
    elif now-checked>timedelta(hours=36): warnings.append("stale_pitr_register")
    for f in ("compiled_by","verified_by"):
        if reg.get(f) not in SEATS: errors.append(f"bad_{f}")
    if reg.get("compiled_by")==reg.get("verified_by"): errors.append("compiler_equals_verifier")
    if reg.get("synthetic") is not False: errors.append("synthetic_not_counted")
    if reg.get("price") is not None: errors.append("price_must_be_null")
    min_cov=reg.get("min_coverage_pct")
    if not _is_num(min_cov) or not 50<=min_cov<=100:
        errors.append("bad_min_coverage_pct"); min_cov=None
    min_win=reg.get("min_window_hours")
    if not _is_int(min_win) or not 1<=min_win<=720:
        errors.append("bad_min_window_hours"); min_win=None
    max_gran=reg.get("max_granularity_minutes")
    if not _is_int(max_gran) or not 1<=max_gran<=1440:
        errors.append("bad_max_granularity_minutes"); max_gran=None
    max_age=reg.get("max_age_hours")
    if not _is_int(max_age) or not 1<=max_age<=720:
        errors.append("bad_max_age_hours"); max_age=None
    entries=reg.get("entries")
    if not isinstance(entries,list):
        errors.append("entries_not_list"); entries=[]
    if not entries: warnings.append("no_pitr_register")
    seen_ids=set(); seen_pkg=set(); seen_rep=set()
    attention=[]; unready=[]; covered=set()
    for i,e in enumerate(entries):
        tag=f"entry[{i}]"
        if not isinstance(e,dict): errors.append(f"{tag}_not_object"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"{tag}_keys_mismatch")
        eid=e.get("pitr_id")
        if not _EID_RE.match(str(eid or "")): errors.append(f"{tag}_bad_pitr_id")
        elif eid in seen_ids: errors.append(f"{tag}_duplicate_pitr_id")
        else: seen_ids.add(eid)
        proof=e.get("proof_ref")
        if proof not in PROOFS: errors.append(f"{tag}_bad_proof_ref")
        ph=e.get("package_hash")
        if not _HASH_RE.match(str(ph or "")): errors.append(f"{tag}_bad_package_hash")
        elif ph in seen_pkg: errors.append(f"{tag}_duplicate_package_hash")
        else: seen_pkg.add(ph)
        rh=e.get("pitr_receipt_hash")
        if not _HASH_RE.match(str(rh or "")): errors.append(f"{tag}_bad_pitr_receipt_hash")
        elif rh in seen_rep: errors.append(f"{tag}_duplicate_pitr_receipt_hash")
        else: seen_rep.add(rh)
        if ph is not None and ph==rh: errors.append(f"{tag}_receipt_equals_package")
        base=_parse_dt(e.get("base_backup_at"))
        earliest=_parse_dt(e.get("earliest_recoverable_at"))
        latest=_parse_dt(e.get("latest_recoverable_at"))
        window=None; age=None
        if base is None: errors.append(f"{tag}_bad_base_backup_at")
        if earliest is None: errors.append(f"{tag}_bad_earliest_recoverable_at")
        if latest is None: errors.append(f"{tag}_bad_latest_recoverable_at")
        if base is not None and earliest is not None and earliest<base:
            errors.append(f"{tag}_earliest_before_base_backup")
        if earliest is not None and latest is not None:
            if latest<=earliest: errors.append(f"{tag}_latest_not_after_earliest")
            else:
                window=int((latest-earliest).total_seconds())//3600
                if e.get("declared_window_hours")!=window:
                    errors.append(f"{tag}_declared_window_hours_mismatch")
        if latest is not None and checked is not None:
            if latest>checked: errors.append(f"{tag}_latest_after_checked")
            else:
                age=int((checked-latest).total_seconds())//3600
                if e.get("declared_age_hours")!=age:
                    errors.append(f"{tag}_declared_age_hours_mismatch")
        exp=e.get("wal_segments_expected"); pres=e.get("wal_segments_present")
        if not _is_int(exp) or exp<1: errors.append(f"{tag}_bad_wal_segments_expected")
        if not _is_int(pres) or pres<0: errors.append(f"{tag}_bad_wal_segments_present")
        missing_seg=None; cov=None
        if _is_int(exp) and _is_int(pres) and exp>=1 and pres>=0:
            if pres>exp: errors.append(f"{tag}_present_exceeds_expected")
            missing_seg=exp-pres
            if e.get("declared_missing_segments")!=missing_seg:
                errors.append(f"{tag}_declared_missing_segments_mismatch")
            cov=pres*100.0/exp
            decl=e.get("declared_coverage_pct")
            if not _is_num(decl) or abs(decl-cov)>0.1:
                errors.append(f"{tag}_declared_coverage_pct_mismatch")
        gran=e.get("recovery_granularity_minutes")
        if not _is_int(gran) or gran<1: errors.append(f"{tag}_bad_recovery_granularity_minutes"); gran=None
        status=e.get("status")
        if status not in STATUSES: errors.append(f"{tag}_bad_status")
        note=e.get("note")
        if status in ("draft","invalid"):
            attention.append(eid)
            if not isinstance(note,str) or not note.strip(): errors.append(f"{tag}_note_required")
        elif status=="sealed":
            if note is not None: errors.append(f"{tag}_sealed_must_not_have_note")
            ready=(missing_seg==0
                   and cov is not None and min_cov is not None and cov>=min_cov
                   and window is not None and min_win is not None and window>=min_win
                   and gran is not None and max_gran is not None and gran<=max_gran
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
    if "pitr_hash" in reg and reg.get("pitr_hash")!=_hash(reg): errors.append("pitr_hash_mismatch")
    out["valid"]=not errors and not warnings
    return out
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"valid":False,"warnings":["no_pitr_register"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 1
    try:
        reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc:
        print(json.dumps({"valid":False,"errors":[f"unreadable:{type(exc).__name__}"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 2
    out=validate(reg); print(json.dumps(out,ensure_ascii=False)); return 0 if out["valid"] else 1
if __name__=="__main__": sys.exit(main())
