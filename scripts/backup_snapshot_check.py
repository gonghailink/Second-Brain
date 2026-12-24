#!/usr/bin/env python3
"""备份包快照清单校验（图纸行:备份，只本地只读，永不联网/删除/解密）。

分工：snapshot_check 管同步回执快照导出件，backup_archive 管
归档登记，keep2_check 管保留策略判定；本件专管「某一时点
备份包快照清单本身」——当时仓里到底有哪几包、哪两包是现行
保留、哪几包只是待清理候选，防拿旧包冒充最新、防清单外藏包、
防把待删说成已删。清单对平 != 已备份 != 可恢复：
flips_true_number/restorable 恒 false，真数仍 0/4，price=null；
synthetic 永不计真，空单明报 no_snapshot。
口径：每包恰登记 package_name/sha256/bytes/created_at/role，
role 三选一 current/previous/prune_candidate；current 恰一包且
为最新，previous 至多一包且为次新（keep-2 现行两包），其余
全须 prune_candidate 且更旧，待清理不等于已删除（deleted
字段出现即拒，删除是保留域动作本件永不背书）；包名日期与
created_at 的 CST 日期对平、sha 互异防一包冒充两包、bytes
为正整数；声明计数（总数/现行/待清理/总字节）逐件派生对平；
snapshot_hash 规范 JSON 复算防改口；taken_at 不早于最新包、
超 7 天明报 stale_snapshot 不冒充现行清单；编制者与核验者
异席；凭证形态字段递归拒绝只报字段名不回显。
退出码 0 清单对平且新鲜 / 1 无效·过期·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone

CST = timezone(timedelta(hours=8))
VERSION = 1
KIND = "backup-package-snapshot"
ROLES = ("current", "previous", "prune_candidate")
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel")
MAX_AGE_DAYS = 7
REQUIRED_KEYS = {"snapshot_version", "kind", "snapshot_id", "taken_at",
                 "compiled_by", "verified_by", "synthetic", "packages",
                 "declared_counts", "snapshot_hash", "price"}
PACKAGE_KEYS = {"package_name", "sha256", "bytes", "created_at", "role"}
COUNT_KEYS = {"total", "kept", "prune_candidates", "total_bytes"}
CREDENTIAL_HINTS = ("passphrase", "password", "secret", "token",
                    "credential", "private_key", "api_key")
_PACKAGE_RE = re.compile(r"^brain-(\d{4}-\d{2}-\d{2})\.json\.gpg$")
_SHA_RE = re.compile(r"^[0-9a-f]{64}$")
_ID_RE = re.compile(r"^snapshot-\d{4}-\d{2}-\d{2}$")


def _parse_dt(text):
    if not isinstance(text, str):
        return None
    try:
        dt = datetime.fromisoformat(text.replace("Z", "+00:00"))
    except ValueError:
        return None
    return dt if dt.tzinfo is not None else None


def _credential_fields(obj, path=""):
    found = []
    if isinstance(obj, dict):
        for k, v in obj.items():
            p = f"{path}.{k}" if path else str(k)
            if any(h in str(k).lower() for h in CREDENTIAL_HINTS):
                found.append(p)
            found += _credential_fields(v, p)
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            found += _credential_fields(v, f"{path}[{i}]")
    return found


def snapshot_hash(doc):
    body = {k: v for k, v in doc.items() if k != "snapshot_hash"}
    raw = json.dumps(body, sort_keys=True, ensure_ascii=False,
                     separators=(",", ":")).encode()
    return hashlib.sha256(raw).hexdigest()


def validate(doc, now=None):
    errors, pending = [], []
    if not isinstance(doc, dict):
        return {"ok": False, "errors": ["not_an_object"], "pending": [],
                "flips_true_number": False, "restorable": False,
                "true_number": "0/4", "price": None}
    creds = _credential_fields(doc)
    if creds:
        errors.append("credential_fields:" + ",".join(sorted(creds)))
    if set(doc) != REQUIRED_KEYS:
        errors.append("keys_mismatch")
    if doc.get("snapshot_version") != VERSION:
        errors.append("bad_version")
    if doc.get("kind") != KIND:
        errors.append("bad_kind")
    if not _ID_RE.match(str(doc.get("snapshot_id", ""))):
        errors.append("bad_snapshot_id")
    if doc.get("price") is not None:
        errors.append("price_must_be_null")
    if doc.get("synthetic") is not False:
        pending.append("synthetic_never_counts")
    if doc.get("compiled_by") not in SEATS:
        errors.append("bad_compiled_by")
    if doc.get("verified_by") not in SEATS:
        errors.append("bad_verified_by")
    if doc.get("compiled_by") == doc.get("verified_by"):
        errors.append("self_verification")
    taken = _parse_dt(doc.get("taken_at"))
    if taken is None:
        errors.append("bad_taken_at")
    pkgs = doc.get("packages")
    if not isinstance(pkgs, list) or not pkgs:
        pending.append("no_snapshot")
        pkgs = []
    seen_sha, seen_name, rows = set(), set(), []
    for i, p in enumerate(pkgs):
        if not isinstance(p, dict) or set(p) != PACKAGE_KEYS:
            errors.append(f"package[{i}]_keys_mismatch")
            continue
        if "deleted" in p:
            errors.append(f"package[{i}]_deleted_not_endorsed")
        m = _PACKAGE_RE.match(str(p.get("package_name", "")))
        created = _parse_dt(p.get("created_at"))
        if not m:
            errors.append(f"package[{i}]_bad_name")
        if created is None:
            errors.append(f"package[{i}]_bad_created_at")
        elif m and created.astimezone(CST).strftime("%Y-%m-%d") != m.group(1):
            errors.append(f"package[{i}]_date_mismatch")
        if not _SHA_RE.match(str(p.get("sha256", ""))):
            errors.append(f"package[{i}]_bad_sha256")
        elif p["sha256"] in seen_sha:
            errors.append("duplicate_sha256")
        seen_sha.add(p.get("sha256"))
        if p.get("package_name") in seen_name:
            errors.append("duplicate_package_name")
        seen_name.add(p.get("package_name"))
        if not isinstance(p.get("bytes"), int) or isinstance(p.get("bytes"), bool) or p["bytes"] <= 0:
            errors.append(f"package[{i}]_bad_bytes")
        if p.get("role") not in ROLES:
            errors.append(f"package[{i}]_bad_role")
        if created is not None:
            rows.append((created, p))
    rows.sort(key=lambda r: r[0], reverse=True)
    roles = [p.get("role") for _, p in rows]
    if rows:
        if roles[0] != "current" or roles.count("current") != 1:
            errors.append("current_must_be_latest_exactly_one")
        if roles.count("previous") > 1:
            errors.append("previous_at_most_one")
        if len(rows) >= 2 and roles[1] not in ("previous", "prune_candidate"):
            errors.append("second_package_role_invalid")
        if any(r != "prune_candidate" for r in roles[2:]):
            errors.append("older_packages_must_be_prune_candidates")
        if taken is not None and taken < rows[0][0]:
            errors.append("taken_before_latest_package")
    declared = doc.get("declared_counts")
    derived = {"total": len(pkgs),
               "kept": sum(1 for p in pkgs if isinstance(p, dict) and p.get("role") in ("current", "previous")),
               "prune_candidates": sum(1 for p in pkgs if isinstance(p, dict) and p.get("role") == "prune_candidate"),
               "total_bytes": sum(p["bytes"] for p in pkgs if isinstance(p, dict) and isinstance(p.get("bytes"), int))}
    if not isinstance(declared, dict) or set(declared) != COUNT_KEYS or declared != derived:
        errors.append("declared_counts_mismatch")
    if doc.get("snapshot_hash") != snapshot_hash(doc):
        errors.append("snapshot_hash_mismatch")
    now = now or datetime.now(CST)
    if taken is not None and (now - taken) > timedelta(days=MAX_AGE_DAYS):
        pending.append("stale_snapshot")
    if taken is not None and taken > now + timedelta(minutes=5):
        errors.append("taken_in_future")
    return {"ok": not errors and not pending, "errors": errors,
            "pending": pending, "derived_counts": derived,
            "flips_true_number": False, "restorable": False,
            "true_number": "0/4", "price": None}


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("path", nargs="?")
    args = ap.parse_args(argv)
    if not args.path:
        print(json.dumps({"pending": ["no_snapshot"], "true_number": "0/4",
                          "flips_true_number": False, "restorable": False,
                          "price": None}, ensure_ascii=False))
        return 1
    try:
        doc = json.loads(open(args.path, encoding="utf-8").read())
    except Exception:
        print(json.dumps({"errors": ["unreadable"]}, ensure_ascii=False))
        return 2
    result = validate(doc)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
