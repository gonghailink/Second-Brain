#!/usr/bin/env python3
"""备份四证覆盖矩阵校验（图纸行:备份，只本地只读，永不联网/删除/解密）。

分工：backup_quota 管额度，backup_schedule 管排期，backup_restores 管恢复记录；
本件专管「每个资产 × 四证覆盖矩阵」——哪件资产哪一证已覆盖/部分/缺失。
覆盖对平 != 已备份 != 可恢复：flips_true_number/restorable 恒 false，
真数仍 0/4，price=null；synthetic 永不计真，空册明报 no_coverage_register。
口径：coverage_id 唯一；asset_name+proof_ref 配对唯一（一格一份登记）；
proof_ref 只许 sync/decrypt/keep2/version/general，四证各须至少一格 covered，
否则派生 missing_proofs 点名；status 只许 covered/partial/missing；
covered 须 evidence_hash 64 位 hex 全册唯一 + last_verified_at<=checked_at，
距 checked 超 7 天明报 stale_coverage；partial 须实文 gap_note、证据可空
但给了须合规；missing 证据与验证时刻必须 null（没覆盖不许带证据冒充）；
covered/partial 不许带 gap_note 串味（partial 必带、covered 必空）；
声明总数/covered/partial/missing/missing_proofs 派生对平；
checked_at 超 36 小时明报 stale_coverage_register；
public_claim 只许无 partial/missing、无缺证、无陈旧且册新鲜；
coverage_hash 规范 JSON 复算防改口；凭证字段递归拒绝只报字段名不回显。
退出码 0 对平新鲜全覆盖 / 1 无效·缺口·陈旧·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone

CST = timezone(timedelta(hours=8))
VERSION = 1
KIND = "backup-coverage-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOF_REFS = ("sync", "decrypt", "keep2", "version", "general")
CORE_PROOFS = ("sync", "decrypt", "keep2", "version")
STATUSES = ("covered", "partial", "missing")
MAX_CHECKED_AGE_HOURS = 36
MAX_VERIFY_AGE_DAYS = 7
REQUIRED_KEYS = {"coverage_version", "kind", "register_id", "checked_at",
                 "compiled_by", "verified_by", "synthetic", "entries",
                 "declared_total", "declared_covered", "declared_partial",
                 "declared_missing", "declared_missing_proofs",
                 "public_claim", "coverage_hash", "price"}
ENTRY_KEYS = {"coverage_id", "asset_name", "proof_ref", "status",
              "evidence_hash", "last_verified_at", "gap_note", "owner_seat"}
CREDENTIAL_HINTS = ("passphrase", "password", "secret", "token",
                    "credential", "private_key", "api_key")
_ID_RE = re.compile(r"^coverage-\d{4}-\d{2}-\d{2}$")
_COV_RE = re.compile(r"^coverage-\d{4,}$")
_HASH_RE = re.compile(r"^[0-9a-f]{64}$")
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


def coverage_hash(entries):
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
    if reg["coverage_version"] != VERSION:
        errors.append("coverage_version_mismatch")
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
            warnings.append("stale_coverage_register")
    entries = reg["entries"]
    if not isinstance(entries, list) or not entries:
        errors.append("no_coverage_register")
        return errors, warnings, {}
    seen_ids, seen_pairs, seen_hashes = set(), set(), set()
    covered, partial, missing_cells, stale = [], [], [], []
    covered_proofs = set()
    for i, e in enumerate(entries):
        where = f"entries[{i}]"
        if not isinstance(e, dict) or set(e) != ENTRY_KEYS:
            errors.append(f"{where}_keys_invalid")
            continue
        if not isinstance(e["coverage_id"], str) \
                or not _COV_RE.match(e["coverage_id"]):
            errors.append(f"{where}_coverage_id_invalid")
        elif e["coverage_id"] in seen_ids:
            errors.append(f"{where}_coverage_id_duplicate")
        seen_ids.add(e["coverage_id"])
        if not _real_text(e["asset_name"]):
            errors.append(f"{where}_asset_name_not_real")
        if e["proof_ref"] not in PROOF_REFS:
            errors.append(f"{where}_proof_ref_invalid")
        pair = (str(e["asset_name"]).strip(), e["proof_ref"])
        if pair in seen_pairs:
            errors.append(f"{where}_asset_proof_duplicate")
        seen_pairs.add(pair)
        if e["owner_seat"] not in SEATS:
            errors.append(f"{where}_owner_invalid")
        status = e["status"]
        if status not in STATUSES:
            errors.append(f"{where}_status_invalid")
            continue
        ev, lv, gap = e["evidence_hash"], e["last_verified_at"], e["gap_note"]
        if ev is not None:
            if not isinstance(ev, str) or not _HASH_RE.match(ev):
                errors.append(f"{where}_evidence_hash_invalid")
            elif ev in seen_hashes:
                errors.append(f"{where}_evidence_hash_duplicate")
            else:
                seen_hashes.add(ev)
        verified = _parse_dt(lv) if lv is not None else None
        if lv is not None and verified is None:
            errors.append(f"{where}_last_verified_at_invalid")
        if status == "covered":
            covered.append(e["coverage_id"])
            if e["proof_ref"] in CORE_PROOFS:
                covered_proofs.add(e["proof_ref"])
            if ev is None:
                errors.append(f"{where}_covered_without_evidence")
            if lv is None:
                errors.append(f"{where}_covered_without_verified_at")
            elif verified is not None and checked is not None:
                if verified > checked:
                    errors.append(f"{where}_verified_after_checked")
                elif checked - verified > timedelta(days=MAX_VERIFY_AGE_DAYS):
                    stale.append(e["coverage_id"])
            if gap is not None:
                errors.append(f"{where}_covered_with_gap_note")
        elif status == "partial":
            partial.append(e["coverage_id"])
            if not _real_text(gap):
                errors.append(f"{where}_partial_without_gap_note")
            if verified is not None and checked is not None \
                    and verified > checked:
                errors.append(f"{where}_verified_after_checked")
        else:
            missing_cells.append(e["coverage_id"])
            if ev is not None or lv is not None:
                errors.append(f"{where}_missing_with_evidence")
            if not _real_text(gap):
                errors.append(f"{where}_missing_without_gap_note")
    missing_proofs = [p for p in CORE_PROOFS if p not in covered_proofs]
    if partial:
        warnings.append(f"partial_coverage:{sorted(partial)}")
    if missing_cells:
        warnings.append(f"missing_coverage:{sorted(missing_cells)}")
    if stale:
        warnings.append(f"stale_coverage:{sorted(stale)}")
    if missing_proofs:
        warnings.append(f"missing_proofs:{missing_proofs}")
    for key, val in (("declared_total", len(entries)),
                     ("declared_covered", len(covered)),
                     ("declared_partial", len(partial)),
                     ("declared_missing", len(missing_cells)),
                     ("declared_missing_proofs", missing_proofs)):
        if reg[key] != val:
            errors.append(f"{key}_mismatch")
    if reg["coverage_hash"] != coverage_hash(entries):
        errors.append("coverage_hash_mismatch")
    if not isinstance(reg["public_claim"], bool):
        errors.append("public_claim_not_bool")
    elif reg["public_claim"] is True and (
            partial or missing_cells or missing_proofs or stale
            or "stale_coverage_register" in warnings):
        errors.append("public_claim_not_allowed")
    derived = {"total": len(entries), "covered": sorted(covered),
               "partial": sorted(partial), "missing": sorted(missing_cells),
               "stale_coverage": sorted(stale),
               "missing_proofs": missing_proofs}
    return errors, warnings, derived


def main(argv=None):
    ap = argparse.ArgumentParser(description="备份四证覆盖矩阵校验（只读）")
    ap.add_argument("register", nargs="?", help="coverage register JSON 路径")
    args = ap.parse_args(argv)
    if not args.register:
        print(json.dumps({"status": "no_coverage_register",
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
