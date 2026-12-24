"""备份四证抖动分散册校验（图纸行:备份0/4，只本地只读，永不联网/删除/解密）。
分工：schedule 管排期节律、concurrency 管并发组、backpressure 管队列背压、
latency 管延迟、windows 管时间窗；本件专管抖动分散——备份开始时刻
有没有真错开、防整点齐发打爆汇、迟到开始有没有藏、单槽齐发
冒充已分散、准时率/同刻占比自己说了算、零开始冒充测过分散。
本件只判定登记，永不执行调度/暂停/删除/解密。
抖动达标 != 已备份 != 可恢复：flips_true_number/restorable 恒 false，
真数仍 0/4，price=null；synthetic 永不计真，空册明报 no_jitter_register。
口径：jitter_id 唯一；proof_ref 只许 sync/decrypt/keep2/version，
四证各须至少一条 sealed 且抖动达标才算覆盖，缺证派生 missing_proofs；
window_hash/jitter_receipt_hash 64hex 各自全册唯一且不得相同；
total_starts 须为正（零开始不许冒充测过，本面独有），
on_time/early/late 非负且三者之和必须等于 total（开始不许凭空消失，
本面独有），distinct_start_slots 须为正且不许超 total，
max_concurrent_starts 须为正且不许超 total，bool 冒充判错；
三派生复算——declared_on_time_pct 须等于 on_time*100/total（容差 0.1）、
declared_late_pct 须等于 late*100/total（容差 0.1）、
declared_concurrent_pct 须等于 max_concurrent*100/total（容差 0.1）；
sealed 覆盖须 on_time_pct>=宿主 min_on_time_pct（50-100，放宽冒充判错）
且 late_pct<=宿主 max_late_pct（0-50）
且 concurrent_pct<=宿主 max_concurrent_pct（1-50，整点齐发闸，本面独有）
且 distinct_start_slots>=宿主 min_distinct_slots（2-60，单槽冒充闸，本面独有）
且测量年龄<=宿主 max_age_hours（1-720），恰等于界限算覆盖，
否则逐件进 unready_ids 警告且不算覆盖；
measured_at 带时区不晚于 checked_at，declared_age_hours 派生整小时；
status 只许 sealed/draft/invalid，draft/invalid 须实文 note 进 attention_ids；
counts_toward_proof/deletion_executed 恒 false；
checked_at 超 36 小时明报 stale_jitter_register；
jitter_hash 规范 JSON 复算；凭证字段递归拒绝只报字段名；
public_claim 只许册非空、四证齐、无警告、无错误。
退出码 0 对平四证齐 / 1 无效·缺证·警告·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-jitter-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
STATUSES = ("sealed", "draft", "invalid")
REQUIRED_KEYS = {"jitter_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","min_on_time_pct","max_late_pct","max_concurrent_pct","min_distinct_slots","max_age_hours","entries","declared_total","declared_missing_proofs","declared_attention","declared_unready","public_claim","jitter_hash","price"}
ENTRY_KEYS = {"jitter_id","proof_ref","window_hash","jitter_receipt_hash","total_starts","on_time_starts","early_starts","late_starts","distinct_start_slots","max_concurrent_starts","declared_on_time_pct","declared_late_pct","declared_concurrent_pct","measured_at","declared_age_hours","status","note","counts_toward_proof","deletion_executed"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key","jitter_key","window_key","database_url")
_ID_RE = re.compile(r"^jitter-\d{4}-\d{2}-\d{2}$")
_EID_RE = re.compile(r"^jitter-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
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
    body={k:v for k,v in reg.items() if k!="jitter_hash"}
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
    if reg.get("jitter_version")!=VERSION: errors.append("bad_version")
    if reg.get("kind")!=KIND: errors.append("bad_kind")
    if not _ID_RE.match(str(reg.get("register_id",""))): errors.append("bad_register_id")
    checked=_parse_dt(reg.get("checked_at"))
    if checked is None: errors.append("bad_checked_at")
    elif checked>now+timedelta(minutes=5): errors.append("checked_at_in_future")
    elif now-checked>timedelta(hours=36): warnings.append("stale_jitter_register")
    for f in ("compiled_by","verified_by"):
        if reg.get(f) not in SEATS: errors.append(f"bad_{f}")
    if reg.get("compiled_by")==reg.get("verified_by"): errors.append("compiler_equals_verifier")
    if reg.get("synthetic") is not False: errors.append("synthetic_not_counted")
    if reg.get("price") is not None: errors.append("price_must_be_null")
    min_on=reg.get("min_on_time_pct")
    if not _is_num(min_on) or not 50<=min_on<=100:
        errors.append("bad_min_on_time_pct"); min_on=None
    max_late=reg.get("max_late_pct")
    if not _is_num(max_late) or not 0<=max_late<=50:
        errors.append("bad_max_late_pct"); max_late=None
    max_conc=reg.get("max_concurrent_pct")
    if not _is_num(max_conc) or not 1<=max_conc<=50:
        errors.append("bad_max_concurrent_pct"); max_conc=None
    min_slots=reg.get("min_distinct_slots")
    if not _is_int(min_slots) or not 2<=min_slots<=60:
        errors.append("bad_min_distinct_slots"); min_slots=None
    max_age=reg.get("max_age_hours")
    if not _is_int(max_age) or not 1<=max_age<=720:
        errors.append("bad_max_age_hours"); max_age=None
    entries=reg.get("entries")
    if not isinstance(entries,list):
        errors.append("entries_not_list"); entries=[]
    if not entries: warnings.append("no_jitter_register")
    seen_ids=set(); seen_win=set(); seen_rep=set()
    attention=[]; unready=[]; covered=set()
    for i,e in enumerate(entries):
        tag=f"entry[{i}]"
        if not isinstance(e,dict): errors.append(f"{tag}_not_object"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"{tag}_keys_mismatch")
        eid=e.get("jitter_id")
        if not _EID_RE.match(str(eid or "")): errors.append(f"{tag}_bad_jitter_id")
        elif eid in seen_ids: errors.append(f"{tag}_duplicate_jitter_id")
        else: seen_ids.add(eid)
        proof=e.get("proof_ref")
        if proof not in PROOFS: errors.append(f"{tag}_bad_proof_ref")
        wh=e.get("window_hash")
        if not _HASH_RE.match(str(wh or "")): errors.append(f"{tag}_bad_window_hash")
        elif wh in seen_win: errors.append(f"{tag}_duplicate_window_hash")
        else: seen_win.add(wh)
        rh=e.get("jitter_receipt_hash")
        if not _HASH_RE.match(str(rh or "")): errors.append(f"{tag}_bad_jitter_receipt_hash")
        elif rh in seen_rep: errors.append(f"{tag}_duplicate_jitter_receipt_hash")
        else: seen_rep.add(rh)
        if wh is not None and wh==rh: errors.append(f"{tag}_receipt_equals_window")
        total=e.get("total_starts"); on_time=e.get("on_time_starts")
        early=e.get("early_starts"); late=e.get("late_starts")
        slots=e.get("distinct_start_slots"); conc=e.get("max_concurrent_starts")
        if not _is_int(total) or total<1: errors.append(f"{tag}_total_must_be_positive"); total=None
        for name,val in (("on_time_starts",on_time),("early_starts",early),("late_starts",late)):
            if not _is_int(val) or val<0: errors.append(f"{tag}_bad_{name}")
        if not _is_int(slots) or slots<1: errors.append(f"{tag}_bad_distinct_start_slots"); slots=None
        if not _is_int(conc) or conc<1: errors.append(f"{tag}_bad_max_concurrent_starts"); conc=None
        on_pct=None; late_pct=None; conc_pct=None
        if total is not None and all(_is_int(v) and v>=0 for v in (on_time,early,late)):
            if on_time+early+late!=total:
                errors.append(f"{tag}_starts_not_accounted")
            on_pct=on_time*100/total; late_pct=late*100/total
            dop=e.get("declared_on_time_pct")
            if not _is_num(dop) or abs(dop-on_pct)>0.1:
                errors.append(f"{tag}_declared_on_time_pct_mismatch")
            dlp=e.get("declared_late_pct")
            if not _is_num(dlp) or abs(dlp-late_pct)>0.1:
                errors.append(f"{tag}_declared_late_pct_mismatch")
        if total is not None and slots is not None and slots>total:
            errors.append(f"{tag}_slots_exceed_total")
        if total is not None and conc is not None:
            if conc>total: errors.append(f"{tag}_concurrent_exceeds_total")
            else:
                conc_pct=conc*100/total
                dcp=e.get("declared_concurrent_pct")
                if not _is_num(dcp) or abs(dcp-conc_pct)>0.1:
                    errors.append(f"{tag}_declared_concurrent_pct_mismatch")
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
            ready=(on_pct is not None and min_on is not None and on_pct>=min_on
                   and late_pct is not None and max_late is not None and late_pct<=max_late
                   and conc_pct is not None and max_conc is not None and conc_pct<=max_conc
                   and slots is not None and min_slots is not None and slots>=min_slots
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
    if "jitter_hash" in reg and reg.get("jitter_hash")!=_hash(reg): errors.append("jitter_hash_mismatch")
    out["valid"]=not errors and not warnings
    return out
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"valid":False,"warnings":["no_jitter_register"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 1
    try:
        reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc:
        print(json.dumps({"valid":False,"errors":[f"unreadable:{type(exc).__name__}"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 2
    out=validate(reg); print(json.dumps(out,ensure_ascii=False)); return 0 if out["valid"] else 1
if __name__=="__main__": sys.exit(main())
