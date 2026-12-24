#!/usr/bin/env python3
"""解密复验回执校验（图纸行:备份，只本地只读，不解密不碰口令）。

承 DECRYPT-APPROVAL.md §2/§3：口令使用属保留域，须掌舵人批哪包解哪包，
批后主席亲手解密；本件只在事前做解前复核（实包 vs 批复包名/字节/sha256
逐字对版，换代/不符即 DRIFT 停手重报）、事后验回执四件实数是否齐全：
条目数实数 entries>=30、抽样回读可读、明文哈希对平、明文即删回执。
回执字段白名单写死（§3 模板十二字段），多出任何字段一律判错——
防口令值/明文内容/条目正文混进回执；passphrase_value_recorded 须为
false。本件永不解密、永不读口令、永不联网、永不删文件；
校验过 != 已批 != 已解密 != 翻证（翻证认 backup-decrypt-true-receipt/）。
退出码 0=校验过 1=校验错/DRIFT 2=读不了输入。
"""
import argparse, json, re, sys
from datetime import date, datetime

NAME_RE = re.compile(r"^brain-(\d{4})-(\d{2})-(\d{2})\.json\.gpg$")
SHA_RE = re.compile(r"^[0-9a-f]{64}$")
FIELDS = {"package", "package_bytes", "package_sha256", "entries",
          "entries_ge_30", "sample_readback_count", "sample_readable",
          "plaintext_bytes", "plaintext_sha256", "plaintext_deleted_at",
          "executor", "executed_at", "passphrase_value_recorded"}
MIN_ENTRIES = 30

def _is_int(v):
    return isinstance(v, int) and not isinstance(v, bool)

def _check_package(obj, errors, where):
    name = obj.get("package") if isinstance(obj, dict) else None
    m = NAME_RE.match(name or "")
    if not m:
        errors.append(f"{where} package 包名形态不符")
    else:
        try:
            date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
        except ValueError:
            errors.append(f"{where} package 日期非法")
    size = obj.get("package_bytes") if isinstance(obj, dict) else None
    if not _is_int(size) or size <= 0:
        errors.append(f"{where} package_bytes 须为正整数")
    sha = obj.get("package_sha256") if isinstance(obj, dict) else None
    if not sha or not SHA_RE.match(str(sha)):
        errors.append(f"{where} package_sha256 须 64 位小写十六进制")

def _drift(actual, approved, errors):
    for k in ("package", "package_bytes", "package_sha256"):
        if actual.get(k) != approved.get(k):
            errors.append(f"DRIFT {k} 与批复不符，批哪包解哪包，停手重报不盲解")
            return True
    return False

def check_preflight(actual, approved):
    """解前复核：实包与批复逐字对版才许进入解密（解密本身不在本件）。"""
    errors = []
    if not isinstance(actual, dict) or not isinstance(approved, dict):
        return {"ok": False, "errors": ["actual/approved 须为对象"], "drift": False}
    _check_package(actual, errors, "actual")
    _check_package(approved, errors, "approved")
    drift = _drift(actual, approved, errors) if not errors else False
    return {"ok": not errors, "errors": errors, "drift": drift,
            "package": actual.get("package")}

def _parse_time(v):
    if not isinstance(v, str) or not v.strip():
        return None
    try:
        return datetime.fromisoformat(v.replace("Z", "+00:00"))
    except ValueError:
        return None

def check_receipt(receipt, approved=None):
    errors = []
    if not isinstance(receipt, dict):
        return {"ok": False, "errors": ["receipt 须为对象"], "proof_ready": False}
    extra = sorted(set(receipt) - FIELDS)
    if extra:
        # 只报字段名不报值：防口令/明文经错误信息外泄
        errors.append(f"回执多出白名单外字段 {extra}，疑含口令/明文，判错不回显值")
    missing = sorted(FIELDS - set(receipt))
    if missing:
        errors.append(f"回执缺字段 {missing}")
    _check_package(receipt, errors, "receipt")
    drift = False
    if approved is not None:
        if not isinstance(approved, dict):
            errors.append("approved 须为对象")
        else:
            _check_package(approved, errors, "approved")
            if not errors:
                drift = _drift(receipt, approved, errors)
    entries = receipt.get("entries")
    if not _is_int(entries):
        errors.append("entries 须为整数实数，未填不算过证")
    elif entries < MIN_ENTRIES:
        errors.append(f"entries={entries} < {MIN_ENTRIES}，与 workflow 断言同口径判不过")
    if receipt.get("entries_ge_30") is not True:
        errors.append("entries_ge_30 须为 true")
    elif _is_int(entries) and entries < MIN_ENTRIES:
        errors.append("entries_ge_30=true 与 entries 实数矛盾")
    sample = receipt.get("sample_readback_count")
    if not _is_int(sample) or sample < 1:
        errors.append("sample_readback_count 须为 >=1 整数")
    elif _is_int(entries) and sample > entries:
        errors.append("sample_readback_count 不得大于 entries")
    if receipt.get("sample_readable") is not True:
        errors.append("sample_readable 须为 true")
    pbytes = receipt.get("plaintext_bytes")
    if not _is_int(pbytes) or pbytes <= 0:
        errors.append("plaintext_bytes 须为正整数")
    psha = receipt.get("plaintext_sha256")
    if not psha or not SHA_RE.match(str(psha)):
        errors.append("plaintext_sha256 须 64 位小写十六进制")
    executed = _parse_time(receipt.get("executed_at"))
    deleted = _parse_time(receipt.get("plaintext_deleted_at"))
    if executed is None:
        errors.append("executed_at 须为 ISO 时间")
    if deleted is None:
        errors.append("plaintext_deleted_at 须为 ISO 时间，明文即删回执缺一不算过")
    if executed is not None and deleted is not None:
        try:
            if deleted < executed:
                errors.append("plaintext_deleted_at 早于 executed_at，时序矛盾")
        except TypeError:
            errors.append("executed_at/plaintext_deleted_at 时区口径不一，无法对时序")
    executor = receipt.get("executor")
    if not isinstance(executor, str) or not executor.strip():
        errors.append("executor 须为非空字符串")
    if receipt.get("passphrase_value_recorded") is not False:
        errors.append("passphrase_value_recorded 须为 false，口令值永不入回执")
    ok = not errors
    return {"ok": ok, "errors": errors, "drift": drift, "proof_ready": ok,
            "package": receipt.get("package"),
            "entries": entries if _is_int(entries) else None}

def _load(path):
    raw = sys.stdin.read() if path == "-" else open(path, encoding="utf-8").read()
    return json.loads(raw)

def main(argv=None):
    ap = argparse.ArgumentParser(description="解密复验只读校验，不解密不碰口令")
    ap.add_argument("receipt", help="回执 JSON 路径，- 为 stdin；--preflight 时为实包 JSON")
    ap.add_argument("--approved", help="批复 JSON {package,package_bytes,package_sha256}")
    ap.add_argument("--preflight", action="store_true",
                    help="解前复核模式：实包对批复，须带 --approved")
    a = ap.parse_args(argv)
    try:
        data = _load(a.receipt)
        approved = _load(a.approved) if a.approved else None
    except (OSError, ValueError) as e:
        print(f"READ_ERROR {e}"); return 2
    if a.preflight:
        if approved is None:
            print(json.dumps({"ok": False, "errors": ["--preflight 须带 --approved 批复"]},
                             ensure_ascii=False)); return 1
        r = check_preflight(data, approved)
    else:
        r = check_receipt(data, approved)
    print(json.dumps(r, ensure_ascii=False))
    return 0 if r["ok"] else 1

if __name__ == "__main__":
    sys.exit(main())
