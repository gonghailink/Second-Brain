#!/usr/bin/env python3
"""Junshi archive check: validate the terminal cold-archive manifest.

军师盲测 v2 整轮终局冷归档一道闸: backup_check 管在用副本登记,
restore_check 管真丢真坏后那一次恢复, registry_check 管全链索引;
本件专管 ARCHIVE.json 本身——一轮盲测收官后十类实件整体封存进
冷仓: 类别齐全不缺件, 根哈希可复算, 加密不可变, 保留期够长未过期,
异席验证, 归档不等于删除原件(删除是保留域, 本件永不授权).
只校验, 永不归档/删除/解密/点灯/翻真数: VALID_ARCHIVE != 已点灯,
真数恒 0/31, price 恒 null.
入仓注意改名 scripts/junshi_archive_check.py 防撞名; import 同目录
backup_check/ledger_check.
"""
import argparse, hashlib, json, re, sys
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
SEALED_KINDS = {"questions", "seal", "scores"}
ID_RE = re.compile(r"^junshi-blind-v2-archive-[1-9][0-9]*$")
PLACEHOLDER_RE = bk.PLACEHOLDER_RE
MIN_RETENTION_DAYS = 365
TOP_KEYS = {"set_id", "archive_id", "declared_at", "declared_by", "entries",
            "declared_entries", "declared_bytes", "root_hash", "manifest_hash",
            "originals_deleted", "deletion_authorized",
            "true_number", "price", "synthetic", "flips_true_number"}
ENTRY_KEYS = {"kind", "artifact_hash", "artifact_bytes", "copy_hash",
              "store", "holder", "archived_by", "archived_at",
              "verified_by", "verified_at", "retention_until",
              "encrypted", "immutable", "original_retained"}
parse_ts = bk.parse_ts
canon_hash = bk.canon_hash
scan_cred = bk.scan_cred


def root_hash(entries):
    lines = []
    for e in entries if isinstance(entries, list) else []:
        if isinstance(e, dict):
            lines.append("{}:{}:{}:{}".format(
                e.get("kind"), e.get("artifact_hash"),
                e.get("artifact_bytes"), e.get("store")))
    return hashlib.sha256("\n".join(sorted(lines)).encode()).hexdigest()


