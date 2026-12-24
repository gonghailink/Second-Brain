#!/usr/bin/env python3
"""备份现行状态宣称校验（图纸行:备份，只本地只读，永不联网/删除/解密）。

分工：backup_snapshot 管某一时点包清单，backup_history 管四证
历史时间线，ledger 管现况总账，backup_verdict 管单次判定；
本件专管「现行状态宣称」本身——现在对外/对内引用备份状态时
拿的那一张：当前包是哪包、多新、四证各什么状态、下次备份
何时到期，防拿过期宣称冒充现行、防四证未全过就宣称可恢复。
宣称对平 != 已备份 != 可恢复：flips_true_number/restorable
恒 false，真数仍 0/4，price=null；synthetic 永不计真，空单
明报 no_current。
口径：current_package 恰登记 package_name/sha256/bytes/
created_at，包名日期与 created_at 的 CST 日期对平；checked_at
为宣称核查时刻，超 36 小时（日备 05:30 节律留一轮余量）明报
stale_current 不许引为现行，未来时刻拒绝；当前包年龄由
checked_at-created_at 派生与声明对平，超 48 小时明报
current_package_old；four_proofs 恰四证各 pass/not_pass/blocked，
public_claim 只许四证全 pass 且宣称新鲜时为真；next_backup_due
须在 checked_at 之后且不超 48 小时（到期未排明报
next_backup_overdue）；编制者与核验者异席；current_hash 规范
JSON 复算防改口；凭证形态字段递归拒绝只报字段名不回显。
可选 --snapshot 与 backup_snapshot 互证：宣称当前包须等于清单
中 role=current 的包（名+sha 对平），清单无 current 或漂移判错。
退出码 0 宣称对平且新鲜 / 1 无效·过期·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone

CST = timezone(timedelta(hours=8))
VERSION = 1
KIND = "backup-current-claim"
PROOFS = ("sync", "decrypt", "keep2", "version")
PROOF_STATES = ("pass", "not_pass", "blocked")
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel")
MAX_CLAIM_AGE_HOURS = 36
MAX_PACKAGE_AGE_HOURS = 48
MAX_NEXT_DUE_HOURS = 48
REQUIRED_KEYS = {"current_version", "kind", "claim_id", "checked_at",
                 "compiled_by", "verified_by", "synthetic",
                 "current_package", "declared_package_age_hours",
                 "four_proofs", "next_backup_due", "public_claim",
                 "current_hash", "price"}
PACKAGE_KEYS = {"package_name", "sha256", "bytes", "created_at"}
CREDENTIAL_HINTS = ("passphrase", "password", "secret", "token",
                    "credential", "private_key", "api_key")
_PACKAGE_RE = re.compile(r"^brain-(\d{4}-\d{2}-\d{2})\.json\.gpg$")
_SHA_RE = re.compile(r"^[0-9a-f]{64}$")
_ID_RE = re.compile(r"^current-\d{4}-\d{2}-\d{2}$")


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


def current_hash(doc):
    body = {k: v for k, v in doc.items() if k != "current_hash"}
    raw = json.dumps(body, sort_keys=True, ensure_ascii=False,
                     separators=(",", ":")).encode()
    return hashlib.sha256(raw).hexdigest()


def validate(doc, now=None, snapshot=None):
    errors, pending = [], []
    base = {"flips_true_number": False, "restorable": False,
            "true_number": "0/4", "price": None}
    if not isinstance(doc, dict) or not doc:
        return {"ok": False, "errors": errors, "pending": ["no_current"],
                **base}
    creds = _credential_fields(doc)
    if creds:
        errors.append("credential_fields:" + ",".join(sorted(creds)))
    if set(doc) != REQUIRED_KEYS:
        errors.append("keys_mismatch")
    if doc.get("current_version") != VERSION:
        errors.append("bad_version")
    if doc.get("kind") != KIND:
        errors.append("bad_kind")
    if not _ID_RE.match(str(doc.get("claim_id", ""))):
        errors.append("bad_claim_id")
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
    claim_fresh = True
    if checked is not None:
        if checked > now + timedelta(minutes=5):
            errors.append("checked_in_future")
            claim_fresh = False
        elif (now - checked) > timedelta(hours=MAX_CLAIM_AGE_HOURS):
            pending.append("stale_current")
            claim_fresh = False
    pkg = doc.get("current_package")
    created = None
    if not isinstance(pkg, dict) or set(pkg) != PACKAGE_KEYS:
        errors.append("current_package_keys_mismatch")
        pkg = {}
    else:
        m = _PACKAGE_RE.match(str(pkg.get("package_name", "")))
        created = _parse_dt(pkg.get("created_at"))
        if not m:
            errors.append("bad_package_name")
        if created is None:
            errors.append("bad_package_created_at")
        elif m and created.astimezone(CST).strftime("%Y-%m-%d") != m.group(1):
            errors.append("package_date_mismatch")
        if not _SHA_RE.match(str(pkg.get("sha256", ""))):
            errors.append("bad_sha256")
        if (not isinstance(pkg.get("bytes"), int)
                or isinstance(pkg.get("bytes"), bool) or pkg["bytes"] <= 0):
            errors.append("bad_bytes")
    derived_age = None
    if checked is not None and created is not None:
        if created > checked:
            errors.append("package_created_after_checked")
        else:
            derived_age = round((checked - created).total_seconds() / 3600, 2)
            if doc.get("declared_package_age_hours") != derived_age:
                errors.append("declared_package_age_mismatch")
            if derived_age > MAX_PACKAGE_AGE_HOURS:
                pending.append("current_package_old")
    proofs = doc.get("four_proofs")
    all_pass = False
    if not isinstance(proofs, dict) or set(proofs) != set(PROOFS):
        errors.append("four_proofs_keys_mismatch")
    elif any(proofs[p] not in PROOF_STATES for p in PROOFS):
        errors.append("bad_proof_state")
    else:
        all_pass = all(proofs[p] == "pass" for p in PROOFS)
    if doc.get("public_claim") is not False and doc.get("public_claim") is not True:
        errors.append("bad_public_claim")
    elif doc.get("public_claim") is True and not (all_pass and claim_fresh
                                                  and not pending):
        errors.append("public_claim_not_earned")
    due = _parse_dt(doc.get("next_backup_due"))
    if due is None:
        errors.append("bad_next_backup_due")
    elif checked is not None:
        if due <= checked:
            pending.append("next_backup_overdue")
        elif due - checked > timedelta(hours=MAX_NEXT_DUE_HOURS):
            errors.append("next_backup_due_too_far")
    if snapshot is not None:
        pkgs = snapshot.get("packages") if isinstance(snapshot, dict) else None
        currents = [p for p in pkgs or []
                    if isinstance(p, dict) and p.get("role") == "current"]
        if len(currents) != 1:
            errors.append("snapshot_current_not_exactly_one")
        elif (currents[0].get("package_name") != pkg.get("package_name")
              or currents[0].get("sha256") != pkg.get("sha256")):
            errors.append("snapshot_current_drift")
    if doc.get("current_hash") != current_hash(doc):
        errors.append("current_hash_mismatch")
    return {"ok": not errors and not pending, "errors": errors,
            "pending": pending, "derived_package_age_hours": derived_age,
            "all_proofs_pass": all_pass, **base}


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("path", nargs="?")
    ap.add_argument("--snapshot")
    args = ap.parse_args(argv)
    if not args.path:
        print(json.dumps({"pending": ["no_current"], "true_number": "0/4",
                          "flips_true_number": False, "restorable": False,
                          "price": None}, ensure_ascii=False))
        return 1
    try:
        doc = json.loads(open(args.path, encoding="utf-8").read())
        snapshot = (json.loads(open(args.snapshot, encoding="utf-8").read())
                    if args.snapshot else None)
    except Exception:
        print(json.dumps({"errors": ["unreadable"]}, ensure_ascii=False))
        return 2
    result = validate(doc, snapshot=snapshot)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
