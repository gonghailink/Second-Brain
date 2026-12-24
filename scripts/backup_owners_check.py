#!/usr/bin/env python3
"""备份四证责任册校验（图纸行:备份，只本地只读，永不联网/删除/解密）。

分工：backup_blockers 管每条卡点卡在谁手里，decision 管保留域
裁定本身，approval 管批准被使用那一次；本件专管「四证责任册」
本身——每证恰一个 owner、一个 deputy（owner 不在时接棒）、一个
verifier（验收回读），三者互异防自干自验自接棒；保留域两证
（decrypt 解密口令 / keep2 删旧包）裁决人必须 helmsman，非保留
两证裁决人必须 deeprhys-chair，席位活不许推给掌舵人、保留域
不许席位代裁。单席至多担 2 证 owner、每席至少担 1 证，防一人
包圆四证成单点、防有席挂名不担责。责任册对平 != 已备份 !=
可恢复 != 四证已过：public_claim 恒不许为真（担责不等于过证），
flips_true_number/restorable 恒 false，真数仍 0/4，price=null；
synthetic 永不计真，空单明报 no_owners_register。
口径：assignments 恰四证各一行不重不漏；scope 实文不重复；
since 不晚于 checked_at，review_due 已过明报
owner_review_overdue、超 30 天判错（责任册须定期复核换人）；
声明各席 owner 数/保留域数逐件派生对平不许藏；checked_at 超
36 小时明报 stale_owners，未来拒绝；owners_hash 规范 JSON
复算防改口；凭证形态字段递归拒绝只报字段名不回显。可选
--blockers 与 backup_blockers 互证：open 卡点 owner 须等于该证
责任册 owner（保留域卡点 owner=helmsman 须等于裁决人），漂移
判错——卡点不能派给责任册外的人。
退出码 0 责任册对平且新鲜无逾期 / 1 无效·逾期·过期·合成·空 /
2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone

CST = timezone(timedelta(hours=8))
VERSION = 1
KIND = "backup-owners"
PROOFS = ("sync", "decrypt", "keep2", "version")
RESERVED_PROOFS = ("decrypt", "keep2")
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel")
MAX_REGISTER_AGE_HOURS = 36
MAX_REVIEW_DAYS = 30
MAX_PROOFS_PER_OWNER = 2
PLACEHOLDERS = ("todo", "tbd", "待定", "待补", "以后再说", "n/a")
REQUIRED_KEYS = {"owners_version", "kind", "register_id", "checked_at",
                 "compiled_by", "verified_by", "synthetic",
                 "assignments", "declared_owner_counts",
                 "declared_reserved_count", "public_claim",
                 "owners_hash", "price"}
ASSIGNMENT_KEYS = {"proof", "owner", "deputy", "verifier",
                   "reserved_decider", "since", "review_due", "scope"}
CREDENTIAL_HINTS = ("passphrase", "password", "secret", "token",
                    "credential", "private_key", "api_key")
_ID_RE = re.compile(r"^owners-\d{4}-\d{2}-\d{2}$")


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


def owners_hash(doc):
    body = {k: v for k, v in doc.items() if k != "owners_hash"}
    raw = json.dumps(body, sort_keys=True, ensure_ascii=False,
                     separators=(",", ":")).encode()
    return hashlib.sha256(raw).hexdigest()


def validate(doc, now=None, blockers=None):
    errors, pending = [], []
    base = {"flips_true_number": False, "restorable": False,
            "true_number": "0/4", "price": None}
    if not isinstance(doc, dict) or not doc:
        return {"ok": False, "errors": errors,
                "pending": ["no_owners_register"], **base}
    creds = _credential_fields(doc)
    if creds:
        errors.append("credential_fields:" + ",".join(sorted(creds)))
    if set(doc) != REQUIRED_KEYS:
        errors.append("keys_mismatch")
    if doc.get("owners_version") != VERSION:
        errors.append("bad_version")
    if doc.get("kind") != KIND:
        errors.append("bad_kind")
    if not _ID_RE.match(str(doc.get("register_id", ""))):
        errors.append("bad_register_id")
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
    checked = _parse_dt(doc.get("checked_at"))
    if checked is None:
        errors.append("bad_checked_at")
    now = now or datetime.now(CST)
    if checked is not None:
        if checked > now + timedelta(minutes=5):
            errors.append("checked_in_future")
        elif (now - checked) > timedelta(hours=MAX_REGISTER_AGE_HOURS):
            pending.append("stale_owners")
    assignments = doc.get("assignments")
    if not isinstance(assignments, list):
        errors.append("assignments_not_list")
        assignments = []
    by_proof = {}
    owner_counts = {s: 0 for s in SEATS}
    seen_scopes = set()
    for i, a in enumerate(assignments):
        tag = f"assignment[{i}]"
        if not isinstance(a, dict) or set(a) != ASSIGNMENT_KEYS:
            errors.append(tag + ":keys_mismatch")
            continue
        proof = a.get("proof")
        if proof not in PROOFS:
            errors.append(tag + ":bad_proof")
            continue
        if proof in by_proof:
            errors.append(tag + ":duplicate_proof")
        by_proof[proof] = a
        for role in ("owner", "deputy", "verifier"):
            if a.get(role) not in SEATS:
                errors.append(tag + f":bad_{role}")
        trio = [a.get(r) for r in ("owner", "deputy", "verifier")]
        if len(set(trio)) != 3:
            errors.append(tag + ":roles_not_distinct")
        if a.get("owner") in SEATS:
            owner_counts[a["owner"]] += 1
        expected = "helmsman" if proof in RESERVED_PROOFS \
            else "deeprhys-chair"
        if a.get("reserved_decider") != expected:
            errors.append(tag + ":reserved_decider_mismatch")
        scope = str(a.get("scope", "")).strip()
        if len(scope) < 10 or scope.lower() in PLACEHOLDERS:
            errors.append(tag + ":scope_placeholder")
        if scope.lower() in seen_scopes:
            errors.append(tag + ":duplicate_scope")
        seen_scopes.add(scope.lower())
        since = _parse_dt(a.get("since"))
        review = _parse_dt(a.get("review_due"))
        if since is None:
            errors.append(tag + ":bad_since")
        if review is None:
            errors.append(tag + ":bad_review_due")
        if checked is not None and since is not None and since > checked:
            errors.append(tag + ":since_after_checked")
        if since is not None and review is not None and review <= since:
            errors.append(tag + ":review_not_after_since")
        if checked is not None and review is not None:
            if review < checked:
                pending.append("owner_review_overdue:" + proof)
            elif review - checked > timedelta(days=MAX_REVIEW_DAYS):
                errors.append(tag + ":review_too_far")
    missing = [p for p in PROOFS if p not in by_proof]
    if missing:
        errors.append("missing_proofs:" + ",".join(missing))
    for seat, count in owner_counts.items():
        if count > MAX_PROOFS_PER_OWNER:
            errors.append(f"owner_overloaded:{seat}")
        if count == 0 and not missing:
            errors.append(f"seat_owns_nothing:{seat}")
    if doc.get("declared_owner_counts") != owner_counts:
        errors.append("declared_owner_counts_mismatch")
    derived_reserved = sum(1 for p in by_proof if p in RESERVED_PROOFS)
    if doc.get("declared_reserved_count") != derived_reserved:
        errors.append("declared_reserved_count_mismatch")
    if doc.get("public_claim") is not False:
        errors.append("public_claim_not_earned")
    if blockers is not None:
        items = blockers.get("blockers") if isinstance(blockers, dict) \
            else None
        if not isinstance(items, list):
            errors.append("blockers_unreadable")
        else:
            for b in items:
                if not isinstance(b, dict) or b.get("status") != "open":
                    continue
                a = by_proof.get(b.get("proof"))
                if a is None:
                    errors.append("blocker_proof_not_in_register:"
                                  + str(b.get("proof")))
                elif b.get("category") == "reserved_decision":
                    if b.get("owner") != a.get("reserved_decider"):
                        errors.append("blocker_reserved_owner_drift:"
                                      + str(b.get("blocker_id")))
                elif b.get("owner") != a.get("owner"):
                    errors.append("blocker_owner_drift:"
                                  + str(b.get("blocker_id")))
    if doc.get("owners_hash") != owners_hash(doc):
        errors.append("owners_hash_mismatch")
    return {"ok": not errors and not pending, "errors": errors,
            "pending": pending, "derived_owner_counts": owner_counts,
            "derived_reserved_count": derived_reserved, **base}


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("path", nargs="?")
    ap.add_argument("--blockers")
    args = ap.parse_args(argv)
    if not args.path:
        print(json.dumps({"pending": ["no_owners_register"],
                          "true_number": "0/4",
                          "flips_true_number": False,
                          "restorable": False, "price": None},
                         ensure_ascii=False))
        return 1
    try:
        doc = json.loads(open(args.path, encoding="utf-8").read())
        blockers = (json.loads(open(args.blockers, encoding="utf-8")
                               .read()) if args.blockers else None)
    except Exception:
        print(json.dumps({"errors": ["unreadable"]}, ensure_ascii=False))
        return 2
    result = validate(doc, blockers=blockers)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
