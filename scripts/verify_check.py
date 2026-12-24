#!/usr/bin/env python3
"""备份整包复验回执校验（图纸行:备份，只本地只读，永不联网/删除）。

分工：package_check 管密文包结构，manifest_check 管清单字段，
receipt_check 管同步回执，retention/age/fresh 各管留存与时效；
本件专管「一次整包复验的回执本身」——package、manifest、同步
回执三方须同包同日、bytes/sha256 逐字对平，五项检查
（package_integrity/manifest_match/sync_receipt/retention_keep2/
freshness）须按序齐全、各自带时刻与互不相同的证据哈希，声明
计数与状态须与逐项派生一致：全 pass 才 verified，有 fail 必
failed，有 skipped 无 fail 必 partial，跳过/失败不冒充全过。
复验回执有效 != 已同步 != 已解密 != 翻证（真数仍 0/4，
price=null）；synthetic 永不计真，空回执明报无实物，明文在场
或源未保留判错，凭证形态字段递归拒绝只报字段名不回显。
退出码 0 复验全过 / 1 无效·未全过·合成·空 / 2 读不了。
"""
import argparse, json, re, sys
from datetime import date, datetime, timedelta, timezone

CST = timezone(timedelta(hours=8))
VERIFY_VERSION = 1
VERIFY_KIND = "backup-verification-receipt"
CHECKS = ("package_integrity", "manifest_match", "sync_receipt",
          "retention_keep2", "freshness")
CHECK_STATUSES = ("pass", "fail", "skipped")
DETAIL_CODES = {"pass": {"ok"}, "fail": {"mismatch", "unavailable"},
                "skipped": {"not_run"}}
OUTCOMES = {"synced_readback_ok", "skipped_same_sha"}
COLD_PREFIX = "NexusPrime/brain-cold/"
REQUIRED_KEYS = {"verify_version", "kind", "verification_id", "status",
                 "started_at", "completed_at", "verifier", "synthetic",
                 "package", "manifest", "sync_receipt", "checks",
                 "declared_pass_count", "declared_fail_count",
                 "declared_skipped_count", "plaintext_present",
                 "source_retained"}
PACKAGE_KEYS = {"name", "bytes", "sha256", "encrypted"}
MANIFEST_KEYS = {"name", "bytes", "sha256", "ciphertext_bytes",
                 "ciphertext_sha256", "entries_count"}
RECEIPT_KEYS = {"started_at", "package_name", "bytes", "sha256",
                "remote_key", "outcome"}
CHECK_KEYS = {"name", "status", "checked_at", "evidence_sha256",
              "detail_code"}
MIN_ENTRIES = 30
MAX_LABEL_CHARS = 200
CREDENTIAL_HINTS = ("passphrase", "password", "secret", "token",
                    "credential", "private_key", "api_key")
_PACKAGE_RE = re.compile(r"^brain-(\d{4}-\d{2}-\d{2})\.json\.gpg$")
_MANIFEST_RE = re.compile(r"^brain-(\d{4}-\d{2}-\d{2})\.manifest\.json$")
_SHA_RE = re.compile(r"^[0-9a-f]{64}$")
_ID_RE = re.compile(r"^backup-verify-\d{4}-\d{2}-\d{2}-[0-9a-z]{4,32}$")


def _parse_dt(text):
    if not isinstance(text, str):
        return None
    try:
        dt = datetime.fromisoformat(text.replace("Z", "+00:00"))
    except ValueError:
        return None
    return dt if dt.tzinfo is not None else None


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


def _exact_keys(obj, keys, where, errors):
    if not isinstance(obj, dict):
        errors.append(f"{where} 须为对象")
        return False
    extra = sorted(set(obj) - keys)
    missing = sorted(keys - set(obj))
    if extra:
        errors.append(f"{where} 多出字段: {extra}")
    if missing:
        errors.append(f"{where} 缺字段: {missing}")
    return True


def _valid_date(text):
    try:
        return date.fromisoformat(text)
    except (TypeError, ValueError):
        return None


