#!/usr/bin/env python3
"""备份运行输入清单校验（图纸行:备份，只本地只读，永不联网/删除/解密）。

分工：backup_source 管「应覆盖哪些来源」登记，manifest 管备份包清单，
snapshot 管快照本身；本件专管「某一次备份运行实际吃进去的输入」：
每件输入的来源类别、格式、内容哈希、字节、捕获时刻、只读方式与
一致性点。输入齐全对平 != 已备份 != 可恢复：flips_true_number 恒
false，真数仍 0/4，price=null；synthetic 永不计真，空单明报无实物。
口径：完整输入须六类来源每类至少一件；输入必须只读取得（read_only
恒 true，写模式拒绝——备份不得改动源）；一致性须声明
（snapshot_isolated/quiesced/append_only_log 三选一，none 拒绝，
不一致的输入拼不出可恢复点）；同一 sha256/input_id 复用拒绝；
捕获时刻不晚于运行开始、不在未来、最新捕获超 1 天（可调）明报
stale_input；声明件数/总字节/覆盖类别逐件派生对平；
input_hash 规范 JSON 复算防清单后换件；凭证形态字段递归拒绝
只报字段名不回显（输入只登记哈希，永不登记凭证值/明文）。
退出码 0 输入完整对平 / 1 无效·不完整·过期·合成·空 / 2 读不了。
入仓注意：落点须与 decision_check 同目录或同步改 import。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone

import decision_check

CST = timezone(timedelta(hours=8))
INPUT_VERSION = 1
INPUT_KIND = "backup-run-inputs"
CATEGORIES = ("brain_db", "gateway_db", "code_repo", "skill_repo",
              "config_registry", "ledger")
FORMATS = ("sqlite_export", "json_dump", "git_bundle", "tar_archive",
           "api_export", "file_copy")
CONSISTENCIES = ("snapshot_isolated", "quiesced", "append_only_log")
RUNNERS = ("deeprhys-chair", "liudi-seat", "sentinel", "scheduled-job")
MAX_INPUT_BYTES = 100 * 1024 ** 3
REQUIRED_KEYS = {"input_version", "kind", "run_id", "started_at", "runner",
                 "inputs", "declared_input_count", "declared_total_bytes",
                 "declared_categories_covered", "synthetic", "input_hash"}
ITEM_KEYS = {"input_id", "category", "format", "content_sha256", "bytes",
             "captured_at", "read_only", "consistency", "source_ref"}
_ID_RE = re.compile(r"^backup-input-([0-9a-z][0-9a-z-]{2,63})$")
_RUN_RE = re.compile(r"^backup-run-(\d{4}-\d{2}-\d{2})-([0-9a-z]{4,32})$")
_SHA_RE = re.compile(r"^[0-9a-f]{64}$")
_REF_RE = re.compile(r"^(https://[^\s]+|repo:[0-9A-Za-z_.-]+/[0-9A-Za-z_.-]+"
                     r"|db:[0-9a-z][0-9a-z-]{1,63})$")


def _parse_dt(text):
    return decision_check._parse_dt(text)


def _is_int(v):
    return isinstance(v, int) and not isinstance(v, bool)


def input_hash(rec):
    body = {k: v for k, v in rec.items() if k != "input_hash"} \
        if isinstance(rec, dict) else rec
    canon = json.dumps(body, ensure_ascii=False, sort_keys=True,
                       separators=(",", ":"))
    return hashlib.sha256(canon.encode("utf-8")).hexdigest()


def check(rec, as_of=None, max_age_days=1):
    """校验一次备份运行的输入清单。ok=True 只算输入对平，不翻真数。"""
    as_of = as_of or datetime.now(CST)
    base = {"ok": False, "verdict": "invalid", "issues": [],
            "derived_input_count": 0, "derived_total_bytes": 0,
            "derived_categories_covered": [],
            "missing_categories": list(CATEGORIES),
            "true_number": "0/4", "flips_true_number": False,
            "price": None, "executed": False}
    if rec is None or rec == {}:
        base["verdict"] = "no_inputs"
        base["issues"] = ["无备份输入清单实物，明报无实物不冒充已输入"]
        return base
    if not isinstance(rec, dict):
        base["issues"] = ["输入清单须为 JSON 对象"]
        return base
    errors = []
    cred = decision_check._credential_fields(rec)
    if cred:
        errors.append(f"凭证形态字段拒绝（只报字段名）: {cred}")
    keys = set(rec)
    if keys != REQUIRED_KEYS:
        errors.append(f"字段集不对平 缺={sorted(REQUIRED_KEYS - keys)} "
                      f"多={sorted(keys - REQUIRED_KEYS)}")
    if rec.get("input_version") != INPUT_VERSION:
        errors.append("input_version 须为 1")
    if rec.get("kind") != INPUT_KIND:
        errors.append(f"kind 须为 {INPUT_KIND}")
    if rec.get("synthetic") is not False:
        if rec.get("synthetic") is True:
            base["verdict"] = "synthetic"
            errors.append("synthetic 输入清单永不计真")
        else:
            errors.append("synthetic 须为 false")
    if rec.get("runner") not in RUNNERS:
        errors.append(f"runner 须为 {RUNNERS} 之一")
    started_at = _parse_dt(rec.get("started_at"))
    if started_at is None:
        errors.append("started_at 须带时区 ISO 时刻")
    elif started_at > as_of + timedelta(minutes=5):
        errors.append("started_at 在未来")
    rid = rec.get("run_id")
    m = _RUN_RE.match(rid) if isinstance(rid, str) else None
    if not m:
        errors.append("run_id 形如 backup-run-YYYY-MM-DD-<slug>")
    elif started_at is not None and \
            m.group(1) != started_at.astimezone(CST).strftime("%Y-%m-%d"):
        errors.append("run_id 日期须与 started_at 的 CST 日期对平")
    inputs = rec.get("inputs")
    if not isinstance(inputs, list) or not inputs:
        errors.append("inputs 须为非空数组")
        inputs = inputs if isinstance(inputs, list) else []
    seen_ids, seen_sha, covered, total_bytes, latest = set(), set(), set(), 0, None
    for i, it in enumerate(inputs):
        tag = f"inputs[{i}]"
        if not isinstance(it, dict):
            errors.append(f"{tag} 须为对象")
            continue
        if set(it) != ITEM_KEYS:
            errors.append(f"{tag} 字段集不对平 缺={sorted(ITEM_KEYS - set(it))} "
                          f"多={sorted(set(it) - ITEM_KEYS)}")
        iid = it.get("input_id")
        if not (isinstance(iid, str) and _ID_RE.match(iid)):
            errors.append(f"{tag}.input_id 形如 backup-input-<slug>")
        elif iid in seen_ids:
            errors.append(f"{tag}.input_id 重复登记: {iid}")
        else:
            seen_ids.add(iid)
        if it.get("category") not in CATEGORIES:
            errors.append(f"{tag}.category 须为 {CATEGORIES} 之一")
        else:
            covered.add(it["category"])
        if it.get("format") not in FORMATS:
            errors.append(f"{tag}.format 须为 {FORMATS} 之一")
        sha = it.get("content_sha256")
        if not (isinstance(sha, str) and _SHA_RE.match(sha)):
            errors.append(f"{tag}.content_sha256 须为 64 位小写 hex")
        elif sha in seen_sha:
            errors.append(f"{tag}.content_sha256 与他件复用，一份冒充多件拒绝")
        else:
            seen_sha.add(sha)
        b = it.get("bytes")
        if not _is_int(b) or not (1 <= b <= MAX_INPUT_BYTES):
            errors.append(f"{tag}.bytes 须为 1..100GiB 整数（字节非字符）")
        else:
            total_bytes += b
        if it.get("read_only") is not True:
            errors.append(f"{tag}.read_only 须为 true，备份不得以写模式碰源")
        if it.get("consistency") not in CONSISTENCIES:
            errors.append(f"{tag}.consistency 须声明 {CONSISTENCIES} 之一，"
                          "无一致性点的输入拼不出可恢复点")
        ref = it.get("source_ref")
        if not (isinstance(ref, str) and _REF_RE.match(ref)) or "@" in str(ref):
            errors.append(f"{tag}.source_ref 只认 https/repo:/db: 引用且不带凭证")
        cap = _parse_dt(it.get("captured_at"))
        if cap is None:
            errors.append(f"{tag}.captured_at 须带时区 ISO 时刻")
        else:
            if cap > as_of + timedelta(minutes=5):
                errors.append(f"{tag}.captured_at 在未来")
            if started_at is not None and cap > started_at:
                errors.append(f"{tag}.captured_at 晚于运行开始，未捕获先入单拒绝")
            if latest is None or cap > latest:
                latest = cap
    base["derived_input_count"] = len(inputs)
    base["derived_total_bytes"] = total_bytes
    base["derived_categories_covered"] = sorted(covered)
    base["missing_categories"] = [c for c in CATEGORIES if c not in covered]
    if rec.get("declared_input_count") != len(inputs):
        errors.append("declared_input_count 与逐件派生不对平")
    if rec.get("declared_total_bytes") != total_bytes:
        errors.append("declared_total_bytes 与逐件派生不对平")
    if rec.get("declared_categories_covered") != sorted(covered):
        errors.append("declared_categories_covered 与逐件派生不对平")
    if rec.get("input_hash") != input_hash(rec):
        errors.append("input_hash 复算不对平，清单后换件拒绝")
    if errors:
        base["issues"] = errors
        if base["verdict"] not in ("synthetic",):
            base["verdict"] = "invalid"
        return base
    if base["missing_categories"]:
        base["verdict"] = "incomplete_coverage"
        base["issues"] = [f"输入缺类 {base['missing_categories']}，"
                          "不冒充完整输入"]
        return base
    if latest is not None and as_of - latest > timedelta(days=max_age_days):
        base["verdict"] = "stale_input"
        base["issues"] = [f"最新输入捕获已超 {max_age_days} 天，明报过期不冒充新鲜"]
        return base
    base["ok"] = True
    base["verdict"] = "inputs_complete"
    return base


def main(argv=None):
    ap = argparse.ArgumentParser(description="备份运行输入清单校验（只读）")
    ap.add_argument("path", nargs="?", help="输入清单 JSON 路径，缺省明报无实物")
    ap.add_argument("--max-age-days", type=int, default=1)
    args = ap.parse_args(argv)
    if not args.path:
        print(json.dumps(check(None), ensure_ascii=False))
        return 1
    try:
        with open(args.path, encoding="utf-8") as f:
            rec = json.load(f)
    except (OSError, ValueError) as e:
        print(json.dumps({"ok": False, "verdict": "unreadable",
                          "issues": [str(e)]}, ensure_ascii=False))
        return 2
    out = check(rec, max_age_days=args.max_age_days)
    print(json.dumps(out, ensure_ascii=False))
    return 0 if out["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
