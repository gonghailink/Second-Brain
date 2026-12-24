#!/usr/bin/env python3
"""备份告警联系人总册校验（图纸行:备份，只本地只读，永不联网/删除/解密）。

分工：backup_alerts 管告警事件，backup_owners 管责任席；
本件专管「备份四证出事时通知谁」——联系席位/渠道/升级层级/确认时限。
联系人对平 != 已备份 != 可恢复：flips_true_number/restorable
恒 false，真数仍 0/4，price=null；synthetic 永不计真，
空册明报 no_contacts_register。不收个人邮箱/电话：渠道只许
账本信/协同信/仪表盘，channel_ref 含 @ 或长数字串判错。
口径：contact_id 唯一；proof_ref 只许 sync/decrypt/keep2/
version/general，四证各须有 enabled 一级联系人覆盖，缺证
派生 missing_proofs 点名；同席+同证+同渠道不重复凑数；
level 1-3，ack_sla_minutes 正整数<=1440（bool 不算）；
enabled 停用须实文理由、启用不许带停用理由；
last_verified_at<=checked_at，超 30 天明报 stale_contacts；
声明总数/启用/停用/陈旧/缺证派生对平；checked_at 超
36 小时明报 stale_contacts_register；public_claim 只许无
缺证、无陈旧且册新鲜；contacts_hash 规范 JSON 复算防改口；
凭证字段递归拒绝只报字段名不回显。
退出码 0 对平新鲜无缺证 / 1 无效·缺证·陈旧·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone

CST = timezone(timedelta(hours=8))
VERSION = 1
KIND = "backup-contacts-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOF_REFS = ("sync", "decrypt", "keep2", "version", "general")
CORE_PROOFS = ("sync", "decrypt", "keep2", "version")
CHANNELS = ("ledger_letter", "mesh_letter", "dashboard")
MAX_CHECKED_AGE_HOURS = 36
MAX_VERIFY_AGE_DAYS = 30
REQUIRED_KEYS = {"contacts_version", "kind", "register_id", "checked_at",
                 "compiled_by", "verified_by", "synthetic", "entries",
                 "declared_total", "declared_enabled", "declared_disabled",
                 "declared_stale", "declared_missing_proofs",
                 "public_claim", "contacts_hash", "price"}
ENTRY_KEYS = {"contact_id", "seat", "proof_ref", "channel", "channel_ref",
              "level", "ack_sla_minutes", "enabled", "disabled_reason",
              "last_verified_at"}
CREDENTIAL_HINTS = ("passphrase", "password", "secret", "token",
                    "credential", "private_key", "api_key")
_ID_RE = re.compile(r"^contacts-\d{4}-\d{2}-\d{2}$")
_CONTACT_RE = re.compile(r"^contact-\d{4,}$")
_LONG_DIGITS = re.compile(r"\d{7,}")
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


def contacts_hash(entries):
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
    if reg["contacts_version"] != VERSION:
        errors.append("contacts_version_mismatch")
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
            warnings.append("stale_contacts_register")
    entries = reg["entries"]
    if not isinstance(entries, list) or not entries:
        errors.append("no_contacts_register")
        return errors, warnings, {}
    seen_ids, seen_triples = set(), set()
    enabled_ids, disabled_ids, stale = [], [], []
    covered = set()
    for i, e in enumerate(entries):
        where = f"entries[{i}]"
        if not isinstance(e, dict) or set(e) != ENTRY_KEYS:
            errors.append(f"{where}_keys_invalid")
            continue
        if not isinstance(e["contact_id"], str) \
                or not _CONTACT_RE.match(e["contact_id"]):
            errors.append(f"{where}_contact_id_invalid")
        elif e["contact_id"] in seen_ids:
            errors.append(f"{where}_contact_id_duplicate")
        seen_ids.add(e["contact_id"])
        if e["seat"] not in SEATS:
            errors.append(f"{where}_seat_invalid")
        if e["proof_ref"] not in PROOF_REFS:
            errors.append(f"{where}_proof_ref_invalid")
        if e["channel"] not in CHANNELS:
            errors.append(f"{where}_channel_invalid")
        triple = (e["seat"], e["proof_ref"], e["channel"])
        if triple in seen_triples:
            errors.append(f"{where}_seat_proof_channel_duplicate")
        seen_triples.add(triple)
        ref = e["channel_ref"]
        if not _real_text(ref):
            errors.append(f"{where}_channel_ref_not_real")
        elif "@" in ref or _LONG_DIGITS.search(ref):
            errors.append(f"{where}_channel_ref_personal_data")
        if not _is_int(e["level"]) or not 1 <= e["level"] <= 3:
            errors.append(f"{where}_level_invalid")
        if not _is_int(e["ack_sla_minutes"]) \
                or not 1 <= e["ack_sla_minutes"] <= 1440:
            errors.append(f"{where}_ack_sla_invalid")
        if not isinstance(e["enabled"], bool):
            errors.append(f"{where}_enabled_not_bool")
        elif e["enabled"]:
            enabled_ids.append(e["contact_id"])
            if e["disabled_reason"] is not None:
                errors.append(f"{where}_enabled_with_disabled_reason")
            if e["proof_ref"] in CORE_PROOFS and e["level"] == 1:
                covered.add(e["proof_ref"])
        else:
            disabled_ids.append(e["contact_id"])
            if not _real_text(e["disabled_reason"]):
                errors.append(f"{where}_disabled_without_reason")
        verified = _parse_dt(e["last_verified_at"])
        if verified is None:
            errors.append(f"{where}_last_verified_at_invalid")
        elif checked is not None:
            if verified > checked:
                errors.append(f"{where}_verified_after_checked")
            elif checked - verified > timedelta(days=MAX_VERIFY_AGE_DAYS):
                stale.append(e["contact_id"])
    missing_proofs = [p for p in CORE_PROOFS if p not in covered]
    if stale:
        warnings.append(f"stale_contacts:{sorted(stale)}")
    if missing_proofs:
        warnings.append(f"missing_proofs:{missing_proofs}")
    for key, val in (("declared_total", len(entries)),
                     ("declared_enabled", len(enabled_ids)),
                     ("declared_disabled", len(disabled_ids)),
                     ("declared_stale", len(stale)),
                     ("declared_missing_proofs", missing_proofs)):
        if reg[key] != val:
            errors.append(f"{key}_mismatch")
    if reg["contacts_hash"] != contacts_hash(entries):
        errors.append("contacts_hash_mismatch")
    if not isinstance(reg["public_claim"], bool):
        errors.append("public_claim_not_bool")
    elif reg["public_claim"] is True and (
            missing_proofs or stale
            or "stale_contacts_register" in warnings):
        errors.append("public_claim_not_allowed")
    derived = {"total": len(entries), "enabled": sorted(enabled_ids),
               "disabled": sorted(disabled_ids), "stale": sorted(stale),
               "missing_proofs": missing_proofs}
    return errors, warnings, derived


def main(argv=None):
    ap = argparse.ArgumentParser(description="备份告警联系人总册校验（只读）")
    ap.add_argument("register", nargs="?", help="contacts register JSON 路径")
    args = ap.parse_args(argv)
    if not args.register:
        print(json.dumps({"status": "no_contacts_register",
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
