#!/usr/bin/env python3
"""备份冷存归档索引校验（图纸行:备份，只本地只读，永不联网/删除）。

分工：package_check 管单个密文包结构，manifest_check 管清单字段，
retention/keep2 管远端留存与拟删，export_check 管单包导出迁移清单；
本件专管「冷存归档索引本身」——历次归档条目须成一条不可悄改的
哈希链：seq 从 1 连续、prev_entry_sha256 逐条咬合上一条
entry_sha256、每条 entry_sha256 由其余字段规范化 JSON 复算对平
（改任一字段不重算即断链、重算则与下一条 prev 不咬合）、包名
brain-YYYY-MM-DD.json.gpg 日期合法且严格递增不重复、sha256/bytes
形态合法且包不重复、archived_at 带时区不早于包日期不超未来容差
且单调不倒退、归档位置须在期望冷存前缀下（默认
NexusPrime/brain-cold/，防归到别处冒充冷存）。包装层声明
count/total_bytes/latest_package/head_entry_sha256 若给出须与逐条
派生对平。归档索引完整 != 包已真归档 != 已解密 != 翻证
（真数仍 0/4，price=null）；synthetic 明标永不计真；凭证字段
（含嵌套）整单拒绝不回显。永不联网、永不写文件、永不删除、
永不解密。退出码 0=过 1=校验错/合成 2=读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import date, datetime, timedelta, timezone

NAME_RE = re.compile(r"^brain-(\d{4})-(\d{2})-(\d{2})\.json\.gpg$")
SHA_RE = re.compile(r"^[0-9a-f]{64}$")
DEFAULT_LOCATION = "NexusPrime/brain-cold/"
ENTRY_KEYS = {"seq", "package_name", "bytes", "sha256", "archived_at",
              "archive_location", "prev_entry_sha256", "entry_sha256"}
CRED_HINTS = ("password", "passphrase", "secret", "token", "api_key",
              "apikey", "credential", "private_key")


def _has_cred(obj):
    if isinstance(obj, dict):
        return any(any(h in str(k).lower() for h in CRED_HINTS)
                   or _has_cred(v) for k, v in obj.items())
    if isinstance(obj, list):
        return any(_has_cred(v) for v in obj)
    return False


def entry_digest(entry):
    body = {k: entry[k] for k in sorted(ENTRY_KEYS - {"entry_sha256"})
            if k in entry}
    raw = json.dumps(body, ensure_ascii=False, sort_keys=True,
                     separators=(",", ":")).encode()
    return hashlib.sha256(raw).hexdigest()


def _parse_ts(v):
    if not isinstance(v, str):
        return None
    try:
        t = datetime.fromisoformat(v.replace("Z", "+00:00"))
    except ValueError:
        return None
    return t if t.tzinfo is not None else None


def check_archive(doc, as_of=None, expected_location=DEFAULT_LOCATION,
                  expected_head=None, expected_count=None,
                  future_tolerance_minutes=5):
    errors = []
    base = {"ok": False, "errors": errors, "count": 0,
            "total_bytes": 0, "latest_package": None,
            "head_entry_sha256": None, "synthetic_not_counted": False,
            "flips_true_number": False, "true": "0/4", "price": None}
    if _has_cred(doc):
        errors.append("含凭证字段，整单拒绝不回显")
        return base
    declared = {}
    if isinstance(doc, dict):
        entries = doc.get("archives")
        declared = {k: doc.get(k) for k in
                    ("count", "total_bytes", "latest_package",
                     "head_entry_sha256", "synthetic")}
        if doc.get("price") is not None:
            errors.append("price 须 null，未定价不冒充可售")
    elif isinstance(doc, list):
        entries = doc
    else:
        entries = None
    if not isinstance(entries, list) or not entries:
        errors.append("无归档条目（archives 须非空数组），不冒充已归档")
        return base
    if declared.get("synthetic"):
        base["synthetic_not_counted"] = True
        errors.append("synthetic 归档索引永不计真")
    now = as_of or datetime.now(timezone.utc)
    if now.tzinfo is None:
        now = now.replace(tzinfo=timezone.utc)
    prev_digest, prev_pkg_date, prev_archived = None, None, None
    seen_names, seen_shas = set(), set()
    for i, e in enumerate(entries):
        tag = f"条目[{i}]"
        if not isinstance(e, dict):
            errors.append(f"{tag} 须对象")
            continue
        extra = set(e) - ENTRY_KEYS - {"synthetic"}
        missing = ENTRY_KEYS - set(e)
        if extra:
            errors.append(f"{tag} 多余字段 {sorted(extra)}")
        if missing:
            errors.append(f"{tag} 缺字段 {sorted(missing)}")
            continue
        if e.get("synthetic"):
            base["synthetic_not_counted"] = True
            errors.append(f"{tag} synthetic 永不计真")
        if e["seq"] != i + 1 or isinstance(e["seq"], bool):
            errors.append(f"{tag} seq 须连续 {i + 1}，实得 {e['seq']!r}")
        if e["prev_entry_sha256"] != prev_digest:
            errors.append(f"{tag} prev_entry_sha256 与上一条不咬合，链断")
        if not isinstance(e["entry_sha256"], str) \
                or not SHA_RE.match(e["entry_sha256"]):
            errors.append(f"{tag} entry_sha256 须 64 位小写十六进制")
        elif entry_digest(e) != e["entry_sha256"]:
            errors.append(f"{tag} entry_sha256 复算不对平，条目被改")
        prev_digest = e["entry_sha256"]
        m = NAME_RE.match(e["package_name"]) \
            if isinstance(e["package_name"], str) else None
        pkg_date = None
        if not m:
            errors.append(f"{tag} 包名须恰 brain-YYYY-MM-DD.json.gpg")
        else:
            try:
                pkg_date = date(int(m.group(1)), int(m.group(2)),
                                int(m.group(3)))
            except ValueError:
                errors.append(f"{tag} 包名日期非法")
        if e["package_name"] in seen_names:
            errors.append(f"{tag} 包名重复 {e['package_name']}")
        seen_names.add(e["package_name"])
        if pkg_date and prev_pkg_date and pkg_date <= prev_pkg_date:
            errors.append(f"{tag} 包日期须严格递增")
        if pkg_date:
            prev_pkg_date = pkg_date
        if not isinstance(e["bytes"], int) \
                or isinstance(e["bytes"], bool) or e["bytes"] <= 0:
            errors.append(f"{tag} bytes 须正整数")
        else:
            base["total_bytes"] += e["bytes"]
        if not isinstance(e["sha256"], str) \
                or not SHA_RE.match(e["sha256"]):
            errors.append(f"{tag} sha256 须 64 位小写十六进制")
        elif e["sha256"] in seen_shas:
            errors.append(f"{tag} 包 sha256 重复，疑同包重复归档")
        seen_shas.add(e["sha256"])
        loc = e["archive_location"]
        if not isinstance(loc, str) \
                or not loc.startswith(expected_location) \
                or ".." in loc:
            errors.append(f"{tag} 归档位置须在 {expected_location} 下")
        archived = _parse_ts(e["archived_at"])
        if archived is None:
            errors.append(f"{tag} archived_at 须带时区 ISO 时刻")
        else:
            if pkg_date and archived.date() < pkg_date:
                errors.append(f"{tag} archived_at 早于包日期")
            if archived > now + timedelta(
                    minutes=future_tolerance_minutes):
                errors.append(f"{tag} archived_at 超未来容差")
            if prev_archived and archived < prev_archived:
                errors.append(f"{tag} archived_at 倒退")
            prev_archived = archived
    base["count"] = len(entries)
    last = entries[-1] if isinstance(entries[-1], dict) else {}
    base["latest_package"] = last.get("package_name")
    base["head_entry_sha256"] = last.get("entry_sha256")
    for key, derived in (("count", base["count"]),
                         ("total_bytes", base["total_bytes"]),
                         ("latest_package", base["latest_package"]),
                         ("head_entry_sha256",
                          base["head_entry_sha256"])):
        if declared.get(key) is not None and declared[key] != derived:
            errors.append(f"声明 {key}={declared[key]!r} 与派生 "
                          f"{derived!r} 不对平")
    if expected_head is not None \
            and base["head_entry_sha256"] != expected_head:
        errors.append("链头与期望不对平，索引已换代停手重报")
    if expected_count is not None and base["count"] != expected_count:
        errors.append(f"条目数 {base['count']} 与期望 "
                      f"{expected_count} 不对平")
    base["ok"] = not errors
    return base


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="冷存归档索引只读校验，不联网不删除")
    ap.add_argument("index", nargs="?",
                    help="归档索引 JSON 路径；缺省报无实物")
    ap.add_argument("--as-of", help="基准时刻 ISO，归档不得超未来容差")
    ap.add_argument("--expected-location", default=DEFAULT_LOCATION)
    ap.add_argument("--expected-head", help="期望链头 entry_sha256")
    ap.add_argument("--expected-count", type=int)
    a = ap.parse_args(argv)
    as_of = _parse_ts(a.as_of) if a.as_of else None
    if a.as_of and as_of is None:
        print("READ_ERROR --as-of 须带时区 ISO 时刻")
        return 2
    if not a.index:
        print(json.dumps(check_archive(None), ensure_ascii=False))
        return 1
    try:
        with open(a.index, encoding="utf-8") as f:
            doc = json.load(f)
    except (OSError, ValueError) as e:
        print(f"READ_ERROR {e}")
        return 2
    r = check_archive(doc, as_of=as_of,
                      expected_location=a.expected_location,
                      expected_head=a.expected_head,
                      expected_count=a.expected_count)
    print(json.dumps(r, ensure_ascii=False))
    return 0 if r["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
