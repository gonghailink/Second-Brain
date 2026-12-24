#!/usr/bin/env python3
"""备份导出包完整性校验（图纸行:备份，只本地只读，永不联网）。

分工：package_check 管单个加密包结构，manifest_check 管 manifest
字段，snapshot_check 管回执快照，bucket_check 管桶列举；本件专管
「把一包备份导出/迁移到另一处时，导出清单本身齐不齐」——导出件
须恰含一个加密包（brain-<日期>.json.gpg）、一份同日期 manifest、
至少一张同步回执，逐件 bytes/sha256 形态合法且互不重复、声明的
件数与总字节与逐件求和对平、包与 manifest 日期同格、回执键在
确定性前缀下、导出时刻带时区且不超未来容差、源与目的地标签
不同（原地导出冒充迁移停手）、包必须明标 encrypted=true 且任何
件不得明标 plaintext。导出清单齐 != 已导出 != 已同步 != 已解密
!= 翻证（真数仍 0/4，price=null）；synthetic 永不计真，空清单
明报无实物；凭证形态字段递归拒绝只报字段名不回显。
退出码 0 导出就绪 / 1 不齐·无效·合成·空 / 2 读不了。
"""
import argparse, json, re, sys
from datetime import datetime, timedelta, timezone

CST = timezone(timedelta(hours=8))
EXPORT_VERSION = 1
EXPORT_KIND = "backup-export-bundle"
ROLES = ("package", "manifest", "receipt")
REQUIRED_KEYS = {"export_version", "kind", "export_id", "exported_at",
                 "source_label", "destination_label", "synthetic",
                 "declared_count", "declared_total_bytes", "components"}
COMPONENT_KEYS = {"role", "key", "bytes", "sha256", "encrypted",
                  "plaintext"}
RECEIPT_PREFIX = "backup-sync-run-receipt/"
MAX_COMPONENTS = 1000
MAX_LABEL_CHARS = 200
CREDENTIAL_HINTS = ("passphrase", "password", "secret", "token",
                    "credential", "private_key", "api_key")
_PACKAGE_RE = re.compile(r"(?:^|/)brain-(\d{4}-\d{2}-\d{2})\.json\.gpg$")
_MANIFEST_RE = re.compile(
    r"(?:^|/)(?:brain-)?(\d{4}-\d{2}-\d{2})(?:\.json)?\.manifest\.json$")
_SHA_RE = re.compile(r"^[0-9a-f]{64}$")
_EXPORT_ID_RE = re.compile(r"^backup-export-\d{4}-\d{2}-\d{2}-[0-9a-z]{4,32}$")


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


