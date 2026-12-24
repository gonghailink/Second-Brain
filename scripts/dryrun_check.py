#!/usr/bin/env python3
"""备份 dry-run 演练回执读侧只读校验（图纸行:备份，只本地只读）。

承 SYNC-APPROVAL 步4 与指挥官 2026-12-24 15:29 案A裁定
（DRYRUN-RECEIPT-PREFIX-DECISION.md）：演练回执落独立前缀
backup-sync-dryrun-receipt/、独立八键形态 started_at/package_name/
bytes/sha256/planned_remote_key/remote_existing/diff/outcome，
planned 明标拟落位不冒充已落冷存。本件是读侧闸，与写侧缝
handler-skeleton/dryrun-receipt-seam.mjs（落写）、receipt_check
（真回执六键）、bucket_check（桶内只计数永不作证）分工不重复：
专管演练回执快照本身守没守住、差集结论自不自洽。
口径：outcome 恒 dryrun_planned|dryrun_no_diff，diff 恒
would_sync|already_present|sha_mismatch 且三者自洽
（already_present<=>dryrun_no_diff<=>remote_existing=true；
sha_mismatch=>dryrun_planned+remote_existing=true；
would_sync=>dryrun_planned+remote_existing=false）；
真回执字段 remote_key/真 outcome 混入判错，演练件永不冒充真跑；
多键拒绝只报字段名不回显值，防凭证混入；synthetic 永不计。
键确定性复算 backup-sync-dryrun-receipt/<started_at 去冒号点>-
<包名>.json，前缀恰一次（双前缀判错），重复键判错。
--expected-diff 对版演练差集结论（步4 差集与预期不符即停）；
--bucket 与演练时点桶列举快照互证：would_sync 拟落位不在桶、
already_present 在桶且 bytes/sha 对平、sha_mismatch 在桶且 sha
确不同、演练回执对象在桶且真前缀下无同名件（结构隔离实证）；
--expected-latest/--as-of 同 receipt_check 口径。
永不联网、不读凭证、不写文件、不删除、不读真前缀计件。
校验过 != 已演练 != 已真跑 != 已翻证（真数仍 0/4，
演练件永不计翻证，翻证欠步5 两真回执+主席亲跑回读）。
退出码 0=过 1=校验错/不齐/合成 2=读不了。
"""
import argparse, json, re, sys
from datetime import date, datetime
from pathlib import Path

FIELDS = ("started_at", "package_name", "bytes", "sha256",
          "planned_remote_key", "remote_existing", "diff", "outcome")
OPTIONAL = {"synthetic"}
DIFFS = {"would_sync", "already_present", "sha_mismatch"}
OUTCOMES = {"dryrun_planned", "dryrun_no_diff"}
COLD_PREFIX = "NexusPrime/brain-cold/"
DRYRUN_PREFIX = "backup-sync-dryrun-receipt/"
REAL_PREFIX = "backup-sync-run-receipt/"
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


def dryrun_key(receipt):
    stamp = receipt["started_at"].replace(":", "-").replace(".", "-")
    return f"{DRYRUN_PREFIX}{stamp}-{receipt['package_name']}.json"


def _check_one(r, i, errors):
    """校验单张演练回执，返回规范化 dict 或 None（错误已记）。"""
    tag = f"receipts[{i}]"
    if not isinstance(r, dict):
        errors.append(f"{tag} 非对象")
        return None
    extra = sorted(set(r) - set(FIELDS) - OPTIONAL)
    if extra:
        errors.append(f"{tag} 多出八键外字段 {extra}，拒绝不剥掉不回显值")
    if "remote_key" in r:
        errors.append(f"{tag} 含真回执字段 remote_key，"
                      "演练只许 planned_remote_key 明标拟落位")
    missing = [f for f in FIELDS if f not in r]
    if missing:
        errors.append(f"{tag} 缺字段 {missing}，演练回执不齐不算证据")
        return None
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
    if name is not None and r["planned_remote_key"] != COLD_PREFIX + name:
        errors.append(f"{tag} planned_remote_key 须恰为 "
                      f"{COLD_PREFIX}<package_name>，拟落位写错不算")
    existing = r["remote_existing"]
    if not isinstance(existing, bool):
        errors.append(f"{tag} remote_existing 须布尔")
        existing = None
    diff = r["diff"]
    if diff not in DIFFS:
        errors.append(f"{tag} diff 只认 {sorted(DIFFS)}")
        diff = None
    outcome = r["outcome"]
    if outcome not in OUTCOMES:
        errors.append(f"{tag} outcome 只认 {sorted(OUTCOMES)}，"
                      "真跑 outcome 混入演练件判错不冒充")
        outcome = None
    if diff is not None and existing is not None \
            and existing != (diff != "would_sync"):
        errors.append(f"{tag} remote_existing 与 diff={diff} 不自洽，"
                      "差集结论自相矛盾停手查因")
    if diff is not None and outcome is not None:
        want = "dryrun_no_diff" if diff == "already_present" \
            else "dryrun_planned"
        if outcome != want:
            errors.append(f"{tag} outcome 与 diff={diff} 不自洽，"
                          f"应为 {want}")
    if started is None or name is None or size is None or sha is None \
            or existing is None or diff is None or outcome is None:
        return None
    key = dryrun_key(r)
    if key.count(DRYRUN_PREFIX) != 1:
        errors.append(f"{tag} 回执键前缀须恰一次，防双前缀落错位")
    return {"started_at": r["started_at"], "started": started,
            "package_name": name, "bytes": size, "sha256": sha,
            "planned_remote_key": r["planned_remote_key"],
            "remote_existing": existing, "diff": diff,
            "outcome": outcome, "key": key}


