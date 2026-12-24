#!/usr/bin/env python3
"""备份四证逾期升级册校验（图纸行:备份，只本地只读，永不联网/删除/解密）。
分工：alerts 管告警信号、blockers 管阻断项、incidents 管事故事件；
本件专管四证逾期/缺证的升级登记——升到哪一级、通知了谁、对方认领没有、
最后怎样收口。升级对平 != 已备份 != 可恢复：flips_true_number/restorable
恒 false，真数仍 0/4，price=null；synthetic 永不计真，空册明报
no_escalation_register。
口径：escalation_id 唯一；proof_ref 只许 sync/decrypt/keep2/version；
trigger_code 只许 overdue/missing_proof/failed_verify/stale_register/other
且须实文 trigger_detail；level 只许整数 1-3（bool 冒充判错），2 级须通知
deeprhys-chair/user-helmsman、3 级只许通知 user-helmsman，发起席不得
通知自己；同证同级不许两条未收口升级并存（防重复升级刷屏）；
counts_toward_proof/deletion_executed 恒 false（升级不充证、删除保留域
本件不执行不背书）；status 只许 open/acknowledged/resolved：
open 不许带认领/收口字段冒充已处理，未认领超 24 小时明报
unacked_overdue；acknowledged/resolved 须认领字段齐全且 ack_by 须为
被通知席、ack_at 落在 opened_at..checked_at；resolved 须收口字段齐全、
resolved_by 只许 deeprhys-chair/user-helmsman 且不得与 opened_by 同席、
resolution_code 合法、resolved_at 不早于 ack_at 不晚于 checked_at；
未收口逐件警告点名 active_escalations；声明计数派生对平；
checked_at 超 36 小时明报 stale_escalation_register；
escalation_hash 复算防改口；凭证字段递归拒绝只报字段名不回显；
public_claim 只许册非空、无未收口且无陈旧。
退出码 0 对平无未收口 / 1 无效·未收口·陈旧·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-escalation-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
RESOLVERS = ("deeprhys-chair", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
TRIGGERS = ("overdue", "missing_proof", "failed_verify", "stale_register", "other")
STATUSES = ("open", "acknowledged", "resolved")
RESOLUTIONS = ("proof_restored", "waiver_granted", "superseded", "false_alarm", "other")
REQUIRED_KEYS = {"escalation_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","entries","declared_total","declared_open","declared_acknowledged","declared_resolved","public_claim","escalation_hash","price"}
ENTRY_KEYS = {"escalation_id","proof_ref","trigger_code","trigger_detail","level","opened_at","opened_by","notified_seat","status","ack_at","ack_by","ack_note","resolved_at","resolved_by","resolution_code","resolution_note","counts_toward_proof","deletion_executed"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key")
_ID_RE = re.compile(r"^escalation-\d{4}-\d{2}-\d{2}$")
_EID_RE = re.compile(r"^esc-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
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
def escalation_hash(entries):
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
    if reg["escalation_version"]!=VERSION: errors.append("escalation_version_mismatch")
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
        if now-checked>timedelta(hours=36): warnings.append("stale_escalation_register")
    entries=reg["entries"]
    if not isinstance(entries,list): errors.append("entries_not_list"); return errors,warnings,{}
    if not entries: warnings.append("no_escalation_register")
    seen_ids=set(); active_keys=set()
    counts={"open":0,"acknowledged":0,"resolved":0}; active=[]; unacked=[]
    for i,e in enumerate(entries):
        if not isinstance(e,dict): errors.append(f"entry_not_object:{i}"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"entry_keys_invalid:{i}"); continue
        eid=e["escalation_id"]
        if not isinstance(eid,str) or not _EID_RE.match(eid): errors.append(f"escalation_id_invalid:{i}"); continue
        if eid in seen_ids: errors.append(f"escalation_id_duplicate:{eid}")
        seen_ids.add(eid)
        if e["proof_ref"] not in PROOFS: errors.append(f"proof_ref_invalid:{eid}")
        if e["trigger_code"] not in TRIGGERS: errors.append(f"trigger_code_invalid:{eid}")
        if not isinstance(e["trigger_detail"],str) or len(e["trigger_detail"].strip())<4:
            errors.append(f"trigger_detail_required:{eid}")
        lvl=e["level"]
        if isinstance(lvl,bool) or not isinstance(lvl,int) or lvl not in (1,2,3):
            errors.append(f"level_invalid:{eid}"); lvl=None
        if e["opened_by"] not in SEATS: errors.append(f"opened_by_invalid:{eid}")
        if e["notified_seat"] not in SEATS: errors.append(f"notified_seat_invalid:{eid}")
        elif e["notified_seat"]==e["opened_by"]: errors.append(f"escalation_to_self:{eid}")
        if lvl==2 and e["notified_seat"] not in RESOLVERS:
            errors.append(f"level2_must_notify_chair_or_helmsman:{eid}")
        if lvl==3 and e["notified_seat"]!="user-helmsman":
            errors.append(f"level3_must_notify_helmsman:{eid}")
        if e["counts_toward_proof"] is not False: errors.append(f"escalation_must_not_count:{eid}")
        if e["deletion_executed"] is not False: errors.append(f"deletion_executed_forbidden:{eid}")
        opened=_parse_dt(e["opened_at"])
        if opened is None: errors.append(f"opened_at_invalid:{eid}")
        elif checked and opened>checked: errors.append(f"opened_after_checked:{eid}")
        st=e["status"]
        if st not in STATUSES: errors.append(f"status_invalid:{eid}"); continue
        counts[st]+=1
        if st!="resolved" and lvl is not None:
            key=(e["proof_ref"],lvl)
            if key in active_keys: errors.append(f"duplicate_active_escalation:{eid}")
            active_keys.add(key)
        ack_fields=(e["ack_at"],e["ack_by"],e["ack_note"])
        res_fields=(e["resolved_at"],e["resolved_by"],e["resolution_code"],e["resolution_note"])
        acked=None
        if st=="open":
            active.append(eid)
            if any(v is not None for v in ack_fields+res_fields):
                errors.append(f"open_must_not_have_ack_or_resolution_fields:{eid}")
            if opened and checked and checked-opened>timedelta(hours=24):
                unacked.append(eid)
        else:
            acked=_parse_dt(e["ack_at"])
            if acked is None: errors.append(f"ack_at_invalid:{eid}")
            else:
                if opened and acked<opened: errors.append(f"ack_before_opened:{eid}")
                if checked and acked>checked: errors.append(f"ack_after_checked:{eid}")
            if e["ack_by"]!=e["notified_seat"]: errors.append(f"ack_by_must_be_notified_seat:{eid}")
            if not isinstance(e["ack_note"],str) or len(e["ack_note"].strip())<4:
                errors.append(f"ack_note_required:{eid}")
            if st=="acknowledged":
                active.append(eid)
                if any(v is not None for v in res_fields):
                    errors.append(f"acknowledged_must_not_have_resolution_fields:{eid}")
            else:
                resolved=_parse_dt(e["resolved_at"])
                if resolved is None: errors.append(f"resolved_at_invalid:{eid}")
                else:
                    if acked and resolved<acked: errors.append(f"resolved_before_ack:{eid}")
                    if checked and resolved>checked: errors.append(f"resolved_after_checked:{eid}")
                if e["resolved_by"] not in RESOLVERS: errors.append(f"resolver_not_authorized:{eid}")
                elif e["resolved_by"]==e["opened_by"]: errors.append(f"resolver_equals_opener:{eid}")
                if e["resolution_code"] not in RESOLUTIONS: errors.append(f"resolution_code_invalid:{eid}")
                if not isinstance(e["resolution_note"],str) or len(e["resolution_note"].strip())<4:
                    errors.append(f"resolution_note_required:{eid}")
    if active: warnings.append(f"active_escalations:{sorted(active)}")
    if unacked: warnings.append(f"unacked_overdue:{sorted(unacked)}")
    for key,derived in (("declared_total",len(entries)),("declared_open",counts["open"]),
                        ("declared_acknowledged",counts["acknowledged"]),
                        ("declared_resolved",counts["resolved"])):
        v=reg[key]
        if isinstance(v,bool) or not isinstance(v,int): errors.append(f"{key}_not_int")
        elif v!=derived: errors.append(f"{key}_mismatch:{v}!={derived}")
    if reg["escalation_hash"]!=escalation_hash(entries): errors.append("escalation_hash_mismatch")
    if not isinstance(reg["public_claim"],bool): errors.append("public_claim_not_bool")
    elif reg["public_claim"] is True and (active or not entries or warnings):
        errors.append("public_claim_not_allowed")
    derived={"total":len(entries),**counts,"active_escalations":sorted(active),
             "unacked_overdue":sorted(unacked),
             "true_number":"0/4","restorable":False,"flips_true_number":False,"price":None}
    return errors,warnings,derived
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"status":"no_escalation_register","true_number":"0/4","restorable":False,"flips_true_number":False,"price":None},ensure_ascii=False)); return 1
    try: reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc: print(json.dumps({"status":"unreadable","error":type(exc).__name__})); return 2
    errors,warnings,derived=check_register(reg)
    ok=not errors and not warnings and derived.get("total",0)>0
    print(json.dumps({"status":"ok" if ok else "not_ok","errors":errors,"warnings":warnings,**derived},ensure_ascii=False))
    return 0 if ok else 1
if __name__=="__main__": sys.exit(main())
