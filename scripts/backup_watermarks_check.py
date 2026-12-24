#!/usr/bin/env python3
"""备份四证水位册校验（图纸行:备份0/4，只本地只读，永不联网/删除/解密）。
分工：journal 管操作时序、history 管历史、schedule 管排期；
本件专管每证备份水位——数据覆盖到哪一刻/哪一序号、水位有没有倒退、
最新水位落后多久。水位对平 != 已备份 != 可恢复：
flips_true_number/restorable 恒 false，真数仍 0/4，price=null；
synthetic 永不计真，空册明报 no_watermark_register。
口径：watermark_id 唯一；proof_ref 只许 sync/decrypt/keep2/version，
四证各须至少一条水位，缺证派生 missing_proofs 点名；
同证内 recorded_at 不倒退、covered_until 与 source_seq 只许前进不许回退
（水位倒退判错，防拿旧水位冒充新覆盖）；covered_until<=recorded_at<=checked_at；
同证同 covered_until 同 source_seq 重复登记判错；
max_lag_hours 1..168 宿主声明，最新水位 lag=checked_at-covered_until
超限逐证进 stale_proofs 点名；声明总数/陈旧数/缺证/各证最新 id 派生对平；
checked_at 超 36 小时明报 stale_watermark_register；
watermark_hash 规范 JSON 复算防改口；凭证字段递归拒绝只报字段名不回显；
public_claim 只许册非空、四证齐、无陈旧、册新鲜。
退出码 0 对平四证齐无陈旧 / 1 无效·缺证·陈旧·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-watermark-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
REQUIRED_KEYS = {"watermark_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","entries","declared_total","declared_stale","declared_missing_proofs","declared_latest_ids","public_claim","watermark_hash","price"}
ENTRY_KEYS = {"watermark_id","proof_ref","covered_until","source_seq","recorded_at","max_lag_hours","counts_toward_proof","deletion_executed"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key")
_ID_RE = re.compile(r"^watermark-\d{4}-\d{2}-\d{2}$")
_WID_RE = re.compile(r"^wm-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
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
    body={k:v for k,v in reg.items() if k!="watermark_hash"}
    return hashlib.sha256(json.dumps(body,sort_keys=True,ensure_ascii=False,separators=(",",":")).encode()).hexdigest()
def validate(reg, now=None):
    now = now or datetime.now(CST)
    errors=[]; warnings=[]
    out={"valid":False,"errors":errors,"warnings":warnings,"true_number":"0/4","price":None,
         "flips_true_number":False,"restorable":False,"missing_proofs":[],"stale_proofs":[],"latest_ids":{}}
    if not isinstance(reg,dict):
        errors.append("register_not_object"); return out
    cred=_credential_fields(reg)
    if cred: errors.append("credential_fields:"+",".join(sorted(cred)))
    if set(reg)!=REQUIRED_KEYS:
        errors.append(f"keys_mismatch:missing={sorted(REQUIRED_KEYS-set(reg))},extra={sorted(set(reg)-REQUIRED_KEYS)}")
    if reg.get("watermark_version")!=VERSION: errors.append("bad_version")
    if reg.get("kind")!=KIND: errors.append("bad_kind")
    if not _ID_RE.match(str(reg.get("register_id",""))): errors.append("bad_register_id")
    checked=_parse_dt(reg.get("checked_at"))
    if checked is None: errors.append("bad_checked_at")
    elif checked>now+timedelta(minutes=5): errors.append("checked_at_in_future")
    elif now-checked>timedelta(hours=36): warnings.append("stale_watermark_register")
    for f in ("compiled_by","verified_by"):
        if reg.get(f) not in SEATS: errors.append(f"bad_{f}")
    if reg.get("compiled_by")==reg.get("verified_by"): errors.append("compiler_equals_verifier")
    if reg.get("synthetic") is not False: errors.append("synthetic_not_counted")
    if reg.get("price") is not None: errors.append("price_must_be_null")
    entries=reg.get("entries")
    if not isinstance(entries,list):
        errors.append("entries_not_list"); entries=[]
    if not entries: warnings.append("no_watermark_register")
    seen_ids=set(); seen_triples=set(); per_proof={p:[] for p in PROOFS}
    for i,e in enumerate(entries):
        tag=f"entry[{i}]"
        if not isinstance(e,dict): errors.append(f"{tag}_not_object"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"{tag}_keys_mismatch")
        wid=e.get("watermark_id")
        if not _WID_RE.match(str(wid or "")): errors.append(f"{tag}_bad_watermark_id")
        elif wid in seen_ids: errors.append(f"{tag}_duplicate_watermark_id")
        else: seen_ids.add(wid)
        proof=e.get("proof_ref")
        if proof not in PROOFS: errors.append(f"{tag}_bad_proof_ref"); continue
        covered=_parse_dt(e.get("covered_until")); recorded=_parse_dt(e.get("recorded_at"))
        if covered is None: errors.append(f"{tag}_bad_covered_until")
        if recorded is None: errors.append(f"{tag}_bad_recorded_at")
        seq=e.get("source_seq")
        if not _is_int(seq) or seq<0: errors.append(f"{tag}_bad_source_seq")
        lag=e.get("max_lag_hours")
        if not _is_int(lag) or not (1<=lag<=168): errors.append(f"{tag}_bad_max_lag_hours")
        if e.get("counts_toward_proof") is not False: errors.append(f"{tag}_counts_toward_proof_must_be_false")
        if e.get("deletion_executed") is not False: errors.append(f"{tag}_deletion_executed_must_be_false")
        if covered and recorded and covered>recorded: errors.append(f"{tag}_covered_after_recorded")
        if recorded and checked and recorded>checked: errors.append(f"{tag}_recorded_after_checked")
        triple=(proof,e.get("covered_until"),seq)
        if triple in seen_triples: errors.append(f"{tag}_duplicate_watermark")
        seen_triples.add(triple)
        if covered and recorded and _is_int(seq) and _is_int(lag):
            per_proof[proof].append((recorded,covered,seq,lag,wid))
    latest_ids={}; stale=[]
    for proof in PROOFS:
        rows=per_proof[proof]
        if not rows: continue
        for prev,cur in zip(rows,rows[1:]):
            if cur[0]<prev[0]: errors.append(f"{proof}_recorded_at_regression")
            if cur[1]<prev[1]: errors.append(f"{proof}_covered_until_regression")
            if cur[2]<prev[2]: errors.append(f"{proof}_source_seq_regression")
        last=rows[-1]; latest_ids[proof]=last[4]
        if checked and checked-last[1]>timedelta(hours=last[3]): stale.append(proof)
    missing=[p for p in PROOFS if not per_proof[p]]
    out["missing_proofs"]=missing; out["stale_proofs"]=stale; out["latest_ids"]=latest_ids
    if missing: warnings.append("missing_proofs:"+",".join(missing))
    if stale: warnings.append("stale_proofs:"+",".join(stale))
    if reg.get("declared_total")!=len(entries): errors.append("declared_total_mismatch")
    if reg.get("declared_stale")!=len(stale): errors.append("declared_stale_mismatch")
    if reg.get("declared_missing_proofs")!=missing: errors.append("declared_missing_proofs_mismatch")
    if reg.get("declared_latest_ids")!=latest_ids: errors.append("declared_latest_ids_mismatch")
    claim_ok = bool(entries) and not missing and not stale and "stale_watermark_register" not in warnings and not errors
    if reg.get("public_claim") is True and not claim_ok: errors.append("public_claim_not_allowed")
    if reg.get("public_claim") not in (True,False): errors.append("bad_public_claim")
    if "watermark_hash" in reg and reg.get("watermark_hash")!=_hash(reg): errors.append("watermark_hash_mismatch")
    out["valid"]=not errors and not warnings
    return out
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"valid":False,"warnings":["no_watermark_register"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 1
    try:
        reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc:
        print(json.dumps({"valid":False,"errors":[f"unreadable:{type(exc).__name__}"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 2
    out=validate(reg); print(json.dumps(out,ensure_ascii=False)); return 0 if out["valid"] else 1
if __name__=="__main__": sys.exit(main())
