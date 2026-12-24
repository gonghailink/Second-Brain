#!/usr/bin/env python3
"""备份卡点登记校验（图纸行:备份，只本地只读，永不联网/删除/解密）。

分工：backup_current 管现行宣称，ledger 管现况总账，
backup_verdict 管单次判定，backup_review 管定期复核；
本件专管「四证卡点登记」本身——每证没过到底卡在哪、卡在谁
手里、下一步是什么、何时到期，防只说 blocked 不点名、防保留域
卡点被席位私自认领、防卡点过期没人催。卡点登记对平 !=
已备份 != 可恢复：flips_true_number/restorable 恒 false，
真数仍 0/4，price=null；synthetic 永不计真，空单明报
no_blockers_register。
口径：four_proofs 恰四证 pass/not_pass/blocked；未过证必须
至少一条 open 卡点点名，pass 证不许挂 open 卡点（过了就销）；
卡点类别六类，reserved_decision（口令/删除/部署等保留域）
owner 必须 helmsman，非保留类别 owner 必须团队席位，保留域
不许席位代认、席位活不许推给掌舵人；每条须 since/due/
severity/status/next_action 实文（占位词拒绝），open 的
resolved_at 须 null、resolved 须有 resolved_at 与证据哈希；
open 卡点 due 已过明报 blocker_overdue，due 超 30 天判错；
声明 open 数/保留域数/最老 open since 逐件派生对平不许藏；
checked_at 超 36 小时明报 stale_blockers，未来拒绝；
public_claim 只许四证全 pass 且无 open 卡点且登记新鲜；
blockers_hash 规范 JSON 复算防改口；凭证形态字段递归拒绝
只报字段名不回显。可选 --current 与 backup_current 互证
四证状态逐字对平，漂移判错。
退出码 0 登记对平且新鲜无逾期 / 1 无效·逾期·过期·合成·空 /
2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone

CST = timezone(timedelta(hours=8))
VERSION = 1
KIND = "backup-blockers"
PROOFS = ("sync", "decrypt", "keep2", "version")
PROOF_STATES = ("pass", "not_pass", "blocked")
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel")
CATEGORIES = ("reserved_decision", "missing_wiring", "missing_evidence",
              "external_dependency", "quota_limit", "unknown_cause")
SEVERITIES = ("blocker", "major", "minor")
STATUSES = ("open", "resolved")
MAX_REGISTER_AGE_HOURS = 36
MAX_DUE_DAYS = 30
PLACEHOLDERS = ("todo", "tbd", "待定", "待补", "以后再说", "n/a")
REQUIRED_KEYS = {"blockers_version", "kind", "register_id", "checked_at",
                 "compiled_by", "verified_by", "synthetic", "four_proofs",
                 "blockers", "declared_open_count",
                 "declared_reserved_open_count", "oldest_open_since",
                 "public_claim", "blockers_hash", "price"}
BLOCKER_KEYS = {"blocker_id", "proof", "category", "owner", "since",
                "due", "severity", "status", "next_action",
                "evidence_sha256", "resolved_at"}
CREDENTIAL_HINTS = ("passphrase", "password", "secret", "token",
                    "credential", "private_key", "api_key")
_SHA_RE = re.compile(r"^[0-9a-f]{64}$")
_ID_RE = re.compile(r"^blockers-\d{4}-\d{2}-\d{2}$")
_BLOCKER_ID_RE = re.compile(r"^blk-[a-z0-9][a-z0-9-]{2,40}$")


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


def blockers_hash(doc):
    body = {k: v for k, v in doc.items() if k != "blockers_hash"}
    raw = json.dumps(body, sort_keys=True, ensure_ascii=False,
                     separators=(",", ":")).encode()
    return hashlib.sha256(raw).hexdigest()


def validate(doc, now=None, current=None):
    errors, pending = [], []
    base = {"flips_true_number": False, "restorable": False,
            "true_number": "0/4", "price": None}
    if not isinstance(doc, dict) or not doc:
        return {"ok": False, "errors": errors,
                "pending": ["no_blockers_register"], **base}
    creds = _credential_fields(doc)
    if creds:
        errors.append("credential_fields:" + ",".join(sorted(creds)))
    if set(doc) != REQUIRED_KEYS:
        errors.append("keys_mismatch")
    if doc.get("blockers_version") != VERSION:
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
    fresh = True
    if checked is not None:
        if checked > now + timedelta(minutes=5):
            errors.append("checked_in_future")
            fresh = False
        elif (now - checked) > timedelta(hours=MAX_REGISTER_AGE_HOURS):
            pending.append("stale_blockers")
            fresh = False
    proofs = doc.get("four_proofs")
    proofs_ok = (isinstance(proofs, dict) and set(proofs) == set(PROOFS)
                 and all(proofs[p] in PROOF_STATES for p in PROOFS))
    if not proofs_ok:
        errors.append("four_proofs_mismatch")
        proofs = {}
    blockers = doc.get("blockers")
    if not isinstance(blockers, list):
        errors.append("blockers_not_list")
        blockers = []
    seen_ids, seen_keys = set(), set()
    open_items = []
    for i, b in enumerate(blockers):
        tag = f"blocker[{i}]"
        if not isinstance(b, dict) or set(b) != BLOCKER_KEYS:
            errors.append(tag + ":keys_mismatch")
            continue
        bid = str(b.get("blocker_id", ""))
        if not _BLOCKER_ID_RE.match(bid):
            errors.append(tag + ":bad_blocker_id")
        if bid in seen_ids:
            errors.append(tag + ":duplicate_blocker_id")
        seen_ids.add(bid)
        key = (b.get("proof"), b.get("category"),
               str(b.get("next_action", "")).strip().lower())
        if key in seen_keys:
            errors.append(tag + ":duplicate_blocker")
        seen_keys.add(key)
        if b.get("proof") not in PROOFS:
            errors.append(tag + ":bad_proof")
        if b.get("category") not in CATEGORIES:
            errors.append(tag + ":bad_category")
        elif b["category"] == "reserved_decision":
            if b.get("owner") != "helmsman":
                errors.append(tag + ":reserved_owner_must_be_helmsman")
        elif b.get("owner") not in SEATS:
            errors.append(tag + ":owner_must_be_seat")
        if b.get("severity") not in SEVERITIES:
            errors.append(tag + ":bad_severity")
        if b.get("status") not in STATUSES:
            errors.append(tag + ":bad_status")
        action = str(b.get("next_action", "")).strip()
        if len(action) < 6 or action.lower() in PLACEHOLDERS:
            errors.append(tag + ":next_action_placeholder")
        since, due = _parse_dt(b.get("since")), _parse_dt(b.get("due"))
        if since is None:
            errors.append(tag + ":bad_since")
        if due is None:
            errors.append(tag + ":bad_due")
        if checked is not None and since is not None and since > checked:
            errors.append(tag + ":since_after_checked")
        if since is not None and due is not None and due <= since:
            errors.append(tag + ":due_not_after_since")
        ev = b.get("evidence_sha256")
        if ev is not None and not _SHA_RE.match(str(ev)):
            errors.append(tag + ":bad_evidence_sha256")
        if b.get("status") == "open":
            open_items.append((b, since))
            if b.get("resolved_at") is not None:
                errors.append(tag + ":open_with_resolved_at")
            if checked is not None and due is not None:
                if due < checked:
                    pending.append("blocker_overdue:" + bid)
                elif due - checked > timedelta(days=MAX_DUE_DAYS):
                    errors.append(tag + ":due_too_far")
        elif b.get("status") == "resolved":
            resolved = _parse_dt(b.get("resolved_at"))
            if resolved is None:
                errors.append(tag + ":resolved_without_resolved_at")
            elif since is not None and resolved < since:
                errors.append(tag + ":resolved_before_since")
            elif checked is not None and resolved > checked:
                errors.append(tag + ":resolved_after_checked")
            if ev is None:
                errors.append(tag + ":resolved_without_evidence")
    if proofs_ok:
        for p in PROOFS:
            has_open = any(b.get("proof") == p for b, _ in open_items)
            if proofs[p] != "pass" and not has_open:
                errors.append("unpassed_proof_without_blocker:" + p)
            if proofs[p] == "pass" and has_open:
                errors.append("passed_proof_with_open_blocker:" + p)
    derived_open = len(open_items)
    derived_reserved = sum(1 for b, _ in open_items
                           if b.get("category") == "reserved_decision")
    if doc.get("declared_open_count") != derived_open:
        errors.append("declared_open_count_mismatch")
    if doc.get("declared_reserved_open_count") != derived_reserved:
        errors.append("declared_reserved_open_count_mismatch")
    sinces = [s for _, s in open_items if s is not None]
    derived_oldest = (min(sinces).isoformat() if sinces else None)
    declared_oldest = doc.get("oldest_open_since")
    declared_dt = _parse_dt(declared_oldest) if declared_oldest else None
    if (derived_oldest is None) != (declared_oldest is None) or (
            derived_oldest is not None
            and (declared_dt is None or declared_dt != min(sinces))):
        errors.append("oldest_open_since_mismatch")
    all_pass = proofs_ok and all(proofs[p] == "pass" for p in PROOFS)
    if doc.get("public_claim") not in (True, False):
        errors.append("bad_public_claim")
    elif doc.get("public_claim") is True and not (
            all_pass and derived_open == 0 and fresh and not pending):
        errors.append("public_claim_not_earned")
    if current is not None:
        cur = current.get("four_proofs") if isinstance(current, dict) else None
        if cur != proofs:
            errors.append("current_proofs_drift")
    if doc.get("blockers_hash") != blockers_hash(doc):
        errors.append("blockers_hash_mismatch")
    return {"ok": not errors and not pending, "errors": errors,
            "pending": pending, "derived_open_count": derived_open,
            "derived_reserved_open_count": derived_reserved,
            "derived_oldest_open_since": derived_oldest, **base}


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("path", nargs="?")
    ap.add_argument("--current")
    args = ap.parse_args(argv)
    if not args.path:
        print(json.dumps({"pending": ["no_blockers_register"],
                          "true_number": "0/4",
                          "flips_true_number": False,
                          "restorable": False, "price": None},
                         ensure_ascii=False))
        return 1
    try:
        doc = json.loads(open(args.path, encoding="utf-8").read())
        current = (json.loads(open(args.current, encoding="utf-8").read())
                   if args.current else None)
    except Exception:
        print(json.dumps({"errors": ["unreadable"]}, ensure_ascii=False))
        return 2
    result = validate(doc, current=current)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
