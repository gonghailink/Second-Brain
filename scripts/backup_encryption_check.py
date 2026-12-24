#!/usr/bin/env python3
"""备份四证加密册校验（图纸行:备份0/4，只本地只读，永不联网/删除/解密）。
分工：compression 管压缩、integrity 管整包哈希、custody 管保管；
本件专管每证备份包加密登记——用什么算法/KDF、密钥指纹（只登记指纹
哈希，永不登记密钥值）、nonce 有没有重用、密文开销派生对不对、
弱算法有没有混进来。加密对平 != 已备份 != 可恢复：
flips_true_number/restorable 恒 false，真数仍 0/4，price=null；
synthetic 永不计真，空册明报 no_encryption_register。
口径：encryption_id 唯一；proof_ref 只许 sync/decrypt/keep2/version，
四证各须至少一条 sealed 加密登记，缺证派生 missing_proofs 点名；
algorithm 只许 aes-256-gcm/chacha20-poly1305/xchacha20-poly1305/age，
none/des/3des/rc4 等弱/无加密一律判错不许登记冒充；
kdf 只许 argon2id/scrypt/pbkdf2-sha256/hkdf-sha256/none-recipient-key，
pbkdf2 迭代数须 >=100000（宿主下限写死防弱参数）；
key_fingerprint/nonce_hash/ciphertext_hash 均 64hex，nonce_hash 与
ciphertext_hash 全册唯一（nonce 重用逐件判错），指纹可重复（同钥多包）；
plaintext_bytes>0、ciphertext_bytes>=plaintext_bytes，
declared_overhead_bytes 须等于 ciphertext-plaintext 派生复算；
key_age_days 0..3650，>90 逐件进 rotation_due_ids 警告；
status 只许 sealed/draft/invalid，draft/invalid 须实文 note 且逐件进
attention_ids、只有 sealed 算覆盖；
checked_at 超 36 小时明报 stale_encryption_register；
encryption_hash 规范 JSON 复算防改口；凭证字段递归拒绝只报字段名不回显；
decryption_executed/counts_toward_proof/deletion_executed 恒 false；
public_claim 只许册非空、四证齐、无警告、无错误。
退出码 0 对平四证齐 / 1 无效·缺证·警告·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-encryption-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
ALGORITHMS = ("aes-256-gcm", "chacha20-poly1305", "xchacha20-poly1305", "age")
WEAK = ("none", "des", "3des", "rc4", "aes-128-ecb", "aes-256-ecb", "xor")
KDFS = ("argon2id", "scrypt", "pbkdf2-sha256", "hkdf-sha256", "none-recipient-key")
STATUSES = ("sealed", "draft", "invalid")
REQUIRED_KEYS = {"encryption_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","entries","declared_total","declared_missing_proofs","declared_attention","declared_rotation_due","public_claim","encryption_hash","price"}
ENTRY_KEYS = {"encryption_id","proof_ref","algorithm","kdf","kdf_iterations","key_fingerprint","key_age_days","nonce_hash","ciphertext_hash","plaintext_bytes","ciphertext_bytes","declared_overhead_bytes","status","note","counts_toward_proof","deletion_executed","decryption_executed"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key","key_value","seed_phrase")
_ID_RE = re.compile(r"^encryption-\d{4}-\d{2}-\d{2}$")
_EID_RE = re.compile(r"^enc-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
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
    body={k:v for k,v in reg.items() if k!="encryption_hash"}
    return hashlib.sha256(json.dumps(body,sort_keys=True,ensure_ascii=False,separators=(",",":")).encode()).hexdigest()
def validate(reg, now=None):
    now = now or datetime.now(CST)
    errors=[]; warnings=[]
    out={"valid":False,"errors":errors,"warnings":warnings,"true_number":"0/4","price":None,
         "flips_true_number":False,"restorable":False,"missing_proofs":[],"attention_ids":[],"rotation_due_ids":[]}
    if not isinstance(reg,dict):
        errors.append("register_not_object"); return out
    cred=_credential_fields(reg)
    if cred: errors.append("credential_fields:"+",".join(sorted(cred)))
    if set(reg)!=REQUIRED_KEYS:
        errors.append(f"keys_mismatch:missing={sorted(REQUIRED_KEYS-set(reg))},extra={sorted(set(reg)-REQUIRED_KEYS)}")
    if reg.get("encryption_version")!=VERSION: errors.append("bad_version")
    if reg.get("kind")!=KIND: errors.append("bad_kind")
    if not _ID_RE.match(str(reg.get("register_id",""))): errors.append("bad_register_id")
    checked=_parse_dt(reg.get("checked_at"))
    if checked is None: errors.append("bad_checked_at")
    elif checked>now+timedelta(minutes=5): errors.append("checked_at_in_future")
    elif now-checked>timedelta(hours=36): warnings.append("stale_encryption_register")
    for f in ("compiled_by","verified_by"):
        if reg.get(f) not in SEATS: errors.append(f"bad_{f}")
    if reg.get("compiled_by")==reg.get("verified_by"): errors.append("compiler_equals_verifier")
    if reg.get("synthetic") is not False: errors.append("synthetic_not_counted")
    if reg.get("price") is not None: errors.append("price_must_be_null")
    entries=reg.get("entries")
    if not isinstance(entries,list):
        errors.append("entries_not_list"); entries=[]
    if not entries: warnings.append("no_encryption_register")
    seen_ids=set(); seen_nonces=set(); seen_cipher=set(); covered=set(); attention=[]; rotation=[]
    for i,e in enumerate(entries):
        tag=f"entry[{i}]"
        if not isinstance(e,dict): errors.append(f"{tag}_not_object"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"{tag}_keys_mismatch")
        eid=e.get("encryption_id")
        if not _EID_RE.match(str(eid or "")): errors.append(f"{tag}_bad_encryption_id")
        elif eid in seen_ids: errors.append(f"{tag}_duplicate_encryption_id")
        else: seen_ids.add(eid)
        proof=e.get("proof_ref")
        if proof not in PROOFS: errors.append(f"{tag}_bad_proof_ref")
        algo=e.get("algorithm")
        if algo in WEAK: errors.append(f"{tag}_weak_or_no_encryption")
        elif algo not in ALGORITHMS: errors.append(f"{tag}_bad_algorithm")
        kdf=e.get("kdf")
        if kdf not in KDFS: errors.append(f"{tag}_bad_kdf")
        iters=e.get("kdf_iterations")
        if kdf=="pbkdf2-sha256":
            if not _is_int(iters) or iters<100000: errors.append(f"{tag}_pbkdf2_iterations_too_low")
        elif iters is not None and not (_is_int(iters) and iters>0):
            errors.append(f"{tag}_bad_kdf_iterations")
        if not _HASH_RE.match(str(e.get("key_fingerprint") or "")): errors.append(f"{tag}_bad_key_fingerprint")
        age=e.get("key_age_days")
        if not _is_int(age) or age<0 or age>3650: errors.append(f"{tag}_bad_key_age_days")
        elif age>90: rotation.append(eid)
        nh=e.get("nonce_hash")
        if not _HASH_RE.match(str(nh or "")): errors.append(f"{tag}_bad_nonce_hash")
        elif nh in seen_nonces: errors.append(f"{tag}_nonce_reuse")
        else: seen_nonces.add(nh)
        ch=e.get("ciphertext_hash")
        if not _HASH_RE.match(str(ch or "")): errors.append(f"{tag}_bad_ciphertext_hash")
        elif ch in seen_cipher: errors.append(f"{tag}_duplicate_ciphertext_hash")
        else: seen_cipher.add(ch)
        plain=e.get("plaintext_bytes"); cipher=e.get("ciphertext_bytes")
        if not _is_int(plain) or plain<=0: errors.append(f"{tag}_bad_plaintext_bytes")
        if not _is_int(cipher) or cipher<=0: errors.append(f"{tag}_bad_ciphertext_bytes")
        if _is_int(plain) and _is_int(cipher) and cipher<plain: errors.append(f"{tag}_ciphertext_smaller_than_plaintext")
        overhead=e.get("declared_overhead_bytes")
        if not _is_int(overhead) or overhead<0: errors.append(f"{tag}_bad_declared_overhead_bytes")
        elif _is_int(plain) and _is_int(cipher) and overhead!=cipher-plain:
            errors.append(f"{tag}_declared_overhead_mismatch")
        status=e.get("status")
        if status not in STATUSES: errors.append(f"{tag}_bad_status")
        note=e.get("note")
        if status in ("draft","invalid"):
            attention.append(eid)
            if not isinstance(note,str) or not note.strip(): errors.append(f"{tag}_note_required")
        elif status=="sealed":
            if note is not None: errors.append(f"{tag}_sealed_must_not_have_note")
            if proof in PROOFS and algo in ALGORITHMS: covered.add(proof)
        for f in ("counts_toward_proof","deletion_executed","decryption_executed"):
            if e.get(f) is not False: errors.append(f"{tag}_{f}_must_be_false")
    missing=[p for p in PROOFS if p not in covered]
    out["missing_proofs"]=missing; out["attention_ids"]=attention; out["rotation_due_ids"]=rotation
    if missing: warnings.append("missing_proofs:"+",".join(missing))
    if attention: warnings.append("attention:"+",".join(str(x) for x in attention))
    if rotation: warnings.append("rotation_due:"+",".join(str(x) for x in rotation))
    if reg.get("declared_total")!=len(entries): errors.append("declared_total_mismatch")
    if reg.get("declared_missing_proofs")!=missing: errors.append("declared_missing_proofs_mismatch")
    if reg.get("declared_attention")!=len(attention): errors.append("declared_attention_mismatch")
    if reg.get("declared_rotation_due")!=len(rotation): errors.append("declared_rotation_due_mismatch")
    claim_ok = bool(entries) and not missing and not warnings and not errors
    if reg.get("public_claim") is True and not claim_ok: errors.append("public_claim_not_allowed")
    if reg.get("public_claim") not in (True,False): errors.append("bad_public_claim")
    if "encryption_hash" in reg and reg.get("encryption_hash")!=_hash(reg): errors.append("encryption_hash_mismatch")
    out["valid"]=not errors and not warnings
    return out
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"valid":False,"warnings":["no_encryption_register"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 1
    try:
        reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc:
        print(json.dumps({"valid":False,"errors":[f"unreadable:{type(exc).__name__}"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 2
    out=validate(reg); print(json.dumps(out,ensure_ascii=False)); return 0 if out["valid"] else 1
if __name__=="__main__": sys.exit(main())
