"""备份四证初始播种册校验（图纸行:备份0/4，只本地只读，永不联网/删除/解密）。
分工：replication 管持续复制、placement 管放置位置、redundancy 管冗余份数；
本件专管新节点/新区域的初始播种——首份副本字节与分片播齐没有、
完成标记与实数对不对得上，防播一半冒充已播齐、字节齐了分片却缺着、
旧播种记录冒充当前新节点状况。
播种齐 != 已备份 != 可恢复：flips_true_number/restorable 恒 false，
真数仍 0/4，price=null；synthetic 永不计真，空册明报 no_seeding_register。
口径：seeding_id 唯一；proof_ref 只许 sync/decrypt/keep2/version，
四证各须至少一条 sealed 且播种达标才算覆盖，缺证派生 missing_proofs；
package_hash/seeding_receipt_hash 64hex 各自全册唯一且不得相同；
total_bytes/total_shards 正整数、seeded_bytes/seeded_shards 非负整数且
不许超各自总数（bool 冒充判错）；
declared_seeded_pct 须等于 seeded_bytes*100/total_bytes（容差 0.1），
declared_unseeded_bytes 须等于 total_bytes-seeded_bytes，
declared_shard_pct 须等于 seeded_shards*100/total_shards（容差 0.1）；
seed_complete 必须为布尔且须与实数一致——字节与分片全齐才许为 true，
未全齐标 true 或全齐标 false 均判错（完成标记不许自己说了算）；
seeded_at 带时区不晚于 checked_at，declared_age_hours 派生整小时；
sealed 覆盖须 seeded_pct>=宿主 min_seeded_pct（90-100）且
shard_pct>=宿主 min_shard_pct（90-100）且年龄<=宿主 max_age_hours（1-720），
恰等于界限算覆盖，否则逐件进 unready_ids 警告且不算覆盖；
status 只许 sealed/draft/invalid，draft/invalid 须实文 note 进 attention_ids；
counts_toward_proof/deletion_executed 恒 false；
checked_at 超 36 小时明报 stale_seeding_register；
seeding_hash 规范 JSON 复算；凭证字段递归拒绝只报字段名；
public_claim 只许册非空、四证齐、无警告、无错误。
退出码 0 对平四证齐 / 1 无效·缺证·警告·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
CST = timezone(timedelta(hours=8)); VERSION = 1; KIND = "backup-seeding-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
STATUSES = ("sealed", "draft", "invalid")
REQUIRED_KEYS = {"seeding_version","kind","register_id","checked_at","compiled_by","verified_by","synthetic","min_seeded_pct","min_shard_pct","max_age_hours","entries","declared_total","declared_missing_proofs","declared_attention","declared_unready","public_claim","seeding_hash","price"}
ENTRY_KEYS = {"seeding_id","proof_ref","package_hash","seeding_receipt_hash","total_bytes","seeded_bytes","declared_seeded_pct","declared_unseeded_bytes","total_shards","seeded_shards","declared_shard_pct","seed_complete","seeded_at","declared_age_hours","status","note","counts_toward_proof","deletion_executed"}
CREDENTIAL_HINTS = ("passphrase","password","secret","token","credential","private_key","api_key","seeding_key","receipt_key")
_ID_RE = re.compile(r"^seeding-\d{4}-\d{2}-\d{2}$")
_EID_RE = re.compile(r"^sd-[A-Za-z0-9][A-Za-z0-9_-]{2,}$")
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
    body={k:v for k,v in reg.items() if k!="seeding_hash"}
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
    if reg.get("seeding_version")!=VERSION: errors.append("bad_version")
    if reg.get("kind")!=KIND: errors.append("bad_kind")
    if not _ID_RE.match(str(reg.get("register_id",""))): errors.append("bad_register_id")
    checked=_parse_dt(reg.get("checked_at"))
    if checked is None: errors.append("bad_checked_at")
    elif checked>now+timedelta(minutes=5): errors.append("checked_at_in_future")
    elif now-checked>timedelta(hours=36): warnings.append("stale_seeding_register")
    for f in ("compiled_by","verified_by"):
        if reg.get(f) not in SEATS: errors.append(f"bad_{f}")
    if reg.get("compiled_by")==reg.get("verified_by"): errors.append("compiler_equals_verifier")
    if reg.get("synthetic") is not False: errors.append("synthetic_not_counted")
    if reg.get("price") is not None: errors.append("price_must_be_null")
    min_seeded=reg.get("min_seeded_pct")
    if not _is_num(min_seeded) or not 90<=min_seeded<=100:
        errors.append("bad_min_seeded_pct"); min_seeded=None
    min_shard=reg.get("min_shard_pct")
    if not _is_num(min_shard) or not 90<=min_shard<=100:
        errors.append("bad_min_shard_pct"); min_shard=None
    max_age=reg.get("max_age_hours")
    if not _is_int(max_age) or not 1<=max_age<=720:
        errors.append("bad_max_age_hours"); max_age=None
    entries=reg.get("entries")
    if not isinstance(entries,list):
        errors.append("entries_not_list"); entries=[]
    if not entries: warnings.append("no_seeding_register")
    seen_ids=set(); seen_pkg=set(); seen_rep=set()
    attention=[]; unready=[]; covered=set()
    for i,e in enumerate(entries):
        tag=f"entry[{i}]"
        if not isinstance(e,dict): errors.append(f"{tag}_not_object"); continue
        if set(e)!=ENTRY_KEYS: errors.append(f"{tag}_keys_mismatch")
        eid=e.get("seeding_id")
        if not _EID_RE.match(str(eid or "")): errors.append(f"{tag}_bad_seeding_id")
        elif eid in seen_ids: errors.append(f"{tag}_duplicate_seeding_id")
        else: seen_ids.add(eid)
        proof=e.get("proof_ref")
        if proof not in PROOFS: errors.append(f"{tag}_bad_proof_ref")
        ph=e.get("package_hash")
        if not _HASH_RE.match(str(ph or "")): errors.append(f"{tag}_bad_package_hash")
        elif ph in seen_pkg: errors.append(f"{tag}_duplicate_package_hash")
        else: seen_pkg.add(ph)
        rh=e.get("seeding_receipt_hash")
        if not _HASH_RE.match(str(rh or "")): errors.append(f"{tag}_bad_seeding_receipt_hash")
        elif rh in seen_rep: errors.append(f"{tag}_duplicate_seeding_receipt_hash")
        else: seen_rep.add(rh)
        if ph is not None and ph==rh: errors.append(f"{tag}_receipt_equals_package")
        total=e.get("total_bytes"); seeded=e.get("seeded_bytes")
        if not _is_int(total) or total<=0: errors.append(f"{tag}_bad_total_bytes"); total=None
        if not _is_int(seeded) or seeded<0: errors.append(f"{tag}_bad_seeded_bytes"); seeded=None
        seeded_pct=None
        if total is not None and seeded is not None:
            if seeded>total: errors.append(f"{tag}_seeded_exceeds_total")
            else:
                seeded_pct=seeded*100/total
                dsp=e.get("declared_seeded_pct")
                if not _is_num(dsp) or abs(dsp-seeded_pct)>0.1:
                    errors.append(f"{tag}_declared_seeded_pct_mismatch")
                if e.get("declared_unseeded_bytes")!=total-seeded:
                    errors.append(f"{tag}_declared_unseeded_bytes_mismatch")
        tshards=e.get("total_shards"); sshards=e.get("seeded_shards")
        if not _is_int(tshards) or tshards<=0: errors.append(f"{tag}_bad_total_shards"); tshards=None
        if not _is_int(sshards) or sshards<0: errors.append(f"{tag}_bad_seeded_shards"); sshards=None
        shard_pct=None
        if tshards is not None and sshards is not None:
            if sshards>tshards: errors.append(f"{tag}_seeded_shards_exceeds_total")
            else:
                shard_pct=sshards*100/tshards
                dshp=e.get("declared_shard_pct")
                if not _is_num(dshp) or abs(dshp-shard_pct)>0.1:
                    errors.append(f"{tag}_declared_shard_pct_mismatch")
        complete=e.get("seed_complete")
        if not isinstance(complete,bool):
            errors.append(f"{tag}_bad_seed_complete"); complete=None
        elif None not in (total,seeded,tshards,sshards):
            actually=(seeded==total and sshards==tshards)
            if complete!=actually: errors.append(f"{tag}_seed_complete_inconsistent")
        seeded_at_dt=_parse_dt(e.get("seeded_at")); age=None
        if seeded_at_dt is None: errors.append(f"{tag}_bad_seeded_at")
        elif checked is not None:
            if seeded_at_dt>checked: errors.append(f"{tag}_seeded_after_checked")
            else:
                age=int((checked-seeded_at_dt).total_seconds())//3600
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
            ready=(seeded_pct is not None and min_seeded is not None and seeded_pct>=min_seeded
                   and shard_pct is not None and min_shard is not None and shard_pct>=min_shard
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
    if "seeding_hash" in reg and reg.get("seeding_hash")!=_hash(reg): errors.append("seeding_hash_mismatch")
    out["valid"]=not errors and not warnings
    return out
def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("path",nargs="?"); a=ap.parse_args(argv)
    if not a.path:
        print(json.dumps({"valid":False,"warnings":["no_seeding_register"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 1
    try:
        reg=json.loads(open(a.path,encoding="utf-8").read())
    except Exception as exc:
        print(json.dumps({"valid":False,"errors":[f"unreadable:{type(exc).__name__}"],"true_number":"0/4","price":None,"flips_true_number":False,"restorable":False},ensure_ascii=False)); return 2
    out=validate(reg); print(json.dumps(out,ensure_ascii=False)); return 0 if out["valid"] else 1
if __name__=="__main__": sys.exit(main())
