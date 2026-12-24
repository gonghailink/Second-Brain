#!/usr/bin/env python3
"""备份四证数据驻留册校验（图纸行:备份0/4，只本地只读，永不联网/删除/解密）。
分工：isolation 管租户隔离、portability 管导出可携、archive 管归档；
本件专管四证备份包实际落在哪片区域——主区域与副本区域是否全在宿主
允许清单内、复制模式是不是偷偷全球复制、区域数够不够、驻留核验
有没有过期，防包被复制到允许区域外还称合规、全球复制冒充区域钉住、
声明合规占比自己说了算、多年前的核验冒充当前驻留。
驻留齐 != 已备份 != 可恢复：flips_true_number/restorable 恒 false，
真数仍 0/4，price=null；synthetic 永不计真，空册明报 no_residency_register。
口径：residency_id 唯一；proof_ref 只许 sync/decrypt/keep2/version，
四证各须至少一条 sealed 且驻留达标才算覆盖，缺证派生 missing_proofs 点名；
package_hash/placement_hash 64hex 各自全册唯一且不得相同
（落位凭据哈希不许拿包哈希充数，四证不许共用同一落位登记）；
allowed_regions 宿主声明 1-8 个唯一区域码（空清单判错，无处可落不许称合规）；
primary_region/replica_regions 区域码格式 cn-east-1 式，副本 0-7 个、
互不重复且不含主区域；declared_region_count 须等于 1+副本数、
declared_in_allowed_pct 须等于允许清单内区域占比（容差 0.1）派生复算；
transfer_mode 只许 pinned/regional-replication/global-replication/unknown，
后两者永不覆盖；sealed 覆盖须主+副本全在允许清单内且模式非全球/未知
且区域总数>=宿主声明 min_regions（1-4）
且核验年龄不超宿主声明 max_verification_age_days（7-365），
否则逐件进 unready_ids 警告且不算覆盖，恰等于下限/上限算覆盖；
verified_at 带时区、不晚于 checked_at，declared_age_days 须等于派生整天数；
status 只许 sealed/draft/invalid，draft/invalid 须实文 note 且进
attention_ids、不算覆盖，sealed 不许带 note；
counts_toward_proof/deletion_executed 恒 false；
checked_at 超 36 小时明报 stale_residency_register；
residency_hash 规范 JSON 复算防改口；凭证字段递归拒绝只报字段名不回显；
public_claim 只许册非空、四证齐、无警告、无错误。
退出码 0 对平四证齐 / 1 无效·缺证·警告·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-residency-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
STATUSES = ("sealed", "draft", "invalid")
PINNED_MODES = ("pinned", "regional-replication")
LOOSE_MODES = ("global-replication", "unknown")
REQUIRED_KEYS = {"residency_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","allowed_regions","min_regions","max_verification_age_days","entries","declared_total","declared_missing_proofs","declared_attention","declared_unready","public_claim","residency_hash","price"}
ENTRY_KEYS = {"residency_id","proof_ref","package_hash","placement_hash","primary_region","replica_regions","declared_region_count","declared_in_allowed_pct","transfer_mode","verified_at","declared_age_days","status","note","counts_toward_proof","deletion_executed"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key","residency_key","placement_key")
_ID_RE = re.compile(r"^residency-\d{4}-\d{2}-\d{2}$")
_EID_RE = re.compile(r"^res-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
_HASH_RE = re.compile(r"^[0-9a-f]{64}$")
_REGION_RE = re.compile(r"^[a-z]{2}-[a-z]+-\d$")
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
    body={k:v for k,v in reg.items() if k!="residency_hash"}
    return hashlib.sha256(json.dumps(body,sort_keys=True,ensure_ascii=False,separators=(",",":")).encode()).hexdigest()
def _regions_of(e):
    primary=e.get("primary_region"); replicas=e.get("replica_regions")
    if not isinstance(primary,str) or not isinstance(replicas,list): return None
    if not all(isinstance(r,str) for r in replicas): return None
    return [primary]+list(replicas)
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
    if reg.get("residency_version")!=VERSION: errors.append("bad_version")
    if reg.get("kind")!=KIND: errors.append("bad_kind")
    if not _ID_RE.match(str(reg.get("register_id",""))): errors.append("bad_register_id")
    checked=_parse_dt(reg.get("checked_at"))
    if checked is None: errors.append("bad_checked_at")
    elif checked>now+timedelta(minutes=5): errors.append("checked_at_in_future")
    elif now-checked>timedelta(hours=36): warnings.append("stale_residency_register")
    for f in ("compiled_by","verified_by"):
        if reg.get(f) not in SEATS: errors.append(f"bad_{f}")
    if reg.get("compiled_by")==reg.get("verified_by"): errors.append("compiler_equals_verifier")
    if reg.get("synthetic") is not False: errors.append("synthetic_not_counted")
    if reg.get("price") is not None: errors.append("price_must_be_null")
    allowed=reg.get("allowed_regions")
    allowed_set=None
    if (not isinstance(allowed,list) or not 1<=len(allowed)<=8
            or not all(isinstance(r,str) and _REGION_RE.match(r) for r in allowed)
            or len(set(allowed))!=len(allowed)):
        errors.append("bad_allowed_regions")
    else:
        allowed_set=set(allowed)
    min_regions=reg.get("min_regions")
    if not _is_int(min_regions) or not 1<=min_regions<=4:
        errors.append("bad_min_regions"); min_regions=None
    max_age=reg.get("max_verification_age_days")
    if not _is_int(max_age) or not 7<=max_age<=365:
        errors.append("bad_max_verification_age_days"); max_age=None
    entries=reg.get("entries")
    if not isinstance(entries,list):
        errors.append("entries_not_list"); entries=[]
    if not entries: warnings.append("no_residency_register")
    seen_ids=set(); seen_pkg=set(); seen_place=set()
    attention=[]; unready=[]; covered=set()
    for i,e in enumerate(entries):
        tag=f"entry[{i}]"
        if not isinstance(e,dict): errors.append(f"{tag}_not_object"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"{tag}_keys_mismatch")
        eid=e.get("residency_id")
        if not _EID_RE.match(str(eid or "")): errors.append(f"{tag}_bad_residency_id")
        elif eid in seen_ids: errors.append(f"{tag}_duplicate_residency_id")
        else: seen_ids.add(eid)
        proof=e.get("proof_ref")
        if proof not in PROOFS: errors.append(f"{tag}_bad_proof_ref")
        ph=e.get("package_hash")
        if not _HASH_RE.match(str(ph or "")): errors.append(f"{tag}_bad_package_hash")
        elif ph in seen_pkg: errors.append(f"{tag}_duplicate_package_hash")
        else: seen_pkg.add(ph)
        ah=e.get("placement_hash")
        if not _HASH_RE.match(str(ah or "")): errors.append(f"{tag}_bad_placement_hash")
        elif ah in seen_place: errors.append(f"{tag}_duplicate_placement_hash")
        else: seen_place.add(ah)
        if ph is not None and ph==ah: errors.append(f"{tag}_placement_equals_package")
        primary=e.get("primary_region"); replicas=e.get("replica_regions")
        if not isinstance(primary,str) or not _REGION_RE.match(primary):
            errors.append(f"{tag}_bad_primary_region")
        if (not isinstance(replicas,list) or len(replicas)>7
                or not all(isinstance(r,str) and _REGION_RE.match(r) for r in replicas)):
            errors.append(f"{tag}_bad_replica_regions"); replicas=None
        elif len(set(replicas))!=len(replicas):
            errors.append(f"{tag}_duplicate_replica_region")
        elif primary in replicas:
            errors.append(f"{tag}_replica_contains_primary")
        regions=_regions_of(e) if replicas is not None else None
        region_count=None; in_allowed_pct=None; all_allowed=False
        if regions is not None and all(_REGION_RE.match(r) for r in regions):
            region_count=len(regions)
            if e.get("declared_region_count")!=region_count:
                errors.append(f"{tag}_declared_region_count_mismatch")
            if allowed_set is not None:
                in_allowed=sum(1 for r in regions if r in allowed_set)
                in_allowed_pct=in_allowed*100.0/region_count
                all_allowed=(in_allowed==region_count)
                declared_pct=e.get("declared_in_allowed_pct")
                if not _is_num(declared_pct) or abs(declared_pct-in_allowed_pct)>0.1:
                    errors.append(f"{tag}_declared_in_allowed_pct_mismatch")
        mode=e.get("transfer_mode")
        if mode not in PINNED_MODES+LOOSE_MODES: errors.append(f"{tag}_bad_transfer_mode")
        verified=_parse_dt(e.get("verified_at"))
        age_days=None
        if verified is None: errors.append(f"{tag}_bad_verified_at")
        elif checked is not None and verified>checked: errors.append(f"{tag}_verified_after_checked")
        elif checked is not None:
            age_days=(checked-verified).days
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
            ready = (all_allowed and mode in PINNED_MODES
                     and region_count is not None and min_regions is not None
                     and region_count>=min_regions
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
    if "residency_hash" in reg and reg.get("residency_hash")!=_hash(reg): errors.append("residency_hash_mismatch")
    out["valid"]=not errors and not warnings
    return out
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"valid":False,"warnings":["no_residency_register"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 1
    try:
        reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc:
        print(json.dumps({"valid":False,"errors":[f"unreadable:{type(exc).__name__}"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 2
    out=validate(reg); print(json.dumps(out,ensure_ascii=False)); return 0 if out["valid"] else 1
if __name__=="__main__": sys.exit(main())
