#!/usr/bin/env python3
"""备份四证删除墓碑传播册校验（图纸行:备份0/4，只本地只读，永不联网/删除/解密）。
分工：retention 管保留期、scrubbing 管全量巡检、restores 管恢复本身；
本件专管四证备份包里已删/已过期对象的墓碑有没有传到每个副本、
可复活的旧副本清没清完，防墓碑没传播就称已清除、
恢复时已删对象复活、声明确认率/未清数自己说了算、
多年前墓碑冒充当前清除状态。本件只判定登记，永不执行删除。
墓碑齐 != 已备份 != 可恢复：flips_true_number/restorable 恒 false，
真数仍 0/4，price=null；synthetic 永不计真，空册明报 no_tombstone_register。
口径：tomb_id 唯一；proof_ref 只许 sync/decrypt/keep2/version，
四证各须至少一条 sealed 且墓碑达标才算覆盖，缺证派生 missing_proofs 点名；
package_hash/tombstone_receipt_hash 64hex 各自全册唯一且不得相同
（墓碑回执哈希不许拿包哈希充数，四证不许共用同一墓碑登记）；
replicas_total 正整数、replicas_ack 0..total、
resurrectable_copies 0..total、purged_copies 0..resurrectable（bool 冒充 int 判错）；
declared_ack_pct 须等于 ack*100/total（容差 0.1）、
declared_unpurged 须等于 resurrectable-purged，派生复算不许自己说了算；
sealed 覆盖须确认率>=宿主声明 min_ack_pct（50-100）
且未清可复活副本为 0
且墓碑年龄不超宿主声明 max_tombstone_age_days（7-365），
否则逐件进 unready_ids 警告且不算覆盖，恰等于下限/上限算覆盖；
tombstoned_at 带时区、不晚于 checked_at，declared_age_days 须等于派生整天数；
status 只许 sealed/draft/invalid，draft/invalid 须实文 note 且进
attention_ids、不算覆盖，sealed 不许带 note；
counts_toward_proof/deletion_executed 恒 false；
checked_at 超 36 小时明报 stale_tombstone_register；
tombstone_hash 规范 JSON 复算防改口；凭证字段递归拒绝只报字段名不回显；
public_claim 只许册非空、四证齐、无警告、无错误。
退出码 0 对平四证齐 / 1 无效·缺证·警告·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-tombstone-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
STATUSES = ("sealed", "draft", "invalid")
REQUIRED_KEYS = {"tombstone_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","min_ack_pct","max_tombstone_age_days","entries","declared_total","declared_missing_proofs","declared_attention","declared_unready","public_claim","tombstone_hash","price"}
ENTRY_KEYS = {"tomb_id","proof_ref","package_hash","tombstone_receipt_hash","replicas_total","replicas_ack","declared_ack_pct","resurrectable_copies","purged_copies","declared_unpurged","tombstoned_at","declared_age_days","status","note","counts_toward_proof","deletion_executed"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key","tombstone_key","receipt_key")
_ID_RE = re.compile(r"^tombstone-\d{4}-\d{2}-\d{2}$")
_EID_RE = re.compile(r"^tmb-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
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
    body={k:v for k,v in reg.items() if k!="tombstone_hash"}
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
    if reg.get("tombstone_version")!=VERSION: errors.append("bad_version")
    if reg.get("kind")!=KIND: errors.append("bad_kind")
    if not _ID_RE.match(str(reg.get("register_id",""))): errors.append("bad_register_id")
    checked=_parse_dt(reg.get("checked_at"))
    if checked is None: errors.append("bad_checked_at")
    elif checked>now+timedelta(minutes=5): errors.append("checked_at_in_future")
    elif now-checked>timedelta(hours=36): warnings.append("stale_tombstone_register")
    for f in ("compiled_by","verified_by"):
        if reg.get(f) not in SEATS: errors.append(f"bad_{f}")
    if reg.get("compiled_by")==reg.get("verified_by"): errors.append("compiler_equals_verifier")
    if reg.get("synthetic") is not False: errors.append("synthetic_not_counted")
    if reg.get("price") is not None: errors.append("price_must_be_null")
    min_ack=reg.get("min_ack_pct")
    if not _is_num(min_ack) or not 50<=min_ack<=100:
        errors.append("bad_min_ack_pct"); min_ack=None
    max_age=reg.get("max_tombstone_age_days")
    if not _is_int(max_age) or not 7<=max_age<=365:
        errors.append("bad_max_tombstone_age_days"); max_age=None
    entries=reg.get("entries")
    if not isinstance(entries,list):
        errors.append("entries_not_list"); entries=[]
    if not entries: warnings.append("no_tombstone_register")
    seen_ids=set(); seen_pkg=set(); seen_rep=set()
    attention=[]; unready=[]; covered=set()
    for i,e in enumerate(entries):
        tag=f"entry[{i}]"
        if not isinstance(e,dict): errors.append(f"{tag}_not_object"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"{tag}_keys_mismatch")
        eid=e.get("tomb_id")
        if not _EID_RE.match(str(eid or "")): errors.append(f"{tag}_bad_tomb_id")
        elif eid in seen_ids: errors.append(f"{tag}_duplicate_tomb_id")
        else: seen_ids.add(eid)
        proof=e.get("proof_ref")
        if proof not in PROOFS: errors.append(f"{tag}_bad_proof_ref")
        ph=e.get("package_hash")
        if not _HASH_RE.match(str(ph or "")): errors.append(f"{tag}_bad_package_hash")
        elif ph in seen_pkg: errors.append(f"{tag}_duplicate_package_hash")
        else: seen_pkg.add(ph)
        rh=e.get("tombstone_receipt_hash")
        if not _HASH_RE.match(str(rh or "")): errors.append(f"{tag}_bad_tombstone_receipt_hash")
        elif rh in seen_rep: errors.append(f"{tag}_duplicate_tombstone_receipt_hash")
        else: seen_rep.add(rh)
        if ph is not None and ph==rh: errors.append(f"{tag}_receipt_equals_package")
        total=e.get("replicas_total"); acked=e.get("replicas_ack")
        resurrectable=e.get("resurrectable_copies"); purged=e.get("purged_copies")
        ack_pct=None; unpurged=None
        if not _is_int(total) or total<=0:
            errors.append(f"{tag}_bad_replicas_total"); total=None
        if not _is_int(acked) or acked<0 or (total is not None and acked>total):
            errors.append(f"{tag}_bad_replicas_ack"); acked=None
        if not _is_int(resurrectable) or resurrectable<0 or (total is not None and resurrectable>total):
            errors.append(f"{tag}_bad_resurrectable_copies"); resurrectable=None
        if not _is_int(purged) or purged<0 or (resurrectable is not None and purged>resurrectable):
            errors.append(f"{tag}_bad_purged_copies"); purged=None
        if total is not None and acked is not None:
            ack_pct=acked*100.0/total
            declared_cov=e.get("declared_ack_pct")
            if not _is_num(declared_cov) or abs(declared_cov-ack_pct)>0.1:
                errors.append(f"{tag}_declared_ack_pct_mismatch")
        if resurrectable is not None and purged is not None:
            unpurged=resurrectable-purged
            if e.get("declared_unpurged")!=unpurged:
                errors.append(f"{tag}_declared_unpurged_mismatch")
        tombstoned_at=_parse_dt(e.get("tombstoned_at"))
        age_days=None
        if tombstoned_at is None: errors.append(f"{tag}_bad_tombstoned_at")
        elif checked is not None and tombstoned_at>checked: errors.append(f"{tag}_tombstoned_after_checked")
        elif checked is not None:
            age_days=(checked-tombstoned_at).days
            if e.get("declared_age_days")!=age_days:
                errors.append(f"{tag}_declared_age_days_mismatch")
        status=e.get("status")
        if status not in STATUSES: errors.append(f"{tag}_bad_status")
        note=e.get("note")
        if status in ("draft","invalid"):
            attention.append(eid)
            if not isinstance(note,str) or not note.strip(): errors.append(f"{tag}_note_required")
        elif status=="sealed":
            if note is not None: errors.append(f"{tag}_sealed_must_not_have_note")
            ready = (ack_pct is not None and min_ack is not None and ack_pct>=min_ack
                     and unpurged==0
                     and age_days is not None and max_age is not None and age_days<=max_age)
            if not ready:
                unready.append(eid)
            elif proof in PROOFS:
                covered.add(proof)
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
    claim_ok = bool(entries) and not missing and not warnings and not errors
    if reg.get("public_claim") is True and not claim_ok: errors.append("public_claim_not_allowed")
    if reg.get("public_claim") not in (True,False): errors.append("bad_public_claim")
    if "tombstone_hash" in reg and reg.get("tombstone_hash")!=_hash(reg): errors.append("tombstone_hash_mismatch")
    out["valid"]=not errors and not warnings
    return out
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"valid":False,"warnings":["no_tombstone_register"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 1
    try:
        reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc:
        print(json.dumps({"valid":False,"errors":[f"unreadable:{type(exc).__name__}"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 2
    out=validate(reg); print(json.dumps(out,ensure_ascii=False)); return 0 if out["valid"] else 1
if __name__=="__main__": sys.exit(main())
