#!/usr/bin/env python3
"""备份 manifest 只读校验（图纸行:备份，只本地只读，不出包不联网）。

承 backup-version-selfreport-design 明文清单 sidecar 设计与
VERSION-APPROVAL 证#4：manifest 11 字段为 schema_version/date/
brain_version/export_schema_version/gateway_version/git_sha/
workflow_run_id/entries_count/ciphertext_bytes/ciphertext_sha256/
exported_at_utc。gateway 探不到写 null 并须以
gateway_version_source="unreachable" 明标禁猜——该标记在设计文
另行要求，故本件允许它作为第 12 字段出现并如实报 fields 数，
gateway=null 而无标记判错（不替生产端掩盖口径缺口）。
可选互证：--ciphertext 实文件流式重算 bytes/sha256 对 manifest；
--meta 导出包 _meta JSON 与 manifest 版本/entries/exported 互证；
--manifest-name 文件名 brain-YYYY-MM-DD.manifest.json 日期对版；
--expected-* 期望版本（单源传入不写死）不符 DRIFT。
entries_count>=30 与生产闸同口径。白名单外字段判错只报字段名
不回显值，防条目正文/凭证混入明文清单。永不出包、永不解密、
永不联网、永不删文件。退出码 0=过 1=校验错/DRIFT 2=读不了。
校验过 != 已出包 != 已同步 != 2 日实跑 != 翻证（真数仍 0/4）。
"""
import argparse, hashlib, json, re, sys
from datetime import date, datetime
from pathlib import Path

VER_RE = re.compile(r"^\d+\.\d+\.\d+$")
SHA_RE = re.compile(r"^[0-9a-f]{64}$")
GIT_RE = re.compile(r"^[0-9a-f]{7,40}$")
NAME_RE = re.compile(r"^brain-(\d{4}-\d{2}-\d{2})\.manifest\.json$")
FIELDS = {"schema_version", "date", "brain_version",
          "export_schema_version", "gateway_version", "git_sha",
          "workflow_run_id", "entries_count", "ciphertext_bytes",
          "ciphertext_sha256", "exported_at_utc"}
OPTIONAL = {"gateway_version_source"}
META_FIELDS = {"brain_version", "export_schema_version",
               "exported_at", "entries_count"}
MIN_ENTRIES = 30


def _is_int(v):
    return isinstance(v, int) and not isinstance(v, bool)


def _parse_time(v):
    if not isinstance(v, str) or not v.strip():
        return None
    try:
        return datetime.fromisoformat(v.strip().replace("Z", "+00:00"))
    except ValueError:
        return None


