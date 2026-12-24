#!/usr/bin/env python3
"""版本自报证只读校验（图纸行:备份，只本地只读，不部署不联网）。

承 VERSION-APPROVAL.md 证#4：部署保留域、workflow 接线主席亲推，
顺序写死先部署母体、实查 /export 带 _meta、再接线、连续 2 日
schedule 实跑才翻证。本件只验两类回执，不部署、不推 workflow、
不碰凭证、不联网：
1. meta 回读（默认）：_meta 四字段齐、brain_version/export_schema
   与响应头互证、entries_count>=30、exported_at 可解析（可选
   --max-age-hours 查非旧包缓存）；过 = 可进接线步（wiring_ready），
   不等于已接线。legacy 无 _meta 直接判不过，不猜版本。
2. 2 日实跑回执（--two-day）：恰两份、连续两个自然日、trigger
   写死 schedule 05:30（手动跑不算）、manifest_path 与日期对版、
   manifest_fields=11、密文字节/sha256 形态齐、两日版本口径一致；
   可带 --meta 与 meta 回读版本互证。过 = proof_ready，
   不等于已翻证（翻证认 backup-manifest-2day/ + check_four_proofs）。
版本号不写死在本件（单源 version.ts/env.ts 真相源）：期望版本由
--expected-brain-version/--expected-schema 传入，不符即 DRIFT 停步。
回执字段白名单写死，多出字段判错且只报字段名不回显值，防条目
正文/凭证混入回执。退出码 0=校验过 1=校验错/DRIFT 2=读不了输入。
"""
import argparse, json, re, sys
from datetime import date, datetime, timedelta, timezone

VER_RE = re.compile(r"^\d+\.\d+\.\d+$")
SHA_RE = re.compile(r"^[0-9a-f]{64}$")
GIT_RE = re.compile(r"^[0-9a-f]{7,40}$")
MANIFEST_RE = re.compile(r"^backups/brain-(\d{4}-\d{2}-\d{2})\.manifest\.json$")
META_FIELDS = {"checked_at_cst", "endpoint", "http_status", "meta",
               "headers", "deployed_commit", "checker"}
META_INNER = {"brain_version", "export_schema_version",
              "exported_at", "entries_count"}
HEADER_FIELDS = {"x-brain-version", "x-export-schema"}
DAY_FIELDS = {"date_cst", "trigger", "manifest_path", "manifest_fields",
              "brain_version", "export_schema_version", "entries_count",
              "ciphertext_bytes", "ciphertext_sha256", "git_sha",
              "run_id", "gateway", "gateway_note"}
MIN_ENTRIES = 30
TRIGGER = "schedule 05:30"
CST = timezone(timedelta(hours=8))

def _is_int(v):
    return isinstance(v, int) and not isinstance(v, bool)

def _whitelist(obj, fields, errors, where):
    extra = sorted(set(obj) - fields)
    if extra:
        errors.append(f"{where} 多出白名单外字段 {extra}，疑含条目/凭证，判错不回显值")
    missing = sorted(fields - set(obj))
    if missing:
        errors.append(f"{where} 缺字段 {missing}")

def _check_version_fields(obj, errors, where, expected_version, expected_schema):
    """验 brain_version/export_schema_version 形态与期望口径，返回 (ver, schema)。"""
    ver = obj.get("brain_version")
    if not isinstance(ver, str) or not VER_RE.match(ver):
        errors.append(f"{where} brain_version 须 X.Y.Z 形态")
        ver = None
    schema = obj.get("export_schema_version")
    if not _is_int(schema) or schema <= 0:
        errors.append(f"{where} export_schema_version 须正整数")
        schema = None
    drift = False
    if expected_version is not None and ver is not None and ver != expected_version:
        errors.append(f"DRIFT {where} brain_version={ver} 与期望 {expected_version} 不符，停步查单源")
        drift = True
    if expected_schema is not None and schema is not None and schema != expected_schema:
        errors.append(f"DRIFT {where} export_schema_version={schema} 与期望 {expected_schema} 不符，停步查单源")
        drift = True
    return ver, schema, drift

def _check_entries(obj, errors, where):
    n = obj.get("entries_count")
    if not _is_int(n):
        errors.append(f"{where} entries_count 须整数实数，未填不算过")
    elif n < MIN_ENTRIES:
        errors.append(f"{where} entries_count={n} < {MIN_ENTRIES}，与 manifest 闸同口径判不过")
    return n if _is_int(n) else None

