#!/usr/bin/env python3
"""备份版本兼容总册校验（图纸行:备份，只本地只读，永不联网/部署/删除）。

分工：version_check 管单次版本自报与两日实跑回执，
backup_releases 管历次发布总册（谁批/哪版现行/回滚）；本件专管
「历次备份包出现过的版本兼容总册」——每个 brain_version /
export_schema 组合何时首现末现、现存几包、现行恢复工具还支不
支持恢复、不支持的何时为何弃。版本册对平 != 已备份 != 可恢复：
flips_true_number/restorable 恒 false，真数仍 0/4，price=null；
synthetic 永不计真，空册明报 no_versions_register。
口径：brain_version 严格递增不重复、export_schema 只进不退；
first_seen<=last_seen<=checked_at 且首现时刻严格递增；
package_count 正整数、声明总包数逐件派生对平不许藏包；
restore_supported 必须 bool：支持的 dropped_at/drop_reason
须 null，不支持的必须写明弃时（>=last_seen）与实文原因；
现行版 = 最高 restore_supported 版，声明逐字对平，无支持版
却宣称现行拒绝；min_restore_tool_version 须为合法版本且
不支持版不得低于已支持版的下限（弃版不许倒挂）；checked_at
超 36 小时明报 stale_versions_register；public_claim 只许
现行版即最高版且册新鲜；versions_hash 规范 JSON 复算防改口；
凭证形态字段递归拒绝只报字段名不回显。
退出码 0 总册对平且新鲜 / 1 无效·陈旧·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone

CST = timezone(timedelta(hours=8))
VERSION = 1
KIND = "backup-versions-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel")
MAX_CHECKED_AGE_HOURS = 36
REQUIRED_KEYS = {"versions_version", "kind", "register_id", "checked_at",
                 "compiled_by", "verified_by", "synthetic", "versions",
                 "declared_version_count", "declared_package_count",
                 "declared_current_version", "declared_unsupported_count",
                 "public_claim", "versions_hash", "price"}
ENTRY_KEYS = {"brain_version", "export_schema", "first_seen_at",
              "last_seen_at", "package_count", "restore_supported",
              "min_restore_tool_version", "dropped_at", "drop_reason"}
CREDENTIAL_HINTS = ("passphrase", "password", "secret", "token",
                    "credential", "private_key", "api_key")
_VER_RE = re.compile(r"^(\d+)\.(\d+)\.(\d+)$")
_ID_RE = re.compile(r"^versions-\d{4}-\d{2}-\d{2}$")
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


def _is_int(v):
    return isinstance(v, int) and not isinstance(v, bool)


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


def versions_hash(versions):
    canon = json.dumps(versions, ensure_ascii=False, sort_keys=True,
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
    if reg["versions_version"] != VERSION:
        errors.append("versions_version_mismatch")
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
            warnings.append("stale_versions_register")
    versions = reg["versions"]
    if not isinstance(versions, list) or not versions:
        errors.append("no_versions_register")
        return errors, warnings, {}
    prev_ver = prev_schema = prev_first = None
    total_packages = unsupported = 0
    current = None
    max_supported_tool = None
    for i, e in enumerate(versions):
        where = f"versions[{i}]"
        if not isinstance(e, dict) or set(e) != ENTRY_KEYS:
            errors.append(f"{where}_keys_invalid")
            continue
        vk = _ver_key(e["brain_version"])
        if vk is None:
            errors.append(f"{where}_brain_version_invalid")
            continue
        if prev_ver is not None and vk <= prev_ver:
            errors.append(f"{where}_version_not_increasing")
        prev_ver = vk
        if not _is_int(e["export_schema"]) or e["export_schema"] < 1:
            errors.append(f"{where}_export_schema_invalid")
        elif prev_schema is not None and e["export_schema"] < prev_schema:
            errors.append(f"{where}_schema_regressed")
        else:
            prev_schema = e["export_schema"]
        first, last = _parse_dt(e["first_seen_at"]), _parse_dt(e["last_seen_at"])
        if first is None or last is None:
            errors.append(f"{where}_seen_at_invalid")
        else:
            if first > last:
                errors.append(f"{where}_first_after_last")
            if checked is not None and last > checked:
                errors.append(f"{where}_last_seen_after_checked")
            if prev_first is not None and first <= prev_first:
                errors.append(f"{where}_first_seen_not_increasing")
            prev_first = first
        if not _is_int(e["package_count"]) or e["package_count"] < 1:
            errors.append(f"{where}_package_count_invalid")
        else:
            total_packages += e["package_count"]
        tool = _ver_key(e["min_restore_tool_version"])
        if tool is None:
            errors.append(f"{where}_min_restore_tool_version_invalid")
        supported = e["restore_supported"]
        if not isinstance(supported, bool):
            errors.append(f"{where}_restore_supported_not_bool")
            continue
        if supported:
            current = e["brain_version"]
            if e["dropped_at"] is not None or e["drop_reason"] is not None:
                errors.append(f"{where}_supported_with_drop_fields")
            if tool is not None and (max_supported_tool is None
                                     or tool > max_supported_tool):
                max_supported_tool = tool
        else:
            unsupported += 1
            dropped = _parse_dt(e["dropped_at"])
            if dropped is None or not _real_text(e["drop_reason"]):
                errors.append(f"{where}_unsupported_without_drop_record")
            elif last is not None and dropped < last:
                errors.append(f"{where}_dropped_before_last_seen")
            if tool is not None and max_supported_tool is not None \
                    and tool < max_supported_tool:
                errors.append(f"{where}_unsupported_tool_floor_inverted")
    if reg["declared_version_count"] != len(versions):
        errors.append("declared_version_count_mismatch")
    if reg["declared_package_count"] != total_packages:
        errors.append("declared_package_count_mismatch")
    if reg["declared_unsupported_count"] != unsupported:
        errors.append("declared_unsupported_count_mismatch")
    if reg["declared_current_version"] != current:
        errors.append("declared_current_version_mismatch")
    if reg["versions_hash"] != versions_hash(versions):
        errors.append("versions_hash_mismatch")
    highest = versions[-1].get("brain_version") \
        if isinstance(versions[-1], dict) else None
    if reg["public_claim"] is True and (
            current != highest or "stale_versions_register" in warnings):
        errors.append("public_claim_not_allowed")
    elif not isinstance(reg["public_claim"], bool):
        errors.append("public_claim_not_bool")
    derived = {"version_count": len(versions),
               "package_count": total_packages,
               "unsupported_count": unsupported,
               "current_version": current}
    return errors, warnings, derived


def main(argv=None):
    ap = argparse.ArgumentParser(description="备份版本兼容总册校验（只读）")
    ap.add_argument("register", nargs="?", help="versions register JSON 路径")
    args = ap.parse_args(argv)
    if not args.register:
        print(json.dumps({"status": "no_versions_register",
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
