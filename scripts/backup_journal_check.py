#!/usr/bin/env python3
"""备份四证操作日志册校验（图纸行:备份，只本地只读，永不联网/删除/解密）。
分工：history 管历史叙述、audit 管审计结论、changelog 管变更说明；
本件专管操作日志链——每证每次操作有没有按时序登记、哈希链有没有断、
失败操作有没有被藏。日志对平 != 已备份 != 可恢复：
flips_true_number/restorable 恒 false，真数仍 0/4，price=null；
synthetic 永不计真，空册明报 no_journal_register。
口径：seq 从1严格递增不跳号；entry_id 唯一；proof_ref 只许
sync/decrypt/keep2/version，四证各须至少一条 succeeded，缺证派生
missing_proofs 点名；action 只许 create/verify/copy/rotate_check/restore_drill，
restore_drill 只许演练登记不许声称真恢复；result 只许
succeeded/failed/aborted，failed/aborted 须实文 note 且逐件警告点名，
succeeded 不许带 note 冒充；occurred_at 时序不倒退且不晚于 checked_at；
哈希链：首条 prev_hash 恒为64个0，其后 prev_hash 须等于上一条 entry_hash，
entry_hash 须等于本条内容规范JSON的sha256，断链/改口判错；
声明计数派生对平（bool 冒充 int 判错）；checked_at 超36小时明报
stale_journal_register；凭证字段递归拒绝只报字段名不回显；
public_claim 只许册非空、四证齐、无失败未处理且无陈旧。
退出码 0 对平四证齐无失败 / 1 无效·缺证·失败·陈旧·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-journal-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
ACTIONS = ("create", "verify", "copy", "rotate_check", "restore_drill")
RESULTS = ("succeeded", "failed", "aborted")
GENESIS = "0" * 64
REQUIRED_KEYS = {"journal_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","entries","declared_total","declared_succeeded","declared_failed","declared_aborted","public_claim","price"}
ENTRY_KEYS = {"seq","entry_id","proof_ref","action","result","occurred_at","note","prev_hash","entry_hash"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key")
_ID_RE = re.compile(r"^journal-\d{4}-\d{2}-\d{2}$")
_ENTRY_RE = re.compile(r"^je-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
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
def entry_hash(entry):
    body={k:entry.get(k) for k in sorted(ENTRY_KEYS-{"entry_hash"})}
    canon=json.dumps(body,ensure_ascii=False,sort_keys=True,separators=(",",":"))
    return hashlib.sha256(canon.encode("utf-8")).hexdigest()
def check_register(reg,now=None):
    errors,warnings=[],[]; now=now or datetime.now(CST)
    if not isinstance(reg,dict): return ["register_not_object"],warnings,{}
    creds=_credential_fields(reg)
    if creds: errors.append(f"credential_fields_rejected:{sorted(creds)}")
    extra=sorted(set(reg)-REQUIRED_KEYS); missing=sorted(REQUIRED_KEYS-set(reg))
    if extra: errors.append(f"extra_keys:{extra}")
    if missing: errors.append(f"missing_keys:{missing}"); return errors,warnings,{}
    if reg["journal_version"]!=VERSION: errors.append("journal_version_mismatch")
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
        if now-checked>timedelta(hours=36): warnings.append("stale_journal_register")
    entries=reg["entries"]
    if not isinstance(entries,list): errors.append("entries_not_list"); return errors,warnings,{}
    if not entries: warnings.append("no_journal_register")
    seen=set(); counts={"succeeded":0,"failed":0,"aborted":0}
    ok_proofs=set(); prev_hash=GENESIS; prev_time=None; attention=[]
    for i,e in enumerate(entries):
        if not isinstance(e,dict): errors.append(f"entry_not_object:{i}"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"entry_keys_invalid:{i}"); continue
        eid=e["entry_id"]
        if not isinstance(eid,str) or not _ENTRY_RE.match(eid): errors.append(f"entry_id_invalid:{i}"); continue
        if eid in seen: errors.append(f"entry_id_duplicate:{eid}")
        seen.add(eid)
        seq=e["seq"]
        if isinstance(seq,bool) or not isinstance(seq,int): errors.append(f"seq_not_int:{eid}")
        elif seq!=i+1: errors.append(f"seq_gap:{eid}:{seq}!={i+1}")
        if e["proof_ref"] not in PROOFS: errors.append(f"proof_ref_invalid:{eid}")
        if e["action"] not in ACTIONS: errors.append(f"action_invalid:{eid}")
        occurred=_parse_dt(e["occurred_at"])
        if occurred is None: errors.append(f"occurred_at_invalid:{eid}")
        else:
            if checked and occurred>checked: errors.append(f"occurred_after_checked:{eid}")
            if prev_time and occurred<prev_time: errors.append(f"occurred_out_of_order:{eid}")
            prev_time=occurred
        if e["prev_hash"]!=prev_hash: errors.append(f"chain_broken:{eid}")
        eh=e["entry_hash"]
        if not isinstance(eh,str) or not _HASH_RE.match(eh): errors.append(f"entry_hash_invalid:{eid}")
        elif eh!=entry_hash(e): errors.append(f"entry_hash_mismatch:{eid}")
        prev_hash=eh if isinstance(eh,str) else prev_hash
        result=e["result"]
        if result not in RESULTS: errors.append(f"result_invalid:{eid}"); continue
        counts[result]+=1
        if result=="succeeded":
            if e["note"] is not None: errors.append(f"succeeded_must_not_have_note:{eid}")
            if e["proof_ref"] in PROOFS: ok_proofs.add(e["proof_ref"])
        else:
            attention.append(eid)
            if not isinstance(e["note"],str) or len(e["note"].strip())<4:
                errors.append(f"note_required:{eid}")
    if attention: warnings.append(f"attention_entries:{attention}")
    missing_proofs=sorted(set(PROOFS)-ok_proofs)
    if entries and missing_proofs: warnings.append(f"missing_proofs:{missing_proofs}")
    for key,derived in (("declared_total",len(entries)),("declared_succeeded",counts["succeeded"]),
                        ("declared_failed",counts["failed"]),("declared_aborted",counts["aborted"])):
        v=reg[key]
        if isinstance(v,bool) or not isinstance(v,int): errors.append(f"{key}_not_int")
        elif v!=derived: errors.append(f"{key}_mismatch:{v}!={derived}")
    if not isinstance(reg["public_claim"],bool): errors.append("public_claim_not_bool")
    elif reg["public_claim"] is True and (missing_proofs or attention or not entries or warnings):
        errors.append("public_claim_not_allowed")
    derived={"total":len(entries),**counts,"attention_entries":attention,
             "missing_proofs":missing_proofs,"true_number":"0/4",
             "restorable":False,"flips_true_number":False,"price":None}
    return errors,warnings,derived
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"status":"no_journal_register","true_number":"0/4","restorable":False,"flips_true_number":False,"price":None},ensure_ascii=False)); return 1
    try: reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc: print(json.dumps({"status":"unreadable","error":type(exc).__name__})); return 2
    errors,warnings,derived=check_register(reg)
    ok=not errors and not warnings and derived.get("total",0)>0
    print(json.dumps({"status":"ok" if ok else "not_ok","errors":errors,"warnings":warnings,**derived},ensure_ascii=False))
    return 0 if ok else 1
if __name__=="__main__": sys.exit(main())