def check_dryrun(receipts, bucket=None, expected_diff=None,
                 expected_latest=None, as_of=None):
    """receipts 为 list；bucket 为演练时点列举快照 dict 或 None。"""
    errors = []
    base = {"ok": False, "errors": errors, "receipts": 0, "runs": 0,
            "diffs": {}, "latest_package": None, "keys": [],
            "synthetic_not_counted": False,
            "counts_as_proof": False,
            "flips_true_number": False, "true": "0/4", "price": None}
    if isinstance(receipts, dict):
        receipts = receipts.get("receipts", [receipts])
    if not isinstance(receipts, list) or not receipts:
        errors.append("无演练回执实物（receipts 空），不冒充已演练")
        return base
    if expected_diff is not None and expected_diff not in DIFFS:
        errors.append(f"expected_diff 只认 {sorted(DIFFS)}")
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
            errors.append(f"演练回执键重复 {one['key']}（同轮重试同键，"
                          "不增生冒充两轮演练）")
            continue
        seen_keys[one["key"]] = i
        if as_of is not None and one["started"] > as_of:
            errors.append(f"receipts[{i}] started_at 晚于 as_of，"
                          "疑时钟/回执错位停手")
        good.append(one)
    good.sort(key=lambda x: x["started"])
    diffs = {}
    for g in good:
        diffs[g["diff"]] = diffs.get(g["diff"], 0) + 1
    base.update({"receipts": len(good),
                 "runs": len({g["started_at"] for g in good}),
                 "diffs": diffs,
                 "latest_package": good[-1]["package_name"] if good else None,
                 "keys": [g["key"] for g in good]})
    if expected_diff is not None and good \
            and good[-1]["diff"] != expected_diff:
        errors.append(f"最新演练差集 {good[-1]['diff']} 与预期 "
                      f"{expected_diff} 不符，步4 停步查因不硬跑")
    if expected_latest is not None and good \
            and good[-1]["package_name"] != expected_latest:
        errors.append(f"最新演练包 {good[-1]['package_name']} 与期望 "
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
                obj = by_key.get(g["planned_remote_key"])
                if g["diff"] == "would_sync":
                    if obj is not None:
                        errors.append(
                            f"{g['planned_remote_key']} 演练称拟同步"
                            "（远端不存在）却在桶列举，差集与桶实况"
                            "不符停步查因")
                elif obj is None:
                    errors.append(
                        f"{g['planned_remote_key']} 演练称远端已存在"
                        "却不在桶列举，差集与桶实况不符停步查因")
                elif g["diff"] == "already_present":
                    if obj.get("bytes") != g["bytes"]:
                        errors.append(f"{g['planned_remote_key']} 桶 "
                                      "bytes 与演练回执不符")
                    if not obj.get("sha256"):
                        errors.append(f"{g['planned_remote_key']} 桶列举"
                                      "缺 sha256，对平不齐不猜")
                    elif obj["sha256"] != g["sha256"]:
                        errors.append(f"{g['planned_remote_key']} 桶 "
                                      "sha256 与演练回执不符，"
                                      "同名不符应报 sha_mismatch")
                elif g["diff"] == "sha_mismatch":
                    if not obj.get("sha256"):
                        errors.append(f"{g['planned_remote_key']} 桶列举"
                                      "缺 sha256，不一致无从实证不猜")
                    elif obj["sha256"] == g["sha256"]:
                        errors.append(f"{g['planned_remote_key']} 桶 "
                                      "sha256 与本地相同，"
                                      "sha_mismatch 结论不成立")
                if g["key"] not in by_key:
                    errors.append(f"演练回执对象 {g['key']} 不在桶列举，"
                                  "演练落点未实证")
                real_key = REAL_PREFIX + g["key"][len(DRYRUN_PREFIX):]
                if real_key in by_key:
                    errors.append(f"真前缀下有同名件 {real_key}，"
                                  "演练/真跑结构隔离被破停手查来源")
    if synthetic:
        errors.append("synthetic 演练回执永不计已演练")
    base["ok"] = not errors and len(good) >= 1
    return base


def _load(path):
    raw = sys.stdin.read() if path == "-" else Path(path).read_text(
        encoding="utf-8")
    return json.loads(raw)


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="dry-run 演练回执读侧只读校验，不联网不写文件，"
                    "演练永不计翻证")
    ap.add_argument("receipts", nargs="?",
                    help="演练回执 JSON（单张/列表/{receipts:[...]}），"
                         "- 为 stdin；缺省报无实物")
    ap.add_argument("--bucket", help="演练时点桶列举快照 JSON，与回执互证")
    ap.add_argument("--expected-diff", choices=sorted(DIFFS),
                    help="期望最新演练差集结论，不符即停")
    ap.add_argument("--expected-latest", help="期望最新演练包名")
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
    r = check_dryrun(receipts, bucket, a.expected_diff,
                     a.expected_latest, as_of)
    print(json.dumps(r, ensure_ascii=False))
    return 0 if r["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
