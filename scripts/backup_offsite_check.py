"""备份四证异地副本册校验（图纸行:备份0/4，只本地只读，永不联网/删除/解密）。
分工：placement 管放置、replication 管复制、redundancy 管冗余数；
本件专管异地副本——副本有没有真出本地、异地占比多少、只剩本地的副本有没有藏、
异地地域够不够分散、传输滞后有没有超限、零副本冒充测过异地。
本件只判定登记，永不执行传输/删除/解密。
异地达标 != 已备份 != 可恢复：flips_true_number/restorable 恒 false，
真数仍 0/4，price=null；synthetic 永不计真，空册明报 no_offsite_register。
口径：offsite_id 唯一；proof_ref 只许 sync/decrypt/keep2/version，
四证各须至少一条 sealed 且异地达标才算覆盖，缺证派生 missing_proofs；
site_hash/offsite_receipt_hash 64hex 各自全册唯一且不得相同；
copies_total 须为正（零副本不许冒充测过，本面独有），
offsite_copies 非负且不许超 total，
distinct_regions 非负且不许超 offsite_copies
（一个异地副本不许冒充多地域分散，本面独有），
transfer_lag_hours 非负，bool 冒充判错；
三派生复算——declared_offsite_pct 须等于 offsite*100/total（容差 0.1）、
declared_local_pct 须等于 (total-offsite)*100/total（容差 0.1）、
declared_local_only_copies 须等于 total-offsite（只剩本地不许藏，本面独有）；
sealed 覆盖须 offsite_pct>=宿主 min_offsite_pct（50-100，放宽冒充判错）
且 local_pct<=宿主 max_local_pct（0-50）
且 distinct_regions>=宿主 min_distinct_regions（2-10，单地域零容忍闸，本面独有）
且 transfer_lag_hours<=宿主 max_transfer_lag_hours（1-720）
且测量年龄<=宿主 max_age_hours（1-720），恰等于界限算覆盖，
否则逐件进 unready_ids 警告且不算覆盖；
measured_at 带时区不晚于 checked_at，declared_age_hours 派生整小时；
status 只许 sealed/draft/invalid，draft/invalid 须实文 note 进 attention_ids；
counts_toward_proof/deletion_executed 恒 false；
checked_at 超 36 小时明报 stale_offsite_register；
offsite_hash 规范 JSON 复算；凭证字段递归拒绝只报字段名；
public_claim 只许册非空、四证齐、无警告、无错误。
退出码 0 对平四证齐 / 1 无效·缺证·警告·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-offsite-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
STATUSES = ("sealed", "draft", "invalid")
REQUIRED_KEYS = {"offsite_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","min_offsite_pct","max_local_pct","min_distinct_regions","max_transfer_lag_hours","max_age_hours","entries","declared_total","declared_missing_proofs","declared_attention","declared_unready","public_claim","offsite_hash","price"}
ENTRY_KEYS = {"offsite_id","proof_ref","site_hash","offsite_receipt_hash","copies_total","offsite_copies","distinct_regions","transfer_lag_hours","declared_offsite_pct","declared_local_pct","declared_local_only_copies","measured_at","declared_age_hours","status","note","counts_toward_proof","deletion_executed"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key","offsite_key","site_key","database_url")
_ID_RE = re.compile(r"^offsite-\d{4}-\d{2}-\d{2}$")
_EID_RE = re.compile(r"^offsite-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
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
    body={k:v for k,v in reg.items() if k!="offsite_hash"}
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
    if reg.get("offsite_version")!=VERSION: errors.append("bad_version")
    if reg.get("kind")!=KIND: errors.append("bad_kind")
    if not _ID_RE.match(str(reg.get("register_id",""))): errors.append("bad_register_id")
    checked=_parse_dt(reg.get("checked_at"))
    if checked is None: errors.append("bad_checked_at")
    elif checked>now+timedelta(minutes=5): errors.append("checked_at_in_future")
    elif now-checked>timedelta(hours=36): warnings.append("stale_offsite_register")
    for f in ("compiled_by","verified_by"):
        if reg.get(f) not in SEATS: errors.append(f"bad_{f}")
    if reg.get("compiled_by")==reg.get("verified_by"): errors.append("compiler_equals_verifier")
    if reg.get("synthetic") is not False: errors.append("synthetic_not_counted")
    if reg.get("price") is not None: errors.append("price_must_be_null")
    min_offsite=reg.get("min_offsite_pct")
    if not _is_num(min_offsite) or not 50<=min_offsite<=100:
        errors.append("bad_min_offsite_pct"); min_offsite=None
    max_local=reg.get("max_local_pct")
    if not _is_num(max_local) or not 0<=max_local<=50:
        errors.append("bad_max_local_pct"); max_local=None
    max_lag=reg.get("max_transfer_lag_hours")
    if not _is_int(max_lag) or not 1<=max_lag<=720:
        errors.append("bad_max_transfer_lag_hours"); max_lag=None
    min_regions=reg.get("min_distinct_regions")
    if not _is_int(min_regions) or not 2<=min_regions<=10:
        errors.append("bad_min_distinct_regions"); min_regions=None
    max_age=reg.get("max_age_hours")
    if not _is_int(max_age) or not 1<=max_age<=720:
        errors.append("bad_max_age_hours"); max_age=None
    entries=reg.get("entries")
    if not isinstance(entries,list):
        errors.append("entries_not_list"); entries=[]
    if not entries: warnings.append("no_offsite_register")
    seen_ids=set(); seen_agent=set(); seen_rep=set()
    attention=[]; unready=[]; covered=set()
    for i,e in enumerate(entries):
        tag=f"entry[{i}]"
        if not isinstance(e,dict): errors.append(f"{tag}_not_object"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"{tag}_keys_mismatch")
        eid=e.get("offsite_id")
        if not _EID_RE.match(str(eid or "")): errors.append(f"{tag}_bad_offsite_id")
        elif eid in seen_ids: errors.append(f"{tag}_duplicate_offsite_id")
        else: seen_ids.add(eid)
        proof=e.get("proof_ref")
        if proof not in PROOFS: errors.append(f"{tag}_bad_proof_ref")
        ah=e.get("site_hash")
        if not _HASH_RE.match(str(ah or "")): errors.append(f"{tag}_bad_site_hash")
        elif ah in seen_agent: errors.append(f"{tag}_duplicate_site_hash")
        else: seen_agent.add(ah)
        rh=e.get("offsite_receipt_hash")
        if not _HASH_RE.match(str(rh or "")): errors.append(f"{tag}_bad_offsite_receipt_hash")
        elif rh in seen_rep: errors.append(f"{tag}_duplicate_offsite_receipt_hash")
        else: seen_rep.add(rh)
        if ah is not None and ah==rh: errors.append(f"{tag}_receipt_equals_site")
        total=e.get("copies_total"); offsite=e.get("offsite_copies")
        regions=e.get("distinct_regions")
        lag=e.get("transfer_lag_hours")
        if not _is_int(total) or total<1: errors.append(f"{tag}_copies_total_must_be_positive"); total=None
        if not _is_int(offsite) or offsite<0: errors.append(f"{tag}_bad_offsite_copies"); offsite=None
        elif total is not None and offsite>total: errors.append(f"{tag}_offsite_exceeds_total")
        if not _is_int(regions) or regions<0: errors.append(f"{tag}_bad_distinct_regions"); regions=None
        elif offsite is not None and regions>offsite: errors.append(f"{tag}_regions_exceed_offsite")
        if not _is_int(lag) or lag<0: errors.append(f"{tag}_bad_transfer_lag_hours"); lag=None
        offsite_pct=None; local_pct=None; local_only=None
        if total is not None and offsite is not None:
            offsite_pct=offsite*100/total
            local_pct=(total-offsite)*100/total
            local_only=total-offsite
            for field,val in (("declared_offsite_pct",offsite_pct),("declared_local_pct",local_pct)):
                dv=e.get(field)
                if not _is_num(dv) or abs(dv-val)>0.1:
                    errors.append(f"{tag}_{field}_mismatch")
            if e.get("declared_local_only_copies")!=local_only:
                errors.append(f"{tag}_declared_local_only_copies_mismatch")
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
            ready=(offsite_pct is not None and min_offsite is not None and offsite_pct>=min_offsite
                   and local_pct is not None and max_local is not None and local_pct<=max_local
                   and regions is not None and min_regions is not None and regions>=min_regions
                   and lag is not None and max_lag is not None and lag<=max_lag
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
    if "offsite_hash" in reg and reg.get("offsite_hash")!=_hash(reg): errors.append("offsite_hash_mismatch")
    out["valid"]=not errors and not warnings
    return out
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"valid":False,"warnings":["no_offsite_register"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 1
    try:
        reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc:
        print(json.dumps({"valid":False,"errors":[f"unreadable:{type(exc).__name__}"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 2
    out=validate(reg); print(json.dumps(out,ensure_ascii=False)); return 0 if out["valid"] else 1
if __name__=="__main__": sys.exit(main())