def check(bundle, as_of=None, future_tolerance_minutes=5,
          expected_sha256=None):
    """bundle 为导出清单 dict；expected_sha256 可选 {role: sha256}
    逐角色对平（receipt 多张时对任一张命中即算，防拼凑靠全集核）。"""
    if not isinstance(future_tolerance_minutes, (int, float)) \
            or isinstance(future_tolerance_minutes, bool) \
            or future_tolerance_minutes < 0:
        raise ValueError("future_tolerance_minutes 须为非负数")
    if as_of is not None and as_of.tzinfo is None:
        raise ValueError("as_of 须带时区")
    if expected_sha256 is not None:
        if not isinstance(expected_sha256, dict) or any(
                r not in ROLES or not isinstance(v, str)
                or not _SHA_RE.match(v)
                for r, v in expected_sha256.items()):
            raise ValueError("expected_sha256 须为 {role: 64位小写sha256}")
    base = {"ok": False, "verdict": "invalid", "issues": [],
            "export_id": None, "exported_at": None,
            "component_count": 0, "total_bytes": 0,
            "roles": {r: 0 for r in ROLES}, "package_date": None,
            "flips_true_number": False, "true": "0/4", "price": None}
    if not isinstance(bundle, dict) or not bundle:
        base["issues"] = ["无导出清单实物，导出完整性无从判定，不冒充就绪"]
        base["verdict"] = "incomplete"
        return base
    errors = []
    for field in _credential_fields(bundle):
        errors.append(f"含凭证形态字段: {field}（不回显值）")
    extra = sorted(set(bundle) - REQUIRED_KEYS)
    missing_keys = sorted(REQUIRED_KEYS - set(bundle))
    if extra:
        errors.append(f"多出字段: {extra}")
    if missing_keys:
        errors.append(f"缺字段: {missing_keys}")
    if bundle.get("export_version") != EXPORT_VERSION:
        errors.append(f"export_version 须为 {EXPORT_VERSION}")
    if bundle.get("kind") != EXPORT_KIND:
        errors.append(f"kind 须为 {EXPORT_KIND}")
    export_id = bundle.get("export_id")
    if not isinstance(export_id, str) or not _EXPORT_ID_RE.match(export_id):
        errors.append("export_id 须为 backup-export-<日期>-<4~32位小写标识>")
    else:
        base["export_id"] = export_id
    exported = _parse_dt(bundle.get("exported_at"))
    if exported is None:
        errors.append("exported_at 须带时区 ISO 时刻")
    else:
        base["exported_at"] = exported.isoformat()
        if as_of is not None and exported > as_of + timedelta(
                minutes=future_tolerance_minutes):
            errors.append("exported_at 晚于 as_of+容差，未来导出/时钟错位停手")
        if isinstance(export_id, str) and _EXPORT_ID_RE.match(export_id):
            id_date = export_id[len("backup-export-"):][:10]
            cst_date = exported.astimezone(CST).date().isoformat()
            if id_date != cst_date:
                errors.append(
                    f"export_id 日期 {id_date} 与 exported_at 的 CST 日期 "
                    f"{cst_date} 不对平，疑拼凑清单")
    labels = {}
    for name in ("source_label", "destination_label"):
        v = bundle.get(name)
        if not isinstance(v, str) or not v.strip() \
                or len(v) > MAX_LABEL_CHARS:
            errors.append(f"{name} 须为 1~{MAX_LABEL_CHARS} 字非空标签")
        else:
            labels[name] = v.strip()
    if len(labels) == 2 and labels["source_label"] == \
            labels["destination_label"]:
        errors.append("源与目的地标签相同，原地导出冒充迁移停手")
    synthetic = bundle.get("synthetic")
    if synthetic is not False:
        errors.append("synthetic 须逐字声明 false，合成清单永不计真"
                      if synthetic is True else "synthetic 须逐字声明 false")
    components = bundle.get("components")
    if not isinstance(components, list) or not components:
        errors.append("components 须为非空数组，无件不冒充就绪")
        components = []
    if len(components) > MAX_COMPONENTS:
        errors.append(f"components 超上限 {MAX_COMPONENTS} 件，停手查清单")
    seen_keys, seen_shas = set(), set()
    package_dates, manifest_dates = [], []
    total = 0
    role_shas = {r: set() for r in ROLES}
    for i, c in enumerate(components):
        if not isinstance(c, dict):
            errors.append(f"components[{i}] 非对象")
            continue
        cextra = sorted(set(c) - COMPONENT_KEYS)
        if cextra:
            errors.append(f"components[{i}] 多出字段: {cextra}")
        role, key = c.get("role"), c.get("key")
        if role not in ROLES:
            errors.append(f"components[{i}] 未知角色: {role!r}")
            continue
        base["roles"][role] += 1
        if not isinstance(key, str) or not key or key.startswith("/") \
                or ".." in key.split("/"):
            errors.append(f"components[{i}] key 须为相对路径且不含 ..")
            key = None
        elif key in seen_keys:
            errors.append(f"key 重复: {key}，同一件重复登记停手")
        else:
            seen_keys.add(key)
        size = c.get("bytes")
        if not isinstance(size, int) or isinstance(size, bool) or size <= 0:
            errors.append(f"components[{i}] bytes 须为正整数")
        else:
            total += size
        sha = c.get("sha256")
        if not isinstance(sha, str) or not _SHA_RE.match(sha):
            errors.append(f"components[{i}] sha256 须为 64 位小写十六进制")
        elif sha in seen_shas:
            errors.append(f"components[{i}] sha256 与他件重复，串件/拼凑停手")
        else:
            seen_shas.add(sha)
            role_shas[role].add(sha)
        if c.get("plaintext") is True:
            errors.append(f"components[{i}] 明标 plaintext，明文不得进导出包")
        if role == "package":
            if c.get("encrypted") is not True:
                errors.append("package 须明标 encrypted=true，未加密包不得导出")
            m = _PACKAGE_RE.search(key) if key else None
            if not m:
                errors.append("package key 须为 brain-<日期>.json.gpg")
            else:
                package_dates.append(m.group(1))
        elif role == "manifest":
            m = _MANIFEST_RE.search(key) if key else None
            if not m:
                errors.append("manifest key 须含 <日期>.manifest.json")
            else:
                manifest_dates.append(m.group(1))
        elif role == "receipt":
            if key and not key.startswith(RECEIPT_PREFIX):
                errors.append(f"receipt key 须在 {RECEIPT_PREFIX} 前缀下")
    base["component_count"] = len(components)
    base["total_bytes"] = total
    if package_dates:
        base["package_date"] = package_dates[0]
    if base["roles"]["package"] != 1:
        errors.append(f"package 须恰一件，现 {base['roles']['package']} 件")
    if base["roles"]["manifest"] != 1:
        errors.append(f"manifest 须恰一件，现 {base['roles']['manifest']} 件")
    if base["roles"]["receipt"] < 1:
        errors.append("receipt 至少一张，无同步回执的导出不算齐")
    if package_dates and manifest_dates \
            and package_dates[0] != manifest_dates[0]:
        errors.append(f"package 日期 {package_dates[0]} 与 manifest 日期 "
                      f"{manifest_dates[0]} 不对平，疑错包拼凑")
    declared_count = bundle.get("declared_count")
    if declared_count != len(components):
        errors.append(f"declared_count={declared_count!r} 与实际件数 "
                      f"{len(components)} 不对平")
    declared_total = bundle.get("declared_total_bytes")
    if declared_total != total:
        errors.append(f"declared_total_bytes={declared_total!r} 与逐件求和 "
                      f"{total} 不对平")
    if expected_sha256:
        for role, sha in sorted(expected_sha256.items()):
            if sha not in role_shas[role]:
                errors.append(f"{role} 期望 sha256 在导出件中无命中，"
                              "导出件与实物漂移停手")
    if errors:
        base["issues"] = errors
        base["verdict"] = "synthetic_not_counted" \
            if synthetic is True else "invalid"
        return base
    base["ok"] = True
    base["verdict"] = "export_ready"
    return base


def main(argv=None):
    ap = argparse.ArgumentParser(description="备份导出包完整性只读校验")
    ap.add_argument("bundle", nargs="?",
                    help="导出清单 JSON 路径，- 为 stdin；缺省报无实物")
    ap.add_argument("--as-of", help="判定时刻 ISO 带时区，默认现在")
    a = ap.parse_args(argv)
    try:
        as_of = _parse_dt(a.as_of) if a.as_of else datetime.now(CST)
        if as_of is None:
            raise ValueError("--as-of 须带时区 ISO 时刻")
        if not a.bundle:
            r = check(None, as_of=as_of)
            print(json.dumps(r, ensure_ascii=False))
            return 1
        raw = sys.stdin.read() if a.bundle == "-" else \
            open(a.bundle, encoding="utf-8").read()
        r = check(json.loads(raw), as_of=as_of)
    except (OSError, ValueError) as e:
        print(f"READ_ERROR {e}")
        return 2
    print(json.dumps(r, ensure_ascii=False))
    return 0 if r["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
