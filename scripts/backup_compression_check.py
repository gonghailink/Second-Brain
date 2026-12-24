#!/usr/bin/env python3
"""备份四证压缩册校验（图纸行:备份0/4，只本地只读，永不联网/删除/解密）。
分工：bandwidth 管传输带宽、integrity 管整包哈希、manifest 管包内清单；
本件专管每证备份包压缩登记——用什么算法、原大小/压后大小、压缩比
派生对不对得上、压了反而变大有没有点名。压缩对平 != 已备份 != 可恢复：
flips_true_number/restorable 恒 false，真数仍 0/4，price=null；
synthetic 永不计真，空册明报 no_compression_register。
口径：compression_id 唯一；proof_ref 只许 sync/decrypt/keep2/version，
四证各须至少一条 sealed 压缩登记，缺证派生 missing_proofs 点名；
algorithm 只许 none/zstd/gzip/xz/brotli，none 时压后须等于原大小；
original_bytes>0、compressed_bytes>0，declared_ratio 须等于
compressed/original 派生复算（容差 0.001），声明不许自己说了算；
压后大于原大小逐件进 expanded_ids 警告（不冒充压缩有效）；
status 只许 sealed/draft/invalid，draft/invalid 须实文 note 且逐件进
attention_ids、sealed 不许带 note 且不算覆盖的反面——只有 sealed 算覆盖；
package_hash 64hex 全册唯一防同一包重复登记；
checked_at 超 36 小时明报 stale_compression_register；
compression_hash 规范 JSON 复算防改口；凭证字段递归拒绝只报字段名不回显；
public_claim 只许册非空、四证齐、无警告、无错误。
退出码 0 对平四证齐 / 1 无效·缺证·警告·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-compression-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
ALGORITHMS = ("none", "zstd", "gzip", "xz", "brotli")
STATUSES = ("sealed", "draft", "invalid")
REQUIRED_KEYS = {"compression_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","entries","declared_total","declared_expanded","declared_missing_proofs","declared_attention","public_claim","compression_hash","price"}
ENTRY_KEYS = {"compression_id","proof_ref","algorithm","original_bytes","compressed_bytes","declared_ratio","package_hash","status","note","counts_toward_proof","deletion_executed"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key")
_ID_RE = re.compile(r"^compression-\d{4}-\d{2}-\d{2}$")
_CID_RE = re.compile(r"^cmp-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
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
    body={k:v for k,v in reg.items() if k!="compression_hash"}
    return hashlib.sha256(json.dumps(body,sort_keys=True,ensure_ascii=False,separators=(",",":")).encode()).hexdigest()
def validate(reg, now=None):
    now = now or datetime.now(CST)
    errors=[]; warnings=[]
    out={"valid":False,"errors":errors,"warnings":warnings,"true_number":"0/4","price":None,
         "flips_true_number":False,"restorable":False,"missing_proofs":[],"expanded_ids":[],"attention_ids":[]}
    if not isinstance(reg,dict):
        errors.append("register_not_object"); return out
    cred=_credential_fields(reg)
    if cred: errors.append("credential_fields:"+",".join(sorted(cred)))
    if set(reg)!=REQUIRED_KEYS:
        errors.append(f"keys_mismatch:missing={sorted(REQUIRED_KEYS-set(reg))},extra={sorted(set(reg)-REQUIRED_KEYS)}")
    if reg.get("compression_version")!=VERSION: errors.append("bad_version")
    if reg.get("kind")!=KIND: errors.append("bad_kind")
    if not _ID_RE.match(str(reg.get("register_id",""))): errors.append("bad_register_id")
    checked=_parse_dt(reg.get("checked_at"))
    if checked is None: errors.append("bad_checked_at")
    elif checked>now+timedelta(minutes=5): errors.append("checked_at_in_future")
    elif now-checked>timedelta(hours=36): warnings.append("stale_compression_register")
    for f in ("compiled_by","verified_by"):
        if reg.get(f) not in SEATS: errors.append(f"bad_{f}")
    if reg.get("compiled_by")==reg.get("verified_by"): errors.append("compiler_equals_verifier")
    if reg.get("synthetic") is not False: errors.append("synthetic_not_counted")
    if reg.get("price") is not None: errors.append("price_must_be_null")
    entries=reg.get("entries")
    if not isinstance(entries,list):
        errors.append("entries_not_list"); entries=[]
    if not entries: warnings.append("no_compression_register")
    seen_ids=set(); seen_hashes=set(); covered=set(); expanded=[]; attention=[]
    for i,e in enumerate(entries):
        tag=f"entry[{i}]"
        if not isinstance(e,dict): errors.append(f"{tag}_not_object"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"{tag}_keys_mismatch")
        cid=e.get("compression_id")
        if not _CID_RE.match(str(cid or "")): errors.append(f"{tag}_bad_compression_id")
        elif cid in seen_ids: errors.append(f"{tag}_duplicate_compression_id")
        else: seen_ids.add(cid)
        proof=e.get("proof_ref")
        if proof not in PROOFS: errors.append(f"{tag}_bad_proof_ref")
        algo=e.get("algorithm")
        if algo not in ALGORITHMS: errors.append(f"{tag}_bad_algorithm")
        orig=e.get("original_bytes"); comp=e.get("compressed_bytes")
        if not _is_int(orig) or orig<=0: errors.append(f"{tag}_bad_original_bytes")
        if not _is_int(comp) or comp<=0: errors.append(f"{tag}_bad_compressed_bytes")
        ratio=e.get("declared_ratio")
        if not _is_num(ratio) or ratio<=0: errors.append(f"{tag}_bad_declared_ratio")
        elif _is_int(orig) and orig>0 and _is_int(comp) and comp>0:
            if abs(ratio-comp/orig)>0.001: errors.append(f"{tag}_declared_ratio_mismatch")
        if algo=="none" and _is_int(orig) and _is_int(comp) and comp!=orig:
            errors.append(f"{tag}_none_algorithm_size_changed")
        ph=e.get("package_hash")
        if not _HASH_RE.match(str(ph or "")): errors.append(f"{tag}_bad_package_hash")
        elif ph in seen_hashes: errors.append(f"{tag}_duplicate_package_hash")
        else: seen_hashes.add(ph)
        status=e.get("status")
        if status not in STATUSES: errors.append(f"{tag}_bad_status")
        note=e.get("note")
        if status in ("draft","invalid"):
            attention.append(cid)
            if not isinstance(note,str) or not note.strip(): errors.append(f"{tag}_note_required")
        elif status=="sealed":
            if note is not None: errors.append(f"{tag}_sealed_must_not_have_note")
            if proof in PROOFS: covered.add(proof)
        if e.get("counts_toward_proof") is not False: errors.append(f"{tag}_counts_toward_proof_must_be_false")
        if e.get("deletion_executed") is not False: errors.append(f"{tag}_deletion_executed_must_be_false")
        if _is_int(orig) and _is_int(comp) and comp>orig: expanded.append(cid)
    missing=[p for p in PROOFS if p not in covered]
    out["missing_proofs"]=missing; out["expanded_ids"]=expanded; out["attention_ids"]=attention
    if missing: warnings.append("missing_proofs:"+",".join(missing))
    if expanded: warnings.append("expanded:"+",".join(str(x) for x in expanded))
    if attention: warnings.append("attention:"+",".join(str(x) for x in attention))
    if reg.get("declared_total")!=len(entries): errors.append("declared_total_mismatch")
    if reg.get("declared_expanded")!=len(expanded): errors.append("declared_expanded_mismatch")
    if reg.get("declared_missing_proofs")!=missing: errors.append("declared_missing_proofs_mismatch")
    if reg.get("declared_attention")!=len(attention): errors.append("declared_attention_mismatch")
    claim_ok = bool(entries) and not missing and not warnings and not errors
    if reg.get("public_claim") is True and not claim_ok: errors.append("public_claim_not_allowed")
    if reg.get("public_claim") not in (True,False): errors.append("bad_public_claim")
    if "compression_hash" in reg and reg.get("compression_hash")!=_hash(reg): errors.append("compression_hash_mismatch")
    out["valid"]=not errors and not warnings
    return out
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"valid":False,"warnings":["no_compression_register"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 1
    try:
        reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc:
        print(json.dumps({"valid":False,"errors":[f"unreadable:{type(exc).__name__}"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 2
    out=validate(reg); print(json.dumps(out,ensure_ascii=False)); return 0 if out["valid"] else 1
if __name__=="__main__": sys.exit(main())
