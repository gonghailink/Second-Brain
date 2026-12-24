#!/usr/bin/env python3
"""备份四证分片完整性册校验（图纸行:备份0/4，只本地只读，永不联网/删除/解密）。
分工：replication 管副本份数与区域、manifest 管包内清单、dedup 管去重节省；
本件专管每证备份包分片齐不齐——序号缺没缺、重没重、字节合计对不对版。
分片齐 != 已备份 != 可恢复：flips_true_number/restorable 恒 false，
真数仍 0/4，price=null；synthetic 永不计真，空册明报 no_shards_register。
口径：shard_id 唯一；proof_ref 只许 sync/decrypt/keep2/version，
四证各须至少一套 sealed 分片完整覆盖 0..shard_total-1，
缺证派生 missing_proofs 点名，半套包派生 incomplete_packages 点名；
同 package_hash 须同 proof_ref/同 shard_total/同 package_bytes，
同包同 shard_index 重复登记判错；完整套分片字节合计须等于 package_bytes；
recorded_at 带时区、不晚于 checked_at、sealed 超 7 天进 stale_ids；
status 只许 sealed/draft/invalid，draft/invalid 须实文 note 且进
attention_ids，只有 sealed 算覆盖、sealed 不许带 note；
checked_at 超 36 小时明报 stale_shards_register；
shards_hash 规范 JSON 复算防改口；凭证字段递归拒绝只报字段名不回显；
public_claim 只许册非空、四证齐、无警告、无错误。
退出码 0 对平四证齐 / 1 无效·缺证·警告·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-shards-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
STATUSES = ("sealed", "draft", "invalid")
REQUIRED_KEYS = {"shards_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","entries","declared_total","declared_missing_proofs","declared_incomplete_packages","declared_attention","declared_stale","public_claim","shards_hash","price"}
ENTRY_KEYS = {"shard_id","proof_ref","package_hash","shard_index","shard_total","shard_bytes","package_bytes","recorded_at","status","note","counts_toward_proof","deletion_executed"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key")
_ID_RE = re.compile(r"^shards-\d{4}-\d{2}-\d{2}$")
_SID_RE = re.compile(r"^shard-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
_HASH_RE = re.compile(r"^[0-9a-f]{64}$")
def _parse_dt(t):
    if not isinstance(t,str): return None
    try: dt=datetime.fromisoformat(t.replace("Z","+00:00"))
    except ValueError: return None
    return dt if dt.tzinfo is not None else None
def _is_int(v): return isinstance(v,int) and not isinstance(v,bool)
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
    body={k:v for k,v in reg.items() if k!="shards_hash"}
    return hashlib.sha256(json.dumps(body,sort_keys=True,ensure_ascii=False,separators=(",",":")).encode()).hexdigest()
def validate(reg, now=None):
    now = now or datetime.now(CST)
    errors=[]; warnings=[]
    out={"valid":False,"errors":errors,"warnings":warnings,"true_number":"0/4","price":None,
         "flips_true_number":False,"restorable":False,"missing_proofs":[],"incomplete_packages":[],"attention_ids":[],"stale_ids":[]}
    if not isinstance(reg,dict):
        errors.append("register_not_object"); return out
    cred=_credential_fields(reg)
    if cred: errors.append("credential_fields:"+",".join(sorted(cred)))
    if set(reg)!=REQUIRED_KEYS:
        errors.append(f"keys_mismatch:missing={sorted(REQUIRED_KEYS-set(reg))},extra={sorted(set(reg)-REQUIRED_KEYS)}")
    if reg.get("shards_version")!=VERSION: errors.append("bad_version")
    if reg.get("kind")!=KIND: errors.append("bad_kind")
    if not _ID_RE.match(str(reg.get("register_id",""))): errors.append("bad_register_id")
    checked=_parse_dt(reg.get("checked_at"))
    if checked is None: errors.append("bad_checked_at")
    elif checked>now+timedelta(minutes=5): errors.append("checked_at_in_future")
    elif now-checked>timedelta(hours=36): warnings.append("stale_shards_register")
    for f in ("compiled_by","verified_by"):
        if reg.get(f) not in SEATS: errors.append(f"bad_{f}")
    if reg.get("compiled_by")==reg.get("verified_by"): errors.append("compiler_equals_verifier")
    if reg.get("synthetic") is not False: errors.append("synthetic_not_counted")
    if reg.get("price") is not None: errors.append("price_must_be_null")
    entries=reg.get("entries")
    if not isinstance(entries,list):
        errors.append("entries_not_list"); entries=[]
    if not entries: warnings.append("no_shards_register")
    seen_ids=set(); attention=[]; stale=[]
    packages={}  # package_hash -> {proof,total,package_bytes,sealed:{index:bytes},seen_indices:set}
    for i,e in enumerate(entries):
        tag=f"entry[{i}]"
        if not isinstance(e,dict): errors.append(f"{tag}_not_object"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"{tag}_keys_mismatch")
        sid=e.get("shard_id")
        if not _SID_RE.match(str(sid or "")): errors.append(f"{tag}_bad_shard_id")
        elif sid in seen_ids: errors.append(f"{tag}_duplicate_shard_id")
        else: seen_ids.add(sid)
        proof=e.get("proof_ref")
        if proof not in PROOFS: errors.append(f"{tag}_bad_proof_ref")
        phash=e.get("package_hash")
        if not _HASH_RE.match(str(phash or "")): errors.append(f"{tag}_bad_package_hash")
        idx=e.get("shard_index"); total=e.get("shard_total")
        if not _is_int(total) or total<2 or total>1024: errors.append(f"{tag}_bad_shard_total")
        if not _is_int(idx) or idx<0 or (_is_int(total) and idx>=total): errors.append(f"{tag}_bad_shard_index")
        sbytes=e.get("shard_bytes"); pbytes=e.get("package_bytes")
        if not _is_int(sbytes) or sbytes<=0: errors.append(f"{tag}_bad_shard_bytes")
        if not _is_int(pbytes) or pbytes<=0: errors.append(f"{tag}_bad_package_bytes")
        if _is_int(sbytes) and _is_int(pbytes) and sbytes>pbytes: errors.append(f"{tag}_shard_bytes_exceeds_package")
        recorded=_parse_dt(e.get("recorded_at"))
        if recorded is None: errors.append(f"{tag}_bad_recorded_at")
        elif checked is not None and recorded>checked: errors.append(f"{tag}_recorded_after_checked")
        status=e.get("status")
        if status not in STATUSES: errors.append(f"{tag}_bad_status")
        note=e.get("note")
        if status in ("draft","invalid"):
            attention.append(sid)
            if not isinstance(note,str) or not note.strip(): errors.append(f"{tag}_note_required")
        elif status=="sealed":
            if note is not None: errors.append(f"{tag}_sealed_must_not_have_note")
            if recorded is not None and checked is not None and checked-recorded>timedelta(days=7): stale.append(sid)
        if e.get("counts_toward_proof") is not False: errors.append(f"{tag}_counts_toward_proof_must_be_false")
        if e.get("deletion_executed") is not False: errors.append(f"{tag}_deletion_executed_must_be_false")
        if _HASH_RE.match(str(phash or "")) and proof in PROOFS and _is_int(idx) and _is_int(total):
            pkg=packages.setdefault(phash,{"proof":proof,"total":total,"package_bytes":pbytes,"sealed":{},"seen_indices":set()})
            if pkg["proof"]!=proof: errors.append(f"{tag}_package_proof_mismatch")
            if pkg["total"]!=total: errors.append(f"{tag}_package_total_mismatch")
            if pkg["package_bytes"]!=pbytes: errors.append(f"{tag}_package_bytes_mismatch")
            if idx in pkg["seen_indices"]: errors.append(f"{tag}_duplicate_shard_index")
            else: pkg["seen_indices"].add(idx)
            if status=="sealed" and _is_int(sbytes):
                pkg["sealed"][idx]=sbytes
    covered=set(); incomplete=[]
    for phash,pkg in packages.items():
        want=set(range(pkg["total"])) if _is_int(pkg["total"]) else set()
        if want and set(pkg["sealed"])==want:
            if _is_int(pkg["package_bytes"]) and sum(pkg["sealed"].values())!=pkg["package_bytes"]:
                errors.append(f"package_{phash[:8]}_shard_bytes_sum_mismatch")
            else:
                covered.add(pkg["proof"])
        elif pkg["sealed"]:
            incomplete.append(f"{pkg['proof']}:{phash[:8]}:missing{len(want-set(pkg['sealed']))}")
    incomplete.sort()
    missing=[p for p in PROOFS if p not in covered]
    out["missing_proofs"]=missing; out["incomplete_packages"]=incomplete
    out["attention_ids"]=attention; out["stale_ids"]=stale
    if missing: warnings.append("missing_proofs:"+",".join(missing))
    if incomplete: warnings.append("incomplete_packages:"+",".join(incomplete))
    if attention: warnings.append("attention:"+",".join(str(x) for x in attention))
    if stale: warnings.append("stale:"+",".join(str(x) for x in stale))
    if reg.get("declared_total")!=len(entries): errors.append("declared_total_mismatch")
    if reg.get("declared_missing_proofs")!=missing: errors.append("declared_missing_proofs_mismatch")
    if reg.get("declared_incomplete_packages")!=len(incomplete): errors.append("declared_incomplete_packages_mismatch")
    if reg.get("declared_attention")!=len(attention): errors.append("declared_attention_mismatch")
    if reg.get("declared_stale")!=len(stale): errors.append("declared_stale_mismatch")
    claim_ok = bool(entries) and not missing and not warnings and not errors
    if reg.get("public_claim") is True and not claim_ok: errors.append("public_claim_not_allowed")
    if reg.get("public_claim") not in (True,False): errors.append("bad_public_claim")
    if "shards_hash" in reg and reg.get("shards_hash")!=_hash(reg): errors.append("shards_hash_mismatch")
    out["valid"]=not errors and not warnings
    return out
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"valid":False,"warnings":["no_shards_register"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 1
    try:
        reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc:
        print(json.dumps({"valid":False,"errors":[f"unreadable:{type(exc).__name__}"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 2
    out=validate(reg); print(json.dumps(out,ensure_ascii=False)); return 0 if out["valid"] else 1
if __name__=="__main__": sys.exit(main())
