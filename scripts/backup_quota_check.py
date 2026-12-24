#!/usr/bin/env python3
"""备份存储额度总册校验（图纸行:备份，只本地只读，永不联网/删除/解密）。

分工：backup_schedule 管排期，backup_retention 管保留；
本件专管「备份各存储面额度」——上限/已用/预留/余量与水位。
额度对平 != 已备份 != 可恢复：flips_true_number/restorable
恒 false，真数仍 0/4，price=null；synthetic 永不计真，
空册明报 no_quota_register。
口径：quota_id 唯一；store_name 实文不重复；proof_ref 只许
sync/decrypt/keep2/version/general，四证各须有额度行覆盖；
limit_bytes 正整数、used/reserved 非负整数（bool 不算）；
水位=(used+reserved)/limit：>=100% over、>=90% critical、
>=80% warning、其余 healthy，逐行点名不藏；
measured_at <=checked_at 且距 checked 超 48 小时明报
stale_measurements；声明总数/各水位数/总上限/总已用/
最高水位 id/缺证派生对平；checked_at 超 36 小时明报
stale_quota_register；public_claim 只许无 over/critical、
无缺证、无陈旧测量且册新鲜；quota_hash 规范 JSON 复算
防改口；凭证字段递归拒绝只报字段名不回显。
退出码 0 对平新鲜无警 / 1 无效·水位警·缺证·陈旧·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone

CST = timezone(timedelta(hours=8))
VERSION = 1
KIND = "backup-quota-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOF_REFS = ("sync", "decrypt", "keep2", "version", "general")
CORE_PROOFS = ("sync", "decrypt", "keep2", "version")
MAX_CHECKED_AGE_HOURS = 36
MAX_MEASURE_AGE_HOURS = 48
REQUIRED_KEYS = {"quota_version", "kind", "register_id", "checked_at",
                 "compiled_by", "verified_by", "synthetic", "entries",
                 "declared_total", "declared_over", "declared_critical",
                 "declared_warning", "declared_healthy",
                 "declared_total_limit_bytes", "declared_total_used_bytes",
                 "declared_max_usage_id", "declared_missing_proofs",
                 "public_claim", "quota_hash", "price"}
ENTRY_KEYS = {"quota_id", "store_name", "proof_ref", "limit_bytes",
              "used_bytes", "reserved_bytes", "measured_at", "owner_seat"}
CREDENTIAL_HINTS = ("passphrase", "password", "secret", "token",
                    "credential", "private_key", "api_key")
_ID_RE = re.compile(r"^quota-\d{4}-\d{2}-\d{2}$")
_QUOTA_RE = re.compile(r"^quota-\d{4,}$")
_PLACEHOLDERS = {"", "todo", "tbd", "n/a", "none", "待定", "无"}


def _parse_dt(text):
    if not isinstance(text, str):
        return None
    try:
        dt = datetime.fromisoformat(text.replace("Z", "+00:00"))
    except ValueError:
        return None
    return dt if dt.tzinfo is not None else None


def _real_text(v):
    return isinstance(v, str) and v.strip().lower() not in _PLACEHOLDERS \
        and len(v.strip()) >= 4


def _is_int(v):
    return isinstance(v, int) and not isinstance(v, bool)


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


def quota_hash(entries):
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
    if reg["quota_version"] != VERSION:
        errors.append("quota_version_mismatch")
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
            warnings.append("stale_quota_register")
    entries = reg["entries"]
    if not isinstance(entries, list) or not entries:
        errors.append("no_quota_register")
        return errors, warnings, {}
    seen_ids, seen_names = set(), set()
    over, critical, warning, healthy, stale_meas = [], [], [], [], []
    covered = set()
    total_limit = total_used = 0
    max_id, max_ratio = None, -1.0
    for i, e in enumerate(entries):
        where = f"entries[{i}]"
        if not isinstance(e, dict) or set(e) != ENTRY_KEYS:
            errors.append(f"{where}_keys_invalid")
            continue
        if not isinstance(e["quota_id"], str) \
                or not _QUOTA_RE.match(e["quota_id"]):
            errors.append(f"{where}_quota_id_invalid")
        elif e["quota_id"] in seen_ids:
            errors.append(f"{where}_quota_id_duplicate")
        seen_ids.add(e["quota_id"])
        if not _real_text(e["store_name"]):
            errors.append(f"{where}_store_name_not_real")
        elif e["store_name"].strip() in seen_names:
            errors.append(f"{where}_store_name_duplicate")
        else:
            seen_names.add(e["store_name"].strip())
        if e["proof_ref"] not in PROOF_REFS:
            errors.append(f"{where}_proof_ref_invalid")
        elif e["proof_ref"] in CORE_PROOFS:
            covered.add(e["proof_ref"])
        if e["owner_seat"] not in SEATS:
            errors.append(f"{where}_owner_invalid")
        limit, used, reserved = e["limit_bytes"], e["used_bytes"], \
            e["reserved_bytes"]
        nums_ok = True
        if not _is_int(limit) or limit <= 0:
            errors.append(f"{where}_limit_invalid"); nums_ok = False
        if not _is_int(used) or used < 0:
            errors.append(f"{where}_used_invalid"); nums_ok = False
        if not _is_int(reserved) or reserved < 0:
            errors.append(f"{where}_reserved_invalid"); nums_ok = False
        if nums_ok:
            total_limit += limit; total_used += used
            ratio = (used + reserved) / limit
            if ratio > max_ratio:
                max_ratio, max_id = ratio, e["quota_id"]
            if ratio >= 1.0:
                over.append(e["quota_id"])
            elif ratio >= 0.9:
                critical.append(e["quota_id"])
            elif ratio >= 0.8:
                warning.append(e["quota_id"])
            else:
                healthy.append(e["quota_id"])
        measured = _parse_dt(e["measured_at"])
        if measured is None:
            errors.append(f"{where}_measured_at_invalid")
        elif checked is not None:
            if measured > checked:
                errors.append(f"{where}_measured_after_checked")
            elif checked - measured > timedelta(hours=MAX_MEASURE_AGE_HOURS):
                stale_meas.append(e["quota_id"])
    missing_proofs = [p for p in CORE_PROOFS if p not in covered]
    if over:
        warnings.append(f"over_quota:{sorted(over)}")
    if critical:
        warnings.append(f"critical_quota:{sorted(critical)}")
    if warning:
        warnings.append(f"warning_quota:{sorted(warning)}")
    if stale_meas:
        warnings.append(f"stale_measurements:{sorted(stale_meas)}")
    if missing_proofs:
        warnings.append(f"missing_proofs:{missing_proofs}")
    for key, val in (("declared_total", len(entries)),
                     ("declared_over", len(over)),
                     ("declared_critical", len(critical)),
                     ("declared_warning", len(warning)),
                     ("declared_healthy", len(healthy)),
                     ("declared_total_limit_bytes", total_limit),
                     ("declared_total_used_bytes", total_used),
                     ("declared_max_usage_id", max_id),
                     ("declared_missing_proofs", missing_proofs)):
        if reg[key] != val:
            errors.append(f"{key}_mismatch")
    if reg["quota_hash"] != quota_hash(entries):
        errors.append("quota_hash_mismatch")
    if not isinstance(reg["public_claim"], bool):
        errors.append("public_claim_not_bool")
    elif reg["public_claim"] is True and (
            over or critical or missing_proofs or stale_meas
            or "stale_quota_register" in warnings):
        errors.append("public_claim_not_allowed")
    derived = {"total": len(entries), "over": sorted(over),
               "critical": sorted(critical), "warning": sorted(warning),
               "healthy": sorted(healthy),
               "stale_measurements": sorted(stale_meas),
               "missing_proofs": missing_proofs,
               "total_limit_bytes": total_limit,
               "total_used_bytes": total_used, "max_usage_id": max_id}
    return errors, warnings, derived


def main(argv=None):
    ap = argparse.ArgumentParser(description="备份存储额度总册校验（只读）")
    ap.add_argument("register", nargs="?", help="quota register JSON 路径")
    args = ap.parse_args(argv)
    if not args.register:
        print(json.dumps({"status": "no_quota_register",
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
