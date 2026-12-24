"""备份四证代理心跳册校验（图纸行:备份0/4，只本地只读，永不联网/删除/解密）。
分工：alerts 管告警、freshness 管数据新鲜、schedule 管排期；
本件专管备份代理心跳——代理有没有真在跳、漏跳多少、沉默代理有没有藏、
最长心跳间隔有没有超限、零代理冒充测过心跳。
本件只判定登记，永不执行探活/重启/删除/解密。
心跳达标 != 已备份 != 可恢复：flips_true_number/restorable 恒 false，
真数仍 0/4，price=null；synthetic 永不计真，空册明报 no_heartbeat_register。
口径：heartbeat_id 唯一；proof_ref 只许 sync/decrypt/keep2/version，
四证各须至少一条 sealed 且心跳达标才算覆盖，缺证派生 missing_proofs；
agent_hash/heartbeat_receipt_hash 64hex 各自全册唯一且不得相同；
agents_total 须为正（零代理不许冒充测过，本面独有），
beating_agents 非负且不许超 total，
expected_beats 须为正、received_beats 非负且不许超 expected
（多收的心跳不许拿来抵漏跳，本面独有），
longest_gap_minutes 非负，bool 冒充判错；
三派生复算——declared_beating_pct 须等于 beating*100/total（容差 0.1）、
declared_missed_pct 须等于 (expected-received)*100/expected（容差 0.1）、
declared_silent_agents 须等于 total-beating（沉默代理不许藏，本面独有）；
sealed 覆盖须 beating_pct>=宿主 min_beating_pct（90-100，放宽冒充判错）
且 missed_pct<=宿主 max_missed_pct（0-10）
且 silent_agents==0（沉默代理零容忍闸，本面独有）
且 longest_gap_minutes<=宿主 max_gap_minutes（1-1440）
且测量年龄<=宿主 max_age_hours（1-720），恰等于界限算覆盖，
否则逐件进 unready_ids 警告且不算覆盖；
measured_at 带时区不晚于 checked_at，declared_age_hours 派生整小时；
status 只许 sealed/draft/invalid，draft/invalid 须实文 note 进 attention_ids；
counts_toward_proof/deletion_executed 恒 false；
checked_at 超 36 小时明报 stale_heartbeat_register；
heartbeat_hash 规范 JSON 复算；凭证字段递归拒绝只报字段名；
public_claim 只许册非空、四证齐、无警告、无错误。
退出码 0 对平四证齐 / 1 无效·缺证·警告·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-heartbeat-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
STATUSES = ("sealed", "draft", "invalid")
REQUIRED_KEYS = {"heartbeat_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","min_beating_pct","max_missed_pct","max_gap_minutes","max_age_hours","entries","declared_total","declared_missing_proofs","declared_attention","declared_unready","public_claim","heartbeat_hash","price"}
ENTRY_KEYS = {"heartbeat_id","proof_ref","agent_hash","heartbeat_receipt_hash","agents_total","beating_agents","expected_beats","received_beats","longest_gap_minutes","declared_beating_pct","declared_missed_pct","declared_silent_agents","measured_at","declared_age_hours","status","note","counts_toward_proof","deletion_executed"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key","heartbeat_key","agent_key","database_url")
_ID_RE = re.compile(r"^heartbeat-\d{4}-\d{2}-\d{2}$")
_EID_RE = re.compile(r"^heartbeat-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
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
    body={k:v for k,v in reg.items() if k!="heartbeat_hash"}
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
    if reg.get("heartbeat_version")!=VERSION: errors.append("bad_version")
    if reg.get("kind")!=KIND: errors.append("bad_kind")
    if not _ID_RE.match(str(reg.get("register_id",""))): errors.append("bad_register_id")
    checked=_parse_dt(reg.get("checked_at"))
    if checked is None: errors.append("bad_checked_at")
    elif checked>now+timedelta(minutes=5): errors.append("checked_at_in_future")
    elif now-checked>timedelta(hours=36): warnings.append("stale_heartbeat_register")
    for f in ("compiled_by","verified_by"):
        if reg.get(f) not in SEATS: errors.append(f"bad_{f}")
    if reg.get("compiled_by")==reg.get("verified_by"): errors.append("compiler_equals_verifier")
    if reg.get("synthetic") is not False: errors.append("synthetic_not_counted")
    if reg.get("price") is not None: errors.append("price_must_be_null")
    min_beating=reg.get("min_beating_pct")
    if not _is_num(min_beating) or not 90<=min_beating<=100:
        errors.append("bad_min_beating_pct"); min_beating=None
    max_missed=reg.get("max_missed_pct")
    if not _is_num(max_missed) or not 0<=max_missed<=10:
        errors.append("bad_max_missed_pct"); max_missed=None
    max_gap=reg.get("max_gap_minutes")
    if not _is_int(max_gap) or not 1<=max_gap<=1440:
        errors.append("bad_max_gap_minutes"); max_gap=None
    max_age=reg.get("max_age_hours")
    if not _is_int(max_age) or not 1<=max_age<=720:
        errors.append("bad_max_age_hours"); max_age=None
    entries=reg.get("entries")
    if not isinstance(entries,list):
        errors.append("entries_not_list"); entries=[]
    if not entries: warnings.append("no_heartbeat_register")
    seen_ids=set(); seen_agent=set(); seen_rep=set()
    attention=[]; unready=[]; covered=set()
    for i,e in enumerate(entries):
        tag=f"entry[{i}]"
        if not isinstance(e,dict): errors.append(f"{tag}_not_object"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"{tag}_keys_mismatch")
        eid=e.get("heartbeat_id")
        if not _EID_RE.match(str(eid or "")): errors.append(f"{tag}_bad_heartbeat_id")
        elif eid in seen_ids: errors.append(f"{tag}_duplicate_heartbeat_id")
        else: seen_ids.add(eid)
        proof=e.get("proof_ref")
        if proof not in PROOFS: errors.append(f"{tag}_bad_proof_ref")
        ah=e.get("agent_hash")
        if not _HASH_RE.match(str(ah or "")): errors.append(f"{tag}_bad_agent_hash")
        elif ah in seen_agent: errors.append(f"{tag}_duplicate_agent_hash")
        else: seen_agent.add(ah)
        rh=e.get("heartbeat_receipt_hash")
        if not _HASH_RE.match(str(rh or "")): errors.append(f"{tag}_bad_heartbeat_receipt_hash")
        elif rh in seen_rep: errors.append(f"{tag}_duplicate_heartbeat_receipt_hash")
        else: seen_rep.add(rh)
        if ah is not None and ah==rh: errors.append(f"{tag}_receipt_equals_agent")
        total=e.get("agents_total"); beating=e.get("beating_agents")
        expected=e.get("expected_beats"); received=e.get("received_beats")
        gap=e.get("longest_gap_minutes")
        if not _is_int(total) or total<1: errors.append(f"{tag}_agents_total_must_be_positive"); total=None
        if not _is_int(beating) or beating<0: errors.append(f"{tag}_bad_beating_agents"); beating=None
        elif total is not None and beating>total: errors.append(f"{tag}_beating_exceeds_total")
        if not _is_int(expected) or expected<1: errors.append(f"{tag}_expected_beats_must_be_positive"); expected=None
        if not _is_int(received) or received<0: errors.append(f"{tag}_bad_received_beats"); received=None
        elif expected is not None and received>expected: errors.append(f"{tag}_received_exceeds_expected")
        if not _is_int(gap) or gap<0: errors.append(f"{tag}_bad_longest_gap_minutes"); gap=None
        beating_pct=None; missed_pct=None; silent=None
        if total is not None and beating is not None and expected is not None and received is not None:
            beating_pct=beating*100/total
            missed_pct=(expected-received)*100/expected
            silent=total-beating
            for field,val in (("declared_beating_pct",beating_pct),("declared_missed_pct",missed_pct)):
                dv=e.get(field)
                if not _is_num(dv) or abs(dv-val)>0.1:
                    errors.append(f"{tag}_{field}_mismatch")
            if e.get("declared_silent_agents")!=silent:
                errors.append(f"{tag}_declared_silent_agents_mismatch")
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
            ready=(beating_pct is not None and min_beating is not None and beating_pct>=min_beating
                   and missed_pct is not None and max_missed is not None and missed_pct<=max_missed
                   and silent==0
                   and gap is not None and max_gap is not None and gap<=max_gap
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
    if "heartbeat_hash" in reg and reg.get("heartbeat_hash")!=_hash(reg): errors.append("heartbeat_hash_mismatch")
    out["valid"]=not errors and not warnings
    return out
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"valid":False,"warnings":["no_heartbeat_register"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 1
    try:
        reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc:
        print(json.dumps({"valid":False,"errors":[f"unreadable:{type(exc).__name__}"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 2
    out=validate(reg); print(json.dumps(out,ensure_ascii=False)); return 0 if out["valid"] else 1
if __name__=="__main__": sys.exit(main())
