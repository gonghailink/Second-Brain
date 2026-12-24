"""备份四证失败重试册校验（图纸行:备份0/4，只本地只读，永不联网/删除/解密）。
分工：schedule 管排期、backpressure 管队列背压、jitter 管开始错峰、
alerts 管告警；本件专管备份失败后的重试纪律——失败任务重试救回多少、
耗尽进死信多少、还在等重试多少、退避基数够不够、有没有抖动防齐发，
防失败静默放弃、耗尽藏着不报、零失败冒充测过重试、无退避狂重试打爆汇。
本件只判定登记，永不执行重试/调度/删除/解密。
重试达标 != 已备份 != 可恢复：flips_true_number/restorable 恒 false，
真数仍 0/4，price=null；synthetic 永不计真，空册明报 no_retry_register。
口径：retry_id 唯一；proof_ref 只许 sync/decrypt/keep2/version，
四证各须至少一条 sealed 且重试达标才算覆盖，缺证派生 missing_proofs；
job_hash/retry_receipt_hash 64hex 各自全册唯一且不得相同；
failed_jobs 须为正（零失败不许冒充测过重试，本面独有），
recovered/exhausted/pending 非负且三者之和必须等于 failed
（失败任务不许凭空消失，本面独有）；backoff_strategy 只许
exponential/linear/fixed；backoff_base_seconds 须为正整数；
max_attempts_observed 须为正且不许超 attempts_cap（1-20）；
三派生复算——declared_recovered_pct 须等于 recovered*100/failed（容差 0.1）、
declared_exhausted_pct 须等于 exhausted*100/failed（容差 0.1）、
declared_pending_jobs 须等于 pending_jobs；
sealed 覆盖须 recovered_pct>=宿主 min_recovered_pct（50-100，放宽冒充判错）
且 exhausted_pct<=宿主 max_exhausted_pct（0-50）
且 backoff_base_seconds>=宿主 min_backoff_base_seconds（1-3600）
且 jitter_enabled=true（无抖动齐发重试不算达标，本面独有）
且测量年龄<=宿主 max_age_hours（1-720），恰等于界限算覆盖，
否则逐件进 unready_ids 警告且不算覆盖；
measured_at 带时区不晚于 checked_at，declared_age_hours 派生整小时；
status 只许 sealed/draft/invalid，draft/invalid 须实文 note 进 attention_ids；
counts_toward_proof/deletion_executed 恒 false；
checked_at 超 36 小时明报 stale_retry_register；
retry_hash 规范 JSON 复算；凭证字段递归拒绝只报字段名；
public_claim 只许册非空、四证齐、无警告、无错误。
退出码 0 对平四证齐 / 1 无效·缺证·警告·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-retry-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
STATUSES = ("sealed", "draft", "invalid")
STRATEGIES = ("exponential", "linear", "fixed")
REQUIRED_KEYS = {"retry_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","min_recovered_pct","max_exhausted_pct","min_backoff_base_seconds","max_age_hours","entries","declared_total","declared_missing_proofs","declared_attention","declared_unready","public_claim","retry_hash","price"}
ENTRY_KEYS = {"retry_id","proof_ref","job_hash","retry_receipt_hash","backoff_strategy","failed_jobs","recovered_jobs","exhausted_jobs","pending_jobs","attempts_cap","max_attempts_observed","backoff_base_seconds","jitter_enabled","declared_recovered_pct","declared_exhausted_pct","declared_pending_jobs","measured_at","declared_age_hours","status","note","counts_toward_proof","deletion_executed"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key","retry_key","job_key","database_url")
_ID_RE = re.compile(r"^retry-\d{4}-\d{2}-\d{2}$")
_EID_RE = re.compile(r"^retry-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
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
    body={k:v for k,v in reg.items() if k!="retry_hash"}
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
    if reg.get("retry_version")!=VERSION: errors.append("bad_version")
    if reg.get("kind")!=KIND: errors.append("bad_kind")
    if not _ID_RE.match(str(reg.get("register_id",""))): errors.append("bad_register_id")
    checked=_parse_dt(reg.get("checked_at"))
    if checked is None: errors.append("bad_checked_at")
    elif checked>now+timedelta(minutes=5): errors.append("checked_at_in_future")
    elif now-checked>timedelta(hours=36): warnings.append("stale_retry_register")
    for f in ("compiled_by","verified_by"):
        if reg.get(f) not in SEATS: errors.append(f"bad_{f}")
    if reg.get("compiled_by")==reg.get("verified_by"): errors.append("compiler_equals_verifier")
    if reg.get("synthetic") is not False: errors.append("synthetic_not_counted")
    if reg.get("price") is not None: errors.append("price_must_be_null")
    min_rec=reg.get("min_recovered_pct")
    if not _is_num(min_rec) or not 50<=min_rec<=100:
        errors.append("bad_min_recovered_pct"); min_rec=None
    max_exh=reg.get("max_exhausted_pct")
    if not _is_num(max_exh) or not 0<=max_exh<=50:
        errors.append("bad_max_exhausted_pct"); max_exh=None
    min_backoff=reg.get("min_backoff_base_seconds")
    if not _is_int(min_backoff) or not 1<=min_backoff<=3600:
        errors.append("bad_min_backoff_base_seconds"); min_backoff=None
    max_age=reg.get("max_age_hours")
    if not _is_int(max_age) or not 1<=max_age<=720:
        errors.append("bad_max_age_hours"); max_age=None
    entries=reg.get("entries")
    if not isinstance(entries,list):
        errors.append("entries_not_list"); entries=[]
    if not entries: warnings.append("no_retry_register")
    seen_ids=set(); seen_job=set(); seen_rep=set()
    attention=[]; unready=[]; covered=set()
    for i,e in enumerate(entries):
        tag=f"entry[{i}]"
        if not isinstance(e,dict): errors.append(f"{tag}_not_object"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"{tag}_keys_mismatch")
        eid=e.get("retry_id")
        if not _EID_RE.match(str(eid or "")): errors.append(f"{tag}_bad_retry_id")
        elif eid in seen_ids: errors.append(f"{tag}_duplicate_retry_id")
        else: seen_ids.add(eid)
        proof=e.get("proof_ref")
        if proof not in PROOFS: errors.append(f"{tag}_bad_proof_ref")
        jh=e.get("job_hash")
        if not _HASH_RE.match(str(jh or "")): errors.append(f"{tag}_bad_job_hash")
        elif jh in seen_job: errors.append(f"{tag}_duplicate_job_hash")
        else: seen_job.add(jh)
        rh=e.get("retry_receipt_hash")
        if not _HASH_RE.match(str(rh or "")): errors.append(f"{tag}_bad_retry_receipt_hash")
        elif rh in seen_rep: errors.append(f"{tag}_duplicate_retry_receipt_hash")
        else: seen_rep.add(rh)
        if jh is not None and jh==rh: errors.append(f"{tag}_receipt_equals_job")
        if e.get("backoff_strategy") not in STRATEGIES: errors.append(f"{tag}_bad_backoff_strategy")
        failed=e.get("failed_jobs"); recovered=e.get("recovered_jobs")
        exhausted=e.get("exhausted_jobs"); pending=e.get("pending_jobs")
        cap=e.get("attempts_cap"); observed=e.get("max_attempts_observed")
        backoff=e.get("backoff_base_seconds"); jitter=e.get("jitter_enabled")
        if not _is_int(failed) or failed<1: errors.append(f"{tag}_failed_must_be_positive"); failed=None
        if not _is_int(recovered) or recovered<0: errors.append(f"{tag}_bad_recovered_jobs"); recovered=None
        if not _is_int(exhausted) or exhausted<0: errors.append(f"{tag}_bad_exhausted_jobs"); exhausted=None
        if not _is_int(pending) or pending<0: errors.append(f"{tag}_bad_pending_jobs"); pending=None
        if not _is_int(cap) or not 1<=cap<=20: errors.append(f"{tag}_bad_attempts_cap"); cap=None
        if not _is_int(observed) or observed<1: errors.append(f"{tag}_bad_max_attempts_observed"); observed=None
        if cap is not None and observed is not None and observed>cap:
            errors.append(f"{tag}_attempts_exceed_cap")
        if not _is_int(backoff) or backoff<1: errors.append(f"{tag}_bad_backoff_base_seconds"); backoff=None
        if not isinstance(jitter,bool): errors.append(f"{tag}_bad_jitter_enabled"); jitter=None
        recovered_pct=None; exhausted_pct=None
        if None not in (failed,recovered,exhausted,pending):
            if recovered+exhausted+pending!=failed: errors.append(f"{tag}_failed_not_accounted")
            recovered_pct=recovered*100/failed
            exhausted_pct=exhausted*100/failed
            drp=e.get("declared_recovered_pct")
            if not _is_num(drp) or abs(drp-recovered_pct)>0.1:
                errors.append(f"{tag}_declared_recovered_pct_mismatch")
            dep=e.get("declared_exhausted_pct")
            if not _is_num(dep) or abs(dep-exhausted_pct)>0.1:
                errors.append(f"{tag}_declared_exhausted_pct_mismatch")
            if e.get("declared_pending_jobs")!=pending:
                errors.append(f"{tag}_declared_pending_jobs_mismatch")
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
        elif status=="sealed":
            if note is not None: errors.append(f"{tag}_sealed_must_not_have_note")
            ready=(recovered_pct is not None and min_rec is not None and recovered_pct>=min_rec
                   and exhausted_pct is not None and max_exh is not None and exhausted_pct<=max_exh
                   and backoff is not None and min_backoff is not None and backoff>=min_backoff
                   and jitter is True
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
    if "retry_hash" in reg and reg.get("retry_hash")!=_hash(reg): errors.append("retry_hash_mismatch")
    out["valid"]=not errors and not warnings
    return out
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"valid":False,"warnings":["no_retry_register"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 1
    try:
        reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc:
        print(json.dumps({"valid":False,"errors":[f"unreadable:{type(exc).__name__}"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 2
    out=validate(reg); print(json.dumps(out,ensure_ascii=False)); return 0 if out["valid"] else 1
if __name__=="__main__": sys.exit(main())
