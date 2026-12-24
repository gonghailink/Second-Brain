#!/usr/bin/env python3
"""备份四证豁免册校验（图纸行:备份，只本地只读，永不联网/删除/解密）。
分工：backup_gaps 管已知缺口，backup_blockers 管阻断项；
本件专管临时豁免登记——哪一证被谁批准暂缓、到何时、靠什么补偿控制。
豁免对平 != 已备份 != 可恢复：flips_true_number/restorable 恒 false，
真数仍 0/4，price=null；synthetic 永不计真，空册明报 no_waivers_register。
口径：waiver_id 唯一；proof_ref 只许 sync/decrypt/keep2/version；
批准席只许 user-helmsman/deeprhys-chair，申请席不得自批；
reason/compensating_control 实文；granted_at<expires_at 且期限不超 90 天，
granted_at 不晚于 checked_at；active 过期未续明报 expired_waivers，
revoked 须 revoked_at 落在 granted..checked+实文 revoke_note，
未撤销不许带撤销字段冒充已撤；同证同时只许一条 active 豁免防叠加藏缺口；
声明计数派生对平（bool 冒充 int 判错）；
checked_at 超 36 小时明报 stale_waivers_register；waivers_hash 复算防改口；
凭证字段递归拒绝只报字段名不回显；
public_claim 只许册非空、无过期 active 且无陈旧。
退出码 0 对平无过期 / 1 无效·过期·陈旧·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-waivers-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
APPROVERS = ("user-helmsman", "deeprhys-chair")
PROOFS = ("sync", "decrypt", "keep2", "version")
STATUSES = ("active", "revoked")
REQUIRED_KEYS = {"waivers_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","entries","declared_total","declared_active","declared_revoked","declared_expired","public_claim","waivers_hash","price"}
ENTRY_KEYS = {"waiver_id","proof_ref","requested_by","approved_by","reason","compensating_control","granted_at","expires_at","status","revoked_at","revoke_note"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key")
_ID_RE = re.compile(r"^waivers-\d{4}-\d{2}-\d{2}$")
_WAIVER_RE = re.compile(r"^waiver-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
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
def waivers_hash(entries):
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
    if reg["waivers_version"]!=VERSION: errors.append("waivers_version_mismatch")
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
        if now-checked>timedelta(hours=36): warnings.append("stale_waivers_register")
    entries=reg["entries"]
    if not isinstance(entries,list): errors.append("entries_not_list"); return errors,warnings,{}
    if not entries: warnings.append("no_waivers_register")
    seen=set(); counts={"active":0,"revoked":0}; expired=[]; active_proofs={}
    for i,e in enumerate(entries):
        if not isinstance(e,dict): errors.append(f"entry_not_object:{i}"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"entry_keys_invalid:{i}"); continue
        wid=e["waiver_id"]
        if not isinstance(wid,str) or not _WAIVER_RE.match(wid): errors.append(f"waiver_id_invalid:{i}"); continue
        if wid in seen: errors.append(f"waiver_id_duplicate:{wid}")
        seen.add(wid)
        if e["proof_ref"] not in PROOFS: errors.append(f"proof_ref_invalid:{wid}")
        if e["requested_by"] not in SEATS: errors.append(f"requested_by_invalid:{wid}")
        if e["approved_by"] not in APPROVERS: errors.append(f"approved_by_invalid:{wid}")
        elif e["approved_by"]==e["requested_by"]: errors.append(f"self_approval_forbidden:{wid}")
        if not isinstance(e["reason"],str) or len(e["reason"].strip())<4: errors.append(f"reason_required:{wid}")
        if not isinstance(e["compensating_control"],str) or len(e["compensating_control"].strip())<4:
            errors.append(f"compensating_control_required:{wid}")
        granted,expires=_parse_dt(e["granted_at"]),_parse_dt(e["expires_at"])
        if granted is None: errors.append(f"granted_at_invalid:{wid}")
        if expires is None: errors.append(f"expires_at_invalid:{wid}")
        if granted and expires:
            if not expires>granted: errors.append(f"expires_not_after_granted:{wid}")
            elif expires-granted>timedelta(days=90): errors.append(f"waiver_term_over_90_days:{wid}")
        if granted and checked and granted>checked: errors.append(f"granted_after_checked:{wid}")
        st=e["status"]
        if st not in STATUSES: errors.append(f"status_invalid:{wid}"); continue
        counts[st]+=1
        if st=="active":
            if e["revoked_at"] is not None: errors.append(f"active_must_not_have_revoked_at:{wid}")
            if e["revoke_note"] is not None: errors.append(f"active_must_not_have_revoke_note:{wid}")
            if expires and checked and expires<checked: expired.append(wid)
            proof=e["proof_ref"]
            if proof in active_proofs: errors.append(f"duplicate_active_waiver_for_proof:{proof}")
            else: active_proofs[proof]=wid
        else:
            revoked=_parse_dt(e["revoked_at"])
            if revoked is None: errors.append(f"revoked_at_invalid:{wid}")
            elif granted and revoked<granted: errors.append(f"revoked_before_granted:{wid}")
            elif checked and revoked>checked: errors.append(f"revoked_after_checked:{wid}")
            if not isinstance(e["revoke_note"],str) or len(e["revoke_note"].strip())<4:
                errors.append(f"revoke_note_required:{wid}")
    if expired: warnings.append(f"expired_waivers:{sorted(expired)}")
    for key,derived in (("declared_total",len(entries)),("declared_active",counts["active"]),
                        ("declared_revoked",counts["revoked"]),("declared_expired",len(expired))):
        v=reg[key]
        if isinstance(v,bool) or not isinstance(v,int): errors.append(f"{key}_not_int")
        elif v!=derived: errors.append(f"{key}_mismatch:{v}!={derived}")
    if reg["waivers_hash"]!=waivers_hash(entries): errors.append("waivers_hash_mismatch")
    if not isinstance(reg["public_claim"],bool): errors.append("public_claim_not_bool")
    elif reg["public_claim"] is True and (expired or not entries or warnings):
        errors.append("public_claim_not_allowed")
    derived={"total":len(entries),**counts,"expired_waivers":sorted(expired),
             "true_number":"0/4","restorable":False,"flips_true_number":False,"price":None}
    return errors,warnings,derived
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"status":"no_waivers_register","true_number":"0/4","restorable":False,"flips_true_number":False,"price":None},ensure_ascii=False)); return 1
    try: reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc: print(json.dumps({"status":"unreadable","error":type(exc).__name__})); return 2
    errors,warnings,derived=check_register(reg)
    ok=not errors and not warnings and derived.get("total",0)>0
    print(json.dumps({"status":"ok" if ok else "not_ok","errors":errors,"warnings":warnings,**derived},ensure_ascii=False))
    return 0 if ok else 1
if __name__=="__main__": sys.exit(main())
