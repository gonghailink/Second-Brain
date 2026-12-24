#!/usr/bin/env python3
"""备份四证承载介质磨损册校验（图纸行:备份0/4，只本地只读，永不联网/删除/解密）。
分工：targets 管存放目标、archive 管归档形态、offline 管离线副本；
本件专管四证备份包所躺的介质有没有耗尽——写寿命磨损率、介质年龄，
防包还「在」但盘已磨穿/老化、声明磨损率自己说了算。
介质健康 != 已备份 != 可恢复：flips_true_number/restorable 恒 false，
真数仍 0/4，price=null；synthetic 永不计真，空册明报 no_media_register。
口径：media_id 唯一；proof_ref 只许 sync/decrypt/keep2/version，
四证各须至少一条 sealed、磨损不超宿主上限、年龄不超宿主上限才算覆盖，
缺证派生 missing_proofs 点名；media_type 只许 ssd/hdd/tape/optical/usb-flash；
package_hash/serial_hash 64hex 各自全册唯一且不得相同
（序列号哈希不许拿包哈希充数）；rated_write_cycles 正整数、
used_write_cycles 非负整数（bool 冒充判错）；
磨损率派生复算——declared_wear_pct 须等于 used*100/rated（容差 0.1），
超宿主声明 max_wear_pct（1-99）逐件进 worn_ids 警告且不算覆盖，
恰等于上限算覆盖；installed_at 带时区、不晚于 checked_at，
声明年龄 declared_age_days 须等于派生整天数，
超宿主声明 max_age_days（30-3650）逐件进 aged_ids 警告且不算覆盖；
status 只许 sealed/draft/invalid，draft/invalid 须实文 note 且进
attention_ids、不算覆盖，sealed 不许带 note；
counts_toward_proof/deletion_executed 恒 false；
checked_at 超 36 小时明报 stale_media_register；
media_hash 规范 JSON 复算防改口；凭证字段递归拒绝只报字段名不回显；
public_claim 只许册非空、四证齐、无警告、无错误。
退出码 0 对平四证齐 / 1 无效·缺证·警告·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-media-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
STATUSES = ("sealed", "draft", "invalid")
MEDIA_TYPES = ("ssd", "hdd", "tape", "optical", "usb-flash")
REQUIRED_KEYS = {"media_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","max_wear_pct","max_age_days","entries","declared_total","declared_missing_proofs","declared_attention","declared_worn","declared_aged","public_claim","media_hash","price"}
ENTRY_KEYS = {"media_id","proof_ref","package_hash","serial_hash","media_type","rated_write_cycles","used_write_cycles","declared_wear_pct","installed_at","declared_age_days","status","note","counts_toward_proof","deletion_executed"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key")
_ID_RE = re.compile(r"^media-\d{4}-\d{2}-\d{2}$")
_MID_RE = re.compile(r"^med-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
_HASH_RE = re.compile(r"^[0-9a-f]{64}$")
def _parse_dt(t):
    if not isinstance(t,str): return None
    try: dt=datetime.fromisoformat(t.replace("Z","+00:00"))
    except ValueError: return None
    return dt if dt.tzinfo is not None else None
def _is_pos_int(v): return isinstance(v,int) and not isinstance(v,bool) and v>0
def _is_nonneg_int(v): return isinstance(v,int) and not isinstance(v,bool) and v>=0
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
    body={k:v for k,v in reg.items() if k!="media_hash"}
    return hashlib.sha256(json.dumps(body,sort_keys=True,ensure_ascii=False,separators=(",",":")).encode()).hexdigest()
def validate(reg, now=None):
    now = now or datetime.now(CST)
    errors=[]; warnings=[]
    out={"valid":False,"errors":errors,"warnings":warnings,"true_number":"0/4","price":None,
         "flips_true_number":False,"restorable":False,"missing_proofs":[],"attention_ids":[],"worn_ids":[],"aged_ids":[]}
    if not isinstance(reg,dict):
        errors.append("register_not_object"); return out
    cred=_credential_fields(reg)
    if cred: errors.append("credential_fields:"+",".join(sorted(cred)))
    if set(reg)!=REQUIRED_KEYS:
        errors.append(f"keys_mismatch:missing={sorted(REQUIRED_KEYS-set(reg))},extra={sorted(set(reg)-REQUIRED_KEYS)}")
    if reg.get("media_version")!=VERSION: errors.append("bad_version")
    if reg.get("kind")!=KIND: errors.append("bad_kind")
    if not _ID_RE.match(str(reg.get("register_id",""))): errors.append("bad_register_id")
    checked=_parse_dt(reg.get("checked_at"))
    if checked is None: errors.append("bad_checked_at")
    elif checked>now+timedelta(minutes=5): errors.append("checked_at_in_future")
    elif now-checked>timedelta(hours=36): warnings.append("stale_media_register")
    for f in ("compiled_by","verified_by"):
        if reg.get(f) not in SEATS: errors.append(f"bad_{f}")
    if reg.get("compiled_by")==reg.get("verified_by"): errors.append("compiler_equals_verifier")
    if reg.get("synthetic") is not False: errors.append("synthetic_not_counted")
    if reg.get("price") is not None: errors.append("price_must_be_null")
    max_wear=reg.get("max_wear_pct")
    if not _is_pos_int(max_wear) or max_wear>99: errors.append("bad_max_wear_pct"); max_wear=None
    max_age=reg.get("max_age_days")
    if not _is_pos_int(max_age) or not 30<=max_age<=3650: errors.append("bad_max_age_days"); max_age=None
    entries=reg.get("entries")
    if not isinstance(entries,list):
        errors.append("entries_not_list"); entries=[]
    if not entries: warnings.append("no_media_register")
    seen_ids=set(); seen_pkg=set(); seen_serial=set()
    attention=[]; worn=[]; aged=[]; covered=set()
    for i,e in enumerate(entries):
        tag=f"entry[{i}]"
        if not isinstance(e,dict): errors.append(f"{tag}_not_object"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"{tag}_keys_mismatch")
        mid=e.get("media_id")
        if not _MID_RE.match(str(mid or "")): errors.append(f"{tag}_bad_media_id")
        elif mid in seen_ids: errors.append(f"{tag}_duplicate_media_id")
        else: seen_ids.add(mid)
        proof=e.get("proof_ref")
        if proof not in PROOFS: errors.append(f"{tag}_bad_proof_ref")
        ph=e.get("package_hash")
        if not _HASH_RE.match(str(ph or "")): errors.append(f"{tag}_bad_package_hash")
        elif ph in seen_pkg: errors.append(f"{tag}_duplicate_package_hash")
        else: seen_pkg.add(ph)
        sh=e.get("serial_hash")
        if not _HASH_RE.match(str(sh or "")): errors.append(f"{tag}_bad_serial_hash")
        elif sh in seen_serial: errors.append(f"{tag}_duplicate_serial_hash")
        else: seen_serial.add(sh)
        if ph is not None and ph==sh: errors.append(f"{tag}_serial_equals_package")
        if e.get("media_type") not in MEDIA_TYPES: errors.append(f"{tag}_bad_media_type")
        rated=e.get("rated_write_cycles"); used=e.get("used_write_cycles")
        if not _is_pos_int(rated): errors.append(f"{tag}_bad_rated_write_cycles")
        if not _is_nonneg_int(used): errors.append(f"{tag}_bad_used_write_cycles")
        wear=None
        if _is_pos_int(rated) and _is_nonneg_int(used):
            wear=used*100.0/rated
            declared=e.get("declared_wear_pct")
            if isinstance(declared,bool) or not isinstance(declared,(int,float)) or abs(declared-wear)>0.1:
                errors.append(f"{tag}_declared_wear_pct_mismatch")
        installed=_parse_dt(e.get("installed_at"))
        age_days=None
        if installed is None: errors.append(f"{tag}_bad_installed_at")
        elif checked is not None and installed>checked: errors.append(f"{tag}_installed_after_checked")
        elif checked is not None:
            age_days=(checked-installed).days
            if e.get("declared_age_days")!=age_days: errors.append(f"{tag}_declared_age_days_mismatch")
        status=e.get("status")
        if status not in STATUSES: errors.append(f"{tag}_bad_status")
        note=e.get("note")
        if status in ("draft","invalid"):
            attention.append(mid)
            if not isinstance(note,str) or not note.strip(): errors.append(f"{tag}_note_required")
        elif status=="sealed":
            if note is not None: errors.append(f"{tag}_sealed_must_not_have_note")
            healthy=True
            if wear is not None and max_wear is not None and wear>max_wear:
                worn.append(mid); healthy=False
            if age_days is not None and max_age is not None and age_days>max_age:
                aged.append(mid); healthy=False
            if healthy and proof in PROOFS and wear is not None and age_days is not None:
                covered.add(proof)
        if e.get("counts_toward_proof") is not False: errors.append(f"{tag}_counts_toward_proof_must_be_false")
        if e.get("deletion_executed") is not False: errors.append(f"{tag}_deletion_executed_must_be_false")
    missing=[p for p in PROOFS if p not in covered]
    out["missing_proofs"]=missing; out["attention_ids"]=attention
    out["worn_ids"]=worn; out["aged_ids"]=aged
    if missing: warnings.append("missing_proofs:"+",".join(missing))
    if attention: warnings.append("attention:"+",".join(str(x) for x in attention))
    if worn: warnings.append("worn_media:"+",".join(str(x) for x in worn))
    if aged: warnings.append("aged_media:"+",".join(str(x) for x in aged))
    if reg.get("declared_total")!=len(entries): errors.append("declared_total_mismatch")
    if reg.get("declared_missing_proofs")!=missing: errors.append("declared_missing_proofs_mismatch")
    if reg.get("declared_attention")!=len(attention): errors.append("declared_attention_mismatch")
    if reg.get("declared_worn")!=len(worn): errors.append("declared_worn_mismatch")
    if reg.get("declared_aged")!=len(aged): errors.append("declared_aged_mismatch")
    claim_ok = bool(entries) and not missing and not warnings and not errors
    if reg.get("public_claim") is True and not claim_ok: errors.append("public_claim_not_allowed")
    if reg.get("public_claim") not in (True,False): errors.append("bad_public_claim")
    if "media_hash" in reg and reg.get("media_hash")!=_hash(reg): errors.append("media_hash_mismatch")
    out["valid"]=not errors and not warnings
    return out
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"valid":False,"warnings":["no_media_register"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 1
    try:
        reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc:
        print(json.dumps({"valid":False,"errors":[f"unreadable:{type(exc).__name__}"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 2
    out=validate(reg); print(json.dumps(out,ensure_ascii=False)); return 0 if out["valid"] else 1
if __name__=="__main__": sys.exit(main())
