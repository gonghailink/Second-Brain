#!/usr/bin/env python3
"""备份血缘校验（图纸行:备份，只本地只读，永不联网/删除/解密）。
分工：backup_custody 管保管链，backup_coverage 管资产×四证覆盖，
backup_targets 管落点，backup_snapshot 管快照登记；
本件专管加密包血缘——全量/增量包的父链是否连续、无环、无孤儿。
血缘对平 != 已备份 != 可恢复：flips_true_number/restorable 恒 false，
真数仍 0/4，price=null；synthetic 永不计真，空册明报 no_lineage_register。
口径：package_id 唯一、package_hash 64hex 全册唯一（同哈希冒充两包判错）；
kind 只许 full/incremental——full 不许带父，incremental 必须带父且父在册内
（孤儿逐件点名 orphan_packages）、父 created_at 严格更早、父链无环；
每包 depth 声明须等于派生（full=0，子=父+1）；同一父的直接子包数声明对平；
声明总数/全量/增量/孤儿数派生对平（bool 冒充 int 判错）；
checked_at 超 36 小时明报 stale_lineage_register；lineage_hash 复算防改口；
凭证字段递归拒绝只报字段名不回显；public_claim 只许无孤儿无陈旧且册非空。
退出码 0 对平无孤儿 / 1 无效·孤儿·环·陈旧·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-lineage-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PKG_KINDS = ("full", "incremental")
REQUIRED_KEYS = {"lineage_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","entries","declared_total","declared_full","declared_incremental","declared_orphans","public_claim","lineage_hash","price"}
ENTRY_KEYS = {"package_id","package_hash","pkg_kind","parent_package_id","created_at","depth","declared_children"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key")
_ID_RE = re.compile(r"^lineage-\d{4}-\d{2}-\d{2}$")
_PKG_RE = re.compile(r"^pkg-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
_HASH_RE = re.compile(r"^[0-9a-f]{64}$")
def _parse_dt(t):
    if not isinstance(t,str): return None
    try: dt=datetime.fromisoformat(t.replace("Z","+00:00"))
    except ValueError: return None
    return dt if dt.tzinfo is not None else None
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
def lineage_hash(entries):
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
    if reg["lineage_version"]!=VERSION: errors.append("lineage_version_mismatch")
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
        if now-checked>timedelta(hours=36): warnings.append("stale_lineage_register")
    entries=reg["entries"]
    if not isinstance(entries,list): errors.append("entries_not_list"); return errors,warnings,{}
    if not entries: warnings.append("no_lineage_register")
    by_id={}; hashes=set(); full=inc=0
    for i,e in enumerate(entries):
        if not isinstance(e,dict): errors.append(f"entry_not_object:{i}"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"entry_keys_invalid:{i}"); continue
        pid=e["package_id"]
        if not isinstance(pid,str) or not _PKG_RE.match(pid): errors.append(f"package_id_invalid:{i}"); continue
        if pid in by_id: errors.append(f"package_id_duplicate:{pid}")
        by_id[pid]=e
        if not isinstance(e["package_hash"],str) or not _HASH_RE.match(e["package_hash"]): errors.append(f"package_hash_invalid:{pid}")
        elif e["package_hash"] in hashes: errors.append(f"package_hash_duplicate:{pid}")
        hashes.add(e["package_hash"])
        if e["pkg_kind"] not in PKG_KINDS: errors.append(f"pkg_kind_invalid:{pid}")
        elif e["pkg_kind"]=="full":
            full+=1
            if e["parent_package_id"] is not None: errors.append(f"full_must_not_have_parent:{pid}")
        else:
            inc+=1
            if not isinstance(e["parent_package_id"],str) or not _PKG_RE.match(e["parent_package_id"]):
                errors.append(f"incremental_parent_required:{pid}")
            elif e["parent_package_id"]==pid: errors.append(f"self_parent:{pid}")
        t=_parse_dt(e["created_at"])
        if t is None: errors.append(f"created_at_invalid:{pid}")
        elif checked and t>checked: errors.append(f"created_after_checked:{pid}")
        for k in ("depth","declared_children"):
            if isinstance(e[k],bool) or not isinstance(e[k],int) or e[k]<0: errors.append(f"{k}_invalid:{pid}")
    orphans=[]; children={pid:0 for pid in by_id}
    for pid,e in by_id.items():
        par=e["parent_package_id"]
        if e["pkg_kind"]=="incremental" and isinstance(par,str) and par!=pid:
            if par not in by_id: orphans.append(pid)
            else:
                children[par]+=1
                tp,tc=_parse_dt(by_id[par]["created_at"]),_parse_dt(e["created_at"])
                if tp and tc and not tp<tc: errors.append(f"parent_not_earlier:{pid}")
    if orphans: warnings.append(f"orphan_packages:{sorted(orphans)}")
    # depth derivation with cycle detection
    depth={}
    def derive(pid,seen):
        if pid in depth: return depth[pid]
        if pid in seen: return None
        e=by_id[pid]; par=e["parent_package_id"]
        if e["pkg_kind"]=="full": d=0
        elif par not in by_id: return None
        else:
            pd=derive(par,seen|{pid})
            if pd is None: return None
            d=pd+1
        depth[pid]=d; return d
    for pid,e in by_id.items():
        d=derive(pid,set())
        if d is None:
            if pid not in orphans: errors.append(f"lineage_cycle_or_broken:{pid}")
        elif isinstance(e["depth"],int) and not isinstance(e["depth"],bool) and e["depth"]!=d:
            errors.append(f"depth_mismatch:{pid}:{e['depth']}!={d}")
        if isinstance(e["declared_children"],int) and not isinstance(e["declared_children"],bool) \
           and e["declared_children"]!=children[pid]:
            errors.append(f"declared_children_mismatch:{pid}")
    for key,derived in (("declared_total",len(entries)),("declared_full",full),
                        ("declared_incremental",inc),("declared_orphans",len(orphans))):
        v=reg[key]
        if isinstance(v,bool) or not isinstance(v,int): errors.append(f"{key}_not_int")
        elif v!=derived: errors.append(f"{key}_mismatch:{v}!={derived}")
    if reg["lineage_hash"]!=lineage_hash(entries): errors.append("lineage_hash_mismatch")
    if not isinstance(reg["public_claim"],bool): errors.append("public_claim_not_bool")
    elif reg["public_claim"] is True and (orphans or not entries or warnings):
        errors.append("public_claim_not_allowed")
    derived={"total":len(entries),"full":full,"incremental":inc,"orphans":sorted(orphans),
             "max_depth":max(depth.values()) if depth else None,
             "true_number":"0/4","restorable":False,"flips_true_number":False,"price":None}
    return errors,warnings,derived
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"status":"no_lineage_register","true_number":"0/4","restorable":False,"flips_true_number":False,"price":None},ensure_ascii=False)); return 1
    try: reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc: print(json.dumps({"status":"unreadable","error":type(exc).__name__})); return 2
    errors,warnings,derived=check_register(reg)
    ok=not errors and not warnings and derived.get("total",0)>0
    print(json.dumps({"status":"ok" if ok else "not_ok","errors":errors,"warnings":warnings,**derived},ensure_ascii=False))
    return 0 if ok else 1
if __name__=="__main__": sys.exit(main())
