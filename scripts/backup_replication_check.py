#!/usr/bin/env python3
"""备份四证副本册校验（图纸行:备份0/4，只本地只读，永不联网/删除/解密）。
分工：archive 管冷存索引、redundancy 管冗余声明、manifest 管包内清单；
本件专管每证副本实况——几份副本、落在几个不同区域、有没有冷存副本、
副本是不是太旧。副本对平 != 已备份 != 可恢复：
flips_true_number/restorable 恒 false，真数仍 0/4，price=null；
synthetic 永不计真，空册明报 no_replication_register。
口径：replica_id 唯一；proof_ref 只许 sync/decrypt/keep2/version；
四证各须至少 2 份 sealed 副本且区域互不相同、至少 1 份 cold/archive，
缺证/单区域/无冷存派生点名；同证同区域同 package_hash 重复登记判错；
package_hash 64hex；region_code 短码；storage_class 只许 hot/cold/archive；
status 只许 sealed/draft/invalid，draft/invalid 须实文 note 且进 attention、
不算覆盖，sealed 不许带 note；replicated_at 带时区不晚于 checked_at，
sealed 副本超 7 天逐件进 stale_replicas；声明计数派生对平；
checked_at 超 36 小时明报 stale_replication_register；
replication_hash 规范 JSON 复算防改口；凭证字段递归拒绝只报字段名不回显；
public_claim 只许册非空、四证齐、双区域、有冷存、无陈旧无警告。
退出码 0 对平 / 1 无效·缺证·警告·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-replication-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
CLASSES = ("hot", "cold", "archive")
REQUIRED_KEYS = {"replication_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","entries","declared_total","declared_sealed","declared_missing_proofs","declared_single_region_proofs","declared_no_cold_proofs","declared_stale","public_claim","replication_hash","price"}
ENTRY_KEYS = {"replica_id","proof_ref","region_code","storage_class","package_hash","replicated_at","status","note","counts_toward_proof","deletion_executed"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key")
_ID_RE = re.compile(r"^replication-\d{4}-\d{2}-\d{2}$")
_RID_RE = re.compile(r"^rep-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
_REGION_RE = re.compile(r"^[a-z]{2,4}-[a-z0-9]{1,12}$")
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
def _hash(reg):
    body={k:v for k,v in reg.items() if k!="replication_hash"}
    return hashlib.sha256(json.dumps(body,sort_keys=True,ensure_ascii=False,separators=(",",":")).encode()).hexdigest()
def validate(reg, now=None):
    now = now or datetime.now(CST)
    errors=[]; warnings=[]
    out={"valid":False,"errors":errors,"warnings":warnings,"true_number":"0/4","price":None,
         "flips_true_number":False,"restorable":False,"missing_proofs":[],"single_region_proofs":[],
         "no_cold_proofs":[],"stale_replicas":[],"attention_ids":[]}
    if not isinstance(reg,dict):
        errors.append("register_not_object"); return out
    cred=_credential_fields(reg)
    if cred: errors.append("credential_fields:"+",".join(sorted(cred)))
    if set(reg)!=REQUIRED_KEYS:
        errors.append(f"keys_mismatch:missing={sorted(REQUIRED_KEYS-set(reg))},extra={sorted(set(reg)-REQUIRED_KEYS)}")
    if reg.get("replication_version")!=VERSION: errors.append("bad_version")
    if reg.get("kind")!=KIND: errors.append("bad_kind")
    if not _ID_RE.match(str(reg.get("register_id",""))): errors.append("bad_register_id")
    checked=_parse_dt(reg.get("checked_at"))
    if checked is None: errors.append("bad_checked_at")
    elif checked>now+timedelta(minutes=5): errors.append("checked_at_in_future")
    elif now-checked>timedelta(hours=36): warnings.append("stale_replication_register")
    for f in ("compiled_by","verified_by"):
        if reg.get(f) not in SEATS: errors.append(f"bad_{f}")
    if reg.get("compiled_by")==reg.get("verified_by"): errors.append("compiler_equals_verifier")
    if reg.get("synthetic") is not False: errors.append("synthetic_not_counted")
    if reg.get("price") is not None: errors.append("price_must_be_null")
    entries=reg.get("entries")
    if not isinstance(entries,list):
        errors.append("entries_not_list"); entries=[]
    if not entries: warnings.append("no_replication_register")
    seen_ids=set(); seen_triples=set(); sealed={p:[] for p in PROOFS}; attention=[]; stale=[]; sealed_count=0
    for i,e in enumerate(entries):
        tag=f"entry[{i}]"
        if not isinstance(e,dict): errors.append(f"{tag}_not_object"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"{tag}_keys_mismatch")
        rid=e.get("replica_id")
        if not _RID_RE.match(str(rid or "")): errors.append(f"{tag}_bad_replica_id")
        elif rid in seen_ids: errors.append(f"{tag}_duplicate_replica_id")
        else: seen_ids.add(rid)
        proof=e.get("proof_ref")
        if proof not in PROOFS: errors.append(f"{tag}_bad_proof_ref"); continue
        region=e.get("region_code")
        if not _REGION_RE.match(str(region or "")): errors.append(f"{tag}_bad_region_code")
        if e.get("storage_class") not in CLASSES: errors.append(f"{tag}_bad_storage_class")
        if not _HASH_RE.match(str(e.get("package_hash") or "")): errors.append(f"{tag}_bad_package_hash")
        replicated=_parse_dt(e.get("replicated_at"))
        if replicated is None: errors.append(f"{tag}_bad_replicated_at")
        elif checked and replicated>checked: errors.append(f"{tag}_replicated_after_checked")
        status=e.get("status")
        if status not in ("sealed","draft","invalid"): errors.append(f"{tag}_bad_status")
        elif status=="sealed":
            if e.get("note") is not None: errors.append(f"{tag}_sealed_must_not_have_note")
        else:
            if not isinstance(e.get("note"),str) or not e["note"].strip(): errors.append(f"{tag}_attention_needs_note")
            attention.append(rid)
        if e.get("counts_toward_proof") is not False: errors.append(f"{tag}_counts_toward_proof_must_be_false")
        if e.get("deletion_executed") is not False: errors.append(f"{tag}_deletion_executed_must_be_false")
        triple=(proof,region,e.get("package_hash"))
        if triple in seen_triples: errors.append(f"{tag}_duplicate_replica")
        seen_triples.add(triple)
        if status=="sealed":
            sealed_count+=1
            sealed[proof].append(e)
            if checked and replicated and checked-replicated>timedelta(days=7): stale.append(rid)
    missing=[p for p in PROOFS if len(sealed[p])<2]
    single=[p for p in PROOFS if sealed[p] and len({e.get("region_code") for e in sealed[p]})<2]
    no_cold=[p for p in PROOFS if sealed[p] and not any(e.get("storage_class") in ("cold","archive") for e in sealed[p])]
    out["missing_proofs"]=missing; out["single_region_proofs"]=single
    out["no_cold_proofs"]=no_cold; out["stale_replicas"]=stale; out["attention_ids"]=attention
    if missing: warnings.append("missing_proofs:"+",".join(missing))
    if single: warnings.append("single_region_proofs:"+",".join(single))
    if no_cold: warnings.append("no_cold_proofs:"+",".join(no_cold))
    if stale: warnings.append("stale_replicas:"+",".join(str(s) for s in stale))
    if attention: warnings.append("attention_replicas:"+",".join(str(s) for s in attention))
    if reg.get("declared_total")!=len(entries): errors.append("declared_total_mismatch")
    if reg.get("declared_sealed")!=sealed_count: errors.append("declared_sealed_mismatch")
    if reg.get("declared_missing_proofs")!=missing: errors.append("declared_missing_proofs_mismatch")
    if reg.get("declared_single_region_proofs")!=single: errors.append("declared_single_region_proofs_mismatch")
    if reg.get("declared_no_cold_proofs")!=no_cold: errors.append("declared_no_cold_proofs_mismatch")
    if reg.get("declared_stale")!=len(stale): errors.append("declared_stale_mismatch")
    claim_ok = bool(entries) and not warnings and not errors
    if reg.get("public_claim") is True and not claim_ok: errors.append("public_claim_not_allowed")
    if reg.get("public_claim") not in (True,False): errors.append("bad_public_claim")
    if "replication_hash" in reg and reg.get("replication_hash")!=_hash(reg): errors.append("replication_hash_mismatch")
    out["valid"]=not errors and not warnings
    return out
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"valid":False,"warnings":["no_replication_register"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 1
    try:
        reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc:
        print(json.dumps({"valid":False,"errors":[f"unreadable:{type(exc).__name__}"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 2
    out=validate(reg); print(json.dumps(out,ensure_ascii=False)); return 0 if out["valid"] else 1
if __name__=="__main__": sys.exit(main())
