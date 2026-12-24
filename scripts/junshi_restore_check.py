#!/usr/bin/env python3
"""Junshi restore check: validate actual restore-event log.

军师盲测 v2 真恢复事件一道闸: backup_check 管备份副本登记与恢复演练
回执, registry_check 管全链实件索引; 本件专管 RESTORES.json 本身——
原件真丢/真坏之后那一次恢复: 事故有名有因, 主席授权, 源副本可溯,
恢复哈希与原件逐字对平, 异席独立验证, 全程不露明文. 只校验, 永不
恢复/解密/点灯/翻真数: VALID_RESTORES != 已点灯, 恢复不重开封存,
真数恒 0/31, price 恒 null.
入仓注意备份线已有 scripts/*restore* 件须核撞名, 本件建议改名
scripts/junshi_restore_check.py; import 同目录 backup_check/ledger_check.
"""
import argparse, json, re, sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import backup_check as bk
import ledger_check as lc
HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
HASH_RE = lc.HASH_RE
SEATS = bk.SEATS
KINDS = bk.KINDS
STORES = bk.STORES
REASONS = {"lost", "corrupt", "store_outage", "accidental_delete", "migration"}
STATUSES = {"verified", "failed", "pending_verification"}
ID_RE = re.compile(r"^junshi-blind-v2-restores-[1-9][0-9]*$")
RID_RE = re.compile(r"^junshi-restore-[1-9][0-9]*$")
PLACEHOLDER_RE = bk.PLACEHOLDER_RE
TOP_KEYS = {"set_id", "log_id", "declared_at", "declared_by", "restores",
            "declared_restores", "declared_verified", "log_hash",
            "true_number", "price", "synthetic", "flips_true_number"}
ENTRY_KEYS = {"restore_id", "kind", "reason", "incident_at", "authorized_by",
              "executed_by", "verified_by", "source_store", "source_holder",
              "artifact_hash", "artifact_bytes", "restored_hash",
              "restored_bytes", "restored_at", "verified_at", "status",
              "failure_reason", "encrypted_in_transit", "cleartext_exposed"}
parse_ts = bk.parse_ts
canon_hash = bk.canon_hash
scan_cred = bk.scan_cred


def _real(v):
    return isinstance(v, str) and len(v.strip()) >= 4 and not PLACEHOLDER_RE.match(v.strip())