def _parse_time(v):
    if not isinstance(v, str) or not v.strip():
        return None
    try:
        return datetime.fromisoformat(v.strip().replace("Z", "+00:00"))
    except ValueError:
        return None

def check_meta(receipt, expected_version=None, expected_schema=None,
               max_age_hours=None):
    errors, drift = [], False
    if not isinstance(receipt, dict):
        return {"ok": False, "errors": ["meta 回执须为对象"],
                "wiring_ready": False, "drift": False}
    _whitelist(receipt, META_FIELDS, errors, "meta回执")
    if receipt.get("endpoint") != "GET /export":
        errors.append("endpoint 须为 GET /export")
    if receipt.get("http_status") != 200 or isinstance(receipt.get("http_status"), bool):
        errors.append("http_status 须为 200")
    checked = _parse_time(receipt.get("checked_at_cst"))
    if checked is None:
        errors.append("checked_at_cst 须为 YYYY-MM-DD HH:MM:SS")
    commit = receipt.get("deployed_commit")
    if not isinstance(commit, str) or not GIT_RE.match(commit):
        errors.append("deployed_commit 须 7-40 位小写十六进制提交号")
    checker = receipt.get("checker")
    if not isinstance(checker, str) or not checker.strip():
        errors.append("checker 须非空字符串")
    meta = receipt.get("meta")
    ver = schema = entries = None
    if not isinstance(meta, dict):
        errors.append("meta 缺失或非对象：legacy 无 _meta 判不过，不接线不猜版本")
    else:
        _whitelist(meta, META_INNER, errors, "meta")
        ver, schema, drift = _check_version_fields(
            meta, errors, "meta", expected_version, expected_schema)
        entries = _check_entries(meta, errors, "meta")
        exported = _parse_time(meta.get("exported_at"))
        if exported is None:
            errors.append("meta.exported_at 须 ISO 时间")
        elif checked is not None and max_age_hours is not None:
            exp_cst = exported.astimezone(CST).replace(tzinfo=None) \
                if exported.tzinfo else exported
            chk = checked.astimezone(CST).replace(tzinfo=None) \
                if checked.tzinfo else checked
            age_h = (chk - exp_cst).total_seconds() / 3600
            if age_h < 0 or age_h > max_age_hours:
                errors.append(f"exported_at 距回读 {age_h:.1f}h 超出 0-{max_age_hours}h，疑旧包缓存，停步查部署")
    headers = receipt.get("headers")
    if not isinstance(headers, dict):
        errors.append("headers 缺失或非对象")
    else:
        _whitelist(headers, HEADER_FIELDS, errors, "headers")
        if ver is not None and headers.get("x-brain-version") != ver:
            errors.append("x-brain-version 与 meta.brain_version 不一致，停步查部署")
            drift = True
        if schema is not None and headers.get("x-export-schema") != str(schema):
            errors.append("x-export-schema 与 meta.export_schema_version 不一致，停步查部署")
            drift = True
    ok = not errors
    return {"ok": ok, "errors": errors, "drift": drift,
            "wiring_ready": ok, "brain_version": ver,
            "export_schema_version": schema, "entries_count": entries}

def _check_day(day, errors, where, expected_version, expected_schema):
    if not isinstance(day, dict):
        errors.append(f"{where} 须为对象")
        return None, None, None, False
    _whitelist(day, DAY_FIELDS, errors, where)
    d = None
    raw_date = day.get("date_cst")
    try:
        d = date.fromisoformat(raw_date) if isinstance(raw_date, str) else None
    except ValueError:
        d = None
    if d is None:
        errors.append(f"{where} date_cst 须 YYYY-MM-DD 合法日期")
    if day.get("trigger") != TRIGGER:
        errors.append(f"{where} trigger 须写死 {TRIGGER!r}，手动跑不算实跑日")
    m = MANIFEST_RE.match(day.get("manifest_path") or "")
    if not m:
        errors.append(f"{where} manifest_path 须 backups/brain-YYYY-MM-DD.manifest.json")
    elif d is not None and m.group(1) != d.isoformat():
        errors.append(f"{where} manifest_path 日期与 date_cst 不对版")
    if day.get("manifest_fields") != 11 or isinstance(day.get("manifest_fields"), bool):
        errors.append(f"{where} manifest_fields 须为 11")
    ver, schema, drift = _check_version_fields(
        day, errors, where, expected_version, expected_schema)
    _check_entries(day, errors, where)
    size = day.get("ciphertext_bytes")
    if not _is_int(size) or size <= 0:
        errors.append(f"{where} ciphertext_bytes 须正整数实算")
    sha = day.get("ciphertext_sha256")
    if not sha or not SHA_RE.match(str(sha)):
        errors.append(f"{where} ciphertext_sha256 须 64 位小写十六进制实算")
    git = day.get("git_sha")
    if not isinstance(git, str) or not GIT_RE.match(git):
        errors.append(f"{where} git_sha 须 7-40 位小写十六进制")
    run = day.get("run_id")
    if not ((_is_int(run) and run > 0) or
            (isinstance(run, str) and run.isdigit() and int(run) > 0)):
        errors.append(f"{where} run_id 须正整数 Actions run id")
    note = day.get("gateway_note")
    if day.get("gateway") is None:
        if not isinstance(note, str) or "unreachable" not in note:
            errors.append(f"{where} gateway=null 须 gateway_note 明标 unreachable 不猜")
    elif not isinstance(note, str) or not note.strip():
        errors.append(f"{where} gateway_note 须非空")
    return d, ver, schema, drift

