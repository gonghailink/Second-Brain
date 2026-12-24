#!/usr/bin/env python3
"""备份访问授权校验（图纸行:备份，只本地只读，永不联网/删除/解密）。
分工：backup_owners 管责任席，backup_contacts 管联系面，backup_custody 管保管链；
本件专管加密包访问授权册——谁在什么期限内能碰哪个包到哪一级。
授权对平 != 已备份 != 可恢复：flips_true_number/restorable 恒 false，
真数仍 0/4，price=null；synthetic 永不计真，空册明报 no_access_register。
口径：grant_id 唯一；级别只许 view_metadata/verify_hash/download_encrypted，
sentinel 只许前两级（哨兵不下载包）；授权人只许主席/掌舵人且不自授；
无永久授权：expires_at 必填、晚于 granted_at、最长 30 天；
active 过期未撤销明报 overdue_active；同包+同席+同级 active 重复判错；
revoked 须撤销席+时刻不倒+实文理由，未到期不许标 expired；
声明总数/各状态/overdue 派生对平（bool 冒充 int 判错）；
checked_at 超 36 小时明报 stale_access_register；access_hash 复算防改口；
凭证字段递归拒绝只报字段名不回显；public_claim 只许无 overdue 无陈旧且册非空。
退出码 0 对平无逾期 / 1 无效·逾期·陈旧·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-access-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
GRANTORS = ("deeprhys-chair", "user-helmsman")
LEVELS = ("view_metadata", "verify_hash", "download_encrypted")
STATUSES = ("active", "revoked", "expired")
REQUIRED_KEYS = {"access_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","entries","declared_total","declared_active","declared_revoked","declared_expired","declared_overdue","public_claim","access_hash","price"}
ENTRY_KEYS = {"grant_id","package_id","seat","level","purpose","granted_by","granted_at","expires_at","status","revoked_by","revoked_at","revoke_reason"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key")
_ID_RE = re.compile(r"^access-\d{4}-\d{2}-\d{2}$")
_GRANT_RE = re.compile(r"^grant-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
_PKG_RE = re.compile(r"^pkg-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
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
def access_hash(entries):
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
    if reg["access_version"]!=VERSION: errors.append("access_version_mismatch")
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
        if now-checked>timedelta(hours=36): warnings.append("stale_access_register")
    entries=reg["entries"]
    if not isinstance(entries,list): errors.append("entries_not_list"); return errors,warnings,{}
    if not entries: warnings.append("no_access_register")
    seen=set(); active_keys=set(); counts={"active":0,"revoked":0,"expired":0}; overdue=[]
    for i,e in enumerate(entries):
        if not isinstance(e,dict): errors.append(f"entry_not_object:{i}"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"entry_keys_invalid:{i}"); continue
        gid=e["grant_id"]
        if not isinstance(gid,str) or not _GRANT_RE.match(gid): errors.append(f"grant_id_invalid:{i}"); continue
        if gid in seen: errors.append(f"grant_id_duplicate:{gid}")
        seen.add(gid)
        if not isinstance(e["package_id"],str) or not _PKG_RE.match(e["package_id"]): errors.append(f"package_id_invalid:{gid}")
        if e["seat"] not in SEATS: errors.append(f"seat_invalid:{gid}")
        if e["level"] not in LEVELS: errors.append(f"level_invalid:{gid}")
        if e["seat"]=="sentinel" and e["level"]=="download_encrypted": errors.append(f"sentinel_must_not_download:{gid}")
        if not isinstance(e["purpose"],str) or len(e["purpose"].strip())<4: errors.append(f"purpose_required:{gid}")
        if e["granted_by"] not in GRANTORS: errors.append(f"grantor_invalid:{gid}")
        elif e["granted_by"]==e["seat"]: errors.append(f"self_grant_forbidden:{gid}")
        granted,expires=_parse_dt(e["granted_at"]),_parse_dt(e["expires_at"])
        if granted is None: errors.append(f"granted_at_invalid:{gid}")
        if expires is None: errors.append(f"expires_at_required:{gid}")
        if granted and expires:
            if not expires>granted: errors.append(f"expires_not_after_granted:{gid}")
            if expires-granted>timedelta(days=30): errors.append(f"grant_too_long:{gid}")
            if checked and granted>checked: errors.append(f"granted_after_checked:{gid}")
        st=e["status"]
        if st not in STATUSES: errors.append(f"status_invalid:{gid}"); continue
        counts[st]+=1
        if st=="active":
            key=(e["package_id"],e["seat"],e["level"])
            if key in active_keys: errors.append(f"active_grant_duplicate:{gid}")
            active_keys.add(key)
            if e["revoked_by"] is not None or e["revoked_at"] is not None or e["revoke_reason"] is not None:
                errors.append(f"active_must_not_have_revoke_fields:{gid}")
            if expires and checked and expires<=checked: overdue.append(gid)
        elif st=="revoked":
            if e["revoked_by"] not in GRANTORS+("sentinel",): errors.append(f"revoker_invalid:{gid}")
            rt=_parse_dt(e["revoked_at"])
            if rt is None: errors.append(f"revoked_at_required:{gid}")
            elif granted and rt<granted: errors.append(f"revoked_before_granted:{gid}")
            elif checked and rt>checked: errors.append(f"revoked_after_checked:{gid}")
            if not isinstance(e["revoke_reason"],str) or len(e["revoke_reason"].strip())<4:
                errors.append(f"revoke_reason_required:{gid}")
        else:
            if e["revoked_by"] is not None or e["revoked_at"] is not None or e["revoke_reason"] is not None:
                errors.append(f"expired_must_not_have_revoke_fields:{gid}")
            if expires and checked and expires>checked: errors.append(f"expired_before_expiry:{gid}")
    if overdue: warnings.append(f"overdue_active:{sorted(overdue)}")
    for key,derived in (("declared_total",len(entries)),("declared_active",counts["active"]),
                        ("declared_revoked",counts["revoked"]),("declared_expired",counts["expired"]),
                        ("declared_overdue",len(overdue))):
        v=reg[key]
        if isinstance(v,bool) or not isinstance(v,int): errors.append(f"{key}_not_int")
        elif v!=derived: errors.append(f"{key}_mismatch:{v}!={derived}")
    if reg["access_hash"]!=access_hash(entries): errors.append("access_hash_mismatch")
    if not isinstance(reg["public_claim"],bool): errors.append("public_claim_not_bool")
    elif reg["public_claim"] is True and (overdue or not entries or warnings):
        errors.append("public_claim_not_allowed")
    derived={"total":len(entries),**counts,"overdue":sorted(overdue),
             "true_number":"0/4","restorable":False,"flips_true_number":False,"price":None}
    return errors,warnings,derived
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"status":"no_access_register","true_number":"0/4","restorable":False,"flips_true_number":False,"price":None},ensure_ascii=False)); return 1
    try: reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc: print(json.dumps({"status":"unreadable","error":type(exc).__name__})); return 2
    errors,warnings,derived=check_register(reg)
    ok=not errors and not warnings and derived.get("total",0)>0
    print(json.dumps({"status":"ok" if ok else "not_ok","errors":errors,"warnings":warnings,**derived},ensure_ascii=False))
    return 0 if ok else 1
if __name__=="__main__": sys.exit(main())
