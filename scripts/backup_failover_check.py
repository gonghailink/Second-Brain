"""备份四证故障切换册校验（图纸行:备份0/4，只本地只读，永不联网/删除/解密）。
分工：replication 管持续复制、placement 管放置分布、redundancy 管份数、
drills 管演练登记；本件专管故障切换就绪——主节点倒下时备用节点
真能接管没有，防备用节点挂名冒充可接管、就绪率自己说了算、
双主（split-brain）藏着不报、切换滞后/数据丢失窗口超门槛冒充近实时、
旧测量冒充当前就绪。本件只判定登记，永不执行切换/删除/解密。
切换就绪 != 已备份 != 可恢复：flips_true_number/restorable 恒 false，
真数仍 0/4，price=null；synthetic 永不计真，空册明报 no_failover_register。
口径：failover_id 唯一；proof_ref 只许 sync/decrypt/keep2/version，
四证各须至少一条 sealed 且切换达标才算覆盖，缺证派生 missing_proofs；
primary_hash/failover_receipt_hash 64hex 各自全册唯一且不得相同；
total_standbys 正整数、ready_standbys 非负整数不许超 total（bool 冒充判错），
双派生复算——declared_unready_standbys 须等于 total-ready、
declared_ready_pct 须等于 ready*100/total（容差 0.1）；
primary_count 必须恰为 1（0 主无主可切、>1 双主脑裂，均判错，本面独有）；
failover_lag_seconds/data_loss_seconds 非负整数；
一致性闸——ready 为零时 lag 与 data_loss 必须为零（无可接管者却报
切换滞后自相矛盾），ready 大于零时 lag 必须为正（切换不可能零耗时）；
sealed 覆盖须 ready_pct>=宿主 min_ready_pct（50-100，放宽冒充判错）
且 ready_standbys>=1（零就绪永不覆盖，不设容忍）
且 failover_lag_seconds<=宿主 max_lag_seconds（1-86400）
且 data_loss_seconds<=宿主 max_data_loss_seconds（0-86400）
且测量年龄<=宿主 max_age_hours（1-720），恰等于界限算覆盖，
否则逐件进 unready_ids 警告且不算覆盖；
measured_at 带时区不晚于 checked_at，declared_age_hours 派生整小时；
status 只许 sealed/draft/invalid，draft/invalid 须实文 note 进 attention_ids；
counts_toward_proof/deletion_executed 恒 false；
checked_at 超 36 小时明报 stale_failover_register；
failover_hash 规范 JSON 复算；凭证字段递归拒绝只报字段名；
public_claim 只许册非空、四证齐、无警告、无错误。
退出码 0 对平四证齐 / 1 无效·缺证·警告·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-failover-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
STATUSES = ("sealed", "draft", "invalid")
REQUIRED_KEYS = {"failover_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","min_ready_pct","max_lag_seconds","max_data_loss_seconds","max_age_hours","entries","declared_total","declared_missing_proofs","declared_attention","declared_unready","public_claim","failover_hash","price"}
ENTRY_KEYS = {"failover_id","proof_ref","primary_hash","failover_receipt_hash","primary_count","total_standbys","ready_standbys","declared_unready_standbys","declared_ready_pct","failover_lag_seconds","data_loss_seconds","measured_at","declared_age_hours","status","note","counts_toward_proof","deletion_executed"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key","failover_key","receipt_key","database_url")
_ID_RE = re.compile(r"^failover-\d{4}-\d{2}-\d{2}$")
_EID_RE = re.compile(r"^failover-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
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
    body={k:v for k,v in reg.items() if k!="failover_hash"}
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
    if reg.get("failover_version")!=VERSION: errors.append("bad_version")
    if reg.get("kind")!=KIND: errors.append("bad_kind")
    if not _ID_RE.match(str(reg.get("register_id",""))): errors.append("bad_register_id")
    checked=_parse_dt(reg.get("checked_at"))
    if checked is None: errors.append("bad_checked_at")
    elif checked>now+timedelta(minutes=5): errors.append("checked_at_in_future")
    elif now-checked>timedelta(hours=36): warnings.append("stale_failover_register")
    for f in ("compiled_by","verified_by"):
        if reg.get(f) not in SEATS: errors.append(f"bad_{f}")
    if reg.get("compiled_by")==reg.get("verified_by"): errors.append("compiler_equals_verifier")
    if reg.get("synthetic") is not False: errors.append("synthetic_not_counted")
    if reg.get("price") is not None: errors.append("price_must_be_null")
    min_ready=reg.get("min_ready_pct")
    if not _is_num(min_ready) or not 50<=min_ready<=100:
        errors.append("bad_min_ready_pct"); min_ready=None
    max_lag=reg.get("max_lag_seconds")
    if not _is_int(max_lag) or not 1<=max_lag<=86400:
        errors.append("bad_max_lag_seconds"); max_lag=None
    max_loss=reg.get("max_data_loss_seconds")
    if not _is_int(max_loss) or not 0<=max_loss<=86400:
        errors.append("bad_max_data_loss_seconds"); max_loss=None
    max_age=reg.get("max_age_hours")
    if not _is_int(max_age) or not 1<=max_age<=720:
        errors.append("bad_max_age_hours"); max_age=None
    entries=reg.get("entries")
    if not isinstance(entries,list):
        errors.append("entries_not_list"); entries=[]
    if not entries: warnings.append("no_failover_register")
    seen_ids=set(); seen_primary=set(); seen_rep=set()
    attention=[]; unready=[]; covered=set()
    for i,e in enumerate(entries):
        tag=f"entry[{i}]"
        if not isinstance(e,dict): errors.append(f"{tag}_not_object"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"{tag}_keys_mismatch")
        eid=e.get("failover_id")
        if not _EID_RE.match(str(eid or "")): errors.append(f"{tag}_bad_failover_id")
        elif eid in seen_ids: errors.append(f"{tag}_duplicate_failover_id")
        else: seen_ids.add(eid)
        proof=e.get("proof_ref")
        if proof not in PROOFS: errors.append(f"{tag}_bad_proof_ref")
        ph=e.get("primary_hash")
        if not _HASH_RE.match(str(ph or "")): errors.append(f"{tag}_bad_primary_hash")
        elif ph in seen_primary: errors.append(f"{tag}_duplicate_primary_hash")
        else: seen_primary.add(ph)
        rh=e.get("failover_receipt_hash")
        if not _HASH_RE.match(str(rh or "")): errors.append(f"{tag}_bad_failover_receipt_hash")
        elif rh in seen_rep: errors.append(f"{tag}_duplicate_failover_receipt_hash")
        else: seen_rep.add(rh)
        if ph is not None and ph==rh: errors.append(f"{tag}_receipt_equals_primary")
        pc=e.get("primary_count")
        if not _is_int(pc) or pc!=1: errors.append(f"{tag}_primary_count_must_be_one")
        total=e.get("total_standbys"); ready_n=e.get("ready_standbys")
        if not _is_int(total) or total<=0: errors.append(f"{tag}_bad_total_standbys"); total=None
        if not _is_int(ready_n) or ready_n<0: errors.append(f"{tag}_bad_ready_standbys"); ready_n=None
        ready_pct=None
        if total is not None and ready_n is not None:
            if ready_n>total: errors.append(f"{tag}_ready_exceeds_total")
            else:
                ready_pct=ready_n*100/total
                if e.get("declared_unready_standbys")!=total-ready_n:
                    errors.append(f"{tag}_declared_unready_standbys_mismatch")
                drp=e.get("declared_ready_pct")
                if not _is_num(drp) or abs(drp-ready_pct)>0.1:
                    errors.append(f"{tag}_declared_ready_pct_mismatch")
        lag=e.get("failover_lag_seconds"); loss=e.get("data_loss_seconds")
        if not _is_int(lag) or lag<0: errors.append(f"{tag}_bad_failover_lag_seconds"); lag=None
        if not _is_int(loss) or loss<0: errors.append(f"{tag}_bad_data_loss_seconds"); loss=None
        if ready_n is not None and lag is not None and loss is not None:
            if ready_n==0 and (lag!=0 or loss!=0):
                errors.append(f"{tag}_zero_ready_inconsistent")
            if ready_n>0 and lag==0:
                errors.append(f"{tag}_zero_lag_implausible")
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
            ready=(ready_pct is not None and min_ready is not None and ready_pct>=min_ready
                   and ready_n is not None and ready_n>=1
                   and lag is not None and max_lag is not None and lag<=max_lag
                   and loss is not None and max_loss is not None and loss<=max_loss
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
    if "failover_hash" in reg and reg.get("failover_hash")!=_hash(reg): errors.append("failover_hash_mismatch")
    out["valid"]=not errors and not warnings
    return out
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"valid":False,"warnings":["no_failover_register"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 1
    try:
        reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc:
        print(json.dumps({"valid":False,"errors":[f"unreadable:{type(exc).__name__}"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 2
    out=validate(reg); print(json.dumps(out,ensure_ascii=False)); return 0 if out["valid"] else 1
if __name__=="__main__": sys.exit(main())
