#!/usr/bin/env python3
"""备份发布总册校验（图纸行:备份，只本地只读，永不联网/部署/删除）。

分工：version_check 管单次版本自报与两日实跑回执，backup_backups
管历次备份包总册，backup_restores 管恢复演练总册；本件专管
「历次备份发布总册」——备份格式/工具每一版何时发布、谁批准、
哪版现行、哪版已回滚、旧包还能不能恢复。发布册对平 !=
已部署 != 已备份 != 可恢复：flips_true_number/restorable 恒
false，真数仍 0/4，price=null；synthetic 永不计真，空单明报
no_releases_register。
口径：版本号严格递增不重复、export_schema 只进不退、发布时刻
严格递增且不晚于 checked_at；git_sha 全长 40 位且不重复；
supersedes 链逐版相扣（首版 null，其后等于上一版）；恰一版
active 且须为最后一个未回滚版，其前非回滚版须 superseded、
其后只许 rolled_back；rolled_back 必须 rollback_to 指向更早
已发布版并写明原因，非回滚版两字段须 null；发布属部署保留域，
approved_by 必须 helmsman 且带 approval_ref，席位不得代批；
恢复兼容下限 min_restore_version 须为已发布版且不高于本版，
restore_compatible_from_schema 须在 1..export_schema 内；
声明总数/active 版/回滚数逐件派生对平不许藏回滚；checked_at
超 36 小时明报 stale_releases_register；public_claim 只许最新版
即 active；releases_hash 规范 JSON 复算防改口；凭证形态字段
递归拒绝只报字段名不回显。
退出码 0 总册对平且新鲜 / 1 无效·陈旧·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone

CST = timezone(timedelta(hours=8))
VERSION = 1
KIND = "backup-releases-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel")
STATUSES = ("active", "superseded", "rolled_back")
PACKAGE_FORMATS = ("brain-json-gpg",)
ENCRYPTIONS = ("gpg",)
MAX_CHECKED_AGE_HOURS = 36
REQUIRED_KEYS = {"releases_version", "kind", "register_id", "checked_at",
                 "compiled_by", "verified_by", "synthetic", "releases",
                 "declared_release_count", "declared_active_version",
                 "declared_rolled_back_count", "public_claim",
                 "releases_hash", "price"}
RELEASE_KEYS = {"release_id", "version", "export_schema", "released_at",
                "git_sha", "package_format", "encryption", "status",
                "supersedes", "rollback_to", "rollback_reason",
                "approved_by", "approval_ref", "min_restore_version",
                "restore_compatible_from_schema", "summary"}
CREDENTIAL_HINTS = ("passphrase", "password", "secret", "token",
                    "credential", "private_key", "api_key")
_VER_RE = re.compile(r"^(\d+)\.(\d+)\.(\d+)$")
_SHA_RE = re.compile(r"^[0-9a-f]{40}$")
_ID_RE = re.compile(r"^releases-\d{4}-\d{2}-\d{2}$")
_RID_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{2,63}$")
_REF_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._/-]{2,127}$")


def _parse_dt(text):
    if not isinstance(text, str):
        return None
    try:
        dt = datetime.fromisoformat(text.replace("Z", "+00:00"))
    except ValueError:
        return None
    return dt if dt.tzinfo is not None else None


def _ver(text):
    m = _VER_RE.match(str(text or ""))
    return tuple(int(x) for x in m.groups()) if m else None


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


def _canon_hash(obj):
    canon = json.dumps(obj, ensure_ascii=False, sort_keys=True,
                       separators=(",", ":"))
    return hashlib.sha256(canon.encode("utf-8")).hexdigest()


def validate(doc, now=None):
    errors, warnings = [], []
    now = now or datetime.now(CST)
    base = {"flips_true_number": False, "restorable": False,
            "true_number": "0/4", "price": None}
    if not isinstance(doc, dict) or not doc:
        return {"ok": False, "errors": ["no_releases_register"],
                "warnings": [], **base}
    creds = _credential_fields(doc)
    if creds:
        errors.append(f"credential_fields_rejected:{','.join(creds)}")
    if set(doc) != REQUIRED_KEYS:
        errors.append(f"keys_mismatch:missing={sorted(REQUIRED_KEYS-set(doc))}"
                      f",extra={sorted(set(doc)-REQUIRED_KEYS)}")
    if doc.get("releases_version") != VERSION:
        errors.append("releases_version_invalid")
    if doc.get("kind") != KIND:
        errors.append("kind_invalid")
    if not _ID_RE.match(str(doc.get("register_id") or "")):
        errors.append("register_id_invalid")
    if doc.get("price") is not None:
        errors.append("price_must_be_null")
    if doc.get("synthetic") is not False:
        errors.append("synthetic_not_counted")
    if doc.get("compiled_by") not in SEATS:
        errors.append("compiled_by_invalid")
    if doc.get("verified_by") not in SEATS:
        errors.append("verified_by_invalid")
    if doc.get("compiled_by") == doc.get("verified_by"):
        errors.append("compiler_equals_verifier")
    checked = _parse_dt(doc.get("checked_at"))
    if checked is None:
        errors.append("checked_at_invalid")
    elif checked > now + timedelta(minutes=5):
        errors.append("checked_at_in_future")
    elif (now - checked) > timedelta(hours=MAX_CHECKED_AGE_HOURS):
        errors.append("stale_releases_register")

    releases = doc.get("releases")
    if not isinstance(releases, list) or not releases:
        errors.append("no_releases_register")
        releases = []
    ids, shas, versions = set(), set(), []
    prev_ver, prev_schema, prev_at = None, None, None
    rolled = 0
    for i, r in enumerate(releases):
        if not isinstance(r, dict) or set(r) != RELEASE_KEYS:
            errors.append(f"releases[{i}]_keys_mismatch"); continue
        rid = r.get("release_id")
        if not _RID_RE.match(str(rid or "")):
            errors.append(f"releases[{i}]_release_id_invalid")
        elif rid in ids:
            errors.append(f"releases[{i}]_release_id_duplicate")
        ids.add(rid)
        ver = _ver(r.get("version"))
        if ver is None:
            errors.append(f"releases[{i}]_version_invalid")
        else:
            if prev_ver is not None and ver <= prev_ver:
                errors.append(f"releases[{i}]_version_not_increasing")
            versions.append(r.get("version"))
            prev_ver = ver
        schema = r.get("export_schema")
        if not isinstance(schema, int) or isinstance(schema, bool) or schema <= 0:
            errors.append(f"releases[{i}]_export_schema_invalid")
            schema = None
        elif prev_schema is not None and schema < prev_schema:
            errors.append(f"releases[{i}]_export_schema_regressed")
        if schema is not None:
            prev_schema = schema
        at = _parse_dt(r.get("released_at"))
        if at is None:
            errors.append(f"releases[{i}]_released_at_invalid")
        else:
            if prev_at is not None and at <= prev_at:
                errors.append(f"releases[{i}]_released_at_not_increasing")
            if checked and at > checked:
                errors.append(f"releases[{i}]_released_after_checked")
            prev_at = at
        sha = r.get("git_sha")
        if not _SHA_RE.match(str(sha or "")):
            errors.append(f"releases[{i}]_git_sha_invalid")
        elif sha in shas:
            errors.append(f"releases[{i}]_git_sha_duplicate")
        shas.add(sha)
        if r.get("package_format") not in PACKAGE_FORMATS:
            errors.append(f"releases[{i}]_package_format_invalid")
        if r.get("encryption") not in ENCRYPTIONS:
            errors.append(f"releases[{i}]_encryption_invalid")
        status = r.get("status")
        if status not in STATUSES:
            errors.append(f"releases[{i}]_status_invalid")
        expected_sup = versions[-2] if len(versions) >= 2 else None
        if ver is not None and r.get("supersedes") != expected_sup:
            errors.append(f"releases[{i}]_supersedes_mismatch")
        if status == "rolled_back":
            rolled += 1
            target = r.get("rollback_to")
            if target not in versions[:-1]:
                errors.append(f"releases[{i}]_rollback_to_invalid")
            reason = r.get("rollback_reason")
            if not isinstance(reason, str) or len(reason.strip()) < 4:
                errors.append(f"releases[{i}]_rollback_without_reason")
        elif status in STATUSES:
            if r.get("rollback_to") is not None or r.get("rollback_reason") is not None:
                errors.append(f"releases[{i}]_rollback_fields_must_be_null")
        if r.get("approved_by") != "helmsman":
            errors.append(f"releases[{i}]_approved_by_must_be_helmsman")
        if not _REF_RE.match(str(r.get("approval_ref") or "")):
            errors.append(f"releases[{i}]_approval_ref_invalid")
        min_ver = _ver(r.get("min_restore_version"))
        if min_ver is None or r.get("min_restore_version") not in versions:
            errors.append(f"releases[{i}]_min_restore_version_invalid")
        compat = r.get("restore_compatible_from_schema")
        if (not isinstance(compat, int) or isinstance(compat, bool)
                or compat < 1 or (schema is not None and compat > schema)):
            errors.append(f"releases[{i}]_restore_compatible_from_schema_invalid")
        summary = r.get("summary")
        if not isinstance(summary, str) or len(summary.strip()) < 8:
            errors.append(f"releases[{i}]_summary_invalid")

    statuses = [r.get("status") for r in releases if isinstance(r, dict)]
    active_idx = [i for i, s in enumerate(statuses) if s == "active"]
    active_version = None
    if len(active_idx) != 1:
        errors.append("exactly_one_active_required")
    else:
        ai = active_idx[0]
        active_version = releases[ai].get("version")
        last_live = max((i for i, s in enumerate(statuses)
                         if s != "rolled_back"), default=None)
        if ai != last_live:
            errors.append("active_must_be_latest_live_release")
        for i, s in enumerate(statuses):
            if i < ai and s not in ("superseded", "rolled_back"):
                errors.append(f"releases[{i}]_before_active_must_be_superseded")
            if i > ai and s != "rolled_back":
                errors.append(f"releases[{i}]_after_active_must_be_rolled_back")
    if doc.get("declared_release_count") != len(releases):
        errors.append("declared_release_count_mismatch")
    if doc.get("declared_active_version") != active_version:
        errors.append("declared_active_version_mismatch")
    if doc.get("declared_rolled_back_count") != rolled:
        errors.append("declared_rolled_back_count_mismatch")
    if not isinstance(doc.get("public_claim"), bool):
        errors.append("public_claim_invalid")
    elif doc.get("public_claim") is True and (
            not statuses or statuses[-1] != "active"
            or "stale_releases_register" in errors):
        errors.append("public_claim_not_allowed")
    payload = {k: doc.get(k) for k in
               ("register_id", "checked_at", "releases")}
    if doc.get("releases_hash") != _canon_hash(payload):
        errors.append("releases_hash_mismatch")
    return {"ok": not errors, "errors": errors, "warnings": warnings,
            "release_count": len(releases), "active_version": active_version,
            "rolled_back_count": rolled, **base}


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("path", nargs="?")
    args = ap.parse_args(argv)
    if not args.path:
        print(json.dumps(validate({}), ensure_ascii=False)); return 1
    try:
        doc = json.loads(open(args.path, encoding="utf-8").read())
    except Exception as exc:
        print(json.dumps({"ok": False, "errors": [f"unreadable:{exc}"]},
                         ensure_ascii=False)); return 2
    out = validate(doc)
    print(json.dumps(out, ensure_ascii=False))
    return 0 if out["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
