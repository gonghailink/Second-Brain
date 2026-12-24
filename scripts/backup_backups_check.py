#!/usr/bin/env python3
"""备份包总册校验（图纸行:备份，只本地只读，永不联网/删除/解密）。

分工：package 管单包结构，backup_snapshot 管某时点仓里有哪几包，
backup_archive 管归档哈希链，retention/keep2 管远端留存与拟删；
本件专管「历次备份包总册」——每包从出包、同步、验过到待删、
已删的全生命周期登记，防包悄悄消失、防没批复就说已删、防最新
两包被删、防缺日藏匿。总册对平 != 已备份 != 可恢复：
flips_true_number/restorable 恒 false，真数仍 0/4，price=null；
synthetic 永不计真，空单明报 no_backups_register。
口径：包名 brain-YYYY-MM-DD.json.gpg 日期严格递增不重复、sha
互异、bytes 正整数；状态 active/prune_candidate/pruned，最新
两包必须 active（keep-2），更旧不得 active；pruned 必须有
prune_approval_id 与 pruned_at（删除保留域，无批复不许宣称已删），
prune_candidate 只是待删、pruned_at 必须 null；时序 created<=
synced<=verified、pruned_at 不早于 created；首末包之间缺日逐日
派生 declared_gap_dates 对平不许藏；最新包距 checked_at 超 2 天
明报 stale_latest；声明总数/active/pruned/总字节/最新包逐件派生
对平；编制与核验异席；backups_hash 规范 JSON 复算防改口；凭证
形态字段递归拒绝只报字段名不回显。
退出码 0 总册对平且最新新鲜 / 1 无效·过期·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import date, datetime, timedelta, timezone

CST = timezone(timedelta(hours=8))
VERSION = 1
KIND = "backup-backups-register"
STATUSES = ("active", "prune_candidate", "pruned")
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel")
KEEP = 2
MAX_LATEST_AGE_DAYS = 2
REQUIRED_KEYS = {"backups_version", "kind", "register_id", "checked_at",
                 "compiled_by", "verified_by", "synthetic", "packs",
                 "declared_pack_count", "declared_active_count",
                 "declared_pruned_count", "declared_total_bytes",
                 "declared_latest_package", "declared_gap_dates",
                 "public_claim", "backups_hash", "price"}
PACK_KEYS = {"package_name", "sha256", "bytes", "created_at",
             "synced_at", "verified_at", "status",
             "prune_approval_id", "pruned_at"}
CREDENTIAL_HINTS = ("passphrase", "password", "secret", "token",
                    "credential", "private_key", "api_key")
_NAME_RE = re.compile(r"^brain-(\d{4}-\d{2}-\d{2})\.json\.gpg$")
_SHA_RE = re.compile(r"^[0-9a-f]{64}$")
_ID_RE = re.compile(r"^backups-\d{4}-\d{2}-\d{2}$")
_APPROVAL_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{2,63}$")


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


def _canon_hash(obj):
    canon = json.dumps(obj, ensure_ascii=False, sort_keys=True,
                       separators=(",", ":"))
    return hashlib.sha256(canon.encode("utf-8")).hexdigest()


def validate(doc, now=None):
    errors, warnings = [], []
    now = now or datetime.now(CST)
    if not isinstance(doc, dict) or not doc:
        return {"ok": False, "errors": ["no_backups_register"],
                "warnings": [], "flips_true_number": False,
                "restorable": False, "true_number": "0/4",
                "price": None}
    creds = _credential_fields(doc)
    if creds:
        errors.append(f"credential_fields_rejected:{','.join(creds)}")
    if set(doc) != REQUIRED_KEYS:
        errors.append(f"keys_mismatch:missing={sorted(REQUIRED_KEYS-set(doc))}"
                      f",extra={sorted(set(doc)-REQUIRED_KEYS)}")
    if doc.get("backups_version") != VERSION:
        errors.append("backups_version_invalid")
    if doc.get("kind") != KIND:
        errors.append("kind_invalid")
    if not _ID_RE.match(str(doc.get("register_id") or "")):
        errors.append("register_id_invalid")
    if doc.get("price") is not None:
        errors.append("price_must_be_null")
    if doc.get("synthetic") is not False:
        errors.append("synthetic_not_counted")
    if doc.get("compiled_by") not in SEATS:
        errors.append("compiled_by_invalid")
    if doc.get("verified_by") not in SEATS:
        errors.append("verified_by_invalid")
    if doc.get("compiled_by") == doc.get("verified_by"):
        errors.append("compiler_equals_verifier")
    checked = _parse_dt(doc.get("checked_at"))
    if checked is None:
        errors.append("checked_at_invalid")
    elif checked > now + timedelta(minutes=5):
        errors.append("checked_at_in_future")

    packs = doc.get("packs")
    if not isinstance(packs, list) or not packs:
        errors.append("no_backups_register")
        packs = []
    dates, shas = [], set()
    for i, p in enumerate(packs):
        if not isinstance(p, dict) or set(p) != PACK_KEYS:
            errors.append(f"packs[{i}]_keys_mismatch"); continue
        m = _NAME_RE.match(str(p.get("package_name") or ""))
        if not m:
            errors.append(f"packs[{i}]_name_invalid"); continue
        try:
            d = date.fromisoformat(m.group(1))
        except ValueError:
            errors.append(f"packs[{i}]_date_invalid"); continue
        dates.append(d)
        if not _SHA_RE.match(str(p.get("sha256") or "")):
            errors.append(f"packs[{i}]_sha_invalid")
        elif p["sha256"] in shas:
            errors.append(f"packs[{i}]_sha_duplicate")
        shas.add(p.get("sha256"))
        if not isinstance(p.get("bytes"), int) or isinstance(p.get("bytes"), bool) or p["bytes"] <= 0:
            errors.append(f"packs[{i}]_bytes_invalid")
        created = _parse_dt(p.get("created_at"))
        synced = _parse_dt(p.get("synced_at")) if p.get("synced_at") else None
        verified = _parse_dt(p.get("verified_at")) if p.get("verified_at") else None
        pruned = _parse_dt(p.get("pruned_at")) if p.get("pruned_at") else None
        if created is None:
            errors.append(f"packs[{i}]_created_at_invalid")
        elif created.astimezone(CST).date() != d:
            errors.append(f"packs[{i}]_created_date_mismatch")
        if p.get("synced_at") and synced is None:
            errors.append(f"packs[{i}]_synced_at_invalid")
        if p.get("verified_at") and verified is None:
            errors.append(f"packs[{i}]_verified_at_invalid")
        if verified and not synced:
            errors.append(f"packs[{i}]_verified_without_synced")
        if created and synced and synced < created:
            errors.append(f"packs[{i}]_synced_before_created")
        if synced and verified and verified < synced:
            errors.append(f"packs[{i}]_verified_before_synced")
        status = p.get("status")
        if status not in STATUSES:
            errors.append(f"packs[{i}]_status_invalid")
        if status == "pruned":
            if not _APPROVAL_RE.match(str(p.get("prune_approval_id") or "")):
                errors.append(f"packs[{i}]_pruned_without_approval")
            if pruned is None:
                errors.append(f"packs[{i}]_pruned_without_pruned_at")
            elif created and pruned < created:
                errors.append(f"packs[{i}]_pruned_before_created")
        else:
            if p.get("pruned_at") is not None:
                errors.append(f"packs[{i}]_not_pruned_but_has_pruned_at")
            if p.get("prune_approval_id") is not None and status == "active":
                errors.append(f"packs[{i}]_active_with_prune_approval")

    if dates != sorted(dates) or len(set(dates)) != len(dates):
        errors.append("pack_dates_not_strictly_increasing")
    # keep-2: latest two active, older not active
    if packs and all(isinstance(p, dict) for p in packs):
        for i, p in enumerate(packs):
            from_end = len(packs) - 1 - i
            if from_end < KEEP and p.get("status") != "active":
                errors.append(f"packs[{i}]_latest_{KEEP}_must_be_active")
            if from_end >= KEEP and p.get("status") == "active":
                errors.append(f"packs[{i}]_older_than_keep{KEEP}_still_active")
    gaps = []
    if len(dates) >= 2 and dates == sorted(dates):
        have = set(dates)
        cur = dates[0]
        while cur <= dates[-1]:
            if cur not in have:
                gaps.append(cur.isoformat())
            cur += timedelta(days=1)
    if doc.get("declared_gap_dates") != gaps:
        errors.append(f"declared_gap_dates_mismatch:derived={gaps}")
    if gaps:
        warnings.append(f"gap_dates:{','.join(gaps)}")
    active = sum(1 for p in packs if isinstance(p, dict) and p.get("status") == "active")
    pruned_n = sum(1 for p in packs if isinstance(p, dict) and p.get("status") == "pruned")
    total_bytes = sum(p["bytes"] for p in packs
                      if isinstance(p, dict) and isinstance(p.get("bytes"), int)
                      and not isinstance(p.get("bytes"), bool))
    latest = packs[-1].get("package_name") if packs and isinstance(packs[-1], dict) else None
    if doc.get("declared_pack_count") != len(packs):
        errors.append("declared_pack_count_mismatch")
    if doc.get("declared_active_count") != active:
        errors.append("declared_active_count_mismatch")
    if doc.get("declared_pruned_count") != pruned_n:
        errors.append("declared_pruned_count_mismatch")
    if doc.get("declared_total_bytes") != total_bytes:
        errors.append("declared_total_bytes_mismatch")
    if doc.get("declared_latest_package") != latest:
        errors.append("declared_latest_package_mismatch")
    if checked and dates:
        age = (checked.astimezone(CST).date() - dates[-1]).days
        if age < 0:
            errors.append("latest_pack_in_future")
        elif age > MAX_LATEST_AGE_DAYS:
            warnings.append(f"stale_latest:{age}d")
    latest_ok = bool(packs) and isinstance(packs[-1], dict) \
        and packs[-1].get("synced_at") and packs[-1].get("verified_at") \
        and not gaps and not any(w.startswith("stale_latest") for w in warnings)
    if doc.get("public_claim") not in (True, False):
        errors.append("public_claim_invalid")
    elif doc.get("public_claim") and not latest_ok:
        errors.append("public_claim_not_allowed")
    body = {k: v for k, v in doc.items() if k != "backups_hash"}
    if doc.get("backups_hash") != _canon_hash(body):
        errors.append("backups_hash_mismatch")
    ok = not errors and not warnings
    return {"ok": ok, "errors": errors, "warnings": warnings,
            "pack_count": len(packs), "active_count": active,
            "pruned_count": pruned_n, "gap_dates": gaps,
            "latest_package": latest,
            "flips_true_number": False, "restorable": False,
            "true_number": "0/4", "price": None}


def main(argv=None):
    ap = argparse.ArgumentParser(description="备份包总册校验（只读）")
    ap.add_argument("path", nargs="?", help="总册 JSON；缺省干跑")
    args = ap.parse_args(argv)
    if not args.path:
        print(json.dumps({"ok": False, "errors": ["no_backups_register"],
                          "flips_true_number": False, "restorable": False,
                          "true_number": "0/4", "price": None},
                         ensure_ascii=False))
        return 1
    try:
        with open(args.path, encoding="utf-8") as fh:
            doc = json.load(fh)
    except (OSError, ValueError) as exc:
        print(json.dumps({"ok": False, "errors": [f"unreadable:{exc}"]},
                         ensure_ascii=False))
        return 2
    result = validate(doc)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
