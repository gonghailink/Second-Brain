"""备份四证孤儿对象册校验（图纸行:备份0/4，只本地只读，永不联网/删除/解密）。
分工：manifest 管包清单、gc 管回收登记、dedup 管去重、catalog 管对象目录；
本件专管孤儿对象——存储里存在却无任何清单引用的残留对象，
防孤儿堆积冒充有效备份容量、孤儿占比自己说了算、
零孤儿却报孤儿字节/天数自相矛盾、旧扫描冒充当前状况。
本件只判定登记，永不执行删除/解密，孤儿清理下发不在本件。
孤儿清零 != 已备份 != 可恢复：flips_true_number/restorable 恒 false，
真数仍 0/4，price=null；synthetic 永不计真，空册明报 no_orphan_register。
口径：orphan_id 唯一；proof_ref 只许 sync/decrypt/keep2/version，
四证各须至少一条 sealed 且孤儿达标才算覆盖，缺证派生 missing_proofs；
store_hash/orphan_receipt_hash 64hex 各自全册唯一且不得相同；
total_objects 正整数、referenced_objects 非负整数不许超 total（bool 冒充判错），
三派生复算——declared_orphan_objects 须等于 total-referenced、
declared_orphan_pct 须等于 orphan*100/total（容差 0.1）、
declared_orphan_byte_pct 须等于 orphan_bytes*100/total_bytes（容差 0.1）；
total_bytes 正整数、orphan_bytes 非负整数不许超 total_bytes；
一致性闸——孤儿对象为零时 orphan_bytes 与 oldest_orphan_days 必须为零，
孤儿对象大于零时 oldest_orphan_days 必须为正（有孤儿却报零天自相矛盾）；
sealed 覆盖须 orphan_pct<=宿主 max_orphan_pct（0-10，放宽冒充判错）
且 orphan_byte_pct<=宿主 max_orphan_byte_pct（0-10）
且 oldest_orphan_days<=宿主 max_oldest_orphan_days（1-365）
且扫描年龄<=宿主 max_age_hours（1-720），恰等于界限算覆盖，
否则逐件进 unready_ids 警告且不算覆盖；
scanned_at 带时区不晚于 checked_at，declared_age_hours 派生整小时；
status 只许 sealed/draft/invalid，draft/invalid 须实文 note 进 attention_ids；
counts_toward_proof/deletion_executed 恒 false；
checked_at 超 36 小时明报 stale_orphan_register；
orphan_hash 规范 JSON 复算；凭证字段递归拒绝只报字段名；
public_claim 只许册非空、四证齐、无警告、无错误。
退出码 0 对平四证齐 / 1 无效·缺证·警告·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-orphan-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
STATUSES = ("sealed", "draft", "invalid")
REQUIRED_KEYS = {"orphan_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","max_orphan_pct","max_orphan_byte_pct","max_oldest_orphan_days","max_age_hours","entries","declared_total","declared_missing_proofs","declared_attention","declared_unready","public_claim","orphan_hash","price"}
ENTRY_KEYS = {"orphan_id","proof_ref","store_hash","orphan_receipt_hash","total_objects","referenced_objects","declared_orphan_objects","declared_orphan_pct","total_bytes","orphan_bytes","declared_orphan_byte_pct","oldest_orphan_days","scanned_at","declared_age_hours","status","note","counts_toward_proof","deletion_executed"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key","orphan_key","receipt_key","database_url")
_ID_RE = re.compile(r"^orphan-\d{4}-\d{2}-\d{2}$")
_EID_RE = re.compile(r"^orphan-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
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
    body={k:v for k,v in reg.items() if k!="orphan_hash"}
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
    if reg.get("orphan_version")!=VERSION: errors.append("bad_version")
    if reg.get("kind")!=KIND: errors.append("bad_kind")
    if not _ID_RE.match(str(reg.get("register_id",""))): errors.append("bad_register_id")
    checked=_parse_dt(reg.get("checked_at"))
    if checked is None: errors.append("bad_checked_at")
    elif checked>now+timedelta(minutes=5): errors.append("checked_at_in_future")
    elif now-checked>timedelta(hours=36): warnings.append("stale_orphan_register")
    for f in ("compiled_by","verified_by"):
        if reg.get(f) not in SEATS: errors.append(f"bad_{f}")
    if reg.get("compiled_by")==reg.get("verified_by"): errors.append("compiler_equals_verifier")
    if reg.get("synthetic") is not False: errors.append("synthetic_not_counted")
    if reg.get("price") is not None: errors.append("price_must_be_null")
    max_pct=reg.get("max_orphan_pct")
    if not _is_num(max_pct) or not 0<=max_pct<=10:
        errors.append("bad_max_orphan_pct"); max_pct=None
    max_byte_pct=reg.get("max_orphan_byte_pct")
    if not _is_num(max_byte_pct) or not 0<=max_byte_pct<=10:
        errors.append("bad_max_orphan_byte_pct"); max_byte_pct=None
    max_oldest=reg.get("max_oldest_orphan_days")
    if not _is_int(max_oldest) or not 1<=max_oldest<=365:
        errors.append("bad_max_oldest_orphan_days"); max_oldest=None
    max_age=reg.get("max_age_hours")
    if not _is_int(max_age) or not 1<=max_age<=720:
        errors.append("bad_max_age_hours"); max_age=None
    entries=reg.get("entries")
    if not isinstance(entries,list):
        errors.append("entries_not_list"); entries=[]
    if not entries: warnings.append("no_orphan_register")
    seen_ids=set(); seen_store=set(); seen_rep=set()
    attention=[]; unready=[]; covered=set()
    for i,e in enumerate(entries):
        tag=f"entry[{i}]"
        if not isinstance(e,dict): errors.append(f"{tag}_not_object"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"{tag}_keys_mismatch")
        eid=e.get("orphan_id")
        if not _EID_RE.match(str(eid or "")): errors.append(f"{tag}_bad_orphan_id")
        elif eid in seen_ids: errors.append(f"{tag}_duplicate_orphan_id")
        else: seen_ids.add(eid)
        proof=e.get("proof_ref")
        if proof not in PROOFS: errors.append(f"{tag}_bad_proof_ref")
        sh=e.get("store_hash")
        if not _HASH_RE.match(str(sh or "")): errors.append(f"{tag}_bad_store_hash")
        elif sh in seen_store: errors.append(f"{tag}_duplicate_store_hash")
        else: seen_store.add(sh)
        rh=e.get("orphan_receipt_hash")
        if not _HASH_RE.match(str(rh or "")): errors.append(f"{tag}_bad_orphan_receipt_hash")
        elif rh in seen_rep: errors.append(f"{tag}_duplicate_orphan_receipt_hash")
        else: seen_rep.add(rh)
        if sh is not None and sh==rh: errors.append(f"{tag}_receipt_equals_store")
        total=e.get("total_objects"); ref=e.get("referenced_objects")
        if not _is_int(total) or total<=0: errors.append(f"{tag}_bad_total_objects"); total=None
        if not _is_int(ref) or ref<0: errors.append(f"{tag}_bad_referenced_objects"); ref=None
        orphan=None; orphan_pct=None
        if total is not None and ref is not None:
            if ref>total: errors.append(f"{tag}_referenced_exceeds_total")
            else:
                orphan=total-ref; orphan_pct=orphan*100/total
                if e.get("declared_orphan_objects")!=orphan:
                    errors.append(f"{tag}_declared_orphan_objects_mismatch")
                dop=e.get("declared_orphan_pct")
                if not _is_num(dop) or abs(dop-orphan_pct)>0.1:
                    errors.append(f"{tag}_declared_orphan_pct_mismatch")
        total_bytes=e.get("total_bytes"); orphan_bytes=e.get("orphan_bytes")
        if not _is_int(total_bytes) or total_bytes<=0: errors.append(f"{tag}_bad_total_bytes"); total_bytes=None
        if not _is_int(orphan_bytes) or orphan_bytes<0: errors.append(f"{tag}_bad_orphan_bytes"); orphan_bytes=None
        orphan_byte_pct=None
        if total_bytes is not None and orphan_bytes is not None:
            if orphan_bytes>total_bytes: errors.append(f"{tag}_orphan_bytes_exceed_total")
            else:
                orphan_byte_pct=orphan_bytes*100/total_bytes
                dobp=e.get("declared_orphan_byte_pct")
                if not _is_num(dobp) or abs(dobp-orphan_byte_pct)>0.1:
                    errors.append(f"{tag}_declared_orphan_byte_pct_mismatch")
        oldest=e.get("oldest_orphan_days")
        if not _is_int(oldest) or oldest<0: errors.append(f"{tag}_bad_oldest_orphan_days"); oldest=None
        if orphan is not None and oldest is not None:
            if orphan==0 and (orphan_bytes not in (0,None) or oldest!=0):
                errors.append(f"{tag}_zero_orphan_inconsistent")
            if orphan>0 and oldest==0:
                errors.append(f"{tag}_orphan_without_age")
        scanned=_parse_dt(e.get("scanned_at")); age=None
        if scanned is None: errors.append(f"{tag}_bad_scanned_at")
        elif checked is not None:
            if scanned>checked: errors.append(f"{tag}_scanned_after_checked")
            else:
                age=int((checked-scanned).total_seconds())//3600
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
            ready=(orphan_pct is not None and max_pct is not None and orphan_pct<=max_pct
                   and orphan_byte_pct is not None and max_byte_pct is not None and orphan_byte_pct<=max_byte_pct
                   and oldest is not None and max_oldest is not None and oldest<=max_oldest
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
    if "orphan_hash" in reg and reg.get("orphan_hash")!=_hash(reg): errors.append("orphan_hash_mismatch")
    out["valid"]=not errors and not warnings
    return out
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"valid":False,"warnings":["no_orphan_register"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 1
    try:
        reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc:
        print(json.dumps({"valid":False,"errors":[f"unreadable:{type(exc).__name__}"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 2
    out=validate(reg); print(json.dumps(out,ensure_ascii=False)); return 0 if out["valid"] else 1
if __name__=="__main__": sys.exit(main())
