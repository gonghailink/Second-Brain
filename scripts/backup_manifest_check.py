#!/usr/bin/env python3
"""备份四证包清单册校验（图纸行:备份，只本地只读，永不联网/删除/解密）。
分工：integrity 管整包哈希判定、archive 管冷存索引、journal 管操作时序；
本件专管每证备份包的清单——包里登记了几件、共多少字节、条目哈希有没有重复、
声明数与条目派生对不对得上。清单对平 != 已备份 != 可恢复：
flips_true_number/restorable 恒 false，真数仍 0/4，price=null；
synthetic 永不计真，空册明报 no_manifest_register。
口径：manifest_id/package_hash 唯一；proof_ref 只许 sync/decrypt/keep2/version，
四证各须至少一份 sealed 清单，缺证派生 missing_proofs 点名；
条目只带 name_hash(64hex)+bytes+kind(file/dir)，真实路径/文件名不入册
（条目多字段判错）；同清单内 name_hash 重复判错（同名两件藏不住）；
declared_item_count 须等于条目数、declared_total_bytes 须等于条目 bytes 和，
声明不许自己说了算；dir 条目 bytes 须为 0、file 条目 bytes 须为正整数
（bool 冒充判错），零字节 file 逐件进 zero_byte_items 警告；
空清单（0 条目）判错不冒充证据；status 只许 sealed/draft/invalid，
draft/invalid 须实文 note 且逐件进 attention_manifests，sealed 不许带 note；
counts_toward_proof/deletion_executed 恒 false；
sealed_at 不晚于 checked_at，sealed 超 7 天明报 stale_manifests；
声明计数派生对平；checked_at 超 36 小时明报 stale_manifest_register；
manifest_hash 复算防改口；凭证字段递归拒绝只报字段名不回显；
public_claim 只许册非空、四证齐、无警告。
退出码 0 对平四证齐 / 1 无效·缺证·警告·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-manifest-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
STATUSES = ("sealed", "draft", "invalid")
ITEM_KINDS = ("file", "dir")
REQUIRED_KEYS = {"manifest_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","entries","declared_total","declared_sealed","declared_draft","declared_invalid","public_claim","manifest_hash","price"}
ENTRY_KEYS = {"manifest_id","proof_ref","package_hash","status","items","declared_item_count","declared_total_bytes","sealed_at","note","counts_toward_proof","deletion_executed"}
ITEM_KEYS = {"name_hash","bytes","kind"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key")
_ID_RE = re.compile(r"^manifest-\d{4}-\d{2}-\d{2}$")
_MID_RE = re.compile(r"^mf-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
_HASH_RE = re.compile(r"^[0-9a-f]{64}$")
def _parse_dt(t):
    if not isinstance(t,str): return None
    try: dt=datetime.fromisoformat(t.replace("Z","+00:00"))
    except ValueError: return None
    return dt if dt.tzinfo is not None else None
def _is_int(v): return isinstance(v,int) and not isinstance(v,bool)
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
def manifest_hash(entries):
    canon=json.dumps(entries,ensure_ascii=False,sort_keys=True,separators=(",",":"))
    return hashlib.sha256(canon.encode("utf-8")).hexdigest()
def check_register(reg,now=None):
    errors,warnings=[],[]; now=now or datetime.now(CST)
    if not isinstance(reg,dict): return ["register_not_object"],warnings,{}
    creds=_credential_fields(reg)
    if creds: errors.append(f"credential_fields_rejected:{sorted(creds)}")
    extra=sorted(set(reg)-REQUIRED_KEYS); missing=sorted(REQUIRED_KEYS-set(reg))
    if extra: errors.append(f"extra_keys:{extra}")
    if missing: errors.append(f"missing_keys:{missing}"); return errors,warnings,{}
    if reg["manifest_version"]!=VERSION: errors.append("manifest_version_mismatch")
    if reg["kind"]!=KIND: errors.append("kind_mismatch")
    if not isinstance(reg["register_id"],str) or not _ID_RE.match(reg["register_id"]): errors.append("register_id_invalid")
    if reg["price"] is not None: errors.append("price_must_be_null")
    if reg["synthetic"] is not False: errors.append("synthetic_never_counts")
    if reg["compiled_by"] not in SEATS or reg["verified_by"] not in SEATS: errors.append("seat_invalid")
    elif reg["compiled_by"]==reg["verified_by"]: errors.append("compiler_equals_verifier")
    checked=_parse_dt(reg["checked_at"])
    if checked is None: errors.append("checked_at_invalid")
    else:
        if checked>now+timedelta(minutes=5): errors.append("checked_at_in_future")
        if now-checked>timedelta(hours=36): warnings.append("stale_manifest_register")
    entries=reg["entries"]
    if not isinstance(entries,list): errors.append("entries_not_list"); return errors,warnings,{}
    if not entries: warnings.append("no_manifest_register")
    seen=set(); seen_pkg=set(); counts={"sealed":0,"draft":0,"invalid":0}
    sealed_proofs=set(); attention=[]; stale=[]; zero_byte=[]
    for i,e in enumerate(entries):
        if not isinstance(e,dict): errors.append(f"entry_not_object:{i}"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"entry_keys_invalid:{i}"); continue
        mid=e["manifest_id"]
        if not isinstance(mid,str) or not _MID_RE.match(mid): errors.append(f"manifest_id_invalid:{i}"); continue
        if mid in seen: errors.append(f"manifest_id_duplicate:{mid}")
        seen.add(mid)
        if e["proof_ref"] not in PROOFS: errors.append(f"proof_ref_invalid:{mid}")
        pkg=e["package_hash"]
        if not isinstance(pkg,str) or not _HASH_RE.match(pkg): errors.append(f"package_hash_invalid:{mid}")
        elif pkg in seen_pkg: errors.append(f"package_hash_duplicate:{mid}")
        else: seen_pkg.add(pkg)
        if e["counts_toward_proof"] is not False: errors.append(f"manifest_must_not_count:{mid}")
        if e["deletion_executed"] is not False: errors.append(f"deletion_executed_forbidden:{mid}")
        st=e["status"]
        if st not in STATUSES: errors.append(f"status_invalid:{mid}"); continue
        counts[st]+=1
        sealed_at=_parse_dt(e["sealed_at"]) if e["sealed_at"] is not None else None
        if st=="sealed":
            if e["note"] is not None: errors.append(f"sealed_must_not_have_note:{mid}")
            if sealed_at is None: errors.append(f"sealed_at_required:{mid}")
            elif checked and sealed_at>checked: errors.append(f"sealed_after_checked:{mid}")
            if e["proof_ref"] in PROOFS: sealed_proofs.add(e["proof_ref"])
            if checked and sealed_at and checked-sealed_at>timedelta(days=7): stale.append(mid)
        else:
            attention.append(mid)
            if not isinstance(e["note"],str) or not e["note"].strip():
                errors.append(f"unsealed_requires_note:{mid}")
            if e["sealed_at"] is not None: errors.append(f"unsealed_must_not_have_sealed_at:{mid}")
        items=e["items"]
        if not isinstance(items,list): errors.append(f"items_not_list:{mid}"); continue
        if not items: errors.append(f"empty_manifest_not_evidence:{mid}")
        names=set(); total_bytes=0; items_ok=True
        for j,it in enumerate(items):
            if not isinstance(it,dict) or set(it)!=ITEM_KEYS:
                errors.append(f"item_keys_invalid:{mid}:{j}"); items_ok=False; continue
            nh=it["name_hash"]
            if not isinstance(nh,str) or not _HASH_RE.match(nh):
                errors.append(f"name_hash_invalid:{mid}:{j}"); items_ok=False; continue
            if nh in names: errors.append(f"name_hash_duplicate:{mid}")
            names.add(nh)
            if it["kind"] not in ITEM_KINDS:
                errors.append(f"item_kind_invalid:{mid}:{j}"); items_ok=False; continue
            b=it["bytes"]
            if not _is_int(b) or b<0:
                errors.append(f"item_bytes_invalid:{mid}:{j}"); items_ok=False; continue
            if it["kind"]=="dir" and b!=0: errors.append(f"dir_bytes_must_be_zero:{mid}:{j}")
            if it["kind"]=="file" and b==0: zero_byte.append(f"{mid}:{j}")
            total_bytes+=b
        if items_ok:
            dc=e["declared_item_count"]
            if not _is_int(dc): errors.append(f"declared_item_count_not_int:{mid}")
            elif dc!=len(items): errors.append(f"declared_item_count_mismatch:{mid}:{dc}!={len(items)}")
            db=e["declared_total_bytes"]
            if not _is_int(db): errors.append(f"declared_total_bytes_not_int:{mid}")
            elif db!=total_bytes: errors.append(f"declared_total_bytes_mismatch:{mid}:{db}!={total_bytes}")
    missing_proofs=[p for p in PROOFS if p not in sealed_proofs]
    if missing_proofs: warnings.append(f"missing_proofs:{missing_proofs}")
    if attention: warnings.append(f"attention_manifests:{sorted(attention)}")
    if stale: warnings.append(f"stale_manifests:{sorted(stale)}")
    if zero_byte: warnings.append(f"zero_byte_items:{sorted(zero_byte)}")
    for key,derived in (("declared_total",len(entries)),("declared_sealed",counts["sealed"]),
                        ("declared_draft",counts["draft"]),("declared_invalid",counts["invalid"])):
        v=reg[key]
        if not _is_int(v): errors.append(f"{key}_not_int")
        elif v!=derived: errors.append(f"{key}_mismatch:{v}!={derived}")
    if reg["manifest_hash"]!=manifest_hash(entries): errors.append("manifest_hash_mismatch")
    if not isinstance(reg["public_claim"],bool): errors.append("public_claim_not_bool")
    elif reg["public_claim"] is True and (missing_proofs or not entries or warnings):
        errors.append("public_claim_not_allowed")
    derived={"total":len(entries),**counts,"sealed_proofs":sorted(sealed_proofs),
             "missing_proofs":missing_proofs,"attention_manifests":sorted(attention),
             "stale_manifests":sorted(stale),"zero_byte_items":sorted(zero_byte),
             "true_number":"0/4","restorable":False,"flips_true_number":False,"price":None}
    return errors,warnings,derived
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"status":"no_manifest_register","true_number":"0/4","restorable":False,"flips_true_number":False,"price":None},ensure_ascii=False)); return 1
    try: reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc: print(json.dumps({"status":"unreadable","error":type(exc).__name__})); return 2
    errors,warnings,derived=check_register(reg)
    ok=not errors and not warnings and derived.get("total",0)>0
    print(json.dumps({"status":"ok" if ok else "not_ok","errors":errors,"warnings":warnings,**derived},ensure_ascii=False))
    return 0 if ok else 1
if __name__=="__main__": sys.exit(main())
