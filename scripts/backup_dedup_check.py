#!/usr/bin/env python3
"""备份四证去重节省册校验（图纸行:备份0/4，只本地只读，永不联网/删除/解密）。
分工：compression 管压缩比、quota 管配额、bandwidth 管传输带宽；
本件专管去重节省实况——逻辑字节多少、去重后实际存了多少、
节省率是不是派生复算对得上、有没有把节省率吹过头。
节省率对平 != 已备份 != 可恢复：
flips_true_number/restorable 恒 false，真数仍 0/4，price=null；
synthetic 永不计真，空册明报 no_dedup_register。
口径：dedup_id 唯一；proof_ref 只许 sync/decrypt/keep2/version，
四证各须至少一条 sealed 登记，缺证派生 missing_proofs 点名；
logical_bytes/stored_bytes 须正整数（bool 冒充判错）且 stored 不超 logical
（去重后比逻辑还大判错）；declared_savings_ratio 须等于
1-stored/logical（容差 0.001），声明不许自己说了算；
节省率超 0.99 逐件进 suspicious_ids 警告（吹过头须人核）；
status 只许 sealed/draft/invalid，draft/invalid 须实文 note 且进
attention、不算覆盖，sealed 不许带 note；measured_at 带时区不晚于
checked_at，sealed 超 7 天逐件进 stale_ids；
声明计数与 sealed 逻辑/存储字节合计、整体节省率派生对平；
checked_at 超 36 小时明报 stale_dedup_register；
dedup_hash 规范 JSON 复算防改口；凭证字段递归拒绝只报字段名不回显；
public_claim 只许册非空、四证齐、无警告无错误。
退出码 0 对平 / 1 无效·缺证·警告·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-dedup-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
REQUIRED_KEYS = {"dedup_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","entries","declared_total","declared_sealed","declared_missing_proofs","declared_stale","declared_logical_bytes","declared_stored_bytes","declared_overall_savings_ratio","public_claim","dedup_hash","price"}
ENTRY_KEYS = {"dedup_id","proof_ref","logical_bytes","stored_bytes","declared_savings_ratio","measured_at","status","note","counts_toward_proof","deletion_executed"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key")
_ID_RE = re.compile(r"^dedup-\d{4}-\d{2}-\d{2}$")
_DID_RE = re.compile(r"^dd-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
def _parse_dt(t):
    if not isinstance(t,str): return None
    try: dt=datetime.fromisoformat(t.replace("Z","+00:00"))
    except ValueError: return None
    return dt if dt.tzinfo is not None else None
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
    body={k:v for k,v in reg.items() if k!="dedup_hash"}
    return hashlib.sha256(json.dumps(body,sort_keys=True,ensure_ascii=False,separators=(",",":")).encode()).hexdigest()
def _pos_int(v):
    return isinstance(v,int) and not isinstance(v,bool) and v>0
def validate(reg, now=None):
    now = now or datetime.now(CST)
    errors=[]; warnings=[]
    out={"valid":False,"errors":errors,"warnings":warnings,"true_number":"0/4","price":None,
         "flips_true_number":False,"restorable":False,"missing_proofs":[],
         "stale_ids":[],"suspicious_ids":[],"attention_ids":[]}
    if not isinstance(reg,dict):
        errors.append("register_not_object"); return out
    cred=_credential_fields(reg)
    if cred: errors.append("credential_fields:"+",".join(sorted(cred)))
    if set(reg)!=REQUIRED_KEYS:
        errors.append(f"keys_mismatch:missing={sorted(REQUIRED_KEYS-set(reg))},extra={sorted(set(reg)-REQUIRED_KEYS)}")
    if reg.get("dedup_version")!=VERSION: errors.append("bad_version")
    if reg.get("kind")!=KIND: errors.append("bad_kind")
    if not _ID_RE.match(str(reg.get("register_id",""))): errors.append("bad_register_id")
    checked=_parse_dt(reg.get("checked_at"))
    if checked is None: errors.append("bad_checked_at")
    elif checked>now+timedelta(minutes=5): errors.append("checked_at_in_future")
    elif now-checked>timedelta(hours=36): warnings.append("stale_dedup_register")
    for f in ("compiled_by","verified_by"):
        if reg.get(f) not in SEATS: errors.append(f"bad_{f}")
    if reg.get("compiled_by")==reg.get("verified_by"): errors.append("compiler_equals_verifier")
    if reg.get("synthetic") is not False: errors.append("synthetic_not_counted")
    if reg.get("price") is not None: errors.append("price_must_be_null")
    entries=reg.get("entries")
    if not isinstance(entries,list):
        errors.append("entries_not_list"); entries=[]
    if not entries: warnings.append("no_dedup_register")
    seen_ids=set(); sealed={p:0 for p in PROOFS}; attention=[]; stale=[]; suspicious=[]
    sealed_count=0; logical_sum=0; stored_sum=0
    for i,e in enumerate(entries):
        tag=f"entry[{i}]"
        if not isinstance(e,dict): errors.append(f"{tag}_not_object"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"{tag}_keys_mismatch")
        did=e.get("dedup_id")
        if not _DID_RE.match(str(did or "")): errors.append(f"{tag}_bad_dedup_id")
        elif did in seen_ids: errors.append(f"{tag}_duplicate_dedup_id")
        else: seen_ids.add(did)
        proof=e.get("proof_ref")
        if proof not in PROOFS: errors.append(f"{tag}_bad_proof_ref"); continue
        logical=e.get("logical_bytes"); stored=e.get("stored_bytes")
        if not _pos_int(logical): errors.append(f"{tag}_bad_logical_bytes")
        if not _pos_int(stored): errors.append(f"{tag}_bad_stored_bytes")
        ratio=None
        if _pos_int(logical) and _pos_int(stored):
            if stored>logical: errors.append(f"{tag}_stored_exceeds_logical")
            else:
                ratio=1-stored/logical
                declared=e.get("declared_savings_ratio")
                if isinstance(declared,bool) or not isinstance(declared,(int,float)):
                    errors.append(f"{tag}_bad_declared_savings_ratio")
                elif abs(declared-ratio)>0.001:
                    errors.append(f"{tag}_savings_ratio_mismatch")
                if ratio>0.99: suspicious.append(did)
        measured=_parse_dt(e.get("measured_at"))
        if measured is None: errors.append(f"{tag}_bad_measured_at")
        elif checked and measured>checked: errors.append(f"{tag}_measured_after_checked")
        status=e.get("status")
        if status not in ("sealed","draft","invalid"): errors.append(f"{tag}_bad_status")
        elif status=="sealed":
            if e.get("note") is not None: errors.append(f"{tag}_sealed_must_not_have_note")
        else:
            if not isinstance(e.get("note"),str) or not e["note"].strip(): errors.append(f"{tag}_attention_needs_note")
            attention.append(did)
        if e.get("counts_toward_proof") is not False: errors.append(f"{tag}_counts_toward_proof_must_be_false")
        if e.get("deletion_executed") is not False: errors.append(f"{tag}_deletion_executed_must_be_false")
        if status=="sealed":
            sealed_count+=1; sealed[proof]+=1
            if _pos_int(logical): logical_sum+=logical
            if _pos_int(stored): stored_sum+=stored
            if checked and measured and checked-measured>timedelta(days=7): stale.append(did)
    missing=[p for p in PROOFS if sealed[p]<1]
    out["missing_proofs"]=missing; out["stale_ids"]=stale
    out["suspicious_ids"]=suspicious; out["attention_ids"]=attention
    if missing: warnings.append("missing_proofs:"+",".join(missing))
    if stale: warnings.append("stale_ids:"+",".join(str(s) for s in stale))
    if suspicious: warnings.append("suspicious_savings:"+",".join(str(s) for s in suspicious))
    if attention: warnings.append("attention_ids:"+",".join(str(s) for s in attention))
    overall=(1-stored_sum/logical_sum) if logical_sum else 0
    if reg.get("declared_total")!=len(entries): errors.append("declared_total_mismatch")
    if reg.get("declared_sealed")!=sealed_count: errors.append("declared_sealed_mismatch")
    if reg.get("declared_missing_proofs")!=missing: errors.append("declared_missing_proofs_mismatch")
    if reg.get("declared_stale")!=len(stale): errors.append("declared_stale_mismatch")
    if reg.get("declared_logical_bytes")!=logical_sum: errors.append("declared_logical_bytes_mismatch")
    if reg.get("declared_stored_bytes")!=stored_sum: errors.append("declared_stored_bytes_mismatch")
    dor=reg.get("declared_overall_savings_ratio")
    if isinstance(dor,bool) or not isinstance(dor,(int,float)) or abs(dor-overall)>0.001:
        errors.append("declared_overall_savings_ratio_mismatch")
    claim_ok = bool(entries) and not warnings and not errors
    if reg.get("public_claim") is True and not claim_ok: errors.append("public_claim_not_allowed")
    if reg.get("public_claim") not in (True,False): errors.append("bad_public_claim")
    if "dedup_hash" in reg and reg.get("dedup_hash")!=_hash(reg): errors.append("dedup_hash_mismatch")
    out["valid"]=not errors and not warnings
    return out
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"valid":False,"warnings":["no_dedup_register"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 1
    try:
        reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc:
        print(json.dumps({"valid":False,"errors":[f"unreadable:{type(exc).__name__}"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 2
    out=validate(reg); print(json.dumps(out,ensure_ascii=False)); return 0 if out["valid"] else 1
if __name__=="__main__": sys.exit(main())
