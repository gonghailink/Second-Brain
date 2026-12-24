#!/usr/bin/env python3
"""备份变更日志总册校验（图纸行:备份，只本地只读，永不联网/部署/删除）。

分工：backup_releases 管发布总册（谁批/哪版现行/回滚），
backup_versions 管版本兼容总册（哪版还支不支持恢复）；本件专管
「备份格式/工具每一版改了什么」——每版变更条目按类登记：
added/changed/fixed/removed/security，破坏性变更必须明标并写
迁移说明，安全修复必须写明影响面。变更日志对平 != 已备份
!= 可恢复：flips_true_number/restorable 恒 false，真数仍 0/4，
price=null；synthetic 永不计真，空册明报 no_changelog_register。
口径：版本号严格递增不重复、发布时刻严格递增且不晚于
checked_at；每版至少一条变更、条目文本实文不许占位词、
同版内条目不重复；removed 类或 breaking=true 必须带实文
migration_note，非破坏版 migration_note 须 null 不许虚报；
security 类必须带实文 security_scope，非安全版须 null；
声明版本数/条目总数/破坏版数/安全版数/最新版逐件派生对平
不许藏；checked_at 超 36 小时明报 stale_changelog_register；
public_claim 只许最新版无未迁移破坏变更且册新鲜；
changelog_hash 规范 JSON 复算防改口；凭证形态字段递归拒绝
只报字段名不回显（口令永不入册）。
退出码 0 总册对平且新鲜 / 1 无效·陈旧·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone

CST = timezone(timedelta(hours=8))
VERSION = 1
KIND = "backup-changelog-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel")
CATEGORIES = ("added", "changed", "fixed", "removed", "security")
MAX_CHECKED_AGE_HOURS = 36
REQUIRED_KEYS = {"changelog_version", "kind", "register_id", "checked_at",
                 "compiled_by", "verified_by", "synthetic", "entries",
                 "declared_version_count", "declared_change_count",
                 "declared_breaking_count", "declared_security_count",
                 "declared_latest_version", "public_claim",
                 "changelog_hash", "price"}
ENTRY_KEYS = {"version", "released_at", "breaking", "migration_note",
              "security_scope", "changes"}
CHANGE_KEYS = {"category", "text"}
CREDENTIAL_HINTS = ("passphrase", "password", "secret", "token",
                    "credential", "private_key", "api_key")
_VER_RE = re.compile(r"^(\d+)\.(\d+)\.(\d+)$")
_ID_RE = re.compile(r"^changelog-\d{4}-\d{2}-\d{2}$")
_PLACEHOLDERS = {"", "todo", "tbd", "n/a", "none", "待定", "无"}


def _parse_dt(text):
    if not isinstance(text, str):
        return None
    try:
        dt = datetime.fromisoformat(text.replace("Z", "+00:00"))
    except ValueError:
        return None
    return dt if dt.tzinfo is not None else None


def _ver_key(text):
    if not isinstance(text, str):
        return None
    m = _VER_RE.match(text)
    return tuple(int(g) for g in m.groups()) if m else None


def _real_text(v):
    return isinstance(v, str) and v.strip().lower() not in _PLACEHOLDERS \
        and len(v.strip()) >= 4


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


def changelog_hash(entries):
    canon = json.dumps(entries, ensure_ascii=False, sort_keys=True,
                       separators=(",", ":"))
    return hashlib.sha256(canon.encode("utf-8")).hexdigest()


def check_register(reg, now=None):
    errors, warnings = [], []
    now = now or datetime.now(CST)
    if not isinstance(reg, dict):
        return ["register_not_object"], warnings, {}
    creds = _credential_fields(reg)
    if creds:
        errors.append(f"credential_fields_rejected:{sorted(creds)}")
    extra = sorted(set(reg) - REQUIRED_KEYS)
    missing = sorted(REQUIRED_KEYS - set(reg))
    if extra:
        errors.append(f"extra_keys:{extra}")
    if missing:
        errors.append(f"missing_keys:{missing}")
        return errors, warnings, {}
    if reg["changelog_version"] != VERSION:
        errors.append("changelog_version_mismatch")
    if reg["kind"] != KIND:
        errors.append("kind_mismatch")
    if not isinstance(reg["register_id"], str) \
            or not _ID_RE.match(reg["register_id"]):
        errors.append("register_id_invalid")
    if reg["price"] is not None:
        errors.append("price_must_be_null")
    if reg["synthetic"] is not False:
        errors.append("synthetic_never_counts")
    if reg["compiled_by"] not in SEATS or reg["verified_by"] not in SEATS:
        errors.append("seat_invalid")
    elif reg["compiled_by"] == reg["verified_by"]:
        errors.append("compiler_equals_verifier")
    checked = _parse_dt(reg["checked_at"])
    if checked is None:
        errors.append("checked_at_invalid")
    else:
        if checked > now + timedelta(minutes=5):
            errors.append("checked_at_in_future")
        if now - checked > timedelta(hours=MAX_CHECKED_AGE_HOURS):
            warnings.append("stale_changelog_register")
    entries = reg["entries"]
    if not isinstance(entries, list) or not entries:
        errors.append("no_changelog_register")
        return errors, warnings, {}
    prev_ver = prev_released = None
    total_changes = breaking_count = security_count = 0
    latest = None
    latest_breaking_unmigrated = False
    for i, e in enumerate(entries):
        where = f"entries[{i}]"
        if not isinstance(e, dict) or set(e) != ENTRY_KEYS:
            errors.append(f"{where}_keys_invalid")
            continue
        vk = _ver_key(e["version"])
        if vk is None:
            errors.append(f"{where}_version_invalid")
            continue
        if prev_ver is not None and vk <= prev_ver:
            errors.append(f"{where}_version_not_increasing")
        prev_ver = vk
        latest = e["version"]
        released = _parse_dt(e["released_at"])
        if released is None:
            errors.append(f"{where}_released_at_invalid")
        else:
            if checked is not None and released > checked:
                errors.append(f"{where}_released_after_checked")
            if prev_released is not None and released <= prev_released:
                errors.append(f"{where}_released_not_increasing")
            prev_released = released
        changes = e["changes"]
        if not isinstance(changes, list) or not changes:
            errors.append(f"{where}_changes_empty")
            changes = []
        seen = set()
        cats = set()
        for j, c in enumerate(changes):
            cwhere = f"{where}.changes[{j}]"
            if not isinstance(c, dict) or set(c) != CHANGE_KEYS:
                errors.append(f"{cwhere}_keys_invalid")
                continue
            if c["category"] not in CATEGORIES:
                errors.append(f"{cwhere}_category_invalid")
                continue
            if not _real_text(c["text"]):
                errors.append(f"{cwhere}_text_not_real")
                continue
            key = (c["category"], c["text"].strip())
            if key in seen:
                errors.append(f"{cwhere}_duplicate_change")
            seen.add(key)
            cats.add(c["category"])
            total_changes += 1
        breaking = e["breaking"]
        if not isinstance(breaking, bool):
            errors.append(f"{where}_breaking_not_bool")
            breaking = False
        needs_migration = breaking or "removed" in cats
        if needs_migration:
            breaking_count += 1
            if not _real_text(e["migration_note"]):
                errors.append(f"{where}_breaking_without_migration_note")
                if i == len(entries) - 1:
                    latest_breaking_unmigrated = True
        elif e["migration_note"] is not None:
            errors.append(f"{where}_nonbreaking_with_migration_note")
        if "security" in cats:
            security_count += 1
            if not _real_text(e["security_scope"]):
                errors.append(f"{where}_security_without_scope")
        elif e["security_scope"] is not None:
            errors.append(f"{where}_nonsecurity_with_scope")
    if reg["declared_version_count"] != len(entries):
        errors.append("declared_version_count_mismatch")
    if reg["declared_change_count"] != total_changes:
        errors.append("declared_change_count_mismatch")
    if reg["declared_breaking_count"] != breaking_count:
        errors.append("declared_breaking_count_mismatch")
    if reg["declared_security_count"] != security_count:
        errors.append("declared_security_count_mismatch")
    if reg["declared_latest_version"] != latest:
        errors.append("declared_latest_version_mismatch")
    if reg["changelog_hash"] != changelog_hash(entries):
        errors.append("changelog_hash_mismatch")
    if reg["public_claim"] is True and (
            latest_breaking_unmigrated
            or "stale_changelog_register" in warnings):
        errors.append("public_claim_not_allowed")
    elif not isinstance(reg["public_claim"], bool):
        errors.append("public_claim_not_bool")
    derived = {"version_count": len(entries),
               "change_count": total_changes,
               "breaking_count": breaking_count,
               "security_count": security_count,
               "latest_version": latest}
    return errors, warnings, derived


def main(argv=None):
    ap = argparse.ArgumentParser(description="备份变更日志总册校验（只读）")
    ap.add_argument("register", nargs="?", help="changelog register JSON 路径")
    args = ap.parse_args(argv)
    if not args.register:
        print(json.dumps({"status": "no_changelog_register",
                          "true_number": "0/4", "price": None,
                          "flips_true_number": False,
                          "restorable": False}, ensure_ascii=False))
        return 1
    try:
        with open(args.register, encoding="utf-8") as fh:
            reg = json.load(fh)
    except (OSError, ValueError) as exc:
        print(json.dumps({"status": "unreadable", "error": type(exc).__name__},
                         ensure_ascii=False))
        return 2
    errors, warnings, derived = check_register(reg)
    ok = not errors and not warnings
    print(json.dumps({"status": "ok" if ok else "invalid",
                      "errors": errors, "warnings": warnings,
                      "derived": derived, "true_number": "0/4",
                      "price": None, "flips_true_number": False,
                      "restorable": False}, ensure_ascii=False))
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
