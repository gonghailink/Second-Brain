#!/usr/bin/env python3
"""备份四证依赖册校验（图纸行:备份，只本地只读，永不联网/删除/解密）。
分工：backup_targets 管存到哪，backup_custody 管钥匙谁保管，backup_alerts 管告警；
本件专管每证靠什么外部依赖活着——存储/网络/工具/身份/调度，断了有没有后备。
依赖对平 != 已备份 != 可恢复：flips_true_number/restorable 恒 false，
真数仍 0/4，price=null；synthetic 永不计真，空册明报 no_dependencies_register。
口径：dependency_id 唯一；proof_ref 只许 sync/decrypt/keep2/version/general，
四证各须至少一条，缺证派生 missing_proofs 点名；kind 只许
storage/network/tool/identity/schedule；critical 依赖必须有实文 fallback，
无后备派生 critical_without_fallback 点名判错（单点不许藏）；
status 只许 available/degraded/unavailable/unknown：available 须
evidence_hash 64hex 全册唯一+checked_at 不晚于册 checked_at；
degraded/unavailable 须实文 note 说明症状且带证据，逐件警告点名；
unknown 不许带证据冒充查过，逐件警告；声明计数派生对平
（bool 冒充 int 判错）；checked_at 超 36 小时明报 stale_dependencies_register；
dependencies_hash 复算防改口；凭证字段递归拒绝只报字段名不回显；
public_claim 只许册非空、四证齐、全部 available、无单点且无陈旧。
退出码 0 对平四证齐全可用无单点 / 1 无效·缺证·降级·未知·单点·陈旧·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-dependencies-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
PROOF_REFS = PROOFS + ("general",)
KINDS = ("storage", "network", "tool", "identity", "schedule")
STATUSES = ("available", "degraded", "unavailable", "unknown")
REQUIRED_KEYS = {"dependencies_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","entries","declared_total","declared_available","declared_degraded","declared_unavailable","declared_unknown","declared_missing_proofs","declared_critical_without_fallback","public_claim","dependencies_hash","price"}
ENTRY_KEYS = {"dependency_id","proof_ref","dependency","kind","owner_seat","critical","fallback","status","note","checked_at","evidence_hash"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key")
_ID_RE = re.compile(r"^dependencies-\d{4}-\d{2}-\d{2}$")
_DEP_RE = re.compile(r"^dep-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
_HASH_RE = re.compile(r"^[0-9a-f]{64}$")
def _parse_dt(t):
    if not isinstance(t,str): return None
    try: dt=datetime.fromisoformat(t.replace("Z","+00:00"))
    except ValueError: return None
    return dt if dt.tzinfo is not None else None
def _text(v): return isinstance(v,str) and len(v.strip())>=4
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
def dependencies_hash(entries):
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
    if reg["dependencies_version"]!=VERSION: errors.append("dependencies_version_mismatch")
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
        if now-checked>timedelta(hours=36): warnings.append("stale_dependencies_register")
    entries=reg["entries"]
    if not isinstance(entries,list): errors.append("entries_not_list"); return errors,warnings,{}
    if not entries: warnings.append("no_dependencies_register")
    seen=set(); hashes=set(); counts={s:0 for s in STATUSES}
    covered=set(); degraded=[]; unavailable=[]; unknown=[]; no_fallback=[]
    for i,e in enumerate(entries):
        if not isinstance(e,dict): errors.append(f"entry_not_object:{i}"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"entry_keys_invalid:{i}"); continue
        did=e["dependency_id"]
        if not isinstance(did,str) or not _DEP_RE.match(did): errors.append(f"dependency_id_invalid:{i}"); continue
        if did in seen: errors.append(f"dependency_id_duplicate:{did}")
        seen.add(did)
        if e["proof_ref"] not in PROOF_REFS: errors.append(f"proof_ref_invalid:{did}")
        elif e["proof_ref"] in PROOFS: covered.add(e["proof_ref"])
        if not _text(e["dependency"]): errors.append(f"dependency_required:{did}")
        if e["kind"] not in KINDS: errors.append(f"kind_invalid:{did}")
        if e["owner_seat"] not in SEATS: errors.append(f"owner_seat_invalid:{did}")
        if not isinstance(e["critical"],bool): errors.append(f"critical_not_bool:{did}")
        elif e["critical"] and not _text(e["fallback"]):
            errors.append(f"critical_without_fallback:{did}"); no_fallback.append(did)
        elif not e["critical"] and e["fallback"] is not None and not _text(e["fallback"]):
            errors.append(f"fallback_invalid:{did}")
        if e["status"] not in STATUSES: errors.append(f"status_invalid:{did}"); continue
        counts[e["status"]]+=1
        if e["status"]=="degraded": degraded.append(did)
        if e["status"]=="unavailable": unavailable.append(did)
        if e["status"]=="unknown": unknown.append(did)
        if e["status"] in ("degraded","unavailable") and not _text(e["note"]):
            errors.append(f"note_required:{did}")
        if e["status"]=="available" and e["note"] is not None and not _text(e["note"]):
            errors.append(f"note_invalid:{did}")
        if e["status"]=="unknown":
            if e["evidence_hash"] is not None: errors.append(f"unknown_must_not_have_evidence:{did}")
            if e["checked_at"] is not None: errors.append(f"unknown_must_not_have_checked_at:{did}")
        else:
            h=e["evidence_hash"]
            if not isinstance(h,str) or not _HASH_RE.match(h): errors.append(f"evidence_hash_required:{did}")
            elif h in hashes: errors.append(f"evidence_hash_duplicate:{did}")
            else: hashes.add(h)
            at=_parse_dt(e["checked_at"])
            if at is None: errors.append(f"entry_checked_at_invalid:{did}")
            elif checked and at>checked: errors.append(f"entry_checked_after_register:{did}")
    missing_proofs=sorted(set(PROOFS)-covered) if entries else sorted(PROOFS)
    if entries and missing_proofs: warnings.append(f"missing_proofs:{missing_proofs}")
    if degraded: warnings.append(f"degraded_dependencies:{sorted(degraded)}")
    if unavailable: warnings.append(f"unavailable_dependencies:{sorted(unavailable)}")
    if unknown: warnings.append(f"unknown_dependencies:{sorted(unknown)}")
    for key,derived in (("declared_total",len(entries)),
                        ("declared_available",counts["available"]),
                        ("declared_degraded",counts["degraded"]),
                        ("declared_unavailable",counts["unavailable"]),
                        ("declared_unknown",counts["unknown"]),
                        ("declared_missing_proofs",len(missing_proofs) if entries else 4),
                        ("declared_critical_without_fallback",len(no_fallback))):
        v=reg[key]
        if isinstance(v,bool) or not isinstance(v,int): errors.append(f"{key}_not_int")
        elif v!=derived: errors.append(f"{key}_mismatch:{v}!={derived}")
    if reg["dependencies_hash"]!=dependencies_hash(entries): errors.append("dependencies_hash_mismatch")
    if not isinstance(reg["public_claim"],bool): errors.append("public_claim_not_bool")
    elif reg["public_claim"] is True and (missing_proofs or degraded or unavailable or unknown or no_fallback or not entries or warnings):
        errors.append("public_claim_not_allowed")
    derived={"total":len(entries),**counts,"missing_proofs":missing_proofs,
             "degraded_dependencies":sorted(degraded),"unavailable_dependencies":sorted(unavailable),
             "unknown_dependencies":sorted(unknown),"critical_without_fallback":sorted(no_fallback),
             "true_number":"0/4","restorable":False,"flips_true_number":False,"price":None}
    return errors,warnings,derived
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"status":"no_dependencies_register","true_number":"0/4","restorable":False,"flips_true_number":False,"price":None},ensure_ascii=False)); return 1
    try: reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc: print(json.dumps({"status":"unreadable","error":type(exc).__name__})); return 2
    errors,warnings,derived=check_register(reg)
    ok=not errors and not warnings and derived.get("total",0)>0
    print(json.dumps({"status":"ok" if ok else "not_ok","errors":errors,"warnings":warnings,**derived},ensure_ascii=False))
    return 0 if ok else 1
if __name__=="__main__": sys.exit(main())
