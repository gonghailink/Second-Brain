#!/usr/bin/env python3
"""备份四证目标总册校验（图纸行:备份，只本地只读，永不联网/删除/解密）。

分工：backup_quota 管额度，backup_coverage 管资产×四证覆盖，bucket 管桶实物；
本件专管「备份落到哪些目标」——每证至少一个 active 目标、目标加密/不可变/
状态/最近验证。目标对平 != 已备份 != 可恢复：flips_true_number/restorable
恒 false，真数仍 0/4，price=null；synthetic 永不计真，空册明报
no_targets_register。
口径：target_id 唯一、target_name 实文不重复；proof_ref 只许
sync/decrypt/keep2/version/general，四证各须至少一个 active 目标，
否则派生 missing_proofs 点名（degraded/retired 不算覆盖）；
store_kind 只许 r2/s3/github_release/local_disk/nas/other_named；
status 只许 active/degraded/retired——retired 须实文 retire_reason，
active/degraded 不许带；active 未加密明报 unencrypted_targets、
非不可变明报 mutable_targets（只警告不冒充安全）；degraded 逐个点名；
last_verified_at<=checked_at，active 距 checked 超 7 天明报 stale_targets；
声明总数/active/degraded/retired/missing_proofs 派生对平；
checked_at 超 36 小时明报 stale_targets_register；
public_claim 只许无 degraded、无缺证、无未加密/可变/陈旧且册新鲜；
targets_hash 规范 JSON 复算防改口；凭证字段递归拒绝只报字段名不回显。
退出码 0 对平新鲜全覆盖 / 1 无效·缺口·陈旧·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone

CST = timezone(timedelta(hours=8))
VERSION = 1
KIND = "backup-targets-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOF_REFS = ("sync", "decrypt", "keep2", "version", "general")
CORE_PROOFS = ("sync", "decrypt", "keep2", "version")
STORE_KINDS = ("r2", "s3", "github_release", "local_disk", "nas", "other_named")
STATUSES = ("active", "degraded", "retired")
MAX_CHECKED_AGE_HOURS = 36
MAX_VERIFY_AGE_DAYS = 7
REQUIRED_KEYS = {"targets_version", "kind", "register_id", "checked_at",
                 "compiled_by", "verified_by", "synthetic", "entries",
                 "declared_total", "declared_active", "declared_degraded",
                 "declared_retired", "declared_missing_proofs",
                 "public_claim", "targets_hash", "price"}
ENTRY_KEYS = {"target_id", "target_name", "proof_ref", "store_kind",
              "region", "encrypted_at_rest", "immutable", "status",
              "last_verified_at", "retire_reason", "owner_seat"}
CREDENTIAL_HINTS = ("passphrase", "password", "secret", "token",
                    "credential", "private_key", "api_key")
_ID_RE = re.compile(r"^targets-\d{4}-\d{2}-\d{2}$")
_TGT_RE = re.compile(r"^target-\d{4,}$")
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


def targets_hash(entries):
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
    if reg["targets_version"] != VERSION:
        errors.append("targets_version_mismatch")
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
            warnings.append("stale_targets_register")
    entries = reg["entries"]
    if not isinstance(entries, list) or not entries:
        errors.append("no_targets_register")
        return errors, warnings, {}
    seen_ids, seen_names = set(), set()
    active, degraded, retired = [], [], []
    unencrypted, mutable, stale = [], [], []
    active_proofs = set()
    for i, e in enumerate(entries):
        where = f"entries[{i}]"
        if not isinstance(e, dict) or set(e) != ENTRY_KEYS:
            errors.append(f"{where}_keys_invalid")
            continue
        if not isinstance(e["target_id"], str) \
                or not _TGT_RE.match(e["target_id"]):
            errors.append(f"{where}_target_id_invalid")
        elif e["target_id"] in seen_ids:
            errors.append(f"{where}_target_id_duplicate")
        seen_ids.add(e["target_id"])
        if not _real_text(e["target_name"]):
            errors.append(f"{where}_target_name_not_real")
        elif e["target_name"].strip() in seen_names:
            errors.append(f"{where}_target_name_duplicate")
        seen_names.add(str(e["target_name"]).strip())
        if e["proof_ref"] not in PROOF_REFS:
            errors.append(f"{where}_proof_ref_invalid")
        if e["store_kind"] not in STORE_KINDS:
            errors.append(f"{where}_store_kind_invalid")
        if not _real_text(e["region"]):
            errors.append(f"{where}_region_not_real")
        for flag in ("encrypted_at_rest", "immutable"):
            if not isinstance(e[flag], bool):
                errors.append(f"{where}_{flag}_not_bool")
        if e["owner_seat"] not in SEATS:
            errors.append(f"{where}_owner_invalid")
        status = e["status"]
        if status not in STATUSES:
            errors.append(f"{where}_status_invalid")
            continue
        verified = _parse_dt(e["last_verified_at"]) \
            if e["last_verified_at"] is not None else None
        if e["last_verified_at"] is not None and verified is None:
            errors.append(f"{where}_last_verified_at_invalid")
        if verified is not None and checked is not None \
                and verified > checked:
            errors.append(f"{where}_verified_after_checked")
        if status == "active":
            active.append(e["target_id"])
            if e["proof_ref"] in CORE_PROOFS:
                active_proofs.add(e["proof_ref"])
            if e["encrypted_at_rest"] is False:
                unencrypted.append(e["target_id"])
            if e["immutable"] is False:
                mutable.append(e["target_id"])
            if e["last_verified_at"] is None:
                errors.append(f"{where}_active_without_verified_at")
            elif verified is not None and checked is not None \
                    and checked - verified > timedelta(
                        days=MAX_VERIFY_AGE_DAYS):
                stale.append(e["target_id"])
            if e["retire_reason"] is not None:
                errors.append(f"{where}_active_with_retire_reason")
        elif status == "degraded":
            degraded.append(e["target_id"])
            if e["retire_reason"] is not None:
                errors.append(f"{where}_degraded_with_retire_reason")
        else:
            retired.append(e["target_id"])
            if not _real_text(e["retire_reason"]):
                errors.append(f"{where}_retired_without_reason")
    missing_proofs = [p for p in CORE_PROOFS if p not in active_proofs]
    if degraded:
        warnings.append(f"degraded_targets:{sorted(degraded)}")
    if unencrypted:
        warnings.append(f"unencrypted_targets:{sorted(unencrypted)}")
    if mutable:
        warnings.append(f"mutable_targets:{sorted(mutable)}")
    if stale:
        warnings.append(f"stale_targets:{sorted(stale)}")
    if missing_proofs:
        warnings.append(f"missing_proofs:{missing_proofs}")
    for key, val in (("declared_total", len(entries)),
                     ("declared_active", len(active)),
                     ("declared_degraded", len(degraded)),
                     ("declared_retired", len(retired)),
                     ("declared_missing_proofs", missing_proofs)):
        if reg[key] != val:
            errors.append(f"{key}_mismatch")
    if reg["targets_hash"] != targets_hash(entries):
        errors.append("targets_hash_mismatch")
    if not isinstance(reg["public_claim"], bool):
        errors.append("public_claim_not_bool")
    elif reg["public_claim"] is True and (
            degraded or missing_proofs or unencrypted or mutable or stale
            or "stale_targets_register" in warnings):
        errors.append("public_claim_not_allowed")
    derived = {"total": len(entries), "active": sorted(active),
               "degraded": sorted(degraded), "retired": sorted(retired),
               "unencrypted_targets": sorted(unencrypted),
               "mutable_targets": sorted(mutable),
               "stale_targets": sorted(stale),
               "missing_proofs": missing_proofs}
    return errors, warnings, derived


def main(argv=None):
    ap = argparse.ArgumentParser(description="备份四证目标总册校验（只读）")
    ap.add_argument("register", nargs="?", help="targets register JSON 路径")
    args = ap.parse_args(argv)
    if not args.register:
        print(json.dumps({"status": "no_targets_register",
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