def check_archive(data, backups=None, as_of=None, max_age_days=30):
    errs, pending = [], []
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
    if not ID_RE.match(str(data.get("archive_id", ""))):
        errs.append("archive_id_bad")
    if data.get("declared_by") != "deeprhys-chair":
        errs.append("declared_by_not_chair")
    # 归档不删原件: 删除是保留域, 清单声称已删/已授权删除一律判错
    if data.get("originals_deleted") not in (None, False):
        errs.append("originals_deleted_claimed")
    if data.get("deletion_authorized") not in (None, False):
        errs.append("deletion_authorized_claimed")
    declared = parse_ts(data.get("declared_at"))
    if declared is None:
        errs.append("declared_at_bad")
    now = as_of or datetime.now(timezone.utc)
    if declared:
        if declared > now + timedelta(minutes=5):
            errs.append("declared_in_future")
        elif now - declared > timedelta(days=max_age_days):
            pending.append("stale_archive_manifest")
    entries = data.get("entries")
    if not isinstance(entries, list):
        entries = []
        errs.append("entries_not_list")
    if not entries and not errs:
        pending.append("no_archive_recorded")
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
    seen, total_bytes = set(), 0
    for e in entries:
        if not isinstance(e, dict):
            errs.append("entry_not_object")
            continue
        ex = set(e) - ENTRY_KEYS
        if ex:
            errs.append("entry_unknown:" + ",".join(sorted(ex)))
        kind = e.get("kind")
        if kind not in KINDS:
            errs.append(f"kind_unknown:{kind}")
            continue
        if kind in seen:
            errs.append(f"kind_duplicate:{kind}")
        seen.add(kind)
        ah = str(e.get("artifact_hash", ""))
        if not HASH_RE.match(ah):
            errs.append(f"artifact_hash_bad:{kind}")
        if e.get("copy_hash") != ah:
            errs.append(f"copy_hash_mismatch:{kind}")
        ab = e.get("artifact_bytes")
        if not isinstance(ab, int) or isinstance(ab, bool) or ab <= 0:
            errs.append(f"artifact_bytes_bad:{kind}")
        else:
            total_bytes += ab
        if e.get("store") not in STORES:
            errs.append(f"store_unknown:{kind}")
        if e.get("holder") not in SEATS:
            errs.append(f"holder_unknown:{kind}")
        if e.get("archived_by") not in SEATS:
            errs.append(f"archiver_unknown:{kind}")
        if e.get("archived_by") == data.get("declared_by"):
            errs.append(f"self_declared_archive:{kind}")
        if kind in SEALED_KINDS and e.get("archived_by") == "junshi-pipeline":
            errs.append(f"pipeline_archives_sealed:{kind}")
        if e.get("verified_by") not in SEATS:
            errs.append(f"verifier_unknown:{kind}")
        if e.get("verified_by") == e.get("archived_by"):
            errs.append(f"self_verified_archive:{kind}")
        if e.get("encrypted") is not True:
            errs.append(f"not_encrypted:{kind}")
        if e.get("immutable") is not True:
            errs.append(f"not_immutable:{kind}")
        if e.get("original_retained") is not True:
            errs.append(f"original_not_retained:{kind}")
        archived = parse_ts(e.get("archived_at"))
        verified = parse_ts(e.get("verified_at"))
        retention = parse_ts(e.get("retention_until"))
        if archived is None:
            errs.append(f"archived_at_bad:{kind}")
        if verified is None:
            errs.append(f"verified_at_bad:{kind}")
        if retention is None:
            errs.append(f"retention_until_bad:{kind}")
        if archived and verified and verified < archived:
            errs.append(f"verified_before_archived:{kind}")
        if verified and declared and verified > declared:
            errs.append(f"verified_after_declared:{kind}")
        if archived and archived > now + timedelta(minutes=5):
            errs.append(f"archived_in_future:{kind}")
        if archived and retention:
            if retention - archived < timedelta(days=MIN_RETENTION_DAYS):
                errs.append(f"retention_too_short:{kind}")
            elif retention <= now:
                pending.append(f"retention_expired:{kind}")
        if bindex is not None:
            if kind not in bindex:
                errs.append(f"no_backup_registered:{kind}")
            else:
                bah, copies = bindex[kind]
                if bah != ah:
                    errs.append(f"backup_hash_drift:{kind}")
                if (e.get("store"), e.get("holder")) not in copies:
                    errs.append(f"archive_not_registered_copy:{kind}")
    missing = sorted(KINDS - seen)
    if missing and entries:
        pending.append("missing_kinds:" + ",".join(missing))
    if data.get("declared_entries") != len(entries):
        errs.append("declared_entries_mismatch")
    if data.get("declared_bytes") != total_bytes:
        errs.append("declared_bytes_mismatch")
    if data.get("root_hash") != root_hash(entries):
        errs.append("root_hash_mismatch")
    if data.get("manifest_hash") != canon_hash(data, "manifest_hash"):
        errs.append("manifest_hash_mismatch")
    status = "invalid" if errs else ("pending" if pending else "valid_archive")
    return {"status": status, "errors": errs, "pending": pending,
            "entries": len(entries), "missing_kinds": missing,
            "total_bytes": total_bytes,
            "true_number": "0/31", "price": None, "flips_true_number": False}


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("path", nargs="?", default=str(ROOT / "ARCHIVE.json"))
    p.add_argument("--backups", default=None)
    p.add_argument("--max-age-days", type=int, default=30)
    a = p.parse_args(argv)
    try:
        data = json.loads(Path(a.path).read_text(encoding="utf-8"))
        backups = (json.loads(Path(a.backups).read_text(encoding="utf-8"))
                   if a.backups else None)
    except FileNotFoundError:
        print(f"HOLD_NOT_RECORDED missing={len(KINDS)} true=0/31")
        return 1
    except Exception as e:
        print(f"unreadable {type(e).__name__}")
        return 2
    r = check_archive(data, backups=backups, max_age_days=a.max_age_days)
    print(json.dumps(r, ensure_ascii=False, sort_keys=True))
    return 0 if r["status"] == "valid_archive" else 1


if __name__ == "__main__":
    raise SystemExit(main())
