"""备份四证冷档解冻册校验（图纸行:备份0/4，只本地只读，永不联网/删除/解密）。
分工：archive 管冷档登记、retrieval 管取回、tiering 管分层、latency 管延迟；
本件专管冷档解冻——归档对象解冻了多少、还剩多少没解冻、解冻副本
可用窗口还剩多久、解冻耗时有没有失控，防未解冻冒充可取回、
窗口已过期还声称可用、解冻率自己说了算、零对象冒充测过解冻。
本件只判定登记，永不执行解冻/取回/删除/解密。
解冻达标 != 已备份 != 可恢复：flips_true_number/restorable 恒 false，
真数仍 0/4，price=null；synthetic 永不计真，空册明报 no_thaw_register。
口径：thaw_id 唯一；proof_ref 只许 sync/decrypt/keep2/version，
四证各须至少一条 sealed 且解冻达标才算覆盖，缺证派生 missing_proofs；
archive_hash/thaw_receipt_hash 64hex 各自全册唯一且不得相同；
total_objects 须为正（零对象不许冒充测过，本面独有），
thawed_objects/pending_objects 非负且 thawed+pending 必须等于 total
（对象不许凭空消失，本面独有）；archive_bytes 须为正，
thawed_bytes 非负且不许超 archive_bytes，bool 冒充判错；
retrieval_tier 只许 expedited/standard/bulk；
三派生复算——declared_thawed_pct 须等于 thawed*100/total（容差 0.1）、
declared_thawed_bytes_pct 须等于 thawed_bytes*100/archive_bytes（容差 0.1）、
declared_pending_objects 须等于 pending_objects；
sealed 覆盖须 thawed_pct>=宿主 min_thawed_pct（50-100，放宽冒充判错）
且 thaw_elapsed_hours<=宿主 max_thaw_elapsed_hours（1-720）
且 window_remaining_hours>=宿主 min_window_remaining_hours（1-168，
解冻副本窗口未过期才算可用，本面独有）
且测量年龄<=宿主 max_age_hours（1-720），恰等于界限算覆盖，
否则逐件进 unready_ids 警告且不算覆盖；
measured_at 带时区不晚于 checked_at，declared_age_hours 派生整小时；
status 只许 sealed/draft/invalid，draft/invalid 须实文 note 进 attention_ids；
counts_toward_proof/deletion_executed 恒 false；
checked_at 超 36 小时明报 stale_thaw_register；
thaw_hash 规范 JSON 复算；凭证字段递归拒绝只报字段名；
public_claim 只许册非空、四证齐、无警告、无错误。
退出码 0 对平四证齐 / 1 无效·缺证·警告·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-thaw-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
STATUSES = ("sealed", "draft", "invalid")
TIERS = ("expedited", "standard", "bulk")
REQUIRED_KEYS = {"thaw_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","min_thawed_pct","max_thaw_elapsed_hours","min_window_remaining_hours","max_age_hours","entries","declared_total","declared_missing_proofs","declared_attention","declared_unready","public_claim","thaw_hash","price"}
ENTRY_KEYS = {"thaw_id","proof_ref","archive_hash","thaw_receipt_hash","retrieval_tier","total_objects","thawed_objects","pending_objects","archive_bytes","thawed_bytes","thaw_elapsed_hours","window_remaining_hours","declared_thawed_pct","declared_thawed_bytes_pct","declared_pending_objects","measured_at","declared_age_hours","status","note","counts_toward_proof","deletion_executed"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key","thaw_key","archive_key","database_url")
_ID_RE = re.compile(r"^thaw-\d{4}-\d{2}-\d{2}$")
_EID_RE = re.compile(r"^thaw-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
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
    body={k:v for k,v in reg.items() if k!="thaw_hash"}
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
    if reg.get("thaw_version")!=VERSION: errors.append("bad_version")
    if reg.get("kind")!=KIND: errors.append("bad_kind")
    if not _ID_RE.match(str(reg.get("register_id",""))): errors.append("bad_register_id")
    checked=_parse_dt(reg.get("checked_at"))
    if checked is None: errors.append("bad_checked_at")
    elif checked>now+timedelta(minutes=5): errors.append("checked_at_in_future")
    elif now-checked>timedelta(hours=36): warnings.append("stale_thaw_register")
    for f in ("compiled_by","verified_by"):
        if reg.get(f) not in SEATS: errors.append(f"bad_{f}")
    if reg.get("compiled_by")==reg.get("verified_by"): errors.append("compiler_equals_verifier")
    if reg.get("synthetic") is not False: errors.append("synthetic_not_counted")
    if reg.get("price") is not None: errors.append("price_must_be_null")
    min_thawed=reg.get("min_thawed_pct")
    if not _is_num(min_thawed) or not 50<=min_thawed<=100:
        errors.append("bad_min_thawed_pct"); min_thawed=None
    max_elapsed=reg.get("max_thaw_elapsed_hours")
    if not _is_int(max_elapsed) or not 1<=max_elapsed<=720:
        errors.append("bad_max_thaw_elapsed_hours"); max_elapsed=None
    min_window=reg.get("min_window_remaining_hours")
    if not _is_int(min_window) or not 1<=min_window<=168:
        errors.append("bad_min_window_remaining_hours"); min_window=None
    max_age=reg.get("max_age_hours")
    if not _is_int(max_age) or not 1<=max_age<=720:
        errors.append("bad_max_age_hours"); max_age=None
    entries=reg.get("entries")
    if not isinstance(entries,list):
        errors.append("entries_not_list"); entries=[]
    if not entries: warnings.append("no_thaw_register")
    seen_ids=set(); seen_arch=set(); seen_rep=set()
    attention=[]; unready=[]; covered=set()
    for i,e in enumerate(entries):
        tag=f"entry[{i}]"
        if not isinstance(e,dict): errors.append(f"{tag}_not_object"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"{tag}_keys_mismatch")
        eid=e.get("thaw_id")
        if not _EID_RE.match(str(eid or "")): errors.append(f"{tag}_bad_thaw_id")
        elif eid in seen_ids: errors.append(f"{tag}_duplicate_thaw_id")
        else: seen_ids.add(eid)
        proof=e.get("proof_ref")
        if proof not in PROOFS: errors.append(f"{tag}_bad_proof_ref")
        ah=e.get("archive_hash")
        if not _HASH_RE.match(str(ah or "")): errors.append(f"{tag}_bad_archive_hash")
        elif ah in seen_arch: errors.append(f"{tag}_duplicate_archive_hash")
        else: seen_arch.add(ah)
        rh=e.get("thaw_receipt_hash")
        if not _HASH_RE.match(str(rh or "")): errors.append(f"{tag}_bad_thaw_receipt_hash")
        elif rh in seen_rep: errors.append(f"{tag}_duplicate_thaw_receipt_hash")
        else: seen_rep.add(rh)
        if ah is not None and ah==rh: errors.append(f"{tag}_receipt_equals_archive")
        if e.get("retrieval_tier") not in TIERS: errors.append(f"{tag}_bad_retrieval_tier")
        total=e.get("total_objects"); thawed=e.get("thawed_objects"); pending=e.get("pending_objects")
        arch_bytes=e.get("archive_bytes"); thawed_bytes=e.get("thawed_bytes")
        elapsed=e.get("thaw_elapsed_hours"); window=e.get("window_remaining_hours")
        if not _is_int(total) or total<1: errors.append(f"{tag}_total_must_be_positive"); total=None
        if not _is_int(thawed) or thawed<0: errors.append(f"{tag}_bad_thawed_objects"); thawed=None
        if not _is_int(pending) or pending<0: errors.append(f"{tag}_bad_pending_objects"); pending=None
        if not _is_int(arch_bytes) or arch_bytes<1: errors.append(f"{tag}_archive_bytes_must_be_positive"); arch_bytes=None
        if not _is_int(thawed_bytes) or thawed_bytes<0: errors.append(f"{tag}_bad_thawed_bytes"); thawed_bytes=None
        if not _is_int(elapsed) or elapsed<0: errors.append(f"{tag}_bad_thaw_elapsed_hours"); elapsed=None
        if not _is_int(window) or window<0: errors.append(f"{tag}_bad_window_remaining_hours"); window=None
        thawed_pct=None
        if total is not None and thawed is not None and pending is not None:
            if thawed+pending!=total: errors.append(f"{tag}_objects_not_accounted")
            thawed_pct=thawed*100/total
            dtp=e.get("declared_thawed_pct")
            if not _is_num(dtp) or abs(dtp-thawed_pct)>0.1:
                errors.append(f"{tag}_declared_thawed_pct_mismatch")
            if e.get("declared_pending_objects")!=pending:
                errors.append(f"{tag}_declared_pending_objects_mismatch")
        if arch_bytes is not None and thawed_bytes is not None:
            if thawed_bytes>arch_bytes: errors.append(f"{tag}_thawed_bytes_exceeds_archive")
            else:
                bpct=thawed_bytes*100/arch_bytes
                dbp=e.get("declared_thawed_bytes_pct")
                if not _is_num(dbp) or abs(dbp-bpct)>0.1:
                    errors.append(f"{tag}_declared_thawed_bytes_pct_mismatch")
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
            ready=(thawed_pct is not None and min_thawed is not None and thawed_pct>=min_thawed
                   and elapsed is not None and max_elapsed is not None and elapsed<=max_elapsed
                   and window is not None and min_window is not None and window>=min_window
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
    if "thaw_hash" in reg and reg.get("thaw_hash")!=_hash(reg): errors.append("thaw_hash_mismatch")
    out["valid"]=not errors and not warnings
    return out
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"valid":False,"warnings":["no_thaw_register"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 1
    try:
        reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc:
        print(json.dumps({"valid":False,"errors":[f"unreadable:{type(exc).__name__}"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 2
    out=validate(reg); print(json.dumps(out,ensure_ascii=False)); return 0 if out["valid"] else 1
if __name__=="__main__": sys.exit(main())
