#!/usr/bin/env python3
"""备份四证容量跑道预测校验（图纸行:备份，只本地只读，永不联网/删除/解密）。
分工：backup_quota 管配额上限，backup_rotation 管轮换槽位；
本件专管容量跑道——每证现占多少、每天长多少、还剩多少天撞满。
预测对平 != 已备份 != 可恢复：flips_true_number/restorable 恒 false，
真数仍 0/4，price=null；synthetic 永不计真，空册明报 no_forecast_register。
口径：forecast_id 唯一；proof_ref 只许 sync/decrypt/keep2/version，四证各须至少一条；
current/capacity/daily_growth 非负整数（bool 冒充判错），current 不许超 capacity；
days_left 派生复算 floor((capacity-current)/growth)，growth=0 时须 null 且 status=unbounded；
status 派生：<14 critical、<30 warning、其余 ok，声明不符判错不许藏；
critical/warning 逐件 warnings 点名；声明计数派生对平；
checked_at 超 36 小时明报 stale_forecast_register；forecast_hash 复算防改口；
凭证字段递归拒绝只报字段名不回显；
public_claim 只许册非空、四证齐、无 critical/warning 且无陈旧。
退出码 0 对平无警 / 1 无效·警·陈旧·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-forecast-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
STATUSES = ("ok", "warning", "critical", "unbounded")
REQUIRED_KEYS = {"forecast_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","entries","declared_total","declared_ok","declared_warning","declared_critical","declared_unbounded","public_claim","forecast_hash","price"}
ENTRY_KEYS = {"forecast_id","proof_ref","current_bytes","capacity_bytes","daily_growth_bytes","declared_days_left","status"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key")
_ID_RE = re.compile(r"^forecast-\d{4}-\d{2}-\d{2}$")
_FID_RE = re.compile(r"^forecast-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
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
def forecast_hash(entries):
    canon=json.dumps(entries,ensure_ascii=False,sort_keys=True,separators=(",",":"))
    return hashlib.sha256(canon.encode("utf-8")).hexdigest()
def _is_int(v): return isinstance(v,int) and not isinstance(v,bool)
def check_register(reg,now=None):
    errors,warnings=[],[]; now=now or datetime.now(CST)
    if not isinstance(reg,dict): return ["register_not_object"],warnings,{}
    creds=_credential_fields(reg)
    if creds: errors.append(f"credential_fields_rejected:{sorted(creds)}")
    extra=sorted(set(reg)-REQUIRED_KEYS); missing=sorted(REQUIRED_KEYS-set(reg))
    if extra: errors.append(f"extra_keys:{extra}")
    if missing: errors.append(f"missing_keys:{missing}"); return errors,warnings,{}
    if reg["forecast_version"]!=VERSION: errors.append("forecast_version_mismatch")
    if reg["kind"]!=KIND: errors.append("kind_mismatch")
    if not isinstance(reg["register_id"],str) or not _ID_RE.match(reg["register_id"]): errors.append("register_id_invalid")
    if reg["price"] is not None: errors.append("price_must_be_null")
    if reg["synthetic"] is not False: errors.append("synthetic_never_counts")
    if reg["compiled_by"] not in SEATS or reg["verified_by"] not in SEATS: errors.append("seat_invalid")
    elif reg["compiled_by"]==reg["verified_by"]: errors.append("compiler_equals_verifier")
    checked=_parse_dt(reg["checked_at"])
    if checked is None: errors.append("checked_at_invalid")
    else:
        if checked>now+timedelta(minutes=5): errors.append("checked_at_in_future")
        if now-checked>timedelta(hours=36): warnings.append("stale_forecast_register")
    entries=reg["entries"]
    if not isinstance(entries,list): errors.append("entries_not_list"); return errors,warnings,{}
    if not entries: warnings.append("no_forecast_register")
    seen=set(); counts={s:0 for s in STATUSES}; proofs=set(); alert=[]
    for i,e in enumerate(entries):
        if not isinstance(e,dict): errors.append(f"entry_not_object:{i}"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"entry_keys_invalid:{i}"); continue
        fid=e["forecast_id"]
        if not isinstance(fid,str) or not _FID_RE.match(fid): errors.append(f"forecast_id_invalid:{i}"); continue
        if fid in seen: errors.append(f"forecast_id_duplicate:{fid}")
        seen.add(fid)
        if e["proof_ref"] not in PROOFS: errors.append(f"proof_ref_invalid:{fid}")
        else: proofs.add(e["proof_ref"])
        cur,cap,growth=e["current_bytes"],e["capacity_bytes"],e["daily_growth_bytes"]
        bad=False
        for name,v in (("current_bytes",cur),("capacity_bytes",cap),("daily_growth_bytes",growth)):
            if not _is_int(v) or v<0: errors.append(f"{name}_invalid:{fid}"); bad=True
        if bad: continue
        if cap==0: errors.append(f"capacity_zero:{fid}"); continue
        if cur>cap: errors.append(f"over_capacity:{fid}")
        if growth==0:
            derived_days=None; derived_status="unbounded"
        else:
            derived_days=max(0,(cap-cur)//growth)
            derived_status="critical" if derived_days<14 else "warning" if derived_days<30 else "ok"
        if e["declared_days_left"]!=derived_days or isinstance(e["declared_days_left"],bool):
            errors.append(f"declared_days_left_mismatch:{fid}")
        if e["status"] not in STATUSES: errors.append(f"status_invalid:{fid}"); continue
        if e["status"]!=derived_status: errors.append(f"status_mismatch:{fid}:{e['status']}!={derived_status}")
        counts[derived_status]+=1
        if derived_status in ("critical","warning"): alert.append(fid)
    missing_proofs=sorted(set(PROOFS)-proofs)
    if entries and missing_proofs: warnings.append(f"missing_proofs:{missing_proofs}")
    if alert: warnings.append(f"runway_alerts:{sorted(alert)}")
    for key,derived in (("declared_total",len(entries)),("declared_ok",counts["ok"]),
                        ("declared_warning",counts["warning"]),("declared_critical",counts["critical"]),
                        ("declared_unbounded",counts["unbounded"])):
        v=reg[key]
        if not _is_int(v): errors.append(f"{key}_not_int")
        elif v!=derived: errors.append(f"{key}_mismatch:{v}!={derived}")
    if reg["forecast_hash"]!=forecast_hash(entries): errors.append("forecast_hash_mismatch")
    if not isinstance(reg["public_claim"],bool): errors.append("public_claim_not_bool")
    elif reg["public_claim"] is True and (not entries or missing_proofs or alert or warnings):
        errors.append("public_claim_not_allowed")
    derived={"total":len(entries),**counts,"missing_proofs":missing_proofs,"runway_alerts":sorted(alert),
             "true_number":"0/4","restorable":False,"flips_true_number":False,"price":None}
    return errors,warnings,derived
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"status":"no_forecast_register","true_number":"0/4","restorable":False,"flips_true_number":False,"price":None},ensure_ascii=False)); return 1
    try: reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc: print(json.dumps({"status":"unreadable","error":type(exc).__name__})); return 2
    errors,warnings,derived=check_register(reg)
    ok=not errors and not warnings and derived.get("total",0)>0
    print(json.dumps({"status":"ok" if ok else "not_ok","errors":errors,"warnings":warnings,**derived},ensure_ascii=False))
    return 0 if ok else 1
if __name__=="__main__": sys.exit(main())
