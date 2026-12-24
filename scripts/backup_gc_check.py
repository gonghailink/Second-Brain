#!/usr/bin/env python3
"""备份四证垃圾回收(GC)安全册校验（图纸行:备份0/4，只本地只读，永不联网/删除/解密）。
分工：retention 管保留多久、compaction 管压实、tombstone 管删除标记登记；
本件专管过期候选对象的回收安全——候选里仍被引用/法律保留的有没有被
算进可回收、宽限期未到就回收、候选占比异常飙高（误删前兆）还冒充
可安全回收、旧测量冒充当前候选状况。本件只判定登记，永不执行删除。
GC 齐 != 已备份 != 可恢复：flips_true_number/restorable 恒 false，
真数仍 0/4，price=null；synthetic 永不计真，空册明报 no_gc_register。
口径：gc_id 唯一；proof_ref 只许 sync/decrypt/keep2/version，
四证各须至少一条 sealed 且回收安全达标才算覆盖，缺证派生 missing_proofs；
package_hash/gc_receipt_hash 64hex 各自全册唯一且不得相同；
total/candidate/referenced/legal_hold_objects 非负整数、total 为正、
candidate<=total、referenced+legal_hold<=candidate（被保护的不能藏）；
declared_reclaimable_objects 须等于 candidate-referenced-legal_hold，
declared_candidate_pct 须等于 candidate*100/total（容差 0.1）；
candidate_bytes/protected_bytes 非负整数、protected<=candidate_bytes，
declared_reclaimable_bytes 须等于 candidate_bytes-protected_bytes；
oldest_candidate_age_days 非负整数；
measured_at 带时区不晚于 checked_at，declared_age_hours 派生整小时；
sealed 覆盖须 reclaimable_objects>0 且 reclaimable_bytes>0
且 oldest_candidate_age_days>=宿主 min_grace_days（1-365，宽限未到不回收）
且 candidate_pct<=宿主 max_candidate_pct（0-100，占比飙高防误删）
且年龄<=宿主 max_age_hours（1-720），恰等于界限算覆盖，
否则逐件进 unready_ids 警告且不算覆盖；
status 只许 sealed/draft/invalid，draft/invalid 须实文 note 进 attention_ids；
counts_toward_proof/deletion_executed 恒 false；
checked_at 超 36 小时明报 stale_gc_register；
gc_hash 规范 JSON 复算；凭证字段递归拒绝只报字段名；
public_claim 只许册非空、四证齐、无警告、无错误。
退出码 0 对平四证齐 / 1 无效·缺证·警告·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-gc-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
STATUSES = ("sealed", "draft", "invalid")
REQUIRED_KEYS = {"gc_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","min_grace_days","max_candidate_pct","max_age_hours","entries","declared_total","declared_missing_proofs","declared_attention","declared_unready","public_claim","gc_hash","price"}
ENTRY_KEYS = {"gc_id","proof_ref","package_hash","gc_receipt_hash","total_objects","candidate_objects","referenced_objects","legal_hold_objects","declared_reclaimable_objects","declared_candidate_pct","candidate_bytes","protected_bytes","declared_reclaimable_bytes","oldest_candidate_age_days","measured_at","declared_age_hours","status","note","counts_toward_proof","deletion_executed"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key","gc_key","receipt_key")
_ID_RE = re.compile(r"^gc-\d{4}-\d{2}-\d{2}$")
_EID_RE = re.compile(r"^gc-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
_HASH_RE = re.compile(r"^[0-9a-f]{64}$")
def _parse_dt(t):
    if not isinstance(t,str): return None
    try: dt=datetime.fromisoformat(t.replace("Z","+00:00"))
    except ValueError: return None
    return dt if dt.tzinfo is not None else None
def _is_int(v): return isinstance(v,int) and not isinstance(v,bool)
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
    body={k:v for k,v in reg.items() if k!="gc_hash"}
    return hashlib.sha256(json.dumps(body,sort_keys=True,ensure_ascii=False,separators=(",",":")).encode()).hexdigest()
def validate(reg, now=None):
    now = now or datetime.now(CST)
    errors=[]; warnings=[]
    out={"valid":False,"errors":errors,"warnings":warnings,"true_number":"0/4","price":None,
         "flips_true_number":False,"restorable":False,"missing_proofs":[],"attention_ids":[],"unready_ids":[]}
    if not isinstance(reg,dict):
        errors.append("register_not_object"); return out
    cred=_credential_fields(reg)
    if cred: errors.append("credential_fields:"+",".join(sorted(cred)))
    if set(reg)!=REQUIRED_KEYS:
        errors.append(f"keys_mismatch:missing={sorted(REQUIRED_KEYS-set(reg))},extra={sorted(set(reg)-REQUIRED_KEYS)}")
    if reg.get("gc_version")!=VERSION: errors.append("bad_version")
    if reg.get("kind")!=KIND: errors.append("bad_kind")
    if not _ID_RE.match(str(reg.get("register_id",""))): errors.append("bad_register_id")
    checked=_parse_dt(reg.get("checked_at"))
    if checked is None: errors.append("bad_checked_at")
    elif checked>now+timedelta(minutes=5): errors.append("checked_at_in_future")
    elif now-checked>timedelta(hours=36): warnings.append("stale_gc_register")
    for f in ("compiled_by","verified_by"):
        if reg.get(f) not in SEATS: errors.append(f"bad_{f}")
    if reg.get("compiled_by")==reg.get("verified_by"): errors.append("compiler_equals_verifier")
    if reg.get("synthetic") is not False: errors.append("synthetic_not_counted")
    if reg.get("price") is not None: errors.append("price_must_be_null")
    grace=reg.get("min_grace_days")
    if not _is_int(grace) or not 1<=grace<=365:
        errors.append("bad_min_grace_days"); grace=None
    max_cand=reg.get("max_candidate_pct")
    if not _is_num(max_cand) or not 0<=max_cand<=100:
        errors.append("bad_max_candidate_pct"); max_cand=None
    max_age=reg.get("max_age_hours")
    if not _is_int(max_age) or not 1<=max_age<=720:
        errors.append("bad_max_age_hours"); max_age=None
    entries=reg.get("entries")
    if not isinstance(entries,list):
        errors.append("entries_not_list"); entries=[]
    if not entries: warnings.append("no_gc_register")
    seen_ids=set(); seen_pkg=set(); seen_rep=set()
    attention=[]; unready=[]; covered=set()
    for i,e in enumerate(entries):
        tag=f"entry[{i}]"
        if not isinstance(e,dict): errors.append(f"{tag}_not_object"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"{tag}_keys_mismatch")
        eid=e.get("gc_id")
        if not _EID_RE.match(str(eid or "")): errors.append(f"{tag}_bad_gc_id")
        elif eid in seen_ids: errors.append(f"{tag}_duplicate_gc_id")
        else: seen_ids.add(eid)
        proof=e.get("proof_ref")
        if proof not in PROOFS: errors.append(f"{tag}_bad_proof_ref")
        ph=e.get("package_hash")
        if not _HASH_RE.match(str(ph or "")): errors.append(f"{tag}_bad_package_hash")
        elif ph in seen_pkg: errors.append(f"{tag}_duplicate_package_hash")
        else: seen_pkg.add(ph)
        rh=e.get("gc_receipt_hash")
        if not _HASH_RE.match(str(rh or "")): errors.append(f"{tag}_bad_gc_receipt_hash")
        elif rh in seen_rep: errors.append(f"{tag}_duplicate_gc_receipt_hash")
        else: seen_rep.add(rh)
        if ph is not None and ph==rh: errors.append(f"{tag}_receipt_equals_package")
        nums={}
        for f in ("total_objects","candidate_objects","referenced_objects","legal_hold_objects","candidate_bytes","protected_bytes"):
            v=e.get(f)
            if not _is_int(v) or v<0: errors.append(f"{tag}_bad_{f}"); v=None
            nums[f]=v
        reclaimable=None; cand_pct=None; reclaimable_bytes=None
        if all(nums[f] is not None for f in ("total_objects","candidate_objects","referenced_objects","legal_hold_objects")):
            if nums["total_objects"]<=0:
                errors.append(f"{tag}_total_objects_not_positive")
            elif nums["candidate_objects"]>nums["total_objects"]:
                errors.append(f"{tag}_candidate_exceeds_total")
            elif nums["referenced_objects"]+nums["legal_hold_objects"]>nums["candidate_objects"]:
                errors.append(f"{tag}_protected_exceeds_candidate")
            else:
                reclaimable=nums["candidate_objects"]-nums["referenced_objects"]-nums["legal_hold_objects"]
                if e.get("declared_reclaimable_objects")!=reclaimable:
                    errors.append(f"{tag}_declared_reclaimable_objects_mismatch")
                cand_pct=nums["candidate_objects"]*100/nums["total_objects"]
                dcp=e.get("declared_candidate_pct")
                if not _is_num(dcp) or abs(dcp-cand_pct)>0.1:
                    errors.append(f"{tag}_declared_candidate_pct_mismatch")
        if nums["candidate_bytes"] is not None and nums["protected_bytes"] is not None:
            if nums["protected_bytes"]>nums["candidate_bytes"]:
                errors.append(f"{tag}_protected_bytes_exceed_candidate")
            else:
                reclaimable_bytes=nums["candidate_bytes"]-nums["protected_bytes"]
                if e.get("declared_reclaimable_bytes")!=reclaimable_bytes:
                    errors.append(f"{tag}_declared_reclaimable_bytes_mismatch")
        oldest=e.get("oldest_candidate_age_days")
        if not _is_int(oldest) or oldest<0: errors.append(f"{tag}_bad_oldest_candidate_age_days"); oldest=None
        measured=_parse_dt(e.get("measured_at")); age=None
        if measured is None: errors.append(f"{tag}_bad_measured_at")
        elif checked is not None:
            if measured>checked: errors.append(f"{tag}_measured_after_checked")
            else:
                age=int((checked-measured).total_seconds())//3600
                if e.get("declared_age_hours")!=age:
                    errors.append(f"{tag}_declared_age_hours_mismatch")
        status=e.get("status")
        if status not in STATUSES: errors.append(f"{tag}_bad_status")
        note=e.get("note")
        if status in ("draft","invalid"):
            attention.append(eid)
            if not isinstance(note,str) or not note.strip(): errors.append(f"{tag}_note_required")
        elif status=="sealed":
            if note is not None: errors.append(f"{tag}_sealed_must_not_have_note")
            ready=(reclaimable is not None and reclaimable>0
                   and reclaimable_bytes is not None and reclaimable_bytes>0
                   and oldest is not None and grace is not None and oldest>=grace
                   and cand_pct is not None and max_cand is not None and cand_pct<=max_cand
                   and age is not None and max_age is not None and age<=max_age)
            if not ready: unready.append(eid)
            elif proof in PROOFS: covered.add(proof)
        if e.get("counts_toward_proof") is not False: errors.append(f"{tag}_counts_toward_proof_must_be_false")
        if e.get("deletion_executed") is not False: errors.append(f"{tag}_deletion_executed_must_be_false")
    missing=[p for p in PROOFS if p not in covered]
    out["missing_proofs"]=missing; out["attention_ids"]=attention; out["unready_ids"]=unready
    if missing: warnings.append("missing_proofs:"+",".join(missing))
    if attention: warnings.append("attention:"+",".join(str(x) for x in attention))
    if unready: warnings.append("unready:"+",".join(str(x) for x in unready))
    if reg.get("declared_total")!=len(entries): errors.append("declared_total_mismatch")
    if reg.get("declared_missing_proofs")!=missing: errors.append("declared_missing_proofs_mismatch")
    if reg.get("declared_attention")!=len(attention): errors.append("declared_attention_mismatch")
    if reg.get("declared_unready")!=len(unready): errors.append("declared_unready_mismatch")
    claim_ok=bool(entries) and not missing and not warnings and not errors
    if reg.get("public_claim") is True and not claim_ok: errors.append("public_claim_not_allowed")
    if reg.get("public_claim") not in (True,False): errors.append("bad_public_claim")
    if "gc_hash" in reg and reg.get("gc_hash")!=_hash(reg): errors.append("gc_hash_mismatch")
    out["valid"]=not errors and not warnings
    return out
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"valid":False,"warnings":["no_gc_register"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 1
    try:
        reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc:
        print(json.dumps({"valid":False,"errors":[f"unreadable:{type(exc).__name__}"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 2
    out=validate(reg); print(json.dumps(out,ensure_ascii=False)); return 0 if out["valid"] else 1
if __name__=="__main__": sys.exit(main())
