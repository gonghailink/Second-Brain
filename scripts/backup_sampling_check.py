#!/usr/bin/env python3
"""备份四证抽检册校验（图纸行:备份0/4，只本地只读，永不联网/删除/解密）。
分工：integrity 管包内完整性、drills 管恢复演练、restores 管恢复结果、catalog 管目录索引；
本件专管四证备份包有没有被抽样检验、抽检缺陷率对不对版，
防没抽检就称包好、小样本冒充达标、缺陷超标还冒充覆盖、声明缺陷率自己说了算。
抽检齐 != 已备份 != 可恢复：flips_true_number/restorable 恒 false，
真数仍 0/4，price=null；synthetic 永不计真，空册明报 no_sampling_register。
口径：sample_id 唯一；proof_ref 只许 sync/decrypt/keep2/version，
四证各须至少一条 sealed 且样本足量、缺陷率不超上限条目才算覆盖，
缺证派生 missing_proofs 点名；
package_hash/seed_hash 64hex 且各自全册唯一、两者不得相同（种子不许拿包哈希充数）；
population_size/sample_size 正整数、sample 不许超 population、defective_count 非负整数
且不许超 sample（bool 冒充判错）；
declared_defect_rate 派生复算须等于 defective/sample（容差 0.001），
max_defect_rate 宿主声明 0..1、min_sample_size 正整数；
sealed 样本小于 min_sample_size 判 sealed_but_undersampled 逐件进 undersampled_ids 不算覆盖，
sealed 缺陷率超 max_defect_rate 判 sealed_but_over_defect 逐件进 over_defect_ids 不算覆盖；
sampled_at 带时区、不晚于 checked_at；
status 只许 sealed/draft/invalid，draft/invalid 须实文 note 且进 attention_ids、不算覆盖，
sealed 不许带 note；checked_at 超 36 小时明报 stale_sampling_register；
声明计数（total/missing/attention/undersampled/over_defect）派生对平；
sampling_hash 规范 JSON 复算防改口；凭证字段递归拒绝只报字段名不回显；
public_claim 只许册非空、四证齐、无警告、无错误。
退出码 0 对平四证齐 / 1 无效·缺证·警告·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-sampling-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
STATUSES = ("sealed", "draft", "invalid")
REQUIRED_KEYS = {"sampling_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","entries","declared_total","declared_missing_proofs","declared_attention","declared_undersampled","declared_over_defect","public_claim","sampling_hash","price"}
ENTRY_KEYS = {"sample_id","proof_ref","package_hash","seed_hash","population_size","sample_size","defective_count","declared_defect_rate","max_defect_rate","min_sample_size","sampled_at","status","note","counts_toward_proof","deletion_executed"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key")
_ID_RE = re.compile(r"^sampling-\d{4}-\d{2}-\d{2}$")
_SID_RE = re.compile(r"^sample-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
_HASH_RE = re.compile(r"^[0-9a-f]{64}$")
def _parse_dt(t):
    if not isinstance(t,str): return None
    try: dt=datetime.fromisoformat(t.replace("Z","+00:00"))
    except ValueError: return None
    return dt if dt.tzinfo is not None else None
def _is_pos_int(v): return isinstance(v,int) and not isinstance(v,bool) and v>0
def _is_nonneg_int(v): return isinstance(v,int) and not isinstance(v,bool) and v>=0
def _is_rate(v): return isinstance(v,(int,float)) and not isinstance(v,bool) and 0<=v<=1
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
    body={k:v for k,v in reg.items() if k!="sampling_hash"}
    return hashlib.sha256(json.dumps(body,sort_keys=True,ensure_ascii=False,separators=(",",":")).encode()).hexdigest()
def validate(reg, now=None):
    now = now or datetime.now(CST)
    errors=[]; warnings=[]
    out={"valid":False,"errors":errors,"warnings":warnings,"true_number":"0/4","price":None,
         "flips_true_number":False,"restorable":False,"missing_proofs":[],"attention_ids":[],
         "undersampled_ids":[],"over_defect_ids":[]}
    if not isinstance(reg,dict):
        errors.append("register_not_object"); return out
    cred=_credential_fields(reg)
    if cred: errors.append("credential_fields:"+",".join(sorted(cred)))
    if set(reg)!=REQUIRED_KEYS:
        errors.append(f"keys_mismatch:missing={sorted(REQUIRED_KEYS-set(reg))},extra={sorted(set(reg)-REQUIRED_KEYS)}")
    if reg.get("sampling_version")!=VERSION: errors.append("bad_version")
    if reg.get("kind")!=KIND: errors.append("bad_kind")
    if not _ID_RE.match(str(reg.get("register_id",""))): errors.append("bad_register_id")
    checked=_parse_dt(reg.get("checked_at"))
    if checked is None: errors.append("bad_checked_at")
    elif checked>now+timedelta(minutes=5): errors.append("checked_at_in_future")
    elif now-checked>timedelta(hours=36): warnings.append("stale_sampling_register")
    for f in ("compiled_by","verified_by"):
        if reg.get(f) not in SEATS: errors.append(f"bad_{f}")
    if reg.get("compiled_by")==reg.get("verified_by"): errors.append("compiler_equals_verifier")
    if reg.get("synthetic") is not False: errors.append("synthetic_not_counted")
    if reg.get("price") is not None: errors.append("price_must_be_null")
    entries=reg.get("entries")
    if not isinstance(entries,list):
        errors.append("entries_not_list"); entries=[]
    if not entries: warnings.append("no_sampling_register")
    seen_ids=set(); seen_pkg=set(); seen_seed=set(); covered=set()
    attention=[]; undersampled=[]; over_defect=[]
    for i,e in enumerate(entries):
        tag=f"entry[{i}]"
        if not isinstance(e,dict): errors.append(f"{tag}_not_object"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"{tag}_keys_mismatch")
        sid=e.get("sample_id")
        if not _SID_RE.match(str(sid or "")): errors.append(f"{tag}_bad_sample_id")
        elif sid in seen_ids: errors.append(f"{tag}_duplicate_sample_id")
        else: seen_ids.add(sid)
        proof=e.get("proof_ref")
        if proof not in PROOFS: errors.append(f"{tag}_bad_proof_ref")
        ph=e.get("package_hash"); sh=e.get("seed_hash")
        if not _HASH_RE.match(str(ph or "")): errors.append(f"{tag}_bad_package_hash")
        elif ph in seen_pkg: errors.append(f"{tag}_duplicate_package_hash")
        else: seen_pkg.add(ph)
        if not _HASH_RE.match(str(sh or "")): errors.append(f"{tag}_bad_seed_hash")
        elif sh in seen_seed: errors.append(f"{tag}_duplicate_seed_hash")
        else: seen_seed.add(sh)
        if _HASH_RE.match(str(ph or "")) and sh==ph: errors.append(f"{tag}_seed_hash_equals_package_hash")
        pop=e.get("population_size"); sample=e.get("sample_size"); defective=e.get("defective_count")
        if not _is_pos_int(pop): errors.append(f"{tag}_bad_population_size")
        if not _is_pos_int(sample): errors.append(f"{tag}_bad_sample_size")
        if not _is_nonneg_int(defective): errors.append(f"{tag}_bad_defective_count")
        if _is_pos_int(pop) and _is_pos_int(sample) and sample>pop:
            errors.append(f"{tag}_sample_exceeds_population")
        if _is_pos_int(sample) and _is_nonneg_int(defective) and defective>sample:
            errors.append(f"{tag}_defective_exceeds_sample")
        rate=None
        if _is_pos_int(sample) and _is_nonneg_int(defective) and defective<=sample:
            rate=defective/sample
        declared=e.get("declared_defect_rate")
        if not _is_rate(declared): errors.append(f"{tag}_bad_declared_defect_rate")
        elif rate is not None and abs(declared-rate)>0.001:
            errors.append(f"{tag}_declared_defect_rate_mismatch")
        max_rate=e.get("max_defect_rate")
        if not _is_rate(max_rate): errors.append(f"{tag}_bad_max_defect_rate")
        min_sample=e.get("min_sample_size")
        if not _is_pos_int(min_sample): errors.append(f"{tag}_bad_min_sample_size")
        sampled=_parse_dt(e.get("sampled_at"))
        if sampled is None: errors.append(f"{tag}_bad_sampled_at")
        elif checked is not None and sampled>checked: errors.append(f"{tag}_sampled_after_checked")
        status=e.get("status")
        if status not in STATUSES: errors.append(f"{tag}_bad_status")
        note=e.get("note")
        if status in ("draft","invalid"):
            attention.append(sid)
            if not isinstance(note,str) or not note.strip(): errors.append(f"{tag}_note_required")
        elif status=="sealed":
            if note is not None: errors.append(f"{tag}_sealed_must_not_have_note")
            ok=True
            if _is_pos_int(sample) and _is_pos_int(min_sample) and sample<min_sample:
                undersampled.append(sid); errors.append(f"{tag}_sealed_but_undersampled"); ok=False
            if rate is not None and _is_rate(max_rate) and rate>max_rate:
                over_defect.append(sid); errors.append(f"{tag}_sealed_but_over_defect"); ok=False
            if ok and proof in PROOFS: covered.add(proof)
        if e.get("counts_toward_proof") is not False: errors.append(f"{tag}_counts_toward_proof_must_be_false")
        if e.get("deletion_executed") is not False: errors.append(f"{tag}_deletion_executed_must_be_false")
    missing=[p for p in PROOFS if p not in covered]
    out["missing_proofs"]=missing; out["attention_ids"]=attention
    out["undersampled_ids"]=undersampled; out["over_defect_ids"]=over_defect
    if missing: warnings.append("missing_proofs:"+",".join(missing))
    if attention: warnings.append("attention:"+",".join(str(x) for x in attention))
    if undersampled: warnings.append("undersampled:"+",".join(str(x) for x in undersampled))
    if over_defect: warnings.append("over_defect:"+",".join(str(x) for x in over_defect))
    if reg.get("declared_total")!=len(entries): errors.append("declared_total_mismatch")
    if reg.get("declared_missing_proofs")!=missing: errors.append("declared_missing_proofs_mismatch")
    if reg.get("declared_attention")!=len(attention): errors.append("declared_attention_mismatch")
    if reg.get("declared_undersampled")!=len(undersampled): errors.append("declared_undersampled_mismatch")
    if reg.get("declared_over_defect")!=len(over_defect): errors.append("declared_over_defect_mismatch")
    claim_ok = bool(entries) and not missing and not warnings and not errors
    if reg.get("public_claim") is True and not claim_ok: errors.append("public_claim_not_allowed")
    if reg.get("public_claim") not in (True,False): errors.append("bad_public_claim")
    if "sampling_hash" in reg and reg.get("sampling_hash")!=_hash(reg): errors.append("sampling_hash_mismatch")
    out["valid"]=not errors and not warnings
    return out
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"valid":False,"warnings":["no_sampling_register"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 1
    try:
        reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc:
        print(json.dumps({"valid":False,"errors":[f"unreadable:{type(exc).__name__}"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 2
    out=validate(reg); print(json.dumps(out,ensure_ascii=False)); return 0 if out["valid"] else 1
if __name__=="__main__": sys.exit(main())