def check(receipt, as_of=None, future_tolerance_minutes=5,
          expected_package_sha256=None):
    """receipt 为整包复验回执 dict；expected_package_sha256 可选，
    须命中 package，防复验错包。"""
    if not isinstance(future_tolerance_minutes, (int, float)) \
            or isinstance(future_tolerance_minutes, bool) \
            or future_tolerance_minutes < 0:
        raise ValueError("future_tolerance_minutes 须为非负数")
    if as_of is not None and as_of.tzinfo is None:
        raise ValueError("as_of 须带时区")
    if expected_package_sha256 is not None and (
            not isinstance(expected_package_sha256, str)
            or not _SHA_RE.match(expected_package_sha256)):
        raise ValueError("expected_package_sha256 须为 64 位小写 sha256")
    base = {"ok": False, "verdict": "invalid", "issues": [],
            "verification_id": None, "status": None,
            "package_name": None, "package_date": None,
            "pass_count": 0, "fail_count": 0, "skipped_count": 0,
            "flips_true_number": False, "true": "0/4", "price": None}
    if not isinstance(receipt, dict) or not receipt:
        base["issues"] = ["无整包复验回执实物，复验无从判定，不冒充全过"]
        base["verdict"] = "incomplete"
        return base
    errors = []
    for field in _credential_fields(receipt):
        errors.append(f"含凭证形态字段: {field}（不回显值）")
    _exact_keys(receipt, REQUIRED_KEYS, "receipt", errors)
    if receipt.get("verify_version") != VERIFY_VERSION or \
            isinstance(receipt.get("verify_version"), bool):
        errors.append(f"verify_version 须为 {VERIFY_VERSION}")
    if receipt.get("kind") != VERIFY_KIND:
        errors.append(f"kind 须为 {VERIFY_KIND}")
    verification_id = receipt.get("verification_id")
    if not isinstance(verification_id, str) \
            or not _ID_RE.match(verification_id):
        errors.append("verification_id 须为 backup-verify-<日期>-<4~32位小写标识>")
    else:
        base["verification_id"] = verification_id
    status = receipt.get("status")
    base["status"] = status if isinstance(status, str) else None
    if status not in ("verified", "partial", "failed"):
        errors.append(f"status={status!r} 只认 verified/partial/failed")
    verifier = receipt.get("verifier")
    if not isinstance(verifier, str) or not verifier.strip() \
            or len(verifier) > MAX_LABEL_CHARS:
        errors.append(f"verifier 须为 1~{MAX_LABEL_CHARS} 字非空标签")
    synthetic = receipt.get("synthetic")
    if synthetic is not False:
        errors.append("synthetic 须逐字声明 false，合成回执永不计真")
    if receipt.get("plaintext_present") is not False:
        errors.append("plaintext_present 须逐字 false，复验现场不得留明文")
    if receipt.get("source_retained") is not True:
        errors.append("source_retained 须逐字 true，复验不得连带删源")
    started = _parse_dt(receipt.get("started_at"))
    completed = _parse_dt(receipt.get("completed_at"))
    if started is None:
        errors.append("started_at 须带时区 ISO 时刻")
    if completed is None:
        errors.append("completed_at 须带时区 ISO 时刻")
    if started and completed and completed < started:
        errors.append("completed_at 早于 started_at，复验时序倒置停手")
    if as_of is not None and completed and completed > as_of + timedelta(
            minutes=future_tolerance_minutes):
        errors.append("completed_at 晚于 as_of+容差，未来回执/时钟错位停手")
    if isinstance(verification_id, str) and _ID_RE.match(verification_id) \
            and started:
        id_date = verification_id[len("backup-verify-"):][:10]
        cst_date = started.astimezone(CST).date().isoformat()
        if id_date != cst_date:
            errors.append(f"verification_id 日期 {id_date} 与 started_at 的 "
                          f"CST 日期 {cst_date} 不对平，疑拼凑回执")

    package = receipt.get("package")
    pkg_name = pkg_date = None
    pkg_bytes = pkg_sha = None
    if _exact_keys(package, PACKAGE_KEYS, "package", errors):
        pkg_name = package.get("name")
        m = _PACKAGE_RE.match(pkg_name) if isinstance(pkg_name, str) else None
        if not m or _valid_date(m.group(1)) is None:
            errors.append("package.name 须为 brain-<合法日期>.json.gpg")
            pkg_name = None
        else:
            pkg_date = m.group(1)
            base["package_name"] = pkg_name
            base["package_date"] = pkg_date
        pkg_bytes = package.get("bytes")
        if not _is_int(pkg_bytes) or pkg_bytes <= 0:
            errors.append("package.bytes 须为正整数")
            pkg_bytes = None
        pkg_sha = package.get("sha256")
        if not isinstance(pkg_sha, str) or not _SHA_RE.match(pkg_sha):
            errors.append("package.sha256 须为 64 位小写十六进制")
            pkg_sha = None
        if package.get("encrypted") is not True:
            errors.append("package 须明标 encrypted=true")

    manifest = receipt.get("manifest")
    if _exact_keys(manifest, MANIFEST_KEYS, "manifest", errors):
        mname = manifest.get("name")
        m = _MANIFEST_RE.match(mname) if isinstance(mname, str) else None
        if not m or _valid_date(m.group(1)) is None:
            errors.append("manifest.name 须为 brain-<合法日期>.manifest.json")
        elif pkg_date and m.group(1) != pkg_date:
            errors.append(f"manifest 日期 {m.group(1)} 与 package 日期 "
                          f"{pkg_date} 不对平，疑错包拼凑")
        mbytes = manifest.get("bytes")
        if not _is_int(mbytes) or mbytes <= 0:
            errors.append("manifest.bytes 须为正整数")
        msha = manifest.get("sha256")
        if not isinstance(msha, str) or not _SHA_RE.match(msha):
            errors.append("manifest.sha256 须为 64 位小写十六进制")
        elif pkg_sha and msha == pkg_sha:
            errors.append("manifest.sha256 与 package.sha256 相同，串件停手")
        if pkg_bytes is not None and \
                manifest.get("ciphertext_bytes") != pkg_bytes:
            errors.append("manifest.ciphertext_bytes 与 package.bytes 不对平")
        if pkg_sha is not None and \
                manifest.get("ciphertext_sha256") != pkg_sha:
            errors.append("manifest.ciphertext_sha256 与 package.sha256 不对平")
        entries = manifest.get("entries_count")
        if not _is_int(entries) or entries < MIN_ENTRIES:
            errors.append(f"manifest.entries_count 须为 >={MIN_ENTRIES} 整数实数")

    sync = receipt.get("sync_receipt")
    if _exact_keys(sync, RECEIPT_KEYS, "sync_receipt", errors):
        if pkg_name and sync.get("package_name") != pkg_name:
            errors.append("sync_receipt.package_name 与 package.name 不对平")
        if pkg_bytes is not None and sync.get("bytes") != pkg_bytes:
            errors.append("sync_receipt.bytes 与 package.bytes 不对平")
        if pkg_sha is not None and sync.get("sha256") != pkg_sha:
            errors.append("sync_receipt.sha256 与 package.sha256 不对平")
        if pkg_name and sync.get("remote_key") != COLD_PREFIX + pkg_name:
            errors.append(f"sync_receipt.remote_key 须恰为 {COLD_PREFIX}<package_name>")
        if sync.get("outcome") not in OUTCOMES:
            errors.append(f"sync_receipt.outcome 只认 {sorted(OUTCOMES)}，"
                          "失败/演练 outcome 不作复验证据")
        sync_started = _parse_dt(sync.get("started_at"))
        if sync_started is None:
            errors.append("sync_receipt.started_at 须带时区 ISO 时刻")
        elif started and sync_started > started:
            errors.append("sync_receipt.started_at 晚于复验 started_at，"
                          "未同步先复验停手")

    checks = receipt.get("checks")
    counts = {"pass": 0, "fail": 0, "skipped": 0}
    if not isinstance(checks, list):
        errors.append("checks 须为数组，五项检查齐全才算复验")
        checks = []
    names = [c.get("name") if isinstance(c, dict) else None for c in checks]
    if names != list(CHECKS):
        errors.append(f"checks 须恰按序为 {list(CHECKS)}，缺项/重排/多项停手")
    evidence_seen = set()
    prev_checked = None
    for i, c in enumerate(checks):
        where = f"checks[{i}]"
        if not _exact_keys(c, CHECK_KEYS, where, errors):
            continue
        cstatus = c.get("status")
        if cstatus not in CHECK_STATUSES:
            errors.append(f"{where} status 只认 {list(CHECK_STATUSES)}")
        else:
            counts[cstatus] += 1
            if c.get("detail_code") not in DETAIL_CODES[cstatus]:
                errors.append(f"{where} detail_code 与 status={cstatus} 不对平")
        checked = _parse_dt(c.get("checked_at"))
        if checked is None:
            errors.append(f"{where} checked_at 须带时区 ISO 时刻")
        else:
            if started and checked < started:
                errors.append(f"{where} checked_at 早于复验 started_at")
            if completed and checked > completed:
                errors.append(f"{where} checked_at 晚于复验 completed_at")
            if prev_checked and checked < prev_checked:
                errors.append(f"{where} checked_at 早于前一项，检查时序倒置")
            prev_checked = checked
        evidence = c.get("evidence_sha256")
        if not isinstance(evidence, str) or not _SHA_RE.match(evidence):
            errors.append(f"{where} evidence_sha256 须为 64 位小写十六进制")
        elif evidence in evidence_seen:
            errors.append(f"{where} evidence_sha256 与他项重复，"
                          "同一证据冒充多项检查停手")
        else:
            evidence_seen.add(evidence)
        if pkg_sha and evidence == pkg_sha:
            errors.append(f"{where} evidence_sha256 不得等于 package.sha256 本身")
    base["pass_count"] = counts["pass"]
    base["fail_count"] = counts["fail"]
    base["skipped_count"] = counts["skipped"]
    for field, key in (("declared_pass_count", "pass"),
                       ("declared_fail_count", "fail"),
                       ("declared_skipped_count", "skipped")):
        if receipt.get(field) != counts[key]:
            errors.append(f"{field}={receipt.get(field)!r} 与逐项派生 "
                          f"{counts[key]} 不对平")
    derived = "failed" if counts["fail"] else \
        "partial" if counts["skipped"] else "verified"
    if status in ("verified", "partial", "failed") and status != derived:
        errors.append(f"status={status} 与逐项派生 {derived} 不对平，"
                      "跳过/失败不冒充全过")
    if expected_package_sha256 is not None and \
            pkg_sha != expected_package_sha256:
        errors.append("期望 package sha256 无命中，复验件与实物漂移停手")
    if errors:
        base["issues"] = errors
        base["verdict"] = "synthetic_not_counted" if synthetic is True \
            else "invalid"
        return base
    base["ok"] = derived == "verified"
    base["verdict"] = derived
    if not base["ok"]:
        base["issues"] = [f"复验未全过: pass={counts['pass']} "
                          f"fail={counts['fail']} skipped={counts['skipped']}，"
                          "未全过不冒充 verified"]
    return base


def main(argv=None):
    ap = argparse.ArgumentParser(description="备份整包复验回执只读校验")
    ap.add_argument("receipt", nargs="?",
                    help="复验回执 JSON 路径，- 为 stdin；缺省报无实物")
    ap.add_argument("--as-of", help="判定时刻 ISO 带时区，默认现在")
    a = ap.parse_args(argv)
    try:
        as_of = _parse_dt(a.as_of) if a.as_of else datetime.now(CST)
        if as_of is None:
            raise ValueError("--as-of 须带时区 ISO 时刻")
        if not a.receipt:
            r = check(None, as_of=as_of)
            print(json.dumps(r, ensure_ascii=False))
            return 1
        raw = sys.stdin.read() if a.receipt == "-" else \
            open(a.receipt, encoding="utf-8").read()
        r = check(json.loads(raw), as_of=as_of)
    except (OSError, ValueError) as e:
        print(f"READ_ERROR {e}")
        return 2
    print(json.dumps(r, ensure_ascii=False))
    return 0 if r["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
