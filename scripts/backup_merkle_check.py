"""备份四证 Merkle 根校验册校验（图纸行:备份0/4，只本地只读，永不联网/删除/解密）。
分工：checksum 管逐对象校验和、integrity 管整包完整性、chain 管链式衔接、
anchors 管锚点登记；本件专管 Merkle 树——包的叶子数与树高对不对得上、
根哈希有没有真算、包含证明（inclusion proof）抽验够不够、有没有不一致藏着不报，
防叶子数注水冒充大包已验、树高乱报、抽验几个就声称全包可验、旧根冒充当前状况。
Merkle 根齐 != 已备份 != 可恢复：flips_true_number/restorable 恒 false，
真数仍 0/4，price=null；synthetic 永不计真，空册明报 no_merkle_register。
口径：merkle_id 唯一；proof_ref 只许 sync/decrypt/keep2/version，
四证各须至少一条 sealed 且达标才算覆盖，缺证派生 missing_proofs 点名；
package_hash/root_hash 64hex 各自全册唯一且不得相同（根冒充包哈希判错）；
leaf_count 正整数，declared_tree_height 须等于派生树高 ceil(log2(leaf_count))
（单叶树高 0，bool 冒充判错），不许自己说了算；
inclusion_proofs_total 正整数且不许超 leaf_count（抽验数超叶子数判错），
inclusion_proofs_verified/inclusion_mismatches 非负整数、verified 不许超 total、
mismatches 不许超 verified（不一致只能出在已验证明里）；
declared_inclusion_pct 须等于 verified*100/total（容差 0.1），
declared_unverified_proofs 须等于 total-verified；
sealed 覆盖须 inclusion_pct>=宿主 min_inclusion_pct（80-100，放宽冒充判错）
且 inclusion_mismatches 必须为 0（不一致不清零永不覆盖，不设容忍配额）
且 algorithm 为强算法 sha256/sha512/blake3（md5/sha1 弱算法逐件 unready，
未知算法判错）且年龄<=宿主 max_age_hours（1-720），恰等于界限算覆盖；
小树全验闸（本面独有）：leaf_count<=宿主 full_verify_max_leaves（16-65536）
时 inclusion_proofs_total 必须等于 leaf_count（小包不许抽验冒充全验），
否则逐件进 unready_ids 警告且不算覆盖；
rooted_at 带时区不晚于 checked_at，declared_age_hours 派生整小时；
status 只许 sealed/draft/invalid，draft/invalid 须实文 note 进 attention_ids
不算覆盖，sealed 不许带 note；
counts_toward_proof/deletion_executed 恒 false；
checked_at 超 36 小时明报 stale_merkle_register；
merkle_hash 规范 JSON 复算防改口；凭证字段递归拒绝只报字段名不回显；
public_claim 只许册非空、四证齐、无警告、无错误、非合成。
退出码 0 对平四证齐 / 1 无效·缺证·警告·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone

CST = timezone(timedelta(hours=8))
VERSION = 1
KIND = "backup-merkle-register"
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel", "user-helmsman")
PROOFS = ("sync", "decrypt", "keep2", "version")
STATUSES = ("sealed", "draft", "invalid")
STRONG_ALGORITHMS = ("sha256", "sha512", "blake3")
WEAK_ALGORITHMS = ("md5", "sha1")
REQUIRED_KEYS = {
    "merkle_version", "kind", "register_id", "checked_at", "compiled_by",
    "verified_by", "synthetic", "min_inclusion_pct", "max_age_hours",
    "full_verify_max_leaves", "entries", "declared_total",
    "declared_missing_proofs", "declared_attention", "declared_unready",
    "public_claim", "merkle_hash", "price",
}
ENTRY_KEYS = {
    "merkle_id", "proof_ref", "package_hash", "root_hash", "leaf_count",
    "declared_tree_height", "inclusion_proofs_total",
    "inclusion_proofs_verified", "inclusion_mismatches",
    "declared_inclusion_pct", "declared_unverified_proofs", "algorithm",
    "rooted_at", "declared_age_hours", "status", "note",
}
HEX64 = re.compile(r"^[0-9a-f]{64}$")
CREDENTIAL_RE = re.compile(r"(password|secret|token|credential|private_key|api_key|merkle_key|root_key)", re.I)


def is_int(value):
    return isinstance(value, int) and not isinstance(value, bool)


def is_num(value):
    return (isinstance(value, (int, float)) and not isinstance(value, bool))


def parse_time(value):
    if not isinstance(value, str):
        return None
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None
    if parsed.tzinfo is None:
        return None
    return parsed


def tree_height(leaf_count):
    if leaf_count <= 1:
        return 0
    return (leaf_count - 1).bit_length()


def canonical_hash(register):
    payload = {k: v for k, v in register.items() if k != "merkle_hash"}
    text = json.dumps(payload, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def find_credential_fields(node, path=""):
    found = []
    if isinstance(node, dict):
        for key, value in node.items():
            if isinstance(key, str) and CREDENTIAL_RE.search(key):
                found.append(key)
            found.extend(find_credential_fields(value, path))
    elif isinstance(node, list):
        for item in node:
            found.extend(find_credential_fields(item, path))
    return found


def validate(register, now=None):
    errors = []
    warnings = []
    if now is None:
        now = datetime.now(CST)
    result = {
        "ok": False,
        "true_number": "0/4",
        "flips_true_number": False,
        "restorable": False,
        "counts_toward_proof": False,
        "deletion_executed": False,
        "price": None,
        "covered_proofs": [],
        "missing_proofs": list(PROOFS),
        "attention_ids": [],
        "unready_ids": [],
        "errors": errors,
        "warnings": warnings,
    }
    if not isinstance(register, dict):
        errors.append("register_not_object")
        return result
    credential_fields = sorted(set(find_credential_fields(register)))
    if credential_fields:
        errors.append("credential_fields_rejected:" + ",".join(credential_fields))
        return result
    keys = set(register.keys())
    if keys != REQUIRED_KEYS:
        errors.append("register_keys_mismatch:missing=%s,extra=%s" % (
            ",".join(sorted(REQUIRED_KEYS - keys)), ",".join(sorted(keys - REQUIRED_KEYS))))
        return result
    if register["merkle_version"] != VERSION or isinstance(register["merkle_version"], bool):
        errors.append("merkle_version_invalid")
    if register["kind"] != KIND:
        errors.append("kind_invalid")
    if not isinstance(register["register_id"], str) or not register["register_id"].strip():
        errors.append("register_id_invalid")
    checked_at = parse_time(register["checked_at"])
    if checked_at is None:
        errors.append("checked_at_invalid")
    elif (now - checked_at) > timedelta(hours=36):
        warnings.append("stale_merkle_register")
    if register["compiled_by"] not in SEATS:
        errors.append("compiled_by_invalid")
    if register["verified_by"] not in SEATS:
        errors.append("verified_by_invalid")
    if register["compiled_by"] == register["verified_by"]:
        errors.append("compiled_and_verified_same_seat")
    if not isinstance(register["synthetic"], bool):
        errors.append("synthetic_not_bool")
    elif register["synthetic"]:
        warnings.append("synthetic_never_counts")
    min_pct = register["min_inclusion_pct"]
    if not is_num(min_pct) or not (80 <= min_pct <= 100):
        errors.append("min_inclusion_pct_out_of_range")
        min_pct = None
    max_age = register["max_age_hours"]
    if not is_int(max_age) or not (1 <= max_age <= 720):
        errors.append("max_age_hours_out_of_range")
        max_age = None
    full_max = register["full_verify_max_leaves"]
    if not is_int(full_max) or not (16 <= full_max <= 65536):
        errors.append("full_verify_max_leaves_out_of_range")
        full_max = None
    if register["price"] is not None:
        errors.append("price_must_be_null")
    if not isinstance(register["public_claim"], bool):
        errors.append("public_claim_not_bool")
    entries = register["entries"]
    if not isinstance(entries, list):
        errors.append("entries_not_list")
        return result
    if not entries:
        warnings.append("no_merkle_register")
    seen_ids = set()
    seen_package = set()
    seen_root = set()
    covered = set()
    attention = []
    unready = []
    for index, entry in enumerate(entries):
        label = "entry[%d]" % index
        if not isinstance(entry, dict):
            errors.append(label + "_not_object")
            continue
        if set(entry.keys()) != ENTRY_KEYS:
            errors.append(label + "_keys_mismatch")
            continue
        mid = entry["merkle_id"]
        if not isinstance(mid, str) or not mid.strip():
            errors.append(label + "_merkle_id_invalid")
            continue
        label = mid
        if mid in seen_ids:
            errors.append(label + "_duplicate_merkle_id")
        seen_ids.add(mid)
        proof = entry["proof_ref"]
        if proof not in PROOFS:
            errors.append(label + "_proof_ref_invalid")
        for field, seen in (("package_hash", seen_package), ("root_hash", seen_root)):
            value = entry[field]
            if not isinstance(value, str) or not HEX64.match(value):
                errors.append(label + "_" + field + "_invalid")
            elif value in seen:
                errors.append(label + "_" + field + "_duplicate")
            else:
                seen.add(value)
        if entry["package_hash"] == entry["root_hash"]:
            errors.append(label + "_root_equals_package_hash")
        leaf = entry["leaf_count"]
        total = entry["inclusion_proofs_total"]
        verified = entry["inclusion_proofs_verified"]
        mismatches = entry["inclusion_mismatches"]
        leaf_ok = is_int(leaf) and leaf >= 1
        if not leaf_ok:
            errors.append(label + "_leaf_count_invalid")
        elif entry["declared_tree_height"] != tree_height(leaf) or not is_int(entry["declared_tree_height"]):
            errors.append(label + "_declared_tree_height_mismatch")
        total_ok = is_int(total) and total >= 1
        if not total_ok:
            errors.append(label + "_inclusion_proofs_total_invalid")
        elif leaf_ok and total > leaf:
            errors.append(label + "_inclusion_total_exceeds_leaves")
        if not is_int(verified) or verified < 0:
            errors.append(label + "_inclusion_proofs_verified_invalid")
            verified = None
        elif total_ok and verified > total:
            errors.append(label + "_verified_exceeds_total")
        if not is_int(mismatches) or mismatches < 0:
            errors.append(label + "_inclusion_mismatches_invalid")
            mismatches = None
        elif verified is not None and mismatches > verified:
            errors.append(label + "_mismatches_exceed_verified")
        inclusion_pct = None
        if total_ok and verified is not None:
            inclusion_pct = verified * 100.0 / total
            declared_pct = entry["declared_inclusion_pct"]
            if not is_num(declared_pct) or abs(declared_pct - inclusion_pct) > 0.1:
                errors.append(label + "_declared_inclusion_pct_mismatch")
            if entry["declared_unverified_proofs"] != total - verified:
                errors.append(label + "_declared_unverified_proofs_mismatch")
        algorithm = entry["algorithm"]
        if algorithm not in STRONG_ALGORITHMS + WEAK_ALGORITHMS:
            errors.append(label + "_algorithm_unknown")
        rooted_at = parse_time(entry["rooted_at"])
        age_hours = None
        if rooted_at is None:
            errors.append(label + "_rooted_at_invalid")
        elif checked_at is not None:
            if rooted_at > checked_at:
                errors.append(label + "_rooted_at_after_checked_at")
            else:
                age_hours = int((checked_at - rooted_at).total_seconds() // 3600)
                if entry["declared_age_hours"] != age_hours:
                    errors.append(label + "_declared_age_hours_mismatch")
        status = entry["status"]
        if status not in STATUSES:
            errors.append(label + "_status_invalid")
            continue
        note = entry["note"]
        if status in ("draft", "invalid"):
            if not isinstance(note, str) or not note.strip():
                errors.append(label + "_note_required")
            attention.append(mid)
            continue
        if note is not None and not (isinstance(note, str) and not note.strip()):
            errors.append(label + "_sealed_must_not_carry_note")
        ready = True
        if inclusion_pct is None or min_pct is None or inclusion_pct < min_pct:
            ready = False
        if mismatches != 0:
            ready = False
        if algorithm not in STRONG_ALGORITHMS:
            ready = False
        if age_hours is None or max_age is None or age_hours > max_age:
            ready = False
        if leaf_ok and total_ok and full_max is not None and leaf <= full_max and total != leaf:
            ready = False
        if ready and proof in PROOFS:
            covered.add(proof)
        else:
            unready.append(mid)
    missing = [p for p in PROOFS if p not in covered]
    result["covered_proofs"] = [p for p in PROOFS if p in covered]
    result["missing_proofs"] = missing
    result["attention_ids"] = attention
    result["unready_ids"] = unready
    if unready:
        warnings.append("unready_entries:" + ",".join(unready))
    if attention:
        warnings.append("attention_entries:" + ",".join(attention))
    if missing and entries:
        warnings.append("missing_proofs:" + ",".join(missing))
    if register["declared_total"] != len(entries):
        errors.append("declared_total_mismatch")
    if register["declared_missing_proofs"] != missing:
        errors.append("declared_missing_proofs_mismatch")
    if register["declared_attention"] != len(attention):
        errors.append("declared_attention_mismatch")
    if register["declared_unready"] != len(unready):
        errors.append("declared_unready_mismatch")
    if register["merkle_hash"] != canonical_hash(register):
        errors.append("merkle_hash_mismatch")
    if register["public_claim"] is True:
        if not entries or missing or warnings or errors or register["synthetic"]:
            errors.append("public_claim_not_allowed")
    result["ok"] = bool(entries) and not missing and not warnings and not errors
    return result


def main(argv=None):
    parser = argparse.ArgumentParser(description="backup merkle register check (local read-only)")
    parser.add_argument("path", nargs="?", help="register JSON path; omit for dry run")
    args = parser.parse_args(argv)
    if not args.path:
        print(json.dumps({
            "ok": False, "warning": "no_merkle_register", "mode": "dry-run-no-network",
            "true_number": "0/4", "flips_true_number": False, "restorable": False,
            "price": None,
        }, ensure_ascii=False))
        return 1
    try:
        with open(args.path, "r", encoding="utf-8") as handle:
            register = json.load(handle)
    except (OSError, ValueError) as exc:
        print(json.dumps({"ok": False, "error": "unreadable:" + type(exc).__name__,
                          "true_number": "0/4", "flips_true_number": False,
                          "restorable": False, "price": None}, ensure_ascii=False))
        return 2
    result = validate(register)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