def check_manifest(manifest, ciphertext=None, meta=None,
                   manifest_name=None, expected_version=None,
                   expected_schema=None, expected_date=None):
    """ciphertext: (bytes, sha256) 实算二元组或 None；meta: _meta dict。"""
    errors, drift = [], False
    if not isinstance(manifest, dict):
        return {"ok": False, "errors": ["manifest 须为对象"],
                "drift": False, "fields": 0}
    extra = sorted(set(manifest) - FIELDS - OPTIONAL)
    if extra:
        errors.append(f"多出白名单外字段 {extra}，疑含条目/凭证，判错不回显值")
    missing = sorted(FIELDS - set(manifest))
    if missing:
        errors.append(f"缺字段 {missing}，11 字段不齐不算清单")
    if manifest.get("schema_version") != 1 or isinstance(
            manifest.get("schema_version"), bool):
        errors.append("schema_version 须为 1")
    d = None
    raw_date = manifest.get("date")
    try:
        d = date.fromisoformat(raw_date) if isinstance(raw_date, str) else None
    except ValueError:
        d = None
    if d is None:
        errors.append("date 须 YYYY-MM-DD 合法日期")
    if expected_date is not None and d is not None and d.isoformat() != expected_date:
        errors.append(f"DRIFT date={d} 与期望 {expected_date} 不符")
        drift = True
    if manifest_name is not None:
        m = NAME_RE.match(Path(manifest_name).name)
        if not m:
            errors.append("manifest 文件名须 brain-YYYY-MM-DD.manifest.json")
        elif d is not None and m.group(1) != d.isoformat():
            errors.append("manifest 文件名日期与 date 不对版")
            drift = True
    ver = manifest.get("brain_version")
    if not isinstance(ver, str) or not VER_RE.match(ver):
        errors.append("brain_version 须 X.Y.Z 形态")
        ver = None
    schema = manifest.get("export_schema_version")
    if not _is_int(schema) or schema <= 0:
        errors.append("export_schema_version 须正整数")
        schema = None
    if expected_version is not None and ver is not None and ver != expected_version:
        errors.append(f"DRIFT brain_version={ver} 与期望 {expected_version} 不符，停步查单源")
        drift = True
    if expected_schema is not None and schema is not None and schema != expected_schema:
        errors.append(f"DRIFT export_schema_version={schema} 与期望 {expected_schema} 不符，停步查单源")
        drift = True
    gw = manifest.get("gateway_version")
    src = manifest.get("gateway_version_source")
    if gw is None:
        if src != "unreachable":
            errors.append("gateway_version=null 须 gateway_version_source=unreachable 明标禁猜")
    elif not isinstance(gw, str) or not gw.strip():
        errors.append("gateway_version 须非空字符串或 null")
    elif src is not None and (not isinstance(src, str) or not src.strip()
                              or src == "unreachable"):
        errors.append("gateway_version 有值时 source 不得标 unreachable/空")
    git = manifest.get("git_sha")
    if not isinstance(git, str) or not GIT_RE.match(git):
        errors.append("git_sha 须 7-40 位小写十六进制（出包时仓 HEAD）")
    run = manifest.get("workflow_run_id")
    if not ((_is_int(run) and run > 0) or
            (isinstance(run, str) and run.isdigit() and int(run) > 0)):
        errors.append("workflow_run_id 须正整数 Actions run id")
    entries = manifest.get("entries_count")
    if not _is_int(entries):
        errors.append("entries_count 须整数实数，未填不算过")
        entries = None
    elif entries < MIN_ENTRIES:
        errors.append(f"entries_count={entries} < {MIN_ENTRIES}，与生产闸同口径判不过")
    size = manifest.get("ciphertext_bytes")
    if not _is_int(size) or size <= 0:
        errors.append("ciphertext_bytes 须正整数实算")
        size = None
    sha = manifest.get("ciphertext_sha256")
    if not isinstance(sha, str) or not SHA_RE.match(sha):
        errors.append("ciphertext_sha256 须 64 位小写十六进制实算")
        sha = None
    exported = _parse_time(manifest.get("exported_at_utc"))
    if exported is None:
        errors.append("exported_at_utc 须 ISO 时间")
    elif exported.tzinfo is None:
        errors.append("exported_at_utc 须带时区（UTC 口径不靠猜）")
    elif d is not None and exported.date().isoformat() not in (
            d.isoformat(),):
        # 05:30 CST = 前日 21:30 UTC，UTC 日期可为 date 或 date-1
        from datetime import timedelta
        if exported.date() != d - timedelta(days=1):
            errors.append("exported_at_utc 日期与 date 相差超过时区一格，疑旧包/错包")
            drift = True
    if ciphertext is not None:
        real_size, real_sha = ciphertext
        if size is not None and real_size != size:
            errors.append(f"密文实算 bytes={real_size} 与 manifest {size} 不对平")
            drift = True
        if sha is not None and real_sha != sha:
            errors.append("密文实算 sha256 与 manifest 不对平，包/清单错配停步")
            drift = True
    if meta is not None:
        if not isinstance(meta, dict):
            errors.append("_meta 须为对象，legacy 无 _meta 不互证")
        else:
            extra_m = sorted(set(meta) - META_FIELDS)
            if extra_m:
                errors.append(f"_meta 多出白名单外字段 {extra_m}，判错不回显值")
            if ver is not None and meta.get("brain_version") != ver:
                errors.append("_meta.brain_version 与 manifest 不一致")
                drift = True
            if schema is not None and meta.get("export_schema_version") != schema:
                errors.append("_meta.export_schema_version 与 manifest 不一致")
                drift = True
            if entries is not None and meta.get("entries_count") != entries:
                errors.append("_meta.entries_count 与 manifest 不一致，计数不互证")
                drift = True
            meta_time = _parse_time(meta.get("exported_at"))
            if meta_time is None:
                errors.append("_meta.exported_at 须 ISO 时间")
            elif exported is not None and meta_time.tzinfo is not None \
                    and meta_time != exported:
                errors.append("_meta.exported_at 与 exported_at_utc 不是同一时刻")
                drift = True
    ok = not errors
    return {"ok": ok, "errors": errors, "drift": drift,
            "fields": len(manifest), "date": d.isoformat() if d else None,
            "brain_version": ver, "export_schema_version": schema,
            "entries_count": entries,
            "ciphertext_checked": ciphertext is not None,
            "meta_checked": meta is not None}


def hash_file(path):
    h, total = hashlib.sha256(), 0
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
            total += len(chunk)
    return total, h.hexdigest()


def _load(path):
    raw = sys.stdin.read() if path == "-" else Path(path).read_text(encoding="utf-8")
    return json.loads(raw)


def main(argv=None):
    ap = argparse.ArgumentParser(description="备份 manifest 只读校验，不出包不联网")
    ap.add_argument("manifest", help="manifest JSON 路径，- 为 stdin")
    ap.add_argument("--ciphertext", help="当日 .gpg 实文件，流式重算 bytes/sha256 互证")
    ap.add_argument("--meta", help="导出包 _meta JSON（或含 _meta 的对象）互证")
    ap.add_argument("--expected-brain-version", help="期望 brain_version（单源传入）")
    ap.add_argument("--expected-schema", type=int, help="期望 export_schema_version")
    ap.add_argument("--expected-date", help="期望 date YYYY-MM-DD")
    a = ap.parse_args(argv)
    try:
        manifest = _load(a.manifest)
        meta = None
        if a.meta:
            raw_meta = _load(a.meta)
            meta = raw_meta.get("_meta", raw_meta) if isinstance(raw_meta, dict) else raw_meta
        ciphertext = hash_file(a.ciphertext) if a.ciphertext else None
    except (OSError, ValueError) as e:
        print(f"READ_ERROR {e}")
        return 2
    name = None if a.manifest == "-" else a.manifest
    r = check_manifest(manifest, ciphertext, meta, name,
                       a.expected_brain_version, a.expected_schema,
                       a.expected_date)
    print(json.dumps(r, ensure_ascii=False))
    return 0 if r["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
