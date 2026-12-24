#!/usr/bin/env python3
"""备份四证耐久度册校验（图纸行:备份0/4，只本地只读，永不联网/删除/解密）。
分工：redundancy 管副本冗余登记、residency 管落在哪片区域、scrubbing 管全量巡检；
本件专管四证备份包耐久声明有没有实数撑——副本够不够、分散在几个故障域、
最坏单域全损后还剩几份、损失占比有没有被自己说了算，
防单域多副本冒充耐久、声明损失率自己说了算、多年前评估冒充当前耐久。
本件只判定登记，永不执行删除。
耐久齐 != 已备份 != 可恢复：flips_true_number/restorable 恒 false，
真数仍 0/4，price=null；synthetic 永不计真，空册明报 no_durability_register。
口径：durability_id 唯一；proof_ref 只许 sync/decrypt/keep2/version，
四证各须至少一条 sealed 且耐久达标才算覆盖，缺证派生 missing_proofs 点名；
package_hash/assessment_hash 64hex 各自全册唯一且不得相同；
copies_total 正整数、failure_domains 1..copies_total、
copies_surviving_worst_domain_loss 0..copies_total（bool 冒充 int 判错）；
一致性派生：最坏单域至少装 ceil(copies/domains) 份，
故 surviving 不许超过 copies-ceil(copies/domains)，超了即声明自相矛盾判错；
declared_surviving 须等于 surviving、declared_loss_pct 须等于
(copies-surviving)*100/copies（容差 0.1），派生复算不许自己说了算；
sealed 覆盖须 copies>=宿主声明 min_copies（2-9）
且 surviving>=宿主声明 min_surviving（1-5）
且 loss_pct<=宿主声明 max_loss_pct（10-90）
且评估年龄不超宿主声明 max_assessment_age_days（7-365），
否则逐件进 unready_ids 警告且不算覆盖，恰等于下限/上限算覆盖；
assessed_at 带时区、不晚于 checked_at，declared_age_days 须等于派生整天数；
status 只许 sealed/draft/invalid，draft/invalid 须实文 note 且进
attention_ids、不算覆盖，sealed 不许带 note；
counts_toward_proof/deletion_executed 恒 false；
checked_at 超 36 小时明报 stale_durability_register；
durability_hash 规范 JSON 复算防改口；凭证字段递归拒绝只报字段名不回显；
public_claim 只许册非空、四证齐、无警告、无错误。
退出码 0 对平四证齐 / 1 无效·缺证·警告·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, math, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-durability-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
STATUSES = ("sealed", "draft", "invalid")
REQUIRED_KEYS = {"durability_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","min_copies","min_surviving","max_loss_pct","max_assessment_age_days","entries","declared_total","declared_missing_proofs","declared_attention","declared_unready","public_claim","durability_hash","price"}
ENTRY_KEYS = {"durability_id","proof_ref","package_hash","assessment_hash","copies_total","failure_domains","copies_surviving_worst_domain_loss","declared_surviving","declared_loss_pct","assessed_at","declared_age_days","status","note","counts_toward_proof","deletion_executed"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key","durability_key","assessment_key")
_ID_RE = re.compile(r"^durability-\d{4}-\d{2}-\d{2}$")
_EID_RE = re.compile(r"^dur-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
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
    body={k:v for k,v in reg.items() if k!="durability_hash"}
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
    if reg.get("durability_version")!=VERSION: errors.append("bad_version")
    if reg.get("kind")!=KIND: errors.append("bad_kind")
    if not _ID_RE.match(str(reg.get("register_id",""))): errors.append("bad_register_id")
    checked=_parse_dt(reg.get("checked_at"))
    if checked is None: errors.append("bad_checked_at")
    elif checked>now+timedelta(minutes=5): errors.append("checked_at_in_future")
    elif now-checked>timedelta(hours=36): warnings.append("stale_durability_register")
    for f in ("compiled_by","verified_by"):
        if reg.get(f) not in SEATS: errors.append(f"bad_{f}")
    if reg.get("compiled_by")==reg.get("verified_by"): errors.append("compiler_equals_verifier")
    if reg.get("synthetic") is not False: errors.append("synthetic_not_counted")
    if reg.get("price") is not None: errors.append("price_must_be_null")
    min_copies=reg.get("min_copies")
    if not _is_int(min_copies) or not 2<=min_copies<=9:
        errors.append("bad_min_copies"); min_copies=None
    min_surviving=reg.get("min_surviving")
    if not _is_int(min_surviving) or not 1<=min_surviving<=5:
        errors.append("bad_min_surviving"); min_surviving=None
    max_loss=reg.get("max_loss_pct")
    if not _is_num(max_loss) or not 10<=max_loss<=90:
        errors.append("bad_max_loss_pct"); max_loss=None
    max_age=reg.get("max_assessment_age_days")
    if not _is_int(max_age) or not 7<=max_age<=365:
        errors.append("bad_max_assessment_age_days"); max_age=None
    entries=reg.get("entries")
    if not isinstance(entries,list):
        errors.append("entries_not_list"); entries=[]
    if not entries: warnings.append("no_durability_register")
    seen_ids=set(); seen_pkg=set(); seen_rep=set()
    attention=[]; unready=[]; covered=set()
    for i,e in enumerate(entries):
        tag=f"entry[{i}]"
        if not isinstance(e,dict): errors.append(f"{tag}_not_object"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"{tag}_keys_mismatch")
        eid=e.get("durability_id")
        if not _EID_RE.match(str(eid or "")): errors.append(f"{tag}_bad_durability_id")
        elif eid in seen_ids: errors.append(f"{tag}_duplicate_durability_id")
        else: seen_ids.add(eid)
        proof=e.get("proof_ref")
        if proof not in PROOFS: errors.append(f"{tag}_bad_proof_ref")
        ph=e.get("package_hash")
        if not _HASH_RE.match(str(ph or "")): errors.append(f"{tag}_bad_package_hash")
        elif ph in seen_pkg: errors.append(f"{tag}_duplicate_package_hash")
        else: seen_pkg.add(ph)
        rh=e.get("assessment_hash")
        if not _HASH_RE.match(str(rh or "")): errors.append(f"{tag}_bad_assessment_hash")
        elif rh in seen_rep: errors.append(f"{tag}_duplicate_assessment_hash")
        else: seen_rep.add(rh)
        if ph is not None and ph==rh: errors.append(f"{tag}_assessment_equals_package")
        copies=e.get("copies_total"); domains=e.get("failure_domains")
        surviving=e.get("copies_surviving_worst_domain_loss")
        loss_pct=None
        if not _is_int(copies) or copies<=0:
            errors.append(f"{tag}_bad_copies_total"); copies=None
        if not _is_int(domains) or domains<=0 or (copies is not None and domains>copies):
            errors.append(f"{tag}_bad_failure_domains"); domains=None
        if not _is_int(surviving) or surviving<0 or (copies is not None and surviving>copies):
            errors.append(f"{tag}_bad_copies_surviving"); surviving=None
        if copies is not None and domains is not None and surviving is not None:
            worst_min=math.ceil(copies/domains)
            if surviving>copies-worst_min:
                errors.append(f"{tag}_surviving_exceeds_domain_bound")
            loss_pct=(copies-surviving)*100.0/copies
            if e.get("declared_surviving")!=surviving:
                errors.append(f"{tag}_declared_surviving_mismatch")
            declared_loss=e.get("declared_loss_pct")
            if not _is_num(declared_loss) or abs(declared_loss-loss_pct)>0.1:
                errors.append(f"{tag}_declared_loss_pct_mismatch")
        assessed=_parse_dt(e.get("assessed_at"))
        age_days=None
        if assessed is None: errors.append(f"{tag}_bad_assessed_at")
        elif checked is not None and assessed>checked: errors.append(f"{tag}_assessed_after_checked")
        elif checked is not None:
            age_days=(checked-assessed).days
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
            ready = (copies is not None and min_copies is not None and copies>=min_copies
                     and surviving is not None and min_surviving is not None and surviving>=min_surviving
                     and loss_pct is not None and max_loss is not None and loss_pct<=max_loss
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
    if "durability_hash" in reg and reg.get("durability_hash")!=_hash(reg): errors.append("durability_hash_mismatch")
    out["valid"]=not errors and not warnings
    return out
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"valid":False,"warnings":["no_durability_register"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 1
    try:
        reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc:
        print(json.dumps({"valid":False,"errors":[f"unreadable:{type(exc).__name__}"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 2
    out=validate(reg); print(json.dumps(out,ensure_ascii=False)); return 0 if out["valid"] else 1
if __name__=="__main__": sys.exit(main())
