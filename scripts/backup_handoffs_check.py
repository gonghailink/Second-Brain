#!/usr/bin/env python3
"""备份四证交接册校验（图纸行:备份，只本地只读，永不联网/删除/解密）。
分工：backup_owners 管责任席，backup_letters 管信件登记；
本件专管交接登记——哪一证、谁交给谁、何时交、对方认没认。
交接对平 != 已备份 != 可恢复：flips_true_number/restorable 恒 false，
真数仍 0/4，price=null；synthetic 永不计真，空册明报 no_handoffs_register。
口径：handoff_id 唯一；proof_ref 只许 sync/decrypt/keep2/version/general；
from_seat/to_seat 具名且不得相同（自己交自己不算交接）；
handed_at 不晚于 checked_at；acknowledged 须 decision_at 落在
handed_at..checked_at + evidence_hash 64hex 全册唯一 + 实文 note；
rejected 须 decision_at + 实文 note 且不许带证据冒充已认；
pending 不许带 decision_at/evidence_hash，超 24 小时未认明报
stale_pending_handoffs 点名；声明计数派生对平（bool 冒充 int 判错）；
checked_at 超 36 小时明报 stale_handoffs_register；handoffs_hash 复算防改口；
凭证字段递归拒绝只报字段名不回显；
public_claim 只许册非空、无 pending、无陈旧。
退出码 0 对平无待认 / 1 无效·待认·陈旧·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-handoffs-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version", "general")
STATUSES = ("pending", "acknowledged", "rejected")
REQUIRED_KEYS = {"handoffs_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","entries","declared_total","declared_pending","declared_acknowledged","declared_rejected","declared_stale_pending","public_claim","handoffs_hash","price"}
ENTRY_KEYS = {"handoff_id","proof_ref","from_seat","to_seat","handed_at","status","decision_at","evidence_hash","note"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key")
_ID_RE = re.compile(r"^handoffs-\d{4}-\d{2}-\d{2}$")
_HO_RE = re.compile(r"^handoff-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
_HASH_RE = re.compile(r"^[0-9a-f]{64}$")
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
def handoffs_hash(entries):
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
    if reg["handoffs_version"]!=VERSION: errors.append("handoffs_version_mismatch")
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
        if now-checked>timedelta(hours=36): warnings.append("stale_handoffs_register")
    entries=reg["entries"]
    if not isinstance(entries,list): errors.append("entries_not_list"); return errors,warnings,{}
    if not entries: warnings.append("no_handoffs_register")
    seen=set(); hashes=set(); counts={"pending":0,"acknowledged":0,"rejected":0}
    stale_pending=[]
    for i,e in enumerate(entries):
        if not isinstance(e,dict): errors.append(f"entry_not_object:{i}"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"entry_keys_invalid:{i}"); continue
        hid=e["handoff_id"]
        if not isinstance(hid,str) or not _HO_RE.match(hid): errors.append(f"handoff_id_invalid:{i}"); continue
        if hid in seen: errors.append(f"handoff_id_duplicate:{hid}")
        seen.add(hid)
        if e["proof_ref"] not in PROOFS: errors.append(f"proof_ref_invalid:{hid}")
        if e["from_seat"] not in SEATS or e["to_seat"] not in SEATS: errors.append(f"seat_invalid:{hid}")
        elif e["from_seat"]==e["to_seat"]: errors.append(f"self_handoff_rejected:{hid}")
        handed=_parse_dt(e["handed_at"])
        if handed is None: errors.append(f"handed_at_invalid:{hid}")
        elif checked and handed>checked: errors.append(f"handed_after_checked:{hid}")
        st=e["status"]
        if st not in STATUSES: errors.append(f"status_invalid:{hid}"); continue
        counts[st]+=1
        if st=="pending":
            if e["decision_at"] is not None: errors.append(f"pending_must_not_have_decision:{hid}")
            if e["evidence_hash"] is not None: errors.append(f"pending_must_not_have_evidence:{hid}")
            if handed and checked and checked-handed>timedelta(hours=24): stale_pending.append(hid)
        else:
            decision=_parse_dt(e["decision_at"])
            if decision is None: errors.append(f"decision_at_invalid:{hid}")
            elif handed and decision<handed: errors.append(f"decision_before_handed:{hid}")
            elif checked and decision>checked: errors.append(f"decision_after_checked:{hid}")
            if not isinstance(e["note"],str) or len(e["note"].strip())<4:
                errors.append(f"note_required:{hid}")
            if st=="acknowledged":
                h=e["evidence_hash"]
                if not isinstance(h,str) or not _HASH_RE.match(h): errors.append(f"evidence_hash_required:{hid}")
                elif h in hashes: errors.append(f"evidence_hash_duplicate:{hid}")
                else: hashes.add(h)
            else:
                if e["evidence_hash"] is not None: errors.append(f"rejected_must_not_have_evidence:{hid}")
    if stale_pending: warnings.append(f"stale_pending_handoffs:{sorted(stale_pending)}")
    if counts["pending"]: warnings.append(f"pending_handoffs:{counts['pending']}")
    for key,derived in (("declared_total",len(entries)),("declared_pending",counts["pending"]),
                        ("declared_acknowledged",counts["acknowledged"]),("declared_rejected",counts["rejected"]),
                        ("declared_stale_pending",len(stale_pending))):
        v=reg[key]
        if isinstance(v,bool) or not isinstance(v,int): errors.append(f"{key}_not_int")
        elif v!=derived: errors.append(f"{key}_mismatch:{v}!={derived}")
    if reg["handoffs_hash"]!=handoffs_hash(entries): errors.append("handoffs_hash_mismatch")
    if not isinstance(reg["public_claim"],bool): errors.append("public_claim_not_bool")
    elif reg["public_claim"] is True and (counts["pending"] or not entries or warnings):
        errors.append("public_claim_not_allowed")
    derived={"total":len(entries),**counts,"stale_pending_handoffs":sorted(stale_pending),
             "true_number":"0/4","restorable":False,"flips_true_number":False,"price":None}
    return errors,warnings,derived
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"status":"no_handoffs_register","true_number":"0/4","restorable":False,"flips_true_number":False,"price":None},ensure_ascii=False)); return 1
    try: reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc: print(json.dumps({"status":"unreadable","error":type(exc).__name__})); return 2
    errors,warnings,derived=check_register(reg)
    ok=not errors and not warnings and derived.get("total",0)>0
    print(json.dumps({"status":"ok" if ok else "not_ok","errors":errors,"warnings":warnings,**derived},ensure_ascii=False))
    return 0 if ok else 1
if __name__=="__main__": sys.exit(main())
