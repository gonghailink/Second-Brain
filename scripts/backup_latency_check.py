#!/usr/bin/env python3
"""备份四证延迟册校验（图纸行:备份0/4，只本地只读，永不联网/删除/解密）。
分工：bandwidth 管传输带宽、compression 管压缩比、watermarks 管覆盖水位；
本件专管每证备份操作延迟登记——测了多少次、总耗时/最大耗时、均值派生
对不对得上、超预算有没有点名。延迟对平 != 已备份 != 可恢复：
flips_true_number/restorable 恒 false，真数仍 0/4，price=null；
synthetic 永不计真，空册明报 no_latency_register。
口径：latency_id 唯一；proof_ref 只许 sync/decrypt/keep2/version，
四证各须至少一条 sealed 延迟登记，缺证派生 missing_proofs 点名；
operation 只许 upload/download/restore_probe/verify；
sample_count>=1、total_ms>0、max_ms>0 且 max_ms<=total_ms（单次不超总和，
sample_count=1 时 max 须等于 total）；declared_mean_ms 须等于
total_ms/sample_count 派生复算（容差 0.001），声明不许自己说了算；
budget_ms 宿主声明 1..3600000，均值超预算逐件进 over_budget_ids 警告；
measured_at 带时区、不晚于 checked_at、sealed 超 7 天逐件进 stale_ids 警告；
status 只许 sealed/draft/invalid，draft/invalid 须实文 note 且逐件进
attention_ids，只有 sealed 算覆盖、sealed 不许带 note；
checked_at 超 36 小时明报 stale_latency_register；
latency_hash 规范 JSON 复算防改口；凭证字段递归拒绝只报字段名不回显；
public_claim 只许册非空、四证齐、无警告、无错误。
退出码 0 对平四证齐 / 1 无效·缺证·警告·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-latency-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
OPERATIONS = ("upload", "download", "restore_probe", "verify")
STATUSES = ("sealed", "draft", "invalid")
REQUIRED_KEYS = {"latency_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","entries","declared_total","declared_over_budget","declared_missing_proofs","declared_attention","declared_stale","public_claim","latency_hash","price"}
ENTRY_KEYS = {"latency_id","proof_ref","operation","sample_count","total_ms","max_ms","declared_mean_ms","budget_ms","measured_at","status","note","counts_toward_proof","deletion_executed"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key")
_ID_RE = re.compile(r"^latency-\d{4}-\d{2}-\d{2}$")
_LID_RE = re.compile(r"^lat-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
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
    body={k:v for k,v in reg.items() if k!="latency_hash"}
    return hashlib.sha256(json.dumps(body,sort_keys=True,ensure_ascii=False,separators=(",",":")).encode()).hexdigest()
def validate(reg, now=None):
    now = now or datetime.now(CST)
    errors=[]; warnings=[]
    out={"valid":False,"errors":errors,"warnings":warnings,"true_number":"0/4","price":None,
         "flips_true_number":False,"restorable":False,"missing_proofs":[],"over_budget_ids":[],"attention_ids":[],"stale_ids":[]}
    if not isinstance(reg,dict):
        errors.append("register_not_object"); return out
    cred=_credential_fields(reg)
    if cred: errors.append("credential_fields:"+",".join(sorted(cred)))
    if set(reg)!=REQUIRED_KEYS:
        errors.append(f"keys_mismatch:missing={sorted(REQUIRED_KEYS-set(reg))},extra={sorted(set(reg)-REQUIRED_KEYS)}")
    if reg.get("latency_version")!=VERSION: errors.append("bad_version")
    if reg.get("kind")!=KIND: errors.append("bad_kind")
    if not _ID_RE.match(str(reg.get("register_id",""))): errors.append("bad_register_id")
    checked=_parse_dt(reg.get("checked_at"))
    if checked is None: errors.append("bad_checked_at")
    elif checked>now+timedelta(minutes=5): errors.append("checked_at_in_future")
    elif now-checked>timedelta(hours=36): warnings.append("stale_latency_register")
    for f in ("compiled_by","verified_by"):
        if reg.get(f) not in SEATS: errors.append(f"bad_{f}")
    if reg.get("compiled_by")==reg.get("verified_by"): errors.append("compiler_equals_verifier")
    if reg.get("synthetic") is not False: errors.append("synthetic_not_counted")
    if reg.get("price") is not None: errors.append("price_must_be_null")
    entries=reg.get("entries")
    if not isinstance(entries,list):
        errors.append("entries_not_list"); entries=[]
    if not entries: warnings.append("no_latency_register")
    seen_ids=set(); covered=set(); over=[]; attention=[]; stale=[]
    for i,e in enumerate(entries):
        tag=f"entry[{i}]"
        if not isinstance(e,dict): errors.append(f"{tag}_not_object"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"{tag}_keys_mismatch")
        lid=e.get("latency_id")
        if not _LID_RE.match(str(lid or "")): errors.append(f"{tag}_bad_latency_id")
        elif lid in seen_ids: errors.append(f"{tag}_duplicate_latency_id")
        else: seen_ids.add(lid)
        proof=e.get("proof_ref")
        if proof not in PROOFS: errors.append(f"{tag}_bad_proof_ref")
        if e.get("operation") not in OPERATIONS: errors.append(f"{tag}_bad_operation")
        n=e.get("sample_count"); total=e.get("total_ms"); mx=e.get("max_ms")
        if not _is_int(n) or n<1: errors.append(f"{tag}_bad_sample_count")
        if not _is_num(total) or total<=0: errors.append(f"{tag}_bad_total_ms")
        if not _is_num(mx) or mx<=0: errors.append(f"{tag}_bad_max_ms")
        if _is_num(total) and _is_num(mx) and mx>total: errors.append(f"{tag}_max_exceeds_total")
        if _is_int(n) and n==1 and _is_num(total) and _is_num(mx) and abs(mx-total)>0.001:
            errors.append(f"{tag}_single_sample_max_must_equal_total")
        mean=e.get("declared_mean_ms")
        if not _is_num(mean) or mean<=0: errors.append(f"{tag}_bad_declared_mean_ms")
        elif _is_int(n) and n>=1 and _is_num(total) and total>0:
            if abs(mean-total/n)>0.001: errors.append(f"{tag}_declared_mean_mismatch")
        budget=e.get("budget_ms")
        if not _is_num(budget) or budget<1 or budget>3600000: errors.append(f"{tag}_bad_budget_ms")
        elif _is_num(mean) and mean>budget: over.append(lid)
        measured=_parse_dt(e.get("measured_at"))
        if measured is None: errors.append(f"{tag}_bad_measured_at")
        elif checked is not None and measured>checked: errors.append(f"{tag}_measured_after_checked")
        status=e.get("status")
        if status not in STATUSES: errors.append(f"{tag}_bad_status")
        note=e.get("note")
        if status in ("draft","invalid"):
            attention.append(lid)
            if not isinstance(note,str) or not note.strip(): errors.append(f"{tag}_note_required")
        elif status=="sealed":
            if note is not None: errors.append(f"{tag}_sealed_must_not_have_note")
            if proof in PROOFS: covered.add(proof)
            if measured is not None and checked is not None and checked-measured>timedelta(days=7): stale.append(lid)
        if e.get("counts_toward_proof") is not False: errors.append(f"{tag}_counts_toward_proof_must_be_false")
        if e.get("deletion_executed") is not False: errors.append(f"{tag}_deletion_executed_must_be_false")
    missing=[p for p in PROOFS if p not in covered]
    out["missing_proofs"]=missing; out["over_budget_ids"]=over; out["attention_ids"]=attention; out["stale_ids"]=stale
    if missing: warnings.append("missing_proofs:"+",".join(missing))
    if over: warnings.append("over_budget:"+",".join(str(x) for x in over))
    if attention: warnings.append("attention:"+",".join(str(x) for x in attention))
    if stale: warnings.append("stale:"+",".join(str(x) for x in stale))
    if reg.get("declared_total")!=len(entries): errors.append("declared_total_mismatch")
    if reg.get("declared_over_budget")!=len(over): errors.append("declared_over_budget_mismatch")
    if reg.get("declared_missing_proofs")!=missing: errors.append("declared_missing_proofs_mismatch")
    if reg.get("declared_attention")!=len(attention): errors.append("declared_attention_mismatch")
    if reg.get("declared_stale")!=len(stale): errors.append("declared_stale_mismatch")
    claim_ok = bool(entries) and not missing and not warnings and not errors
    if reg.get("public_claim") is True and not claim_ok: errors.append("public_claim_not_allowed")
    if reg.get("public_claim") not in (True,False): errors.append("bad_public_claim")
    if "latency_hash" in reg and reg.get("latency_hash")!=_hash(reg): errors.append("latency_hash_mismatch")
    out["valid"]=not errors and not warnings
    return out
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"valid":False,"warnings":["no_latency_register"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 1
    try:
        reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc:
        print(json.dumps({"valid":False,"errors":[f"unreadable:{type(exc).__name__}"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 2
    out=validate(reg); print(json.dumps(out,ensure_ascii=False)); return 0 if out["valid"] else 1
if __name__=="__main__": sys.exit(main())
