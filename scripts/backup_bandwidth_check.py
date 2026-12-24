#!/usr/bin/env python3
"""备份四证带宽/恢复速率册校验（图纸行:备份，只本地只读，永不联网/删除/解密）。
分工：quota 管配额、schedule 管时刻表、sync 管同步回执；
本件专管每证实测传输速率——传了多少字节、花了多久、派生速率对不对、
按此速率恢复整包要多久。速率对平 != 已备份 != 可恢复：
flips_true_number/restorable 恒 false，真数仍 0/4，price=null；
synthetic 永不计真，空册明报 no_bandwidth_register。
口径：measurement_id 唯一；proof_ref 只许 sync/decrypt/keep2/version，
四证各须至少一次 completed 实测，缺证派生 missing_proofs 点名；
direction 只许 upload/download/local_copy；bytes_transferred/package_bytes
正整数、duration_seconds 正数（bool 冒充判错）；
declared_bytes_per_second 须等于 bytes/duration 派生（容差 max(1,1%)），
declared_eta_seconds 须等于 package_bytes/派生速率（容差 max(1,1%)），
声明不许自己说了算；completed 速率低于册内 min_bytes_per_second
（宿主可配置正整数）逐件进 slow_measurements 警告；
failed/aborted 须实文 note 且逐件进 attention_measurements，
completed 不许带 note，失败件指标字段必须 null 不冒充实测；
link_ref 只许不透明代号 link-*（路径/URL 泄链路判错）；
counts_toward_proof/deletion_executed 恒 false；
measured_at 不晚于 checked_at，completed 超 7 天明报 stale_measurements；
声明计数派生对平；checked_at 超 36 小时明报 stale_bandwidth_register；
bandwidth_hash 复算防改口；凭证字段递归拒绝只报字段名不回显；
public_claim 只许册非空、四证齐、无警告。
退出码 0 对平四证齐 / 1 无效·缺证·慢速·陈旧·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-bandwidth-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
DIRECTIONS = ("upload", "download", "local_copy")
STATUSES = ("completed", "failed", "aborted")
REQUIRED_KEYS = {"bandwidth_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","min_bytes_per_second","entries","declared_total","declared_completed","declared_failed","declared_aborted","public_claim","bandwidth_hash","price"}
ENTRY_KEYS = {"measurement_id","proof_ref","direction","link_ref","status","bytes_transferred","duration_seconds","package_bytes","declared_bytes_per_second","declared_eta_seconds","measured_at","note","counts_toward_proof","deletion_executed"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key")
_ID_RE = re.compile(r"^bandwidth-\d{4}-\d{2}-\d{2}$")
_MID_RE = re.compile(r"^bw-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
_LINK_RE = re.compile(r"^link-[A-Za-z0-9][A-Za-z0-9_-]{2,31}$")
def _parse_dt(t):
    if not isinstance(t,str): return None
    try: dt=datetime.fromisoformat(t.replace("Z","+00:00"))
    except ValueError: return None
    return dt if dt.tzinfo is not None else None
def _is_num(v): return isinstance(v,(int,float)) and not isinstance(v,bool)
def _is_pos_int(v): return isinstance(v,int) and not isinstance(v,bool) and v>0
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
def bandwidth_hash(entries):
    canon=json.dumps(entries,ensure_ascii=False,sort_keys=True,separators=(",",":"))
    return hashlib.sha256(canon.encode("utf-8")).hexdigest()
def check_register(reg,now=None):
    errors,warnings=[],[]; now=now or datetime.now(CST)
    if not isinstance(reg,dict): return ["register_not_object"],warnings,{}
    creds=_credential_fields(reg)
    if creds: errors.append(f"credential_fields_rejected:{sorted(creds)}")
    extra=sorted(set(reg)-REQUIRED_KEYS); missing=sorted(REQUIRED_KEYS-set(reg))
    if extra: errors.append(f"extra_keys:{extra}")
    if missing: errors.append(f"missing_keys:{missing}"); return errors,warnings,{}
    if reg["bandwidth_version"]!=VERSION: errors.append("bandwidth_version_mismatch")
    if reg["kind"]!=KIND: errors.append("kind_mismatch")
    if not isinstance(reg["register_id"],str) or not _ID_RE.match(reg["register_id"]): errors.append("register_id_invalid")
    if reg["price"] is not None: errors.append("price_must_be_null")
    if reg["synthetic"] is not False: errors.append("synthetic_never_counts")
    if reg["compiled_by"] not in SEATS or reg["verified_by"] not in SEATS: errors.append("seat_invalid")
    elif reg["compiled_by"]==reg["verified_by"]: errors.append("compiler_equals_verifier")
    min_bps=reg["min_bytes_per_second"]
    if not _is_pos_int(min_bps): errors.append("min_bytes_per_second_not_pos_int"); min_bps=None
    checked=_parse_dt(reg["checked_at"])
    if checked is None: errors.append("checked_at_invalid")
    else:
        if checked>now+timedelta(minutes=5): errors.append("checked_at_in_future")
        if now-checked>timedelta(hours=36): warnings.append("stale_bandwidth_register")
    entries=reg["entries"]
    if not isinstance(entries,list): errors.append("entries_not_list"); return errors,warnings,{}
    if not entries: warnings.append("no_bandwidth_register")
    seen=set(); counts={"completed":0,"failed":0,"aborted":0}
    completed_proofs=set(); attention=[]; slow=[]; stale=[]
    for i,e in enumerate(entries):
        if not isinstance(e,dict): errors.append(f"entry_not_object:{i}"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"entry_keys_invalid:{i}"); continue
        mid=e["measurement_id"]
        if not isinstance(mid,str) or not _MID_RE.match(mid): errors.append(f"measurement_id_invalid:{i}"); continue
        if mid in seen: errors.append(f"measurement_id_duplicate:{mid}")
        seen.add(mid)
        if e["proof_ref"] not in PROOFS: errors.append(f"proof_ref_invalid:{mid}")
        if e["direction"] not in DIRECTIONS: errors.append(f"direction_invalid:{mid}")
        if not isinstance(e["link_ref"],str) or not _LINK_RE.match(e["link_ref"]):
            errors.append(f"link_ref_must_be_opaque_code:{mid}")
        if e["counts_toward_proof"] is not False: errors.append(f"measurement_must_not_count:{mid}")
        if e["deletion_executed"] is not False: errors.append(f"deletion_executed_forbidden:{mid}")
        st=e["status"]
        if st not in STATUSES: errors.append(f"status_invalid:{mid}"); continue
        counts[st]+=1
        measured=_parse_dt(e["measured_at"]) if e["measured_at"] is not None else None
        if measured is None: errors.append(f"measured_at_required:{mid}")
        elif checked and measured>checked: errors.append(f"measured_after_checked:{mid}")
        if st=="completed":
            if e["note"] is not None: errors.append(f"completed_must_not_have_note:{mid}")
            if not _is_pos_int(e["bytes_transferred"]): errors.append(f"bytes_transferred_not_pos_int:{mid}")
            if not _is_pos_int(e["package_bytes"]): errors.append(f"package_bytes_not_pos_int:{mid}")
            if not _is_num(e["duration_seconds"]) or e["duration_seconds"]<=0:
                errors.append(f"duration_seconds_not_positive:{mid}")
            if (_is_pos_int(e["bytes_transferred"]) and _is_num(e["duration_seconds"])
                    and e["duration_seconds"]>0):
                bps=e["bytes_transferred"]/e["duration_seconds"]
                d=e["declared_bytes_per_second"]
                if not _is_num(d) or abs(d-bps)>max(1.0,bps*0.01):
                    errors.append(f"declared_bytes_per_second_mismatch:{mid}")
                if min_bps is not None and bps<min_bps: slow.append(mid)
                if _is_pos_int(e["package_bytes"]):
                    eta=e["package_bytes"]/bps; de=e["declared_eta_seconds"]
                    if not _is_num(de) or abs(de-eta)>max(1.0,eta*0.01):
                        errors.append(f"declared_eta_seconds_mismatch:{mid}")
            if e["proof_ref"] in PROOFS: completed_proofs.add(e["proof_ref"])
            if checked and measured and checked-measured>timedelta(days=7): stale.append(mid)
        else:
            attention.append(mid)
            if not isinstance(e["note"],str) or not e["note"].strip():
                errors.append(f"failed_requires_note:{mid}")
            for f in ("bytes_transferred","duration_seconds","package_bytes",
                      "declared_bytes_per_second","declared_eta_seconds"):
                if e[f] is not None: errors.append(f"failed_metric_must_be_null:{mid}:{f}")
    missing_proofs=[p for p in PROOFS if p not in completed_proofs]
    if missing_proofs: warnings.append(f"missing_proofs:{missing_proofs}")
    if attention: warnings.append(f"attention_measurements:{sorted(attention)}")
    if slow: warnings.append(f"slow_measurements:{sorted(slow)}")
    if stale: warnings.append(f"stale_measurements:{sorted(stale)}")
    for key,derived in (("declared_total",len(entries)),("declared_completed",counts["completed"]),
                        ("declared_failed",counts["failed"]),("declared_aborted",counts["aborted"])):
        v=reg[key]
        if isinstance(v,bool) or not isinstance(v,int): errors.append(f"{key}_not_int")
        elif v!=derived: errors.append(f"{key}_mismatch:{v}!={derived}")
    if reg["bandwidth_hash"]!=bandwidth_hash(entries): errors.append("bandwidth_hash_mismatch")
    if not isinstance(reg["public_claim"],bool): errors.append("public_claim_not_bool")
    elif reg["public_claim"] is True and (missing_proofs or not entries or warnings):
        errors.append("public_claim_not_allowed")
    derived={"total":len(entries),**counts,"completed_proofs":sorted(completed_proofs),
             "missing_proofs":missing_proofs,"attention_measurements":sorted(attention),
             "slow_measurements":sorted(slow),"stale_measurements":sorted(stale),
             "true_number":"0/4","restorable":False,"flips_true_number":False,"price":None}
    return errors,warnings,derived
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"status":"no_bandwidth_register","true_number":"0/4","restorable":False,"flips_true_number":False,"price":None},ensure_ascii=False)); return 1
    try: reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc: print(json.dumps({"status":"unreadable","error":type(exc).__name__})); return 2
    errors,warnings,derived=check_register(reg)
    ok=not errors and not warnings and derived.get("total",0)>0
    print(json.dumps({"status":"ok" if ok else "not_ok","errors":errors,"warnings":warnings,**derived},ensure_ascii=False))
    return 0 if ok else 1
if __name__=="__main__": sys.exit(main())
