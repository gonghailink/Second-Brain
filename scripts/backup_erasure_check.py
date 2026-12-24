"""备份四证纠删码册校验（图纸行:备份0/4，只本地只读，永不联网/删除/解密）。
分工：shards 管分片清单、redundancy 管副本份数、placement 管放置分布、
checksum 管逐对象校验和；本件专管纠删码条带——k 个数据片 + m 个校验片，
任意 k 片可重建，防零校验片冒充纠删保护、单数据片复制冒充纠删、
缺片数超过校验片还声称可重建、容忍度/在场率自己说了算、
旧测量冒充当前条带状况。本件只判定登记，永不执行重建/删除/解密。
纠删达标 != 已备份 != 可恢复：flips_true_number/restorable 恒 false，
真数仍 0/4，price=null；synthetic 永不计真，空册明报 no_erasure_register。
口径：erasure_id 唯一；proof_ref 只许 sync/decrypt/keep2/version，
四证各须至少一条 sealed 且纠删达标才算覆盖，缺证派生 missing_proofs；
stripe_hash/erasure_receipt_hash 64hex 各自全册唯一且不得相同；
data_shards k 须 >=2（k=1 是复制不是纠删，本面独有），
parity_shards m 须 >=1（零校验无纠删保护），bool 冒充判错；
三派生复算——declared_total_shards 须等于 k+m、
declared_missing_shards 须等于 (k+m)-present_shards、
declared_present_pct 须等于 present*100/(k+m)（容差 0.1），
declared_surplus_shards 须等于 present-k（重建门槛以上余量，可为负）；
present 不许超 k+m；
sealed 覆盖须 missing<=m（缺片不超校验片才可重建，超了逐件 unready，
本面独有）且 present>=k 且校验占比 m*100/(k+m)>=宿主 min_parity_pct
（10-50，放宽冒充判错）且 present_pct>=宿主 min_present_pct（50-100）
且测量年龄<=宿主 max_age_hours（1-720），恰等于界限算覆盖，
否则逐件进 unready_ids 警告且不算覆盖；
measured_at 带时区不晚于 checked_at，declared_age_hours 派生整小时；
status 只许 sealed/draft/invalid，draft/invalid 须实文 note 进 attention_ids；
counts_toward_proof/deletion_executed 恒 false；
checked_at 超 36 小时明报 stale_erasure_register；
erasure_hash 规范 JSON 复算；凭证字段递归拒绝只报字段名；
public_claim 只许册非空、四证齐、无警告、无错误。
退出码 0 对平四证齐 / 1 无效·缺证·警告·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-erasure-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
STATUSES = ("sealed", "draft", "invalid")
REQUIRED_KEYS = {"erasure_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","min_parity_pct","min_present_pct","max_age_hours","entries","declared_total","declared_missing_proofs","declared_attention","declared_unready","public_claim","erasure_hash","price"}
ENTRY_KEYS = {"erasure_id","proof_ref","stripe_hash","erasure_receipt_hash","data_shards","parity_shards","present_shards","declared_total_shards","declared_missing_shards","declared_present_pct","declared_surplus_shards","measured_at","declared_age_hours","status","note","counts_toward_proof","deletion_executed"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key","erasure_key","receipt_key","database_url")
_ID_RE = re.compile(r"^erasure-\d{4}-\d{2}-\d{2}$")
_EID_RE = re.compile(r"^erasure-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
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
    body={k:v for k,v in reg.items() if k!="erasure_hash"}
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
    if reg.get("erasure_version")!=VERSION: errors.append("bad_version")
    if reg.get("kind")!=KIND: errors.append("bad_kind")
    if not _ID_RE.match(str(reg.get("register_id",""))): errors.append("bad_register_id")
    checked=_parse_dt(reg.get("checked_at"))
    if checked is None: errors.append("bad_checked_at")
    elif checked>now+timedelta(minutes=5): errors.append("checked_at_in_future")
    elif now-checked>timedelta(hours=36): warnings.append("stale_erasure_register")
    for f in ("compiled_by","verified_by"):
        if reg.get(f) not in SEATS: errors.append(f"bad_{f}")
    if reg.get("compiled_by")==reg.get("verified_by"): errors.append("compiler_equals_verifier")
    if reg.get("synthetic") is not False: errors.append("synthetic_not_counted")
    if reg.get("price") is not None: errors.append("price_must_be_null")
    min_parity=reg.get("min_parity_pct")
    if not _is_num(min_parity) or not 10<=min_parity<=50:
        errors.append("bad_min_parity_pct"); min_parity=None
    min_present=reg.get("min_present_pct")
    if not _is_num(min_present) or not 50<=min_present<=100:
        errors.append("bad_min_present_pct"); min_present=None
    max_age=reg.get("max_age_hours")
    if not _is_int(max_age) or not 1<=max_age<=720:
        errors.append("bad_max_age_hours"); max_age=None
    entries=reg.get("entries")
    if not isinstance(entries,list):
        errors.append("entries_not_list"); entries=[]
    if not entries: warnings.append("no_erasure_register")
    seen_ids=set(); seen_stripe=set(); seen_rep=set()
    attention=[]; unready=[]; covered=set()
    for i,e in enumerate(entries):
        tag=f"entry[{i}]"
        if not isinstance(e,dict): errors.append(f"{tag}_not_object"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"{tag}_keys_mismatch")
        eid=e.get("erasure_id")
        if not _EID_RE.match(str(eid or "")): errors.append(f"{tag}_bad_erasure_id")
        elif eid in seen_ids: errors.append(f"{tag}_duplicate_erasure_id")
        else: seen_ids.add(eid)
        proof=e.get("proof_ref")
        if proof not in PROOFS: errors.append(f"{tag}_bad_proof_ref")
        sh=e.get("stripe_hash")
        if not _HASH_RE.match(str(sh or "")): errors.append(f"{tag}_bad_stripe_hash")
        elif sh in seen_stripe: errors.append(f"{tag}_duplicate_stripe_hash")
        else: seen_stripe.add(sh)
        rh=e.get("erasure_receipt_hash")
        if not _HASH_RE.match(str(rh or "")): errors.append(f"{tag}_bad_erasure_receipt_hash")
        elif rh in seen_rep: errors.append(f"{tag}_duplicate_erasure_receipt_hash")
        else: seen_rep.add(rh)
        if sh is not None and sh==rh: errors.append(f"{tag}_receipt_equals_stripe")
        k=e.get("data_shards"); m=e.get("parity_shards"); present=e.get("present_shards")
        if not _is_int(k) or k<2: errors.append(f"{tag}_data_shards_must_be_at_least_two"); k=None
        if not _is_int(m) or m<1: errors.append(f"{tag}_parity_shards_must_be_at_least_one"); m=None
        if not _is_int(present) or present<0: errors.append(f"{tag}_bad_present_shards"); present=None
        present_pct=None; parity_pct=None; missing_n=None
        if k is not None and m is not None and present is not None:
            total=k+m
            if present>total: errors.append(f"{tag}_present_exceeds_total")
            else:
                missing_n=total-present
                present_pct=present*100/total
                parity_pct=m*100/total
                if e.get("declared_total_shards")!=total:
                    errors.append(f"{tag}_declared_total_shards_mismatch")
                if e.get("declared_missing_shards")!=missing_n:
                    errors.append(f"{tag}_declared_missing_shards_mismatch")
                dpp=e.get("declared_present_pct")
                if not _is_num(dpp) or abs(dpp-present_pct)>0.1:
                    errors.append(f"{tag}_declared_present_pct_mismatch")
                if e.get("declared_surplus_shards")!=present-k:
                    errors.append(f"{tag}_declared_surplus_shards_mismatch")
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
            ready=(missing_n is not None and m is not None and missing_n<=m
                   and present is not None and k is not None and present>=k
                   and parity_pct is not None and min_parity is not None and parity_pct>=min_parity
                   and present_pct is not None and min_present is not None and present_pct>=min_present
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
    if "erasure_hash" in reg and reg.get("erasure_hash")!=_hash(reg): errors.append("erasure_hash_mismatch")
    out["valid"]=not errors and not warnings
    return out
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"valid":False,"warnings":["no_erasure_register"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 1
    try:
        reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc:
        print(json.dumps({"valid":False,"errors":[f"unreadable:{type(exc).__name__}"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 2
    out=validate(reg); print(json.dumps(out,ensure_ascii=False)); return 0 if out["valid"] else 1
if __name__=="__main__": sys.exit(main())
