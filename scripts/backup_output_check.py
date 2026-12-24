#!/usr/bin/env python3
"""备份运行输出清单校验（图纸行:备份，只本地只读，永不联网/删除/解密）。

分工：backup_input 管「一次运行吃进去什么」，manifest 管备份包清单，
archive 管归档件，evidence 管证据索引；本件专管「一次备份运行实际
产出了什么」：每件输出的来源类别、格式、内容哈希、字节、写入时刻、
落点引用、加密与写后校验。输出对平 != 已备份 != 可恢复：
flips_true_number 恒 false，真数仍 0/4，price=null；synthetic 永不
计真，空单明报无实物。
口径：完整输出须六类来源每类至少一件；每件必须已加密
（encrypted 恒 true，未加密输出拒绝——明文落盘等于泄漏面）且写后
校验通过（checksum_verified 恒 true，没校验的输出不算产出）；
写入时刻须落在运行窗内（started_at<=written_at<=finished_at，
窗外写入拒绝）、不在未来；finished 超 7 天（可调）明报
stale_output；同一 sha256/output_id 复用拒绝；落点只认
r2:/repo:/https 引用且带凭证拒绝；声明件数/总字节/覆盖类别逐件
派生对平；output_hash 规范 JSON 复算防清单后换件；凭证形态字段
递归拒绝只报字段名不回显（输出只登记哈希，永不登记凭证值/明文）。
退出码 0 输出完整对平 / 1 无效·不完整·过期·合成·空 / 2 读不了。
入仓注意：落点须与 decision_check 同目录或同步改 import。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone

import decision_check

CST = timezone(timedelta(hours=8))
OUTPUT_VERSION = 1
OUTPUT_KIND = "backup-run-outputs"
CATEGORIES = ("brain_db", "gateway_db", "code_repo", "skill_repo",
              "config_registry", "ledger")
FORMATS = ("encrypted_archive", "object_version", "git_mirror",
           "tar_archive", "json_dump", "sqlite_export")
RUNNERS = ("deeprhys-chair", "liudi-seat", "sentinel", "scheduled-job")
MAX_OUTPUT_BYTES = 100 * 1024 ** 3
REQUIRED_KEYS = {"output_version", "kind", "run_id", "started_at",
                 "finished_at", "runner", "outputs",
                 "declared_output_count", "declared_total_bytes",
                 "declared_categories_covered", "synthetic", "output_hash"}
ITEM_KEYS = {"output_id", "category", "format", "content_sha256", "bytes",
             "written_at", "destination_ref", "encrypted",
             "checksum_verified"}
_ID_RE = re.compile(r"^backup-output-([0-9a-z][0-9a-z-]{2,63})$")
_RUN_RE = re.compile(r"^backup-run-(\d{4}-\d{2}-\d{2})-([0-9a-z]{4,32})$")
_SHA_RE = re.compile(r"^[0-9a-f]{64}$")
_REF_RE = re.compile(r"^(https://[^\s]+|repo:[0-9A-Za-z_.-]+/[0-9A-Za-z_.-]+"
                     r"|r2:[0-9a-z][0-9a-z-]{1,63}/[^\s]+)$")


def _parse_dt(text):
    return decision_check._parse_dt(text)


def _is_int(v):
    return isinstance(v, int) and not isinstance(v, bool)


def output_hash(rec):
    body = {k: v for k, v in rec.items() if k != "output_hash"} \
        if isinstance(rec, dict) else rec
    canon = json.dumps(body, ensure_ascii=False, sort_keys=True,
                       separators=(",", ":"))
    return hashlib.sha256(canon.encode("utf-8")).hexdigest()


def check(rec, as_of=None, max_age_days=7):
    """校验一次备份运行的输出清单。ok=True 只算输出对平，不翻真数。"""
    as_of = as_of or datetime.now(CST)
    base = {"ok": False, "verdict": "invalid", "issues": [],
            "derived_output_count": 0, "derived_total_bytes": 0,
            "derived_categories_covered": [],
            "missing_categories": list(CATEGORIES),
            "true_number": "0/4", "flips_true_number": False,
            "price": None, "executed": False}
    if rec is None or rec == {}:
        base["verdict"] = "no_outputs"
        base["issues"] = ["无备份输出清单实物，明报无实物不冒充已产出"]
        return base
    if not isinstance(rec, dict):
        base["issues"] = ["输出清单须为 JSON 对象"]
        return base
    errors = []
    cred = decision_check._credential_fields(rec)
    if cred:
        errors.append(f"凭证形态字段拒绝（只报字段名）: {cred}")
    keys = set(rec)
    if keys != REQUIRED_KEYS:
        errors.append(f"字段集不对平 缺={sorted(REQUIRED_KEYS - keys)} "
                      f"多={sorted(keys - REQUIRED_KEYS)}")
    if rec.get("output_version") != OUTPUT_VERSION:
        errors.append("output_version 须为 1")
    if rec.get("kind") != OUTPUT_KIND:
        errors.append(f"kind 须为 {OUTPUT_KIND}")
    if rec.get("synthetic") is not False:
        if rec.get("synthetic") is True:
            base["verdict"] = "synthetic"
            errors.append("synthetic 输出清单永不计真")
        else:
            errors.append("synthetic 须为 false")
    if rec.get("runner") not in RUNNERS:
        errors.append(f"runner 须为 {RUNNERS} 之一")
    started_at = _parse_dt(rec.get("started_at"))
    finished_at = _parse_dt(rec.get("finished_at"))
    if started_at is None:
        errors.append("started_at 须带时区 ISO 时刻")
    if finished_at is None:
        errors.append("finished_at 须带时区 ISO 时刻")
    if started_at and finished_at and finished_at < started_at:
        errors.append("finished_at 不得早于 started_at")
    if finished_at and finished_at > as_of + timedelta(minutes=5):
        errors.append("finished_at 在未来")
    rid = rec.get("run_id")
    m = _RUN_RE.match(rid) if isinstance(rid, str) else None
    if not m:
        errors.append("run_id 形如 backup-run-YYYY-MM-DD-<slug>")
    elif started_at is not None and \
            m.group(1) != started_at.astimezone(CST).strftime("%Y-%m-%d"):
        errors.append("run_id 日期须与 started_at 的 CST 日期对平")
    outputs = rec.get("outputs")
    if not isinstance(outputs, list) or not outputs:
        errors.append("outputs 须为非空数组")
        outputs = outputs if isinstance(outputs, list) else []
    seen_ids, seen_sha, covered, total_bytes = set(), set(), set(), 0
    for i, it in enumerate(outputs):
        tag = f"outputs[{i}]"
        if not isinstance(it, dict):
            errors.append(f"{tag} 须为对象")
            continue
        if set(it) != ITEM_KEYS:
            errors.append(f"{tag} 字段集不对平 缺={sorted(ITEM_KEYS - set(it))} "
                          f"多={sorted(set(it) - ITEM_KEYS)}")
        oid = it.get("output_id")
        if not (isinstance(oid, str) and _ID_RE.match(oid)):
            errors.append(f"{tag} output_id 形如 backup-output-<slug>")
        elif oid in seen_ids:
            errors.append(f"{tag} output_id 重复登记")
        else:
            seen_ids.add(oid)
        cat = it.get("category")
        if cat not in CATEGORIES:
            errors.append(f"{tag} category 须为 {CATEGORIES} 之一")
        else:
            covered.add(cat)
        if it.get("format") not in FORMATS:
            errors.append(f"{tag} format 须为 {FORMATS} 之一")
        sha = it.get("content_sha256")
        if not (isinstance(sha, str) and _SHA_RE.match(sha)):
            errors.append(f"{tag} content_sha256 须为 64 位小写十六进制")
        elif sha in seen_sha:
            errors.append(f"{tag} 同一 sha256 复用冒充多件输出")
        else:
            seen_sha.add(sha)
        b = it.get("bytes")
        if not _is_int(b) or not (1 <= b <= MAX_OUTPUT_BYTES):
            errors.append(f"{tag} bytes 须为 1..100GiB 整数（字节非字符）")
        else:
            total_bytes += b
        written = _parse_dt(it.get("written_at"))
        if written is None:
            errors.append(f"{tag} written_at 须带时区 ISO 时刻")
        else:
            if started_at and written < started_at:
                errors.append(f"{tag} written_at 早于运行开始，窗外写入拒绝")
            if finished_at and written > finished_at:
                errors.append(f"{tag} written_at 晚于运行结束，窗外写入拒绝")
            if written > as_of + timedelta(minutes=5):
                errors.append(f"{tag} written_at 在未来")
        ref = it.get("destination_ref")
        if not (isinstance(ref, str) and _REF_RE.match(ref)) or \
                (isinstance(ref, str) and ref.startswith("https://")
                 and "@" in ref[8:].split("/")[0]):
            errors.append(f"{tag} destination_ref 只认 r2:/repo:/https 引用")
        if it.get("encrypted") is not True:
            errors.append(f"{tag} 未加密输出拒绝（明文落盘等于泄漏面）")
        if it.get("checksum_verified") is not True:
            errors.append(f"{tag} 写后未校验的输出不算产出")
    base["derived_output_count"] = len(outputs)
    base["derived_total_bytes"] = total_bytes
    base["derived_categories_covered"] = sorted(covered)
    base["missing_categories"] = [c for c in CATEGORIES if c not in covered]
    if base["missing_categories"]:
        errors.append(f"输出未覆盖六类来源，缺 {base['missing_categories']}")
    if rec.get("declared_output_count") != len(outputs):
        errors.append("declared_output_count 与逐件派生不对平")
    if rec.get("declared_total_bytes") != total_bytes:
        errors.append("declared_total_bytes 与逐件派生不对平")
    if rec.get("declared_categories_covered") != sorted(covered):
        errors.append("declared_categories_covered 与逐件派生不对平")
    if rec.get("output_hash") != output_hash(rec):
        errors.append("output_hash 复算不对平，清单后可能换件")
    if errors:
        base["issues"] = errors
        if base["verdict"] == "invalid" and base["missing_categories"] \
                and len(errors) == 1:
            base["verdict"] = "incomplete_coverage"
        return base
    if finished_at and as_of - finished_at > timedelta(days=max_age_days):
        base["verdict"] = "stale_output"
        base["issues"] = [f"最新输出已超 {max_age_days} 天，明报过期不冒充新鲜"]
        return base
    base["ok"] = True
    base["verdict"] = "outputs_complete"
    return base


def main(argv=None):
    ap = argparse.ArgumentParser(description="备份运行输出清单校验（只读）")
    ap.add_argument("path", nargs="?", help="输出清单 JSON 路径，缺省明报无实物")
    ap.add_argument("--max-age-days", type=int, default=7)
    args = ap.parse_args(argv)
    if not args.path:
        print(json.dumps(check(None), ensure_ascii=False))
        return 1
    try:
        rec = json.loads(open(args.path, encoding="utf-8").read())
    except Exception as exc:
        print(json.dumps({"ok": False, "verdict": "unreadable",
                          "issues": [f"读不了: {type(exc).__name__}"],
                          "true_number": "0/4", "flips_true_number": False,
                          "price": None}, ensure_ascii=False))
        return 2
    result = check(rec, max_age_days=args.max_age_days)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