def check_restore(data, backups=None, as_of=None, max_age_days=7):
    errs = []
    pending = []
    if not isinstance(data, dict):
        return {"status": "invalid", "errors": ["not_object"], "pending": [],
                "true_number": "0/31", "price": None, "flips_true_number": False}
    cred = scan_cred(data)
    if cred:
        errs.append("credential_or_content_fields:" + ",".join(sorted(cred)))
    extra = set(data) - TOP_KEYS
    if extra:
        errs.append("unknown_fields:" + ",".join(sorted(extra)))
    if data.get("synthetic") is True:
        errs.append("synthetic_not_counted")
    if data.get("flips_true_number") not in (None, False):
        errs.append("flips_claimed")
    if data.get("price") is not None:
        errs.append("price_not_null")
    if data.get("true_number") != "0/31":
        errs.append("true_number_not_0_31")
    if data.get("set_id") != "junshi-blind-v2":
        errs.append("set_id_mismatch")
    if not ID_RE.match(str(data.get("log_id", ""))):
        errs.append("log_id_bad")
    if data.get("declared_by") != "deeprhys-chair":
        errs.append("declared_by_not_chair")
    declared = parse_ts(data.get("declared_at"))
    if declared is None:
        errs.append("declared_at_bad")
    now = as_of or datetime.now(timezone.utc)
    if declared:
        if declared > now + timedelta(minutes=5):
            errs.append("declared_in_future")
        elif now - declared > timedelta(days=max_age_days):
            pending.append("stale_restores")
    restores = data.get("restores")
    if not isinstance(restores, list):
        restores = []
        errs.append("restores_not_list")
    if not restores and not errs:
        pending.append("no_restores_recorded")
    # 可选备份登记互证索引: kind -> (artifact_hash, {(store, holder)})
    bindex = None
    if backups is not None:
        br = bk.check_backup(backups, as_of=now)
        if br["status"] == "invalid":
            errs.append("backups_registry_invalid")
        bindex = {}
        for b in backups.get("backups", []) if isinstance(backups, dict) else []:
            if isinstance(b, dict):
                bindex[b.get("kind")] = (
                    b.get("artifact_hash"),
                    {(c.get("store"), c.get("holder"))
                     for c in b.get("copies", []) if isinstance(c, dict)})
    seen_ids = set()
    seen_events = set()
    verified = 0
    prev_restored = None
    for r in restores:
        if not isinstance(r, dict):
            errs.append("restore_not_object")
            continue
        ex = set(r) - ENTRY_KEYS
        if ex:
            errs.append("restore_unknown:" + ",".join(sorted(ex)))
        rid = str(r.get("restore_id", ""))
        if not RID_RE.match(rid):
            errs.append(f"restore_id_bad:{rid}")
        elif rid in seen_ids:
            errs.append(f"restore_id_duplicate:{rid}")
        seen_ids.add(rid)
        kind = r.get("kind")
        if kind not in KINDS:
            errs.append(f"kind_unknown:{kind}")
            continue
        if r.get("reason") not in REASONS:
            errs.append(f"reason_unknown:{rid}")
        status = r.get("status")
        if status not in STATUSES:
            errs.append(f"status_unknown:{rid}")
        # 授权与执行分离: 主席授权, 执行者不得自批自恢
        if r.get("authorized_by") != "deeprhys-chair":
            errs.append(f"not_chair_authorized:{rid}")
        if r.get("executed_by") not in SEATS:
            errs.append(f"executor_unknown:{rid}")
        if r.get("executed_by") == r.get("authorized_by"):
            errs.append(f"self_authorized_restore:{rid}")
        # 答题管线不得恢复密封题面类实件, 防偷看
        if kind in ("questions", "seal", "scores") and r.get("executed_by") == "junshi-pipeline":
            errs.append(f"pipeline_restores_sealed:{rid}")
        if r.get("source_store") not in STORES:
            errs.append(f"source_store_unknown:{rid}")
        if r.get("source_holder") not in SEATS:
            errs.append(f"source_holder_unknown:{rid}")
        ah = str(r.get("artifact_hash", ""))
        rh = str(r.get("restored_hash", ""))
        if not HASH_RE.match(ah):
            errs.append(f"artifact_hash_bad:{rid}")
        ab = r.get("artifact_bytes")
        if not isinstance(ab, int) or isinstance(ab, bool) or ab <= 0:
            errs.append(f"artifact_bytes_bad:{rid}")
        if r.get("encrypted_in_transit") is not True:
            errs.append(f"not_encrypted_in_transit:{rid}")
        if r.get("cleartext_exposed") is not False:
            errs.append(f"cleartext_exposed:{rid}")
        incident = parse_ts(r.get("incident_at"))
        restored = parse_ts(r.get("restored_at"))
        verified_at = parse_ts(r.get("verified_at")) if r.get("verified_at") else None
        if incident is None:
            errs.append(f"incident_at_bad:{rid}")
        if restored is None:
            errs.append(f"restored_at_bad:{rid}")
        if incident and restored and restored < incident:
            errs.append(f"restored_before_incident:{rid}")
        if restored and restored > now + timedelta(minutes=5):
            errs.append(f"restored_in_future:{rid}")
        if prev_restored and restored and restored < prev_restored:
            errs.append(f"log_not_chronological:{rid}")
        if restored:
            prev_restored = restored
        event = (kind, r.get("incident_at"), ah)
        if event in seen_events:
            errs.append(f"restore_replay:{rid}")
        seen_events.add(event)
        if status == "verified":
            verified += 1
            # 恢复成功唯一判据: 哈希/字节与原件逐字对平 + 异席验证
            if rh != ah:
                errs.append(f"restored_hash_mismatch:{rid}")
            if r.get("restored_bytes") != ab:
                errs.append(f"restored_bytes_mismatch:{rid}")
            if r.get("verified_by") not in SEATS:
                errs.append(f"verifier_unknown:{rid}")
            if r.get("verified_by") == r.get("executed_by"):
                errs.append(f"self_verified_restore:{rid}")
            if verified_at is None:
                errs.append(f"verified_at_bad:{rid}")
            elif restored and verified_at < restored:
                errs.append(f"verified_before_restored:{rid}")
            if r.get("failure_reason"):
                errs.append(f"verified_with_failure_reason:{rid}")
        elif status == "failed":
            if not _real(r.get("failure_reason")):
                errs.append(f"failure_reason_missing:{rid}")
            if r.get("verified_by") or r.get("verified_at"):
                errs.append(f"failed_claims_verified:{rid}")
            pending.append(f"restore_failed:{rid}")
        elif status == "pending_verification":
            if r.get("verified_by") or r.get("verified_at"):
                errs.append(f"pending_claims_verified:{rid}")
            pending.append(f"pending_verification:{rid}")
        if bindex is not None:
            if kind not in bindex:
                errs.append(f"no_backup_registered:{rid}")
            else:
                bah, copies = bindex[kind]
                if bah != ah:
                    errs.append(f"backup_hash_drift:{rid}")
                if (r.get("source_store"), r.get("source_holder")) not in copies:
                    errs.append(f"source_not_registered_copy:{rid}")
    if data.get("declared_restores") != len(restores):
        errs.append("declared_restores_mismatch")
    if data.get("declared_verified") != verified:
        errs.append("declared_verified_mismatch")
    if data.get("log_hash") != canon_hash(data, "log_hash"):
        errs.append("log_hash_mismatch")
    status = "invalid" if errs else ("pending" if pending else "valid_restores")
    return {"status": status, "errors": errs, "pending": pending,
            "restores": len(restores), "verified": verified,
            "true_number": "0/31", "price": None, "flips_true_number": False}


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("path", nargs="?", default=str(ROOT / "RESTORES.json"))
    p.add_argument("--backups", default=None)
    p.add_argument("--max-age-days", type=int, default=7)
    a = p.parse_args(argv)
    try:
        data = json.loads(Path(a.path).read_text(encoding="utf-8"))
        backups = (json.loads(Path(a.backups).read_text(encoding="utf-8"))
                   if a.backups else None)
    except FileNotFoundError:
        print("HOLD_NOT_RECORDED missing=3 true=0/31")
        return 1
    except Exception as e:
        print(f"unreadable {type(e).__name__}")
        return 2
    r = check_restore(data, backups=backups, max_age_days=a.max_age_days)
    print(json.dumps(r, ensure_ascii=False, sort_keys=True))
    return 0 if r["status"] == "valid_restores" else 1


if __name__ == "__main__":
    raise SystemExit(main())
