#!/usr/bin/env python3
"""备份四证时间戳完整性册校验（图纸行:备份0/4，只本地只读，永不联网/删除/解密）。
分工：freshness 管备份多老、history/journal 管事件流水、watermarks 管覆盖水位；
本件专管时间戳本身可不可信：sealed_at<=recorded_at<=checked_at、
登记延迟（时钟偏差）超没超宿主声明上限、同证 sealed_at 册内单调不倒退。
时间戳对平 != 已备份 != 可恢复：flips_true_number/restorable 恒 false，
真数仍 0/4，price=null；synthetic 永不计真，空册明报 no_timestamps_register。
口径：timestamp_id 唯一；proof_ref 只许 sync/decrypt/keep2/version，
四证各须至少一条 sealed 且偏差内登记才算覆盖，缺证派生 missing_proofs 点名；
max_skew_seconds 宿主声明 0..86400（bool 冒充判错）；
declared_skew_seconds 须等于派生 (recorded_at-sealed_at) 秒数（容差 1），
declared_within_skew 须等于派生 (skew<=max_skew)，藏偏差/编合规都判错，
sealed 超偏差逐件进 skew_exceeded_ids 警告且不算覆盖；
sealed_at/recorded_at 带时区、recorded_at 不晚于 checked_at、
sealed_at 晚于 recorded_at（负偏差）判错；同证 sealed_at 倒退判错；
status 只许 sealed/draft/invalid，draft/invalid 须实文 note 且进
attention_ids、不算覆盖，sealed 不许带 note；
checked_at 超 36 小时明报 stale_timestamps_register；
timestamps_hash 规范 JSON 复算防改口；凭证字段递归拒绝只报字段名不回显；
public_claim 只许册非空、四证齐、无警告、无错误。
退出码 0 对平四证齐 / 1 无效·缺证·警告·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-timestamps-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
STATUSES = ("sealed", "draft", "invalid")
REQUIRED_KEYS = {"timestamps_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","entries","declared_total","declared_missing_proofs","declared_skew_exceeded","declared_attention","public_claim","timestamps_hash","price"}
ENTRY_KEYS = {"timestamp_id","proof_ref","sealed_at","recorded_at","max_skew_seconds","declared_skew_seconds","declared_within_skew","status","note","counts_toward_proof","deletion_executed"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key")
_ID_RE = re.compile(r"^tstamp-\d{4}-\d{2}-\d{2}$")
_TID_RE = re.compile(r"^tstamp-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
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
    body={k:v for k,v in reg.items() if k!="timestamps_hash"}
    return hashlib.sha256(json.dumps(body,sort_keys=True,ensure_ascii=False,separators=(",",":")).encode()).hexdigest()
def validate(reg, now=None):
    now = now or datetime.now(CST)
    errors=[]; warnings=[]
    out={"valid":False,"errors":errors,"warnings":warnings,"true_number":"0/4","price":None,
         "flips_true_number":False,"restorable":False,"missing_proofs":[],"skew_exceeded_ids":[],"attention_ids":[]}
    if not isinstance(reg,dict):
        errors.append("register_not_object"); return out
    cred=_credential_fields(reg)
    if cred: errors.append("credential_fields:"+",".join(sorted(cred)))
    if set(reg)!=REQUIRED_KEYS:
        errors.append(f"keys_mismatch:missing={sorted(REQUIRED_KEYS-set(reg))},extra={sorted(set(reg)-REQUIRED_KEYS)}")
    if reg.get("timestamps_version")!=VERSION: errors.append("bad_version")
    if reg.get("kind")!=KIND: errors.append("bad_kind")
    if not _ID_RE.match(str(reg.get("register_id",""))): errors.append("bad_register_id")
    checked=_parse_dt(reg.get("checked_at"))
    if checked is None: errors.append("bad_checked_at")
    elif checked>now+timedelta(minutes=5): errors.append("checked_at_in_future")
    elif now-checked>timedelta(hours=36): warnings.append("stale_timestamps_register")
    for f in ("compiled_by","verified_by"):
        if reg.get(f) not in SEATS: errors.append(f"bad_{f}")
    if reg.get("compiled_by")==reg.get("verified_by"): errors.append("compiler_equals_verifier")
    if reg.get("synthetic") is not False: errors.append("synthetic_not_counted")
    if reg.get("price") is not None: errors.append("price_must_be_null")
    entries=reg.get("entries")
    if not isinstance(entries,list):
        errors.append("entries_not_list"); entries=[]
    if not entries: warnings.append("no_timestamps_register")
    seen_ids=set(); covered=set(); exceeded=[]; attention=[]; last_sealed={}
    for i,e in enumerate(entries):
        tag=f"entry[{i}]"
        if not isinstance(e,dict): errors.append(f"{tag}_not_object"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"{tag}_keys_mismatch")
        tid=e.get("timestamp_id")
        if not _TID_RE.match(str(tid or "")): errors.append(f"{tag}_bad_timestamp_id")
        elif tid in seen_ids: errors.append(f"{tag}_duplicate_timestamp_id")
        else: seen_ids.add(tid)
        proof=e.get("proof_ref")
        if proof not in PROOFS: errors.append(f"{tag}_bad_proof_ref")
        max_skew=e.get("max_skew_seconds")
        if not _is_num(max_skew) or max_skew<0 or max_skew>86400: errors.append(f"{tag}_bad_max_skew_seconds")
        sealed=_parse_dt(e.get("sealed_at")); recorded=_parse_dt(e.get("recorded_at"))
        skew=None; within=None
        if sealed is None: errors.append(f"{tag}_bad_sealed_at")
        if recorded is None: errors.append(f"{tag}_bad_recorded_at")
        if sealed is not None and proof in PROOFS:
            prev=last_sealed.get(proof)
            if prev is not None and sealed<prev: errors.append(f"{tag}_sealed_at_not_monotonic")
            else: last_sealed[proof]=sealed
        if recorded is not None and checked is not None and recorded>checked:
            errors.append(f"{tag}_recorded_after_checked")
        if sealed is not None and recorded is not None:
            if sealed>recorded: errors.append(f"{tag}_sealed_after_recorded")
            else:
                skew=(recorded-sealed).total_seconds()
                declared=e.get("declared_skew_seconds")
                if not _is_num(declared) or abs(declared-skew)>1:
                    errors.append(f"{tag}_declared_skew_seconds_mismatch")
                if _is_num(max_skew):
                    within = skew<=max_skew
                    if e.get("declared_within_skew") is not within:
                        errors.append(f"{tag}_declared_within_skew_mismatch")
        if skew is None and not _is_num(e.get("declared_skew_seconds")):
            errors.append(f"{tag}_bad_declared_skew_seconds")
        if within is None and e.get("declared_within_skew") not in (True,False):
            errors.append(f"{tag}_bad_declared_within_skew")
        status=e.get("status")
        if status not in STATUSES: errors.append(f"{tag}_bad_status")
        note=e.get("note")
        if status in ("draft","invalid"):
            attention.append(tid)
            if not isinstance(note,str) or not note.strip(): errors.append(f"{tag}_note_required")
        elif status=="sealed":
            if note is not None: errors.append(f"{tag}_sealed_must_not_have_note")
            if within:
                if proof in PROOFS: covered.add(proof)
            elif within is False:
                exceeded.append(tid)
        if e.get("counts_toward_proof") is not False: errors.append(f"{tag}_counts_toward_proof_must_be_false")
        if e.get("deletion_executed") is not False: errors.append(f"{tag}_deletion_executed_must_be_false")
    missing=[p for p in PROOFS if p not in covered]
    out["missing_proofs"]=missing; out["skew_exceeded_ids"]=exceeded; out["attention_ids"]=attention
    if missing: warnings.append("missing_proofs:"+",".join(missing))
    if exceeded: warnings.append("skew_exceeded:"+",".join(str(x) for x in exceeded))
    if attention: warnings.append("attention:"+",".join(str(x) for x in attention))
    if reg.get("declared_total")!=len(entries): errors.append("declared_total_mismatch")
    if reg.get("declared_missing_proofs")!=missing: errors.append("declared_missing_proofs_mismatch")
    if reg.get("declared_skew_exceeded")!=len(exceeded): errors.append("declared_skew_exceeded_mismatch")
    if reg.get("declared_attention")!=len(attention): errors.append("declared_attention_mismatch")
    claim_ok = bool(entries) and not missing and not warnings and not errors
    if reg.get("public_claim") is True and not claim_ok: errors.append("public_claim_not_allowed")
    if reg.get("public_claim") not in (True,False): errors.append("bad_public_claim")
    if "timestamps_hash" in reg and reg.get("timestamps_hash")!=_hash(reg): errors.append("timestamps_hash_mismatch")
    out["valid"]=not errors and not warnings
    return out
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"valid":False,"warnings":["no_timestamps_register"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 1
    try:
        reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc:
        print(json.dumps({"valid":False,"errors":[f"unreadable:{type(exc).__name__}"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 2
    out=validate(reg); print(json.dumps(out,ensure_ascii=False)); return 0 if out["valid"] else 1
if __name__=="__main__": sys.exit(main())
