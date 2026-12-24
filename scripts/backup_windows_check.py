#!/usr/bin/env python3
"""备份四证执行窗册校验（图纸行:备份0/4，只本地只读，永不联网/删除/解密）。
分工：schedule 管节律、freshness 管备份年龄、latency 管耗时实测；
本件专管每证备份的执行窗够不够装下预估耗时、同证窗口重没重叠。
窗口对平 != 已备份 != 可恢复：flips_true_number/restorable 恒 false，
真数仍 0/4，price=null；synthetic 永不计真，空册明报 no_windows_register。
口径：window_id 唯一；proof_ref 只许 sync/decrypt/keep2/version，
四证各须至少一条 sealed 且装得下的窗才算覆盖，缺证派生 missing_proofs 点名；
窗长派生 (window_end-window_start) 分钟须 15..720，
declared_duration_minutes 须等于派生（容差 0.01），声明不许自己说了算；
estimated_minutes 1..1440，declared_fits 须等于派生 (estimated<=窗长)，
藏溢出/编装得下都判错；sealed 装不下逐件进 overflow_ids 警告且不算覆盖；
同证 sealed 窗时间重叠判错（同一证两窗同时跑）；sealed 窗结束不晚于 checked_at
（未来窗不许冒充已封），draft 窗开始不晚于 checked_at+7天；
status 只许 sealed/draft/invalid，draft/invalid 须实文 note 且进 attention_ids、
不算覆盖，sealed 不许带 note；checked_at 超 36 小时明报 stale_windows_register；
windows_hash 规范 JSON 复算防改口；凭证字段递归拒绝只报字段名不回显；
public_claim 只许册非空、四证齐、无警告、无错误。
退出码 0 对平四证齐 / 1 无效·缺证·警告·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-windows-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
STATUSES = ("sealed", "draft", "invalid")
REQUIRED_KEYS = {"windows_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","entries","declared_total","declared_missing_proofs","declared_overflow","declared_attention","public_claim","windows_hash","price"}
ENTRY_KEYS = {"window_id","proof_ref","window_start","window_end","estimated_minutes","declared_duration_minutes","declared_fits","status","note","counts_toward_proof","deletion_executed"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key")
_ID_RE = re.compile(r"^win-\d{4}-\d{2}-\d{2}$")
_WID_RE = re.compile(r"^win-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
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
    body={k:v for k,v in reg.items() if k!="windows_hash"}
    return hashlib.sha256(json.dumps(body,sort_keys=True,ensure_ascii=False,separators=(",",":")).encode()).hexdigest()
def validate(reg, now=None):
    now = now or datetime.now(CST)
    errors=[]; warnings=[]
    out={"valid":False,"errors":errors,"warnings":warnings,"true_number":"0/4","price":None,
         "flips_true_number":False,"restorable":False,"missing_proofs":[],"overflow_ids":[],"attention_ids":[]}
    if not isinstance(reg,dict):
        errors.append("register_not_object"); return out
    cred=_credential_fields(reg)
    if cred: errors.append("credential_fields:"+",".join(sorted(cred)))
    if set(reg)!=REQUIRED_KEYS:
        errors.append(f"keys_mismatch:missing={sorted(REQUIRED_KEYS-set(reg))},extra={sorted(set(reg)-REQUIRED_KEYS)}")
    if reg.get("windows_version")!=VERSION: errors.append("bad_version")
    if reg.get("kind")!=KIND: errors.append("bad_kind")
    if not _ID_RE.match(str(reg.get("register_id",""))): errors.append("bad_register_id")
    checked=_parse_dt(reg.get("checked_at"))
    if checked is None: errors.append("bad_checked_at")
    elif checked>now+timedelta(minutes=5): errors.append("checked_at_in_future")
    elif now-checked>timedelta(hours=36): warnings.append("stale_windows_register")
    for f in ("compiled_by","verified_by"):
        if reg.get(f) not in SEATS: errors.append(f"bad_{f}")
    if reg.get("compiled_by")==reg.get("verified_by"): errors.append("compiler_equals_verifier")
    if reg.get("synthetic") is not False: errors.append("synthetic_not_counted")
    if reg.get("price") is not None: errors.append("price_must_be_null")
    entries=reg.get("entries")
    if not isinstance(entries,list):
        errors.append("entries_not_list"); entries=[]
    if not entries: warnings.append("no_windows_register")
    seen_ids=set(); covered=set(); overflow=[]; attention=[]; sealed_windows=[]
    for i,e in enumerate(entries):
        tag=f"entry[{i}]"
        if not isinstance(e,dict): errors.append(f"{tag}_not_object"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"{tag}_keys_mismatch")
        wid=e.get("window_id")
        if not _WID_RE.match(str(wid or "")): errors.append(f"{tag}_bad_window_id")
        elif wid in seen_ids: errors.append(f"{tag}_duplicate_window_id")
        else: seen_ids.add(wid)
        proof=e.get("proof_ref")
        if proof not in PROOFS: errors.append(f"{tag}_bad_proof_ref")
        est=e.get("estimated_minutes")
        if not _is_num(est) or est<1 or est>1440: errors.append(f"{tag}_bad_estimated_minutes")
        start=_parse_dt(e.get("window_start")); end=_parse_dt(e.get("window_end"))
        duration=None; fits=None
        if start is None: errors.append(f"{tag}_bad_window_start")
        if end is None: errors.append(f"{tag}_bad_window_end")
        if start is not None and end is not None:
            if end<=start: errors.append(f"{tag}_window_end_not_after_start")
            else:
                duration=(end-start).total_seconds()/60.0
                if duration<15 or duration>720: errors.append(f"{tag}_duration_out_of_range")
                declared=e.get("declared_duration_minutes")
                if not _is_num(declared) or abs(declared-duration)>0.01:
                    errors.append(f"{tag}_declared_duration_minutes_mismatch")
                if _is_num(est):
                    fits = est<=duration
                    if e.get("declared_fits") is not fits:
                        errors.append(f"{tag}_declared_fits_mismatch")
        if duration is None and not _is_num(e.get("declared_duration_minutes")):
            errors.append(f"{tag}_bad_declared_duration_minutes")
        if fits is None and e.get("declared_fits") not in (True,False):
            errors.append(f"{tag}_bad_declared_fits")
        status=e.get("status")
        if status not in STATUSES: errors.append(f"{tag}_bad_status")
        if checked is not None and start is not None and end is not None:
            if status=="sealed" and end>checked: errors.append(f"{tag}_sealed_window_in_future")
            if status=="draft" and start>checked+timedelta(days=7): errors.append(f"{tag}_draft_window_too_far")
        note=e.get("note")
        if status in ("draft","invalid"):
            attention.append(wid)
            if not isinstance(note,str) or not note.strip(): errors.append(f"{tag}_note_required")
        elif status=="sealed":
            if note is not None: errors.append(f"{tag}_sealed_must_not_have_note")
            if start is not None and end is not None and end>start:
                sealed_windows.append((proof,start,end,wid))
            if fits:
                if proof in PROOFS: covered.add(proof)
            elif fits is False:
                overflow.append(wid)
        if e.get("counts_toward_proof") is not False: errors.append(f"{tag}_counts_toward_proof_must_be_false")
        if e.get("deletion_executed") is not False: errors.append(f"{tag}_deletion_executed_must_be_false")
    for a in range(len(sealed_windows)):
        for b in range(a+1,len(sealed_windows)):
            pa,sa,ea,wa=sealed_windows[a]; pb,sb,eb,wb=sealed_windows[b]
            if pa==pb and sa<eb and sb<ea:
                errors.append(f"sealed_window_overlap:{wa}:{wb}")
    missing=[p for p in PROOFS if p not in covered]
    out["missing_proofs"]=missing; out["overflow_ids"]=overflow; out["attention_ids"]=attention
    if missing and entries: warnings.append("missing_proofs:"+",".join(missing))
    if overflow: warnings.append("overflow_windows:"+",".join(str(x) for x in overflow))
    if reg.get("declared_total")!=len(entries) or isinstance(reg.get("declared_total"),bool):
        errors.append("declared_total_mismatch")
    if reg.get("declared_missing_proofs")!=len(missing) or isinstance(reg.get("declared_missing_proofs"),bool):
        errors.append("declared_missing_proofs_mismatch")
    if reg.get("declared_overflow")!=len(overflow) or isinstance(reg.get("declared_overflow"),bool):
        errors.append("declared_overflow_mismatch")
    if reg.get("declared_attention")!=len(attention) or isinstance(reg.get("declared_attention"),bool):
        errors.append("declared_attention_mismatch")
    claim=reg.get("public_claim")
    if claim not in (True,False): errors.append("bad_public_claim")
    elif claim and (errors or warnings or not entries or missing):
        errors.append("public_claim_not_allowed")
    if reg.get("windows_hash")!=_hash(reg): errors.append("windows_hash_mismatch")
    out["valid"]=not errors and not warnings and bool(entries) and not missing
    return out
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"valid":False,"warnings":["no_windows_register"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 1
    try:
        reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc:
        print(json.dumps({"valid":False,"errors":[f"unreadable:{type(exc).__name__}"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 2
    out=validate(reg); print(json.dumps(out,ensure_ascii=False))
    return 0 if out["valid"] else 1
if __name__=="__main__": sys.exit(main())
