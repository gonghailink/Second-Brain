#!/usr/bin/env python3
"""备份回执快照完整性校验（图纸行:备份，只本地只读，永不联网）。

分工：fresh_check 管证据够不够新，receipt_check 管真回执本身，
file_receipt_source.validate_snapshot 只查快照外形；本件专管快照
导出件的深层自洽——listed_keys 与 entries 同集合同序、每件 content
恰六键且形态合法、entry key 须等于由 started_at+package_name 派生
的确定性回执键（改名/串件停手）、package 日期与 started_at 的 CST
日期对平、条目按 started_at 严格递增且包名不重复、exported_at 不
早于最新回执且不超未来容差、可选 heads 与每件 remote_key 的
sha256/bytes 逐件对平（多/少/漂移都点名）。快照完整 != 已同步
!= 已解密 != 翻证（真数仍 0/4，price=null）；synthetic 永不计真，
空快照明报无实物不冒充完整；凭证形态字段递归拒绝只报字段名。
退出码 0 完整 / 1 无效·合成·空 / 2 读不了。
"""
import argparse, json, re, sys
from datetime import datetime, timedelta, timezone

CST = timezone(timedelta(hours=8))
SNAPSHOT_VERSION = 1
SNAPSHOT_KIND = "backup-sync-receipt-snapshot"
RECEIPT_PREFIX = "backup-sync-run-receipt/"
COLD_PREFIX = "NexusPrime/brain-cold/"
REQUIRED_KEYS = {"snapshot_version", "kind", "exported_at",
                 "source_label", "synthetic", "prefix",
                 "listed_keys", "entries"}
OPTIONAL_KEYS = {"heads"}
RECEIPT_KEYS = {"started_at", "package_name", "bytes",
                "sha256", "remote_key", "outcome"}
OUTCOMES = ("synced_readback_ok", "skipped_same_sha")
MAX_ENTRIES = 10000
MAX_LABEL_CHARS = 200
CREDENTIAL_HINTS = ("passphrase", "password", "secret", "token",
                    "credential", "private_key", "api_key")
_PACKAGE_RE = re.compile(r"^brain-(\d{4}-\d{2}-\d{2})\.json\.gpg$")
_SHA_RE = re.compile(r"^[0-9a-f]{64}$")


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


def receipt_key(started_at, package_name):
    stamp = re.sub(r"[:.]", "-", started_at)
    return f"{RECEIPT_PREFIX}{stamp}-{package_name}.json"


