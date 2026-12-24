#!/usr/bin/env python3
"""备份四证增量链连续性册校验（图纸行:备份0/4，只本地只读，永不联网/删除/解密）。
分工：lineage 管血缘来源、journal 管日志、anchors 管外部锚定；
本件专管四证备份包的增量链有没有断——序号缺口、prev 指针串错、
链头冒充，防中间一环丢了还称链完整、拿断链包冒充可恢复序列。
链齐 != 已备份 != 可恢复：flips_true_number/restorable 恒 false，
真数仍 0/4，price=null；synthetic 永不计真，空册明报 no_chain_register。
口径：chain_id 唯一；proof_ref 只许 sync/decrypt/keep2/version，
四证各须至少一条 sealed 且该证 sealed 链无断点才算覆盖，
缺证派生 missing_proofs 点名；package_hash 64hex 全册唯一；
sequence 正整数（bool 冒充判错），同证 sealed 序号不许重复、
须从 1 起连续无缺口；seq=1 的 prev_package_hash 须为 null（链头），
seq>1 的 prev 须等于同证 seq-1 sealed 条目的 package_hash，
对不上逐件进 broken_ids 警告且该证不算覆盖；prev 不许等于自身哈希；
sealed_at 带时区、不晚于 checked_at、同证 sealed 时刻随序号不倒退；
status 只许 sealed/draft/invalid，draft/invalid 须实文 note 且进
attention_ids、不算覆盖不入链，sealed 不许带 note；
checked_at 超 36 小时明报 stale_chain_register；
chain_hash 规范 JSON 复算防改口；凭证字段递归拒绝只报字段名不回显；
public_claim 只许册非空、四证齐、无警告、无错误。
退出码 0 对平四证齐 / 1 无效·缺证·警告·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-chain-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
STATUSES = ("sealed", "draft", "invalid")
REQUIRED_KEYS = {"chain_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","entries","declared_total","declared_missing_proofs","declared_attention","declared_broken","public_claim","chain_hash","price"}
ENTRY_KEYS = {"chain_id","proof_ref","package_hash","prev_package_hash","sequence","sealed_at","status","note","counts_toward_proof","deletion_executed"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key")
_ID_RE = re.compile(r"^chain-\d{4}-\d{2}-\d{2}$")
_CID_RE = re.compile(r"^chn-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
_HASH_RE = re.compile(r"^[0-9a-f]{64}$")
def _parse_dt(t):
    if not isinstance(t,str): return None
    try: dt=datetime.fromisoformat(t.replace("Z","+00:00"))
    except ValueError: return None
    return dt if dt.tzinfo is not None else None
def _is_pos_int(v): return isinstance(v,int) and not isinstance(v,bool) and v>0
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
    body={k:v for k,v in reg.items() if k!="chain_hash"}
    return hashlib.sha256(json.dumps(body,sort_keys=True,ensure_ascii=False,separators=(",",":")).encode()).hexdigest()
def validate(reg, now=None):
    now = now or datetime.now(CST)
    errors=[]; warnings=[]
    out={"valid":False,"errors":errors,"warnings":warnings,"true_number":"0/4","price":None,
         "flips_true_number":False,"restorable":False,"missing_proofs":[],"attention_ids":[],"broken_ids":[]}
    if not isinstance(reg,dict):
        errors.append("register_not_object"); return out
    cred=_credential_fields(reg)
    if cred: errors.append("credential_fields:"+",".join(sorted(cred)))
    if set(reg)!=REQUIRED_KEYS:
        errors.append(f"keys_mismatch:missing={sorted(REQUIRED_KEYS-set(reg))},extra={sorted(set(reg)-REQUIRED_KEYS)}")
    if reg.get("chain_version")!=VERSION: errors.append("bad_version")
    if reg.get("kind")!=KIND: errors.append("bad_kind")
    if not _ID_RE.match(str(reg.get("register_id",""))): errors.append("bad_register_id")
    checked=_parse_dt(reg.get("checked_at"))
    if checked is None: errors.append("bad_checked_at")
    elif checked>now+timedelta(minutes=5): errors.append("checked_at_in_future")
    elif now-checked>timedelta(hours=36): warnings.append("stale_chain_register")
    for f in ("compiled_by","verified_by"):
        if reg.get(f) not in SEATS: errors.append(f"bad_{f}")
    if reg.get("compiled_by")==reg.get("verified_by"): errors.append("compiler_equals_verifier")
    if reg.get("synthetic") is not False: errors.append("synthetic_not_counted")
    if reg.get("price") is not None: errors.append("price_must_be_null")
    entries=reg.get("entries")
    if not isinstance(entries,list):
        errors.append("entries_not_list"); entries=[]
    if not entries: warnings.append("no_chain_register")
    seen_ids=set(); seen_hashes=set(); attention=[]; sealed_by_proof={p:{} for p in PROOFS}
    for i,e in enumerate(entries):
        tag=f"entry[{i}]"
        if not isinstance(e,dict): errors.append(f"{tag}_not_object"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"{tag}_keys_mismatch")
        cid=e.get("chain_id")
        if not _CID_RE.match(str(cid or "")): errors.append(f"{tag}_bad_chain_id")
        elif cid in seen_ids: errors.append(f"{tag}_duplicate_chain_id")
        else: seen_ids.add(cid)
        proof=e.get("proof_ref")
        if proof not in PROOFS: errors.append(f"{tag}_bad_proof_ref")
        ph=e.get("package_hash")
        if not _HASH_RE.match(str(ph or "")): errors.append(f"{tag}_bad_package_hash")
        elif ph in seen_hashes: errors.append(f"{tag}_duplicate_package_hash")
        else: seen_hashes.add(ph)
        prev=e.get("prev_package_hash")
        if prev is not None and not _HASH_RE.match(str(prev)): errors.append(f"{tag}_bad_prev_package_hash")
        if prev is not None and prev==ph: errors.append(f"{tag}_prev_equals_self")
        seq=e.get("sequence")
        if not _is_pos_int(seq): errors.append(f"{tag}_bad_sequence")
        sealed=_parse_dt(e.get("sealed_at"))
        if sealed is None: errors.append(f"{tag}_bad_sealed_at")
        elif checked is not None and sealed>checked: errors.append(f"{tag}_sealed_after_checked")
        status=e.get("status")
        if status not in STATUSES: errors.append(f"{tag}_bad_status")
        note=e.get("note")
        if status in ("draft","invalid"):
            attention.append(cid)
            if not isinstance(note,str) or not note.strip(): errors.append(f"{tag}_note_required")
        elif status=="sealed":
            if note is not None: errors.append(f"{tag}_sealed_must_not_have_note")
            if proof in PROOFS and _is_pos_int(seq):
                if seq in sealed_by_proof[proof]: errors.append(f"{tag}_duplicate_sequence")
                else: sealed_by_proof[proof][seq]=e
        if e.get("counts_toward_proof") is not False: errors.append(f"{tag}_counts_toward_proof_must_be_false")
        if e.get("deletion_executed") is not False: errors.append(f"{tag}_deletion_executed_must_be_false")
    broken=[]; covered=set()
    for proof in PROOFS:
        chain=sealed_by_proof[proof]
        if not chain: continue
        proof_broken=False; prev_time=None
        for seq in range(1,max(chain)+1):
            e=chain.get(seq)
            if e is None:
                proof_broken=True; warnings.append(f"chain_gap:{proof}:{seq}"); continue
            if seq==1:
                if e.get("prev_package_hash") is not None:
                    broken.append(e.get("chain_id")); proof_broken=True
            else:
                prev_entry=chain.get(seq-1)
                if prev_entry is None or e.get("prev_package_hash")!=prev_entry.get("package_hash"):
                    broken.append(e.get("chain_id")); proof_broken=True
            t=_parse_dt(e.get("sealed_at"))
            if t is not None and prev_time is not None and t<prev_time:
                errors.append(f"chain_time_regresses:{proof}:{seq}")
            if t is not None: prev_time=t
        if not proof_broken: covered.add(proof)
    missing=[p for p in PROOFS if p not in covered]
    out["missing_proofs"]=missing; out["attention_ids"]=attention; out["broken_ids"]=broken
    if missing: warnings.append("missing_proofs:"+",".join(missing))
    if attention: warnings.append("attention:"+",".join(str(x) for x in attention))
    if broken: warnings.append("broken_chain:"+",".join(str(x) for x in broken))
    if reg.get("declared_total")!=len(entries): errors.append("declared_total_mismatch")
    if reg.get("declared_missing_proofs")!=missing: errors.append("declared_missing_proofs_mismatch")
    if reg.get("declared_attention")!=len(attention): errors.append("declared_attention_mismatch")
    if reg.get("declared_broken")!=len(broken): errors.append("declared_broken_mismatch")
    claim_ok = bool(entries) and not missing and not warnings and not errors
    if reg.get("public_claim") is True and not claim_ok: errors.append("public_claim_not_allowed")
    if reg.get("public_claim") not in (True,False): errors.append("bad_public_claim")
    if "chain_hash" in reg and reg.get("chain_hash")!=_hash(reg): errors.append("chain_hash_mismatch")
    out["valid"]=not errors and not warnings
    return out
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"valid":False,"warnings":["no_chain_register"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 1
    try:
        reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc:
        print(json.dumps({"valid":False,"errors":[f"unreadable:{type(exc).__name__}"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 2
    out=validate(reg); print(json.dumps(out,ensure_ascii=False)); return 0 if out["valid"] else 1
if __name__=="__main__": sys.exit(main())
