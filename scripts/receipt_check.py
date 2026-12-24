#!/usr/bin/env python3
"""备份真同步回执读侧只读校验（图纸行:备份，只本地只读）。

承 SYNC-APPROVAL 步4/步5 与 handler-skeleton/receipt-seam.mjs 写侧口径：
真回执恰六键 started_at/package_name/bytes/sha256/remote_key/outcome，
落 backup-sync-run-receipt/ 前缀，outcome 只认 synced_readback_ok /
skipped_same_sha（失败 outcome 不是翻证回执）。本件是读侧闸：校验
回执快照本身守没守住，与写侧缝（落写）、bucket_check（桶内计数）、
handler_check（源码静态）分工不重复。
演练回执（dryrun 前缀/planned_remote_key/dryrun_* outcome）混入判错，
永不作证；多键拒绝只报字段名不回显值，防凭证混入；synthetic 永不计真。
回执键确定性复算 backup-sync-run-receipt/<started_at 去冒号点>-<包名>.json，
重复键判错（同轮重试同键，不增生冒充两轮）；--require-runs 查不同
started_at 的轮数（步5 两回执分辨首跑/次日跑）；--bucket 与桶列举
快照互证 remote_key 在桶且 bytes/sha 对平（sha 缺失判不齐不猜）；
--expected-latest 对版最新回执包名；--as-of 查回执不晚于基准。
永不联网、不读凭证、不写文件、不删除。
校验过 != 已真跑 != 已翻证（真数仍 0/4，翻证欠主席亲跑回读）。
退出码 0=过 1=校验错/不齐/合成 2=读不了。
"""
import argparse, json, re, sys
from datetime import date, datetime
from pathlib import Path

FIELDS = ("started_at", "package_name", "bytes",
          "sha256", "remote_key", "outcome")
