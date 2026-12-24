#!/usr/bin/env python3
"""备份迁移回执校验（图纸行:备份，只本地只读，永不联网/删除）。

分工：export_check 管导出前清单齐不齐，bucket_check 管桶列举，
snapshot_check 管回执快照，retention/keep2 管留存份数；本件专管
「一包备份从源迁到目的地之后，迁移回执本身对不对平」——源与
目的地逐件 role/bytes/sha256/文件名须完全一致（只许前缀不同），
件数与总字节声明与两侧求和对平，包/manifest 日期同格且跨侧
一致，时序 started<=copied<=verified<=completed 且带时区不超
未来容差，验证须为 sha256 回读且回读件数等于总件数。迁移永不
连带删源：source_retained 须逐字 true、source_deleted 须逐字
false，删源是另一道保留域批准，本回执不授权删除。迁移对平 !=
已同步 != 已解密 != 翻证（真数仍 0/4，price=null）；synthetic
永不计真，空回执明报无实物，未验证状态明报未验证不冒充完成；
凭证形态字段递归拒绝只报字段名不回显。
退出码 0 迁移已验证 / 1 不齐·无效·合成·未验证·空 / 2 读不了。
"""
import argparse, json, re, sys
from collections import Counter
from datetime import datetime, timedelta, timezone

CST = timezone(timedelta(hours=8))
MIGRATE_VERSION = 1
MIGRATE_KIND = "backup-migration-receipt"
ROLES = ("package", "manifest", "receipt")
REQUIRED_KEYS = {"migrate_version", "kind", "migration_id", "status",
                 "started_at", "copied_at", "verified_at", "completed_at",
                 "source_label", "destination_label", "synthetic",
                 "declared_count", "declared_total_bytes",
                 "source_components", "destination_components",
                 "verification", "source_retained", "source_deleted"}
COMPONENT_KEYS = {"role", "key", "bytes", "sha256", "encrypted",
                  "plaintext"}
VERIFICATION_KEYS = {"method", "readback_count"}
MAX_COMPONENTS = 1000
MAX_LABEL_CHARS = 200
CREDENTIAL_HINTS = ("passphrase", "password", "secret", "token",
                    "credential", "private_key", "api_key")
_PACKAGE_RE = re.compile(r"(?:^|/)brain-(\d{4}-\d{2}-\d{2})\.json\.gpg$")
_MANIFEST_RE = re.compile(
    r"(?:^|/)(?:brain-)?(\d{4}-\d{2}-\d{2})(?:\.json)?\.manifest\.json$")
_SHA_RE = re.compile(r"^[0-9a-f]{64}$")
_MIGRATION_ID_RE = re.compile(
    r"^backup-migrate-\d{4}-\d{2}-\d{2}-[0-9a-z]{4,32}$")
_TIME_FIELDS = ("started_at", "copied_at", "verified_at", "completed_at")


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


def _scan_components(components, side, errors):
    """扫一侧组件，返回 (by_sha, basenames, total, roles, pkg_date)。"""
    by_sha, basenames, total = {}, Counter(), 0
    roles = {r: 0 for r in ROLES}
    package_dates, manifest_dates = [], []
    seen_keys = set()
    if not isinstance(components, list) or not components:
        errors.append(f"{side}_components 须为非空数组，无件不冒充迁移")
        return by_sha, basenames, total, roles, None
    if len(components) > MAX_COMPONENTS:
        errors.append(f"{side}_components 超上限 {MAX_COMPONENTS} 件，停手查回执")
    for i, c in enumerate(components):
        where = f"{side}_components[{i}]"
        if not isinstance(c, dict):
            errors.append(f"{where} 非对象")
            continue
        cextra = sorted(set(c) - COMPONENT_KEYS)
        if cextra:
            errors.append(f"{where} 多出字段: {cextra}")
        role, key = c.get("role"), c.get("key")
        if role not in ROLES:
            errors.append(f"{where} 未知角色: {role!r}")
            continue
        roles[role] += 1
        if not isinstance(key, str) or not key or key.startswith("/") \
                or ".." in key.split("/"):
            errors.append(f"{where} key 须为相对路径且不含 ..")
            key = None
        elif key in seen_keys:
            errors.append(f"{side} key 重复: {key}，同一件重复登记停手")
        else:
            seen_keys.add(key)
            basenames[key.rsplit("/", 1)[-1]] += 1
        size = c.get("bytes")
        if not isinstance(size, int) or isinstance(size, bool) or size <= 0:
            errors.append(f"{where} bytes 须为正整数")
            size = None
        else:
            total += size
        sha = c.get("sha256")
        if not isinstance(sha, str) or not _SHA_RE.match(sha):
            errors.append(f"{where} sha256 须为 64 位小写十六进制")
            sha = None
        elif sha in by_sha:
            errors.append(f"{where} sha256 与同侧他件重复，串件/拼凑停手")
        if c.get("plaintext") is True:
            errors.append(f"{where} 明标 plaintext，明文不得迁移")
        if role == "package":
            if c.get("encrypted") is not True:
                errors.append(f"{side} package 须明标 encrypted=true")
            m = _PACKAGE_RE.search(key) if key else None
            if not m:
                errors.append(f"{side} package key 须为 brain-<日期>.json.gpg")
            else:
                package_dates.append(m.group(1))
        elif role == "manifest":
            m = _MANIFEST_RE.search(key) if key else None
            if not m:
                errors.append(f"{side} manifest key 须含 <日期>.manifest.json")
            else:
                manifest_dates.append(m.group(1))
        if sha is not None and sha not in by_sha:
            by_sha[sha] = (role, size)
    if roles["package"] != 1:
        errors.append(f"{side} package 须恰一件，现 {roles['package']} 件")
    if roles["manifest"] != 1:
        errors.append(f"{side} manifest 须恰一件，现 {roles['manifest']} 件")
    if roles["receipt"] < 1:
        errors.append(f"{side} receipt 至少一张，无同步回执的迁移不算齐")
    if package_dates and manifest_dates \
            and package_dates[0] != manifest_dates[0]:
        errors.append(f"{side} package 日期 {package_dates[0]} 与 manifest "
                      f"日期 {manifest_dates[0]} 不对平，疑错包拼凑")
    return by_sha, basenames, total, roles, \
        package_dates[0] if package_dates else None


