#!/usr/bin/env python3
"""备份四证外部锚定册校验（图纸行:备份0/4，只本地只读，永不联网/删除/解密）。
分工：integrity 管包内完整性、journal 管日志、lineage 管血缘；
本件专管每证备份包哈希有没有锚到外部账本留痕（防事后悄悄换包改口）。
锚定对平 != 已备份 != 可恢复：flips_true_number/restorable 恒 false，
真数仍 0/4，price=null；synthetic 永不计真，空册明报 no_anchors_register。
口径：anchor_id 唯一；proof_ref 只许 sync/decrypt/keep2/version，
四证各须至少一条 sealed 锚定登记才算覆盖，缺证派生 missing_proofs 点名；
package_hash/receipt_hash 须 64hex 且不得相同（回执不能拿包哈希充数），
receipt_hash 全册唯一（同一回执不许重复登记充两证）；
anchored_at 带时区、不早于 sealed_at、不晚于 checked_at，
锚定延迟 declared_delay_hours 须等于派生 (anchored-sealed) 小时数容差0.01，
延迟超宿主声明 max_delay_hours(1..168) 进 late_ids 警告且不算覆盖；
status 只许 sealed/draft/invalid，draft/invalid 须实文 note 且进 attention_ids、
不算覆盖，sealed 不许带 note；checked_at 超36小时明报 stale_anchors_register；
anchors_hash 规范 JSON 复算防改口；凭证字段递归拒绝只报字段名不回显；
public_claim 只许册非空、四证齐、无警告、无错误。
退出码 0 对平四证齐 / 1 无效·缺证·警告·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-anchors-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
STATUSES = ("sealed", "draft", "invalid")
REQUIRED_KEYS = {"anchors_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","entries","declared_total","declared_missing_proofs","declared_late","declared_attention","public_claim","anchors_hash","price"}
ENTRY_KEYS = {"anchor_id","proof_ref","package_hash","receipt_hash","sealed_at","anchored_at","max_delay_hours","declared_delay_hours","status","note","counts_toward_proof","deletion_executed"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key")
_ID_RE = re.compile(r"^anchors-\d{4}-\d{2}-\d{2}$")
_AID_RE = re.compile(r"^anchor-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
_HEX_RE = re.compile(r"^[0-9a-f]{64}$")
def _parse_dt(t):
    if not isinstance(t,str): return None
    try: dt=datetime.fromisoformat(t.replace("Z","+00:00"))
    except ValueError: return None
    return dt if dt.tzinfo is not None else None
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
    body={k:v for k,v in reg.items() if k!="anchors_hash"}
    return hashlib.sha256(json.dumps(body,sort_keys=True,ensure_ascii=False,separators=(",",":")).encode()).hexdigest()
def validate(reg, now=None):
    now = now or datetime.now(CST)
    errors=[]; warnings=[]
    out={"valid":False,"errors":errors,"warnings":warnings,"true_number":"0/4","price":None,
         "flips_true_number":False,"restorable":False,"missing_proofs":[],"late_ids":[],"attention_ids":[]}
    if not isinstance(reg,dict):
        errors.append("register_not_object"); return out
    cred=_credential_fields(reg)
    if cred: errors.append("credential_fields:"+",".join(sorted(cred)))
    if set(reg)!=REQUIRED_KEYS:
        errors.append(f"keys_mismatch:missing={sorted(REQUIRED_KEYS-set(reg))},extra={sorted(set(reg)-REQUIRED_KEYS)}")
    if reg.get("anchors_version")!=VERSION: errors.append("bad_version")
    if reg.get("kind")!=KIND: errors.append("bad_kind")
    if not _ID_RE.match(str(reg.get("register_id",""))): errors.append("bad_register_id")
    checked=_parse_dt(reg.get("checked_at"))
    if checked is None: errors.append("bad_checked_at")
    elif checked>now+timedelta(minutes=5): errors.append("checked_at_in_future")
    elif now-checked>timedelta(hours=36): warnings.append("stale_anchors_register")
    for f in ("compiled_by","verified_by"):
        if reg.get(f) not in SEATS: errors.append(f"bad_{f}")
    if reg.get("compiled_by")==reg.get("verified_by"): errors.append("compiler_equals_verifier")
    if reg.get("synthetic") is not False: errors.append("synthetic_not_counted")
    if reg.get("price") is not None: errors.append("price_must_be_null")
    entries=reg.get("entries")
    if not isinstance(entries,list):
        errors.append("entries_not_list"); entries=[]
    if not entries: warnings.append("no_anchors_register")
    seen_ids=set(); seen_receipts=set(); covered=set(); late=[]; attention=[]
    for i,e in enumerate(entries):
        tag=f"entry[{i}]"
        if not isinstance(e,dict): errors.append(f"{tag}_not_object"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"{tag}_keys_mismatch")
        aid=e.get("anchor_id")
        if not _AID_RE.match(str(aid or "")): errors.append(f"{tag}_bad_anchor_id")
        elif aid in seen_ids: errors.append(f"{tag}_duplicate_anchor_id")
        else: seen_ids.add(aid)
        proof=e.get("proof_ref")
        if proof not in PROOFS: errors.append(f"{tag}_bad_proof_ref")
        pkg=e.get("package_hash"); rec=e.get("receipt_hash")
        if not _HEX_RE.match(str(pkg or "")): errors.append(f"{tag}_bad_package_hash")
        if not _HEX_RE.match(str(rec or "")): errors.append(f"{tag}_bad_receipt_hash")
        elif rec in seen_receipts: errors.append(f"{tag}_duplicate_receipt_hash")
        else: seen_receipts.add(rec)
        if pkg and rec and pkg==rec: errors.append(f"{tag}_receipt_equals_package")
        max_delay=e.get("max_delay_hours")
        if not _is_num(max_delay) or max_delay<1 or max_delay>168: errors.append(f"{tag}_bad_max_delay_hours")
        sealed=_parse_dt(e.get("sealed_at")); anchored=_parse_dt(e.get("anchored_at"))
        delay=None; on_time=None
        if sealed is None: errors.append(f"{tag}_bad_sealed_at")
        if anchored is None: errors.append(f"{tag}_bad_anchored_at")
        if sealed is not None and anchored is not None:
            if anchored<sealed: errors.append(f"{tag}_anchored_before_sealed")
            else:
                delay=(anchored-sealed).total_seconds()/3600.0
                if not _is_num(e.get("declared_delay_hours")) or abs(e["declared_delay_hours"]-delay)>0.01:
                    errors.append(f"{tag}_declared_delay_hours_mismatch")
                if _is_num(max_delay): on_time = delay<=max_delay
            if checked is not None and anchored>checked: errors.append(f"{tag}_anchored_after_checked")
        if delay is None and not _is_num(e.get("declared_delay_hours")):
            errors.append(f"{tag}_bad_declared_delay_hours")
        status=e.get("status")
        if status not in STATUSES: errors.append(f"{tag}_bad_status")
        note=e.get("note")
        if status in ("draft","invalid"):
            attention.append(aid)
            if not isinstance(note,str) or not note.strip(): errors.append(f"{tag}_note_required")
        elif status=="sealed":
            if note is not None: errors.append(f"{tag}_sealed_must_not_have_note")
            if on_time:
                if proof in PROOFS: covered.add(proof)
            elif on_time is False:
                late.append(aid)
        if e.get("counts_toward_proof") is not False: errors.append(f"{tag}_counts_toward_proof_must_be_false")
        if e.get("deletion_executed") is not False: errors.append(f"{tag}_deletion_executed_must_be_false")
    missing=[p for p in PROOFS if p not in covered]
    out["missing_proofs"]=missing; out["late_ids"]=late; out["attention_ids"]=attention
    if missing: warnings.append("missing_proofs:"+",".join(missing))
    if late: warnings.append("late:"+",".join(str(x) for x in late))
    if attention: warnings.append("attention:"+",".join(str(x) for x in attention))
    if reg.get("declared_total")!=len(entries): errors.append("declared_total_mismatch")
    if reg.get("declared_missing_proofs")!=missing: errors.append("declared_missing_proofs_mismatch")
    if reg.get("declared_late")!=len(late): errors.append("declared_late_mismatch")
    if reg.get("declared_attention")!=len(attention): errors.append("declared_attention_mismatch")
    claim_ok = bool(entries) and not missing and not warnings and not errors
    if reg.get("public_claim") is True and not claim_ok: errors.append("public_claim_not_allowed")
    if reg.get("public_claim") not in (True,False): errors.append("bad_public_claim")
    if "anchors_hash" in reg and reg.get("anchors_hash")!=_hash(reg): errors.append("anchors_hash_mismatch")
    out["valid"]=not errors and not warnings
    return out
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"valid":False,"warnings":["no_anchors_register"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 1
    try:
        reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc:
        print(json.dumps({"valid":False,"errors":[f"unreadable:{type(exc).__name__}"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 2
    out=validate(reg); print(json.dumps(out,ensure_ascii=False)); return 0 if out["valid"] else 1
if __name__=="__main__": sys.exit(main())