OPTIONAL = {"synthetic"}
OUTCOMES = {"synced_readback_ok", "skipped_same_sha"}
COLD_PREFIX = "NexusPrime/brain-cold/"
RECEIPT_PREFIX = "backup-sync-run-receipt/"
DRYRUN_PREFIX = "backup-sync-dryrun-receipt/"
NAME_RE = re.compile(r"^brain-(\d{4})-(\d{2})-(\d{2})\.json\.gpg$")
SHA_RE = re.compile(r"^[0-9a-f]{64}$")
TIME_RE = re.compile(
    r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$")


def _parse_time(v):
    if not isinstance(v, str) or not TIME_RE.match(v.strip()):
        return None
    try:
        return datetime.fromisoformat(v.strip().replace("Z", "+00:00"))
    except ValueError:
        return None


def receipt_key(receipt):
    stamp = receipt["started_at"].replace(":", "-").replace(".", "-")
    return f"{RECEIPT_PREFIX}{stamp}-{receipt['package_name']}.json"


def _check_one(r, i, errors):
    """校验单张回执，返回规范化 dict 或 None（错误已记）。"""
    tag = f"receipts[{i}]"
    if not isinstance(r, dict):
        errors.append(f"{tag} 非对象")
        return None
    extra = sorted(set(r) - set(FIELDS) - OPTIONAL)
    if extra:
        errors.append(f"{tag} 多出六键外字段 {extra}，拒绝不剥掉不回显值")
    missing = [f for f in FIELDS if f not in r]
    if missing:
        errors.append(f"{tag} 缺字段 {missing}，回执不齐不算证据")
        return None
    if "planned_remote_key" in r or "diff" in r:
        errors.append(f"{tag} 含演练回执字段，演练件永不作证")
    started = _parse_time(r["started_at"])
    if started is None:
        errors.append(f"{tag} started_at 须带时区 ISO 时刻")
    name = r["package_name"]
    m = NAME_RE.match(name) if isinstance(name, str) else None
    if not m:
        errors.append(f"{tag} package_name 形态不符")
        name = None
    else:
        try:
            date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
        except ValueError:
            errors.append(f"{tag} package_name 日期非法")
            name = None
    size = r["bytes"]
    if not isinstance(size, int) or isinstance(size, bool) or size <= 0:
        errors.append(f"{tag} bytes 须正整数")
        size = None
    sha = r["sha256"]
    if not isinstance(sha, str) or not SHA_RE.match(sha):
        errors.append(f"{tag} sha256 须 64 位小写十六进制")
        sha = None
    if name is not None and r["remote_key"] != COLD_PREFIX + name:
        errors.append(f"{tag} remote_key 须恰为 {COLD_PREFIX}<package_name>，"
                      "写错位置的回执不算")
    if isinstance(r["remote_key"], str) and DRYRUN_PREFIX in r["remote_key"]:
        errors.append(f"{tag} remote_key 含演练前缀，演练件永不作证")
    outcome = r["outcome"]
    if outcome not in OUTCOMES:
        errors.append(f"{tag} outcome 只认 {sorted(OUTCOMES)}，"
                      "失败/演练 outcome 不是翻证回执")
    if started is None or name is None or size is None or sha is None:
        return None
    return {"started_at": r["started_at"], "started": started,
            "package_name": name, "bytes": size, "sha256": sha,
            "remote_key": r["remote_key"], "outcome": outcome,
            "key": receipt_key(r)}


def check_receipts(receipts, bucket=None, require_runs=1,
                   expected_latest=None, as_of=None):
    """receipts 为 list；bucket 为列举快照 dict 或 None。"""
    errors = []
    base = {"ok": False, "errors": errors, "receipts": 0, "runs": 0,
            "distinct_days": 0, "latest_package": None, "keys": [],
            "synthetic_not_counted": False,
            "flips_true_number": False, "true": "0/4", "price": None}
    if isinstance(receipts, dict):
        receipts = receipts.get("receipts", [receipts])
    if not isinstance(receipts, list) or not receipts:
        errors.append("无真回执实物（receipts 空），不冒充已真跑")
        return base
    if not isinstance(require_runs, int) or isinstance(require_runs, bool) \
            or require_runs < 1:
        errors.append("require_runs 须正整数")
        return base
    synthetic = any(isinstance(r, dict) and r.get("synthetic") is True
                    for r in receipts)
    base["synthetic_not_counted"] = synthetic
    good, seen_keys = [], {}
    for i, r in enumerate(receipts):
        if isinstance(r, dict) and "synthetic" in r \
                and not isinstance(r["synthetic"], bool):
            errors.append(f"receipts[{i}] synthetic 须布尔")
        one = _check_one(r, i, errors)
        if one is None:
            continue
        if one["key"] in seen_keys:
            errors.append(f"回执键重复 {one['key']}（同轮重试同键，"
                          "不增生冒充两轮）")
            continue
        seen_keys[one["key"]] = i
        if as_of is not None and one["started"] > as_of:
            errors.append(f"receipts[{i}] started_at 晚于 as_of，"
                          "疑时钟/回执错位停手")
        good.append(one)
    good.sort(key=lambda x: x["started"])
    runs = len({g["started_at"] for g in good})
    days = len({g["started"].date() for g in good})
    base.update({"receipts": len(good), "runs": runs,
                 "distinct_days": days,
                 "latest_package": good[-1]["package_name"] if good else None,
                 "keys": [g["key"] for g in good]})
    if good and runs < require_runs:
        errors.append(f"真跑轮数 {runs} < 要求 {require_runs}，"
                      "步5 两回执未齐不翻证")
    if expected_latest is not None and good \
            and good[-1]["package_name"] != expected_latest:
        errors.append(f"最新回执包 {good[-1]['package_name']} 与期望 "
                      f"{expected_latest} 不符，停步查最新包对版")
    if bucket is not None:
        objects = bucket.get("objects") if isinstance(bucket, dict) else None
        if not isinstance(objects, list):
            errors.append("bucket 快照须含 objects 列表才可互证")
        else:
            by_key = {}
            for o in objects:
                if isinstance(o, dict) and isinstance(o.get("key"), str):
                    by_key[o["key"]] = o
            for g in good:
                obj = by_key.get(g["remote_key"])
                if obj is None:
                    errors.append(f"回执 {g['key']} 的 remote_key "
                                  f"{g['remote_key']} 不在桶列举，"
                                  "回执自证与桶实况不符")
                    continue
                if obj.get("bytes") != g["bytes"]:
                    errors.append(f"{g['remote_key']} 桶 bytes 与回执不符")
                if not obj.get("sha256"):
                    errors.append(f"{g['remote_key']} 桶列举缺 sha256，"
                                  "对平不齐不猜")
                elif obj["sha256"] != g["sha256"]:
                    errors.append(f"{g['remote_key']} 桶 sha256 与回执不符，"
                                  "同名不符停跑不覆盖")
                if g["key"] not in by_key:
                    errors.append(f"回执对象 {g['key']} 不在桶列举，"
                                  "回执落点未实证")
    if synthetic:
        errors.append("synthetic 回执永不计真跑")
    base["ok"] = not errors and len(good) >= 1
    return base


def _load(path):
    raw = sys.stdin.read() if path == "-" else Path(path).read_text(
        encoding="utf-8")
    return json.loads(raw)


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="真同步回执读侧只读校验，不联网不写文件")
    ap.add_argument("receipts", nargs="?",
                    help="回执 JSON（单张/列表/{receipts:[...]}），- 为 stdin；"
                         "缺省报无实物")
    ap.add_argument("--bucket", help="桶列举快照 JSON，与回执互证")
    ap.add_argument("--require-runs", type=int, default=1,
                    help="要求不同 started_at 轮数（步5 用 2）")
    ap.add_argument("--expected-latest", help="期望最新回执包名")
    ap.add_argument("--as-of", help="基准 ISO 带时区，回执不得晚于它")
    a = ap.parse_args(argv)
    try:
        receipts = _load(a.receipts) if a.receipts else []
        bucket = _load(a.bucket) if a.bucket else None
        as_of = _parse_time(a.as_of) if a.as_of else None
        if a.as_of and as_of is None:
            raise ValueError("--as-of 须带时区 ISO")
    except (OSError, ValueError) as e:
        print(f"READ_ERROR {e}")
        return 2
    r = check_receipts(receipts, bucket, a.require_runs,
                       a.expected_latest, as_of)
    print(json.dumps(r, ensure_ascii=False))
    return 0 if r["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