def check_two_day(days, meta_receipt=None, expected_version=None,
                  expected_schema=None):
    errors, drift = [], False
    if isinstance(days, dict) and isinstance(days.get("days"), list):
        days = days["days"]
    if not isinstance(days, list):
        return {"ok": False, "errors": ["2日回执须为两份对象列表或 {days:[...]}"],
                "proof_ready": False, "drift": False}
    if len(days) != 2:
        errors.append(f"2日回执须恰两份，现 {len(days)} 份，单日不翻证")
    parsed = []
    for i, day in enumerate(days):
        d, ver, schema, dr = _check_day(
            day, errors, f"day{i + 1}", expected_version, expected_schema)
        drift = drift or dr
        parsed.append((d, ver, schema))
    dates = [p[0] for p in parsed if p[0] is not None]
    if len(days) == 2 and len(dates) == 2:
        if (dates[1] - dates[0]).days != 1:
            errors.append("两日须连续两个自然日（后日=前日+1），断日重数不追认")
    vers = {p[1] for p in parsed if p[1] is not None}
    schemas = {p[2] for p in parsed if p[2] is not None}
    if len(vers) > 1 or len(schemas) > 1:
        errors.append("DRIFT 两日 brain_version/export_schema 口径不一致，停步查单源")
        drift = True
    if meta_receipt is not None:
        mr = check_meta(meta_receipt, expected_version, expected_schema)
        if not mr["ok"]:
            errors.append(f"meta 回读未过：{mr['errors']}")
            drift = drift or mr["drift"]
        else:
            if vers and mr["brain_version"] not in vers:
                errors.append("DRIFT 两日版本与 meta 回读不一致")
                drift = True
            if schemas and mr["export_schema_version"] not in schemas:
                errors.append("DRIFT 两日 schema 与 meta 回读不一致")
                drift = True
    ok = not errors
    return {"ok": ok, "errors": errors, "drift": drift,
            "proof_ready": ok,
            "dates": [d.isoformat() for d in dates],
            "brain_version": next(iter(vers)) if len(vers) == 1 else None,
            "export_schema_version": next(iter(schemas)) if len(schemas) == 1 else None}

def _load(path):
    raw = sys.stdin.read() if path == "-" else open(path, encoding="utf-8").read()
    return json.loads(raw)

def main(argv=None):
    ap = argparse.ArgumentParser(description="版本自报只读校验，不部署不联网")
    ap.add_argument("receipt", help="meta 回执 JSON 路径，- 为 stdin；--two-day 时为两日回执")
    ap.add_argument("--two-day", action="store_true", help="2日实跑回执模式")
    ap.add_argument("--meta", help="--two-day 时附 meta 回读 JSON 互证版本")
    ap.add_argument("--expected-brain-version", help="期望 brain_version（单源传入，不写死）")
    ap.add_argument("--expected-schema", type=int, help="期望 export_schema_version")
    ap.add_argument("--max-age-hours", type=float,
                    help="meta 模式：exported_at 距回读最大小时数，查旧包缓存")
    a = ap.parse_args(argv)
    try:
        data = _load(a.receipt)
        meta = _load(a.meta) if a.meta else None
    except (OSError, ValueError) as e:
        print(f"READ_ERROR {e}"); return 2
    if a.two_day:
        r = check_two_day(data, meta, a.expected_brain_version, a.expected_schema)
    else:
        r = check_meta(data, a.expected_brain_version, a.expected_schema,
                       a.max_age_hours)
    print(json.dumps(r, ensure_ascii=False))
    return 0 if r["ok"] else 1

if __name__ == "__main__":
    sys.exit(main())
