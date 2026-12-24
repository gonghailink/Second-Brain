#!/usr/bin/env python3
"""备份四证缺口册校验（图纸行:备份，只本地只读，永不联网/删除/解密）。
分工：backup_blockers 管阻断项，backup_coverage 管资产×四证覆盖矩阵；
本件专管已知缺口登记——哪一证缺什么、多严重、谁负责、何时补完。
缺口对平 != 已备份 != 可恢复：flips_true_number/restorable 恒 false，
真数仍 0/4，price=null；synthetic 永不计真，空册明报 no_gaps_register。
口径：gap_id 唯一；proof_ref 只许 sync/decrypt/keep2/version/general；
severity 只许 critical/high/medium/low，责任席具名；
opened_at<due_at 且不晚于 checked_at；
closed 须 evidence_hash 64hex 全册唯一+实文 resolution_note+closed_at
落在 opened_at..checked_at，未关闭不许带证据/结案字段冒充已补；
逾期未关明报 overdue_gaps 点名，critical/high 未关明报 open_severe_gaps；
声明计数派生对平（bool 冒充 int 判错）；
checked_at 超 36 小时明报 stale_gaps_register；gaps_hash 复算防改口；
凭证字段递归拒绝只报字段名不回显；
public_claim 只许册非空、无逾期、无未关重缺口且无陈旧。
退出码 0 对平无逾期无重缺口 / 1 无效·逾期·重缺口·陈旧·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-gaps-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version", "general")
SEVERITIES = ("critical", "high", "medium", "low")
STATUSES = ("open", "in_progress", "closed")
REQUIRED_KEYS = {"gaps_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","entries","declared_total","declared_open","declared_in_progress","declared_closed","declared_overdue","declared_severe_open","public_claim","gaps_hash","price"}
ENTRY_KEYS = {"gap_id","proof_ref","title","severity","owner_seat","opened_at","due_at","status","closed_at","evidence_hash","resolution_note"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key")
_ID_RE = re.compile(r"^gaps-\d{4}-\d{2}-\d{2}$")
_GAP_RE = re.compile(r"^gap-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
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
def gaps_hash(entries):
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
    if reg["gaps_version"]!=VERSION: errors.append("gaps_version_mismatch")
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
        if now-checked>timedelta(hours=36): warnings.append("stale_gaps_register")
    entries=reg["entries"]
    if not isinstance(entries,list): errors.append("entries_not_list"); return errors,warnings,{}
    if not entries: warnings.append("no_gaps_register")
    seen=set(); hashes=set(); counts={"open":0,"in_progress":0,"closed":0}
    overdue=[]; severe_open=[]
    for i,e in enumerate(entries):
        if not isinstance(e,dict): errors.append(f"entry_not_object:{i}"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"entry_keys_invalid:{i}"); continue
        gid=e["gap_id"]
        if not isinstance(gid,str) or not _GAP_RE.match(gid): errors.append(f"gap_id_invalid:{i}"); continue
        if gid in seen: errors.append(f"gap_id_duplicate:{gid}")
        seen.add(gid)
        if e["proof_ref"] not in PROOFS: errors.append(f"proof_ref_invalid:{gid}")
        if not isinstance(e["title"],str) or len(e["title"].strip())<4: errors.append(f"title_required:{gid}")
        if e["severity"] not in SEVERITIES: errors.append(f"severity_invalid:{gid}")
        if e["owner_seat"] not in SEATS: errors.append(f"owner_seat_invalid:{gid}")
        opened,due=_parse_dt(e["opened_at"]),_parse_dt(e["due_at"])
        if opened is None: errors.append(f"opened_at_invalid:{gid}")
        if due is None: errors.append(f"due_at_invalid:{gid}")
        if opened and due and not due>opened: errors.append(f"due_not_after_opened:{gid}")
        if opened and checked and opened>checked: errors.append(f"opened_after_checked:{gid}")
        st=e["status"]
        if st not in STATUSES: errors.append(f"status_invalid:{gid}"); continue
        counts[st]+=1
        if st=="closed":
            h=e["evidence_hash"]
            if not isinstance(h,str) or not _HASH_RE.match(h): errors.append(f"evidence_hash_required:{gid}")
            elif h in hashes: errors.append(f"evidence_hash_duplicate:{gid}")
            else: hashes.add(h)
            if not isinstance(e["resolution_note"],str) or len(e["resolution_note"].strip())<4:
                errors.append(f"resolution_note_required:{gid}")
            closed=_parse_dt(e["closed_at"])
            if closed is None: errors.append(f"closed_at_invalid:{gid}")
            elif opened and closed<opened: errors.append(f"closed_before_opened:{gid}")
            elif checked and closed>checked: errors.append(f"closed_after_checked:{gid}")
        else:
            if e["evidence_hash"] is not None: errors.append(f"unclosed_must_not_have_evidence:{gid}")
            if e["resolution_note"] is not None: errors.append(f"unclosed_must_not_have_resolution:{gid}")
            if e["closed_at"] is not None: errors.append(f"unclosed_must_not_have_closed_at:{gid}")
            if due and checked and due<checked: overdue.append(gid)
            if e["severity"] in ("critical","high"): severe_open.append(gid)
    if overdue: warnings.append(f"overdue_gaps:{sorted(overdue)}")
    if severe_open: warnings.append(f"open_severe_gaps:{sorted(severe_open)}")
    for key,derived in (("declared_total",len(entries)),("declared_open",counts["open"]),
                        ("declared_in_progress",counts["in_progress"]),("declared_closed",counts["closed"]),
                        ("declared_overdue",len(overdue)),("declared_severe_open",len(severe_open))):
        v=reg[key]
        if isinstance(v,bool) or not isinstance(v,int): errors.append(f"{key}_not_int")
        elif v!=derived: errors.append(f"{key}_mismatch:{v}!={derived}")
    if reg["gaps_hash"]!=gaps_hash(entries): errors.append("gaps_hash_mismatch")
    if not isinstance(reg["public_claim"],bool): errors.append("public_claim_not_bool")
    elif reg["public_claim"] is True and (overdue or severe_open or not entries or warnings):
        errors.append("public_claim_not_allowed")
    derived={"total":len(entries),**counts,"overdue_gaps":sorted(overdue),
             "open_severe_gaps":sorted(severe_open),
             "true_number":"0/4","restorable":False,"flips_true_number":False,"price":None}
    return errors,warnings,derived
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"status":"no_gaps_register","true_number":"0/4","restorable":False,"flips_true_number":False,"price":None},ensure_ascii=False)); return 1
    try: reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc: print(json.dumps({"status":"unreadable","error":type(exc).__name__})); return 2
    errors,warnings,derived=check_register(reg)
    ok=not errors and not warnings and derived.get("total",0)>0
    print(json.dumps({"status":"ok" if ok else "not_ok","errors":errors,"warnings":warnings,**derived},ensure_ascii=False))
    return 0 if ok else 1
if __name__=="__main__": sys.exit(main())