def check(snapshot, as_of=None, future_tolerance_minutes=5,
          require_heads=False):
    """snapshot 为导出件 dict；as_of 带时区时核 exported_at 未来界。

    require_heads=True 时 heads 必备且须与全部回执逐件对平；
    heads 给了就核（多出未知 remote_key 同样判错，防拼凑）。
    """
    if not isinstance(future_tolerance_minutes, (int, float)) \
            or isinstance(future_tolerance_minutes, bool) \
            or future_tolerance_minutes < 0:
        raise ValueError("future_tolerance_minutes 须为非负数")
    if as_of is not None and as_of.tzinfo is None:
        raise ValueError("as_of 须带时区")
    base = {"ok": False, "verdict": "invalid", "issues": [],
            "entries": 0, "listed": 0, "synthetic": None,
            "exported_at": None, "exported_age_hours": None,
            "oldest_started_at": None, "newest_started_at": None,
            "heads_checked": 0, "flips_true_number": False,
            "true": "0/4", "price": None}
    if not isinstance(snapshot, dict) or not snapshot:
        base["issues"] = ["无快照实物，完整性无从判定，不冒充完整"]
        base["verdict"] = "empty_not_evidence"
        return base
    errors = []
    for f in _credential_fields(snapshot):
        errors.append(f"含凭证形态字段: {f}（不回显值）")
    keys = set(snapshot)
    extra = sorted(keys - REQUIRED_KEYS - OPTIONAL_KEYS)
    missing = sorted(REQUIRED_KEYS - keys)
    if extra:
        errors.append(f"快照多出字段: {extra}")
    if missing:
        errors.append(f"快照缺少字段: {missing}")
    if missing:
        base["issues"] = errors
        return base
    if snapshot["snapshot_version"] != SNAPSHOT_VERSION \
            or isinstance(snapshot["snapshot_version"], bool):
        errors.append("snapshot_version 须为 1")
    if snapshot["kind"] != SNAPSHOT_KIND:
        errors.append(f"kind 须为 {SNAPSHOT_KIND}")
    label = snapshot["source_label"]
    if not isinstance(label, str) or not label.strip() \
            or len(label) > MAX_LABEL_CHARS:
        errors.append("source_label 须为非空标注（<=200 字）")
    synthetic = snapshot["synthetic"]
    if not isinstance(synthetic, bool):
        errors.append("synthetic 须布尔明标，不默认")
        synthetic = None
    base["synthetic"] = synthetic
    if snapshot["prefix"] != RECEIPT_PREFIX:
        errors.append("prefix 只许真回执前缀，演练/异前缀混入停手")
    exported = _parse_dt(snapshot["exported_at"])
    if exported is None:
        errors.append("exported_at 须带时区 ISO 时刻")
    else:
        base["exported_at"] = exported.isoformat()
        if as_of is not None:
            if exported > as_of + timedelta(
                    minutes=future_tolerance_minutes):
                errors.append("exported_at 晚于 as_of+容差，"
                              "未来快照/时钟错位停手")
            base["exported_age_hours"] = round(
                max((as_of - exported).total_seconds(), 0) / 3600, 3)
    listed, entries = snapshot["listed_keys"], snapshot["entries"]
    if not isinstance(listed, list) or not isinstance(entries, list):
        errors.append("listed_keys/entries 须数组")
        base["issues"] = errors
        return base
    base["listed"] = len(listed)
    base["entries"] = len(entries)
    if len(listed) > MAX_ENTRIES or len(entries) > MAX_ENTRIES:
        errors.append(f"快照件数超上限 {MAX_ENTRIES}")
    if any(not isinstance(k, str) for k in listed):
        errors.append("listed_keys 含非字符串")
        listed = [k for k in listed if isinstance(k, str)]
    if len(set(listed)) != len(listed):
        errors.append("listed_keys 重复，同一件列两次停手")
    entry_keys, receipts = [], []
    for i, e in enumerate(entries):
        if not isinstance(e, dict) or set(e) != {"key", "content"} \
                or not isinstance(e.get("key"), str):
            errors.append(f"entries[{i}] 恰须 key/content 两键")
            continue
        entry_keys.append(e["key"])
        c = e["content"]
        if not isinstance(c, dict) or set(c) != RECEIPT_KEYS:
            got = sorted(c) if isinstance(c, dict) else type(c).__name__
            errors.append(f"entries[{i}] content 恰六键，实得 {got}")
            continue
        started = _parse_dt(c["started_at"])
        if started is None:
            errors.append(f"entries[{i}] started_at 须带时区 ISO")
            continue
        m = _PACKAGE_RE.match(c["package_name"]) \
            if isinstance(c["package_name"], str) else None
        if not m:
            errors.append(f"entries[{i}] package_name 形态不符")
            continue
        try:
            datetime.strptime(m.group(1), "%Y-%m-%d")
        except ValueError:
            errors.append(f"entries[{i}] package_name 日期不符")
            continue
        if m.group(1) != started.astimezone(CST).strftime("%Y-%m-%d"):
            errors.append(f"entries[{i}] 包名日期与 started_at 的 "
                          "CST 日期不对平，串日停手")
        if isinstance(c["bytes"], bool) \
                or not isinstance(c["bytes"], int) or c["bytes"] <= 0:
            errors.append(f"entries[{i}] bytes 须正整数")
        if not isinstance(c["sha256"], str) \
                or not _SHA_RE.match(c["sha256"]):
            errors.append(f"entries[{i}] sha256 须 64 位小写十六进制")
        if c["remote_key"] != COLD_PREFIX + c["package_name"]:
            errors.append(f"entries[{i}] remote_key 与 package_name "
                          "不对平")
        if c["outcome"] not in OUTCOMES:
            errors.append(f"entries[{i}] outcome 枚举不符")
        want = receipt_key(c["started_at"], c["package_name"])
        if e["key"] != want:
            errors.append(f"entries[{i}] key 与确定性回执键不对平"
                          "（改名/串件停手）")
        receipts.append((started, c))
    if entry_keys != listed:
        errors.append("listed_keys 与 entries 的 key 未同集合同序对平，"
                      "快照不全或被动过，fail-closed 不判定")
    bad_prefix = [k for k in listed if not k.startswith(RECEIPT_PREFIX)]
    if bad_prefix:
        errors.append(f"快照混入非真回执前缀 {len(bad_prefix)} 件")
    if receipts:
        starts = [s for s, _ in receipts]
        if any(b <= a for a, b in zip(starts, starts[1:])):
            errors.append("entries 未按 started_at 严格递增，"
                          "重排/同刻重复停手")
        pkgs = [c["package_name"] for _, c in receipts]
        if len(set(pkgs)) != len(pkgs):
            errors.append("同一 package_name 在快照内重复，"
                          "重销/重放停手")
        base["oldest_started_at"] = min(starts).isoformat()
        base["newest_started_at"] = max(starts).isoformat()
        if exported is not None and exported < max(starts):
            errors.append("exported_at 早于最新回执 started_at，"
                          "导出时刻自相矛盾停手")
    heads = snapshot.get("heads")
    if require_heads and heads is None:
        errors.append("require_heads 已开但快照无 heads，包对平无法核")
    if heads is not None:
        if not isinstance(heads, dict):
            errors.append("heads 须对象 {remote_key: {sha256, bytes}}")
        else:
            want = {c["remote_key"]: c for _, c in receipts}
            for rk in sorted(set(heads) - set(want)):
                errors.append(f"heads 多出未知 remote_key: {rk}")
            for rk, c in want.items():
                h = heads.get(rk)
                if h is None:
                    if require_heads:
                        errors.append(f"heads 缺 {rk}，包对平不齐")
                    continue
                if not isinstance(h, dict) \
                        or set(h) != {"sha256", "bytes"}:
                    errors.append(f"heads[{rk}] 恰须 sha256/bytes")
                    continue
                base["heads_checked"] += 1
                if h["sha256"] != c["sha256"] or h["bytes"] != c["bytes"]:
                    errors.append(f"heads[{rk}] 与回执 sha256/bytes "
                                  "漂移，包被换/截断停手")
    if synthetic is True:
        errors.append("synthetic 快照永不计真完整性")
    if errors:
        base["issues"] = errors
        base["verdict"] = "synthetic_not_counted" \
            if synthetic is True else "invalid"
        return base
    if not entries:
        base["verdict"] = "empty_not_evidence"
        base["issues"] = ["快照零回执，无实物不冒充完整"]
        return base
    base["verdict"] = "complete"
    base["ok"] = True
    return base


def main(argv=None):
    ap = argparse.ArgumentParser(description="备份回执快照完整性只读校验")
    ap.add_argument("snapshot", nargs="?",
                    help="快照 JSON 路径，- 为 stdin；缺省报无实物")
    ap.add_argument("--as-of", help="判定时刻 ISO 带时区，默认现在")
    ap.add_argument("--require-heads", action="store_true")
    a = ap.parse_args(argv)
    try:
        as_of = _parse_dt(a.as_of) if a.as_of else datetime.now(CST)
        if as_of is None:
            raise ValueError("--as-of 须带时区 ISO 时刻")
        if not a.snapshot:
            r = check({}, as_of=as_of)
            print(json.dumps(r, ensure_ascii=False)); return 1
        raw = sys.stdin.read() if a.snapshot == "-" else \
            open(a.snapshot, encoding="utf-8").read()
        r = check(json.loads(raw), as_of=as_of,
                  require_heads=a.require_heads)
    except (OSError, ValueError) as e:
        print(f"READ_ERROR {e}"); return 2
    print(json.dumps(r, ensure_ascii=False))
    return 0 if r["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