def check(receipt, as_of=None, future_tolerance_minutes=5,
          expected_package_sha256=None):
    """receipt 为迁移回执 dict；expected_package_sha256 可选，
    须同时命中源与目的地两侧的 package，防迁错包。"""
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
            "migration_id": None, "status": None,
            "component_count": 0, "total_bytes": 0,
            "source_total_bytes": 0, "destination_total_bytes": 0,
            "package_date": None, "source_retained": None,
            "flips_true_number": False, "true": "0/4", "price": None}
    if not isinstance(receipt, dict) or not receipt:
        base["issues"] = ["无迁移回执实物，迁移对平无从判定，不冒充完成"]
        base["verdict"] = "incomplete"
        return base
    errors = []
    for field in _credential_fields(receipt):
        errors.append(f"含凭证形态字段: {field}（不回显值）")
    extra = sorted(set(receipt) - REQUIRED_KEYS)
    missing_keys = sorted(REQUIRED_KEYS - set(receipt))
    if extra:
        errors.append(f"多出字段: {extra}")
    if missing_keys:
        errors.append(f"缺字段: {missing_keys}")
    if receipt.get("migrate_version") != MIGRATE_VERSION:
        errors.append(f"migrate_version 须为 {MIGRATE_VERSION}")
    if receipt.get("kind") != MIGRATE_KIND:
        errors.append(f"kind 须为 {MIGRATE_KIND}")
    migration_id = receipt.get("migration_id")
    if not isinstance(migration_id, str) \
            or not _MIGRATION_ID_RE.match(migration_id):
        errors.append("migration_id 须为 backup-migrate-<日期>-<4~32位小写标识>")
    else:
        base["migration_id"] = migration_id
    status = receipt.get("status")
    base["status"] = status if isinstance(status, str) else None
    if status != "migrated_verified":
        errors.append(f"status={status!r} 未达 migrated_verified，"
                      "未验证的迁移不冒充完成")
    times = {}
    for name in _TIME_FIELDS:
        dt = _parse_dt(receipt.get(name))
        if dt is None:
            errors.append(f"{name} 须带时区 ISO 时刻")
        else:
            times[name] = dt
    for earlier, later in zip(_TIME_FIELDS, _TIME_FIELDS[1:]):
        if earlier in times and later in times \
                and times[later] < times[earlier]:
            errors.append(f"{later} 早于 {earlier}，迁移时序倒置停手")
    if as_of is not None and "completed_at" in times and \
            times["completed_at"] > as_of + timedelta(
                minutes=future_tolerance_minutes):
        errors.append("completed_at 晚于 as_of+容差，未来回执/时钟错位停手")
    if isinstance(migration_id, str) and _MIGRATION_ID_RE.match(migration_id) \
            and "started_at" in times:
        id_date = migration_id[len("backup-migrate-"):][:10]
        cst_date = times["started_at"].astimezone(CST).date().isoformat()
        if id_date != cst_date:
            errors.append(f"migration_id 日期 {id_date} 与 started_at 的 "
                          f"CST 日期 {cst_date} 不对平，疑拼凑回执")
    labels = {}
    for name in ("source_label", "destination_label"):
        v = receipt.get(name)
        if not isinstance(v, str) or not v.strip() \
                or len(v) > MAX_LABEL_CHARS:
            errors.append(f"{name} 须为 1~{MAX_LABEL_CHARS} 字非空标签")
        else:
            labels[name] = v.strip()
    if len(labels) == 2 and labels["source_label"] == \
            labels["destination_label"]:
        errors.append("源与目的地标签相同，原地登记冒充迁移停手")
    synthetic = receipt.get("synthetic")
    if synthetic is not False:
        errors.append("synthetic 须逐字声明 false，合成回执永不计真"
                      if synthetic is True else "synthetic 须逐字声明 false")
    if receipt.get("source_retained") is not True:
        errors.append("source_retained 须逐字 true，迁移后源必须保留")
    else:
        base["source_retained"] = True
    if receipt.get("source_deleted") is not False:
        errors.append("source_deleted 须逐字 false，删源须另行保留域批准，"
                      "迁移回执不授权删除")
    src = receipt.get("source_components")
    dst = receipt.get("destination_components")
    src_by_sha, src_names, src_total, _, src_pkg = \
        _scan_components(src, "source", errors)
    dst_by_sha, dst_names, dst_total, _, dst_pkg = \
        _scan_components(dst, "destination", errors)
    src_count = len(src) if isinstance(src, list) else 0
    dst_count = len(dst) if isinstance(dst, list) else 0
    base["component_count"] = src_count
    base["source_total_bytes"] = src_total
    base["destination_total_bytes"] = dst_total
    base["total_bytes"] = src_total
    base["package_date"] = src_pkg
    if src_count != dst_count:
        errors.append(f"源件数 {src_count} 与目的地件数 {dst_count} 不对平，"
                      "迁移丢件/多件停手")
    if src_total != dst_total:
        errors.append(f"源总字节 {src_total} 与目的地总字节 {dst_total} "
                      "不对平，迁移截断/串件停手")
    if set(src_by_sha) != set(dst_by_sha):
        errors.append("源与目的地 sha256 集合不对平，逐件内容不一致停手")
    else:
        for sha in sorted(src_by_sha):
            if src_by_sha[sha] != dst_by_sha[sha]:
                errors.append(f"sha256 {sha[:12]}… 两侧 role/bytes 不对平: "
                              f"源 {src_by_sha[sha]} 目的地 {dst_by_sha[sha]}")
    if src_names != dst_names:
        errors.append("源与目的地文件名集合不对平，只许前缀不同不许改名")
    if src_pkg and dst_pkg and src_pkg != dst_pkg:
        errors.append(f"源 package 日期 {src_pkg} 与目的地 {dst_pkg} "
                      "不对平，疑迁错包")
    declared_count = receipt.get("declared_count")
    if declared_count != src_count or declared_count != dst_count:
        errors.append(f"declared_count={declared_count!r} 与两侧件数 "
                      f"{src_count}/{dst_count} 不对平")
    declared_total = receipt.get("declared_total_bytes")
    if declared_total != src_total or declared_total != dst_total:
        errors.append(f"declared_total_bytes={declared_total!r} 与两侧求和 "
                      f"{src_total}/{dst_total} 不对平")
    verification = receipt.get("verification")
    if not isinstance(verification, dict):
        errors.append("verification 须为对象，含 method 与 readback_count")
    else:
        vextra = sorted(set(verification) - VERIFICATION_KEYS)
        if vextra:
            errors.append(f"verification 多出字段: {vextra}")
        if verification.get("method") != "sha256_readback":
            errors.append("verification.method 须为 sha256_readback，"
                          "未回读校验的迁移不算验证")
        if verification.get("readback_count") != src_count:
            errors.append(f"verification.readback_count="
                          f"{verification.get('readback_count')!r} 与件数 "
                          f"{src_count} 不对平，回读不全不算验证")
    if expected_package_sha256 is not None:
        for side, by_sha in (("source", src_by_sha),
                             ("destination", dst_by_sha)):
            hit = by_sha.get(expected_package_sha256)
            if hit is None or hit[0] != "package":
                errors.append(f"{side} 期望 package sha256 无命中，"
                              "迁移件与实物漂移停手")
    if errors:
        base["issues"] = errors
        if synthetic is True:
            base["verdict"] = "synthetic_not_counted"
        elif status != "migrated_verified" and all(
                "未达 migrated_verified" in e for e in errors):
            base["verdict"] = "not_verified"
        else:
            base["verdict"] = "invalid"
        return base
    base["ok"] = True
    base["verdict"] = "migration_verified"
    return base


def main(argv=None):
    ap = argparse.ArgumentParser(description="备份迁移回执只读校验")
    ap.add_argument("receipt", nargs="?",
                    help="迁移回执 JSON 路径，- 为 stdin；缺省报无实物")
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
