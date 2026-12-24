"""备份四证成本治理册校验（图纸行:备份0/4，只本地只读，永不联网/删除/解密）。
分工：quota 管容量配额、bandwidth 管带宽、egress 管出流量、tiering 管分层；
本件专管备份成本——月成本有没有超预算、环比涨幅有没有失控、
单位成本（每 GB）有没有自己说了算、旧账单冒充当前成本。
本件只判定登记，永不付款/删除/解密，成本处置下发不在本件。
成本达标 != 已备份 != 可恢复：flips_true_number/restorable 恒 false，
真数仍 0/4，price=null；synthetic 永不计真，空册明报 no_cost_register。
口径：cost_id 唯一；proof_ref 只许 sync/decrypt/keep2/version，
四证各须至少一条 sealed 且成本达标才算覆盖，缺证派生 missing_proofs；
package_hash/cost_receipt_hash 64hex 各自全册唯一且不得相同；
monthly_cost_cents/budget_cents/previous_month_cost_cents/stored_bytes
均为正整数（bool 冒充判错，金额只许整数分不许浮点藏精度）；
三派生复算——declared_budget_used_pct 须等于 cost*100/budget（容差 0.1）、
declared_growth_pct 须等于 (cost-prev)*100/prev（容差 0.1，可为负）、
declared_unit_cost_cents_per_gb 须等于 cost/(stored_bytes/1e9)（容差 0.01）；
一致性闸——成本为零却有存储量判错（免费冒充零成本须走草案说明），
预算为零判错（无预算不许声称成本受控）；
sealed 覆盖须 budget_used_pct<=宿主 max_budget_used_pct（50-100，放宽冒充判错）
且 growth_pct<=宿主 max_growth_pct（0-100）
且账单年龄<=宿主 max_age_hours（1-720），恰等于界限算覆盖，
否则逐件进 unready_ids 警告且不算覆盖；
billed_at 带时区不晚于 checked_at，declared_age_hours 派生整小时；
status 只许 sealed/draft/invalid，draft/invalid 须实文 note 进 attention_ids；
counts_toward_proof/deletion_executed 恒 false；
checked_at 超 36 小时明报 stale_cost_register；
cost_hash 规范 JSON 复算；凭证字段递归拒绝只报字段名；
public_claim 只许册非空、四证齐、无警告、无错误。
退出码 0 对平四证齐 / 1 无效·缺证·警告·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-cost-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
STATUSES = ("sealed", "draft", "invalid")
REQUIRED_KEYS = {"cost_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","max_budget_used_pct","max_growth_pct","max_age_hours","entries","declared_total","declared_missing_proofs","declared_attention","declared_unready","public_claim","cost_hash","price"}
ENTRY_KEYS = {"cost_id","proof_ref","package_hash","cost_receipt_hash","monthly_cost_cents","budget_cents","declared_budget_used_pct","previous_month_cost_cents","declared_growth_pct","stored_bytes","declared_unit_cost_cents_per_gb","billed_at","declared_age_hours","status","note","counts_toward_proof","deletion_executed"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key","cost_key","billing_key","database_url","card_number")
_ID_RE = re.compile(r"^cost-\d{4}-\d{2}-\d{2}$")
_EID_RE = re.compile(r"^cost-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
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
    body={k:v for k,v in reg.items() if k!="cost_hash"}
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
    if reg.get("cost_version")!=VERSION: errors.append("bad_version")
    if reg.get("kind")!=KIND: errors.append("bad_kind")
    if not _ID_RE.match(str(reg.get("register_id",""))): errors.append("bad_register_id")
    checked=_parse_dt(reg.get("checked_at"))
    if checked is None: errors.append("bad_checked_at")
    elif checked>now+timedelta(minutes=5): errors.append("checked_at_in_future")
    elif now-checked>timedelta(hours=36): warnings.append("stale_cost_register")
    for f in ("compiled_by","verified_by"):
        if reg.get(f) not in SEATS: errors.append(f"bad_{f}")
    if reg.get("compiled_by")==reg.get("verified_by"): errors.append("compiler_equals_verifier")
    if reg.get("synthetic") is not False: errors.append("synthetic_not_counted")
    if reg.get("price") is not None: errors.append("price_must_be_null")
    max_used=reg.get("max_budget_used_pct")
    if not _is_num(max_used) or not 50<=max_used<=100:
        errors.append("bad_max_budget_used_pct"); max_used=None
    max_growth=reg.get("max_growth_pct")
    if not _is_num(max_growth) or not 0<=max_growth<=100:
        errors.append("bad_max_growth_pct"); max_growth=None
    max_age=reg.get("max_age_hours")
    if not _is_int(max_age) or not 1<=max_age<=720:
        errors.append("bad_max_age_hours"); max_age=None
    entries=reg.get("entries")
    if not isinstance(entries,list):
        errors.append("entries_not_list"); entries=[]
    if not entries: warnings.append("no_cost_register")
    seen_ids=set(); seen_pkg=set(); seen_rep=set()
    attention=[]; unready=[]; covered=set()
    for i,e in enumerate(entries):
        tag=f"entry[{i}]"
        if not isinstance(e,dict): errors.append(f"{tag}_not_object"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"{tag}_keys_mismatch")
        eid=e.get("cost_id")
        if not _EID_RE.match(str(eid or "")): errors.append(f"{tag}_bad_cost_id")
        elif eid in seen_ids: errors.append(f"{tag}_duplicate_cost_id")
        else: seen_ids.add(eid)
        proof=e.get("proof_ref")
        if proof not in PROOFS: errors.append(f"{tag}_bad_proof_ref")
        ph=e.get("package_hash")
        if not _HASH_RE.match(str(ph or "")): errors.append(f"{tag}_bad_package_hash")
        elif ph in seen_pkg: errors.append(f"{tag}_duplicate_package_hash")
        else: seen_pkg.add(ph)
        rh=e.get("cost_receipt_hash")
        if not _HASH_RE.match(str(rh or "")): errors.append(f"{tag}_bad_cost_receipt_hash")
        elif rh in seen_rep: errors.append(f"{tag}_duplicate_cost_receipt_hash")
        else: seen_rep.add(rh)
        if ph is not None and ph==rh: errors.append(f"{tag}_receipt_equals_package")
        cost=e.get("monthly_cost_cents"); budget=e.get("budget_cents")
        prev=e.get("previous_month_cost_cents"); stored=e.get("stored_bytes")
        if not _is_int(cost) or cost<0: errors.append(f"{tag}_bad_monthly_cost_cents"); cost=None
        if not _is_int(budget) or budget<=0: errors.append(f"{tag}_bad_budget_cents"); budget=None
        if not _is_int(prev) or prev<=0: errors.append(f"{tag}_bad_previous_month_cost_cents"); prev=None
        if not _is_int(stored) or stored<=0: errors.append(f"{tag}_bad_stored_bytes"); stored=None
        used_pct=None; growth_pct=None
        if cost is not None and stored is not None and cost==0:
            errors.append(f"{tag}_zero_cost_with_storage")
        if cost is not None and budget is not None:
            used_pct=cost*100/budget
            dup=e.get("declared_budget_used_pct")
            if not _is_num(dup) or abs(dup-used_pct)>0.1:
                errors.append(f"{tag}_declared_budget_used_pct_mismatch")
        if cost is not None and prev is not None:
            growth_pct=(cost-prev)*100/prev
            dgp=e.get("declared_growth_pct")
            if not _is_num(dgp) or abs(dgp-growth_pct)>0.1:
                errors.append(f"{tag}_declared_growth_pct_mismatch")
        if cost is not None and stored is not None:
            unit=cost/(stored/1e9)
            duc=e.get("declared_unit_cost_cents_per_gb")
            if not _is_num(duc) or abs(duc-unit)>0.01:
                errors.append(f"{tag}_declared_unit_cost_mismatch")
        billed=_parse_dt(e.get("billed_at")); age=None
        if billed is None: errors.append(f"{tag}_bad_billed_at")
        elif checked is not None:
            if billed>checked: errors.append(f"{tag}_billed_after_checked")
            else:
                age=int((checked-billed).total_seconds())//3600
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
            ready=(used_pct is not None and max_used is not None and used_pct<=max_used
                   and growth_pct is not None and max_growth is not None and growth_pct<=max_growth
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
    if "cost_hash" in reg and reg.get("cost_hash")!=_hash(reg): errors.append("cost_hash_mismatch")
    out["valid"]=not errors and not warnings
    return out
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"valid":False,"warnings":["no_cost_register"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 1
    try:
        reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc:
        print(json.dumps({"valid":False,"errors":[f"unreadable:{type(exc).__name__}"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 2
    out=validate(reg); print(json.dumps(out,ensure_ascii=False)); return 0 if out["valid"] else 1
if __name__=="__main__": sys.exit(main())
