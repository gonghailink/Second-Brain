#!/usr/bin/env python3
"""备份四证写入围栏册校验（图纸行:备份0/4，只本地只读，永不联网/删除/解密）。
分工：custody 管谁保管、rotation 管轮换、isolation 管租户隔离；
本件专管四证备份包的旧写入者有没有被围栏挡住——脑裂/僵尸写入者
拿旧 epoch 还能不能覆盖新包、旧写入者吊销完没有，
防双写互相覆盖冒充备份成功、声明围栏率/未吊销数自己说了算、
多年前围栏冒充当前防护。本件只判定登记，永不执行删除。
围栏齐 != 已备份 != 可恢复：flips_true_number/restorable 恒 false，
真数仍 0/4，price=null；synthetic 永不计真，空册明报 no_fencing_register。
口径：fence_id 唯一；proof_ref 只许 sync/decrypt/keep2/version，
四证各须至少一条 sealed 且围栏达标才算覆盖，缺证派生 missing_proofs 点名；
package_hash/fence_receipt_hash 64hex 各自全册唯一且不得相同；
writers_total 正整数、writers_fenced 0..total、
stale_writers 0..total、revoked_writers 0..stale（bool 冒充 int 判错）；
declared_fenced_pct 须等于 fenced*100/total（容差 0.1）、
declared_unrevoked 须等于 stale-revoked，派生复算不许自己说了算；
epoch 派生：current_epoch/min_accepted_epoch 正整数且 min<=current，
declared_epoch_span 须等于 current-min（旧 epoch 还被接受的跨度）；
sealed 覆盖须围栏率>=宿主声明 min_fenced_pct（50-100）
且未吊销旧写入者为 0 且 epoch 跨度不超宿主声明 max_epoch_span（0-10）
且围栏年龄不超宿主声明 max_fence_age_days（7-365），
否则逐件进 unready_ids 警告且不算覆盖，恰等于下限/上限算覆盖；
fenced_at 带时区、不晚于 checked_at，declared_age_days 须等于派生整天数；
status 只许 sealed/draft/invalid，draft/invalid 须实文 note 且进
attention_ids、不算覆盖，sealed 不许带 note；
counts_toward_proof/deletion_executed 恒 false；
checked_at 超 36 小时明报 stale_fencing_register；
fencing_hash 规范 JSON 复算防改口；凭证字段递归拒绝只报字段名不回显；
public_claim 只许册非空、四证齐、无警告、无错误。
退出码 0 对平四证齐 / 1 无效·缺证·警告·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-fencing-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
STATUSES = ("sealed", "draft", "invalid")
REQUIRED_KEYS = {"fencing_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","min_fenced_pct","max_fence_age_days","max_epoch_span","entries","declared_total","declared_missing_proofs","declared_attention","declared_unready","public_claim","fencing_hash","price"}
ENTRY_KEYS = {"fence_id","proof_ref","package_hash","fence_receipt_hash","writers_total","writers_fenced","declared_fenced_pct","stale_writers","revoked_writers","declared_unrevoked","current_epoch","min_accepted_epoch","declared_epoch_span","fenced_at","declared_age_days","status","note","counts_toward_proof","deletion_executed"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key","fence_key","receipt_key")
_ID_RE = re.compile(r"^fencing-\d{4}-\d{2}-\d{2}$")
_EID_RE = re.compile(r"^fnc-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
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
    body={k:v for k,v in reg.items() if k!="fencing_hash"}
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
    if reg.get("fencing_version")!=VERSION: errors.append("bad_version")
    if reg.get("kind")!=KIND: errors.append("bad_kind")
    if not _ID_RE.match(str(reg.get("register_id",""))): errors.append("bad_register_id")
    checked=_parse_dt(reg.get("checked_at"))
    if checked is None: errors.append("bad_checked_at")
    elif checked>now+timedelta(minutes=5): errors.append("checked_at_in_future")
    elif now-checked>timedelta(hours=36): warnings.append("stale_fencing_register")
    for f in ("compiled_by","verified_by"):
        if reg.get(f) not in SEATS: errors.append(f"bad_{f}")
    if reg.get("compiled_by")==reg.get("verified_by"): errors.append("compiler_equals_verifier")
    if reg.get("synthetic") is not False: errors.append("synthetic_not_counted")
    if reg.get("price") is not None: errors.append("price_must_be_null")
    min_ack=reg.get("min_fenced_pct")
    if not _is_num(min_ack) or not 50<=min_ack<=100:
        errors.append("bad_min_fenced_pct"); min_ack=None
    max_age=reg.get("max_fence_age_days")
    if not _is_int(max_age) or not 7<=max_age<=365:
        errors.append("bad_max_fence_age_days"); max_age=None
    max_span=reg.get("max_epoch_span")
    if not _is_int(max_span) or not 0<=max_span<=10:
        errors.append("bad_max_epoch_span"); max_span=None
    entries=reg.get("entries")
    if not isinstance(entries,list):
        errors.append("entries_not_list"); entries=[]
    if not entries: warnings.append("no_fencing_register")
    seen_ids=set(); seen_pkg=set(); seen_rep=set()
    attention=[]; unready=[]; covered=set()
    for i,e in enumerate(entries):
        tag=f"entry[{i}]"
        if not isinstance(e,dict): errors.append(f"{tag}_not_object"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"{tag}_keys_mismatch")
        eid=e.get("fence_id")
        if not _EID_RE.match(str(eid or "")): errors.append(f"{tag}_bad_fence_id")
        elif eid in seen_ids: errors.append(f"{tag}_duplicate_fence_id")
        else: seen_ids.add(eid)
        proof=e.get("proof_ref")
        if proof not in PROOFS: errors.append(f"{tag}_bad_proof_ref")
        ph=e.get("package_hash")
        if not _HASH_RE.match(str(ph or "")): errors.append(f"{tag}_bad_package_hash")
        elif ph in seen_pkg: errors.append(f"{tag}_duplicate_package_hash")
        else: seen_pkg.add(ph)
        rh=e.get("fence_receipt_hash")
        if not _HASH_RE.match(str(rh or "")): errors.append(f"{tag}_bad_fence_receipt_hash")
        elif rh in seen_rep: errors.append(f"{tag}_duplicate_fence_receipt_hash")
        else: seen_rep.add(rh)
        if ph is not None and ph==rh: errors.append(f"{tag}_receipt_equals_package")
        total=e.get("writers_total"); fenced=e.get("writers_fenced")
        stale=e.get("stale_writers"); revoked=e.get("revoked_writers")
        fenced_pct=None; unrevoked=None
        if not _is_int(total) or total<=0:
            errors.append(f"{tag}_bad_writers_total"); total=None
        if not _is_int(fenced) or fenced<0 or (total is not None and fenced>total):
            errors.append(f"{tag}_bad_writers_fenced"); fenced=None
        if not _is_int(stale) or stale<0 or (total is not None and stale>total):
            errors.append(f"{tag}_bad_stale_writers"); stale=None
        if not _is_int(revoked) or revoked<0 or (stale is not None and revoked>stale):
            errors.append(f"{tag}_bad_revoked_writers"); revoked=None
        if total is not None and fenced is not None:
            fenced_pct=fenced*100.0/total
            declared_cov=e.get("declared_fenced_pct")
            if not _is_num(declared_cov) or abs(declared_cov-fenced_pct)>0.1:
                errors.append(f"{tag}_declared_fenced_pct_mismatch")
        if stale is not None and revoked is not None:
            unrevoked=stale-revoked
            if e.get("declared_unrevoked")!=unrevoked:
                errors.append(f"{tag}_declared_unrevoked_mismatch")
        cur_ep=e.get("current_epoch"); min_ep=e.get("min_accepted_epoch"); span=None
        if not _is_int(cur_ep) or cur_ep<=0:
            errors.append(f"{tag}_bad_current_epoch"); cur_ep=None
        if not _is_int(min_ep) or min_ep<=0 or (cur_ep is not None and min_ep>cur_ep):
            errors.append(f"{tag}_bad_min_accepted_epoch"); min_ep=None
        if cur_ep is not None and min_ep is not None:
            span=cur_ep-min_ep
            if e.get("declared_epoch_span")!=span:
                errors.append(f"{tag}_declared_epoch_span_mismatch")
        fenced_at=_parse_dt(e.get("fenced_at"))
        age_days=None
        if fenced_at is None: errors.append(f"{tag}_bad_fenced_at")
        elif checked is not None and fenced_at>checked: errors.append(f"{tag}_fenced_after_checked")
        elif checked is not None:
            age_days=(checked-fenced_at).days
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
            ready = (fenced_pct is not None and min_ack is not None and fenced_pct>=min_ack
                     and unrevoked==0
                     and span is not None and max_span is not None and span<=max_span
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
    if "fencing_hash" in reg and reg.get("fencing_hash")!=_hash(reg): errors.append("fencing_hash_mismatch")
    out["valid"]=not errors and not warnings
    return out
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"valid":False,"warnings":["no_fencing_register"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 1
    try:
        reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc:
        print(json.dumps({"valid":False,"errors":[f"unreadable:{type(exc).__name__}"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 2
    out=validate(reg); print(json.dumps(out,ensure_ascii=False)); return 0 if out["valid"] else 1
if __name__=="__main__": sys.exit(main())
