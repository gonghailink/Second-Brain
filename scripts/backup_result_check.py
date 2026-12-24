#!/usr/bin/env python3
"""备份运行最终结果校验（图纸行:备份，只本地只读，永不联网/删除/解密）。

分工：backup_input 管「一次运行吃进去什么」，backup_output 管「实际
产出了什么」，run_check 管尝试序列，receipt 管同步回执，backup_claim
管四证宣称句；本件专管「一次备份运行的最终结论本身」：总状态
success/partial/failed 必须与六类来源逐类结果、退出码、下一步动作
逐件派生对平，不许部分失败报全成、不许跳过冒充成功、不许全败报
部分。结果对平 != 已备份 != 可恢复：flips_true_number 恒 false，
真数仍 0/4，price=null；synthetic 永不计真，空单明报无实物。
口径：六类来源恰各一条结果；ok 须带 sha256+正字节且无 reason，
failed 须带失败 reason_code 且字节 0、无 sha，skipped 须带跳过
reason_code（no_change/not_due）且字节 0、无 sha——跳过不是成功，
含 skipped 永不判 success；success=六类全 ok+退出码 0+下一步 none，
partial=至少一 ok 且至少一非 ok+退出码非 0+下一步 retry_failed/
manual_review，failed=零 ok+退出码非 0+下一步 retry_all/
manual_review/escalate；同一 sha256 复用拒绝；声明 ok/failed/skipped
计数、总字节、时长与逐件派生对平；finished 超 7 天（可调）明报
stale_result；result_hash 规范 JSON 复算防结论后改口；凭证形态
字段递归拒绝只报字段名不回显（结果只登记哈希，永不登记凭证值/
错误原文）。可选 --outputs 与 backup_output 输出清单互证：ok 类的
sha/字节须与输出清单同类对平，failed/skipped 类不得出现在输出
清单里冒充产出。退出码 0 结果对平 / 1 无效·过期·合成·空 / 2 读不了。
入仓注意：落点须与 decision_check 同目录或同步改 import。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone

import decision_check

CST = timezone(timedelta(hours=8))
RESULT_VERSION = 1
RESULT_KIND = "backup-run-result"
CATEGORIES = ("brain_db", "gateway_db", "code_repo", "skill_repo",
              "config_registry", "ledger")
STATUSES = ("success", "partial", "failed")
OUTCOMES = ("ok", "failed", "skipped")
FAIL_REASONS = ("source_unavailable", "permission_denied", "quota_exceeded",
                "network_error", "checksum_mismatch", "encryption_failed",
                "timeout", "unknown")
SKIP_REASONS = ("no_change", "not_due")
NEXT_ACTIONS = ("none", "retry_failed", "retry_all", "manual_review",
                "escalate")
NEXT_BY_STATUS = {"success": ("none",),
                  "partial": ("retry_failed", "manual_review"),
                  "failed": ("retry_all", "manual_review", "escalate")}
RUNNERS = ("deeprhys-chair", "liudi-seat", "sentinel", "scheduled-job")
MAX_RESULT_BYTES = 100 * 1024 ** 3
REQUIRED_KEYS = {"result_version", "kind", "run_id", "started_at",
                 "finished_at", "runner", "status", "exit_code",
                 "categories", "declared_ok_count", "declared_failed_count",
                 "declared_skipped_count", "declared_total_bytes",
                 "declared_duration_seconds", "next_action", "synthetic",
                 "result_hash"}
ITEM_KEYS = {"category", "outcome", "bytes", "content_sha256", "reason_code"}
_RUN_RE = re.compile(r"^backup-run-(\d{4}-\d{2}-\d{2})-([0-9a-z]{4,32})$")
_SHA_RE = re.compile(r"^[0-9a-f]{64}$")


def _parse_dt(text):
    return decision_check._parse_dt(text)


def _is_int(v):
    return isinstance(v, int) and not isinstance(v, bool)


def result_hash(rec):
    body = {k: v for k, v in rec.items() if k != "result_hash"} \
        if isinstance(rec, dict) else rec
    canon = json.dumps(body, ensure_ascii=False, sort_keys=True,
                       separators=(",", ":"))
    return hashlib.sha256(canon.encode("utf-8")).hexdigest()


def _derive_status(ok, total):
    if total and ok == total:
        return "success"
    if ok:
        return "partial"
    return "failed"


def check(rec, as_of=None, max_age_days=7, outputs=None):
    """校验一次备份运行的最终结果。ok=True 只算结论对平，不翻真数。"""
    as_of = as_of or datetime.now(CST)
    base = {"ok": False, "verdict": "invalid", "issues": [],
            "derived_status": None, "derived_ok_count": 0,
            "derived_failed_count": 0, "derived_skipped_count": 0,
            "derived_total_bytes": 0, "failed_categories": [],
            "skipped_categories": [], "true_number": "0/4",
            "flips_true_number": False, "price": None, "executed": False,
            "restorable": False}
    if rec is None or rec == {}:
        base["verdict"] = "no_result"
        base["issues"] = ["无备份运行结果实物，明报无实物不冒充已完成"]
        return base
    if not isinstance(rec, dict):
        base["issues"] = ["运行结果须为 JSON 对象"]
        return base
    errors = []
    cred = decision_check._credential_fields(rec)
    if cred:
        errors.append(f"凭证形态字段拒绝（只报字段名）: {cred}")
    keys = set(rec)
    if keys != REQUIRED_KEYS:
        errors.append(f"字段集不对平 缺={sorted(REQUIRED_KEYS - keys)} "
                      f"多={sorted(keys - REQUIRED_KEYS)}")
    if rec.get("result_version") != RESULT_VERSION:
        errors.append("result_version 须为 1")
    if rec.get("kind") != RESULT_KIND:
        errors.append(f"kind 须为 {RESULT_KIND}")
    if rec.get("synthetic") is not False:
        if rec.get("synthetic") is True:
            base["verdict"] = "synthetic"
            errors.append("synthetic 运行结果永不计真")
        else:
            errors.append("synthetic 须为 false")
    if rec.get("runner") not in RUNNERS:
        errors.append(f"runner 须为 {RUNNERS} 之一")
    status = rec.get("status")
    if status not in STATUSES:
        errors.append(f"status 须为 {STATUSES} 之一")
    exit_code = rec.get("exit_code")
    if not _is_int(exit_code) or not (0 <= exit_code <= 255):
        errors.append("exit_code 须为 0..255 整数")
    next_action = rec.get("next_action")
    if next_action not in NEXT_ACTIONS:
        errors.append(f"next_action 须为 {NEXT_ACTIONS} 之一")
    started_at = _parse_dt(rec.get("started_at"))
    finished_at = _parse_dt(rec.get("finished_at"))
    if started_at is None:
        errors.append("started_at 须带时区 ISO 时刻")
    if finished_at is None:
        errors.append("finished_at 须带时区 ISO 时刻")
    duration = None
    if started_at and finished_at:
        if finished_at < started_at:
            errors.append("finished_at 不得早于 started_at")
        else:
            duration = int((finished_at - started_at).total_seconds())
    if finished_at and finished_at > as_of + timedelta(minutes=5):
        errors.append("finished_at 在未来")
    rid = rec.get("run_id")
    m = _RUN_RE.match(rid) if isinstance(rid, str) else None
    if not m:
        errors.append("run_id 形如 backup-run-YYYY-MM-DD-<slug>")
    elif started_at is not None and \
            m.group(1) != started_at.astimezone(CST).strftime("%Y-%m-%d"):
        errors.append("run_id 日期须与 started_at 的 CST 日期对平")
    cats = rec.get("categories")
    if not isinstance(cats, list) or not cats:
        errors.append("categories 须为非空数组")
        cats = cats if isinstance(cats, list) else []
    seen_cats, seen_sha = set(), set()
    counts = {"ok": 0, "failed": 0, "skipped": 0}
    total_bytes = 0
    by_cat = {}
    for i, it in enumerate(cats):
        tag = f"categories[{i}]"
        if not isinstance(it, dict):
            errors.append(f"{tag} 须为对象")
            continue
        if set(it) != ITEM_KEYS:
            errors.append(f"{tag} 字段集不对平 缺={sorted(ITEM_KEYS - set(it))} "
                          f"多={sorted(set(it) - ITEM_KEYS)}")
        cat = it.get("category")
        if cat not in CATEGORIES:
            errors.append(f"{tag} category 须为 {CATEGORIES} 之一")
        elif cat in seen_cats:
            errors.append(f"{tag} category 重复登记，一类只许一条结果")
        else:
            seen_cats.add(cat)
            by_cat[cat] = it
        outcome = it.get("outcome")
        if outcome not in OUTCOMES:
            errors.append(f"{tag} outcome 须为 {OUTCOMES} 之一")
            continue
        counts[outcome] += 1
        b, sha, reason = it.get("bytes"), it.get("content_sha256"), \
            it.get("reason_code")
        if outcome == "ok":
            if not _is_int(b) or not (1 <= b <= MAX_RESULT_BYTES):
                errors.append(f"{tag} ok 字节须为 1..100GiB 整数（字节非字符）")
            else:
                total_bytes += b
            if not (isinstance(sha, str) and _SHA_RE.match(sha)):
                errors.append(f"{tag} ok 须带 64 位小写十六进制 content_sha256")
            elif sha in seen_sha:
                errors.append(f"{tag} 同一 sha256 复用冒充多类成功")
            else:
                seen_sha.add(sha)
            if reason is not None:
                errors.append(f"{tag} ok 不得带 reason_code")
        else:
            if b != 0:
                errors.append(f"{tag} {outcome} 字节须为 0，不得冒充产出")
            if sha is not None:
                errors.append(f"{tag} {outcome} 不得带 content_sha256 冒充成功")
            allowed = FAIL_REASONS if outcome == "failed" else SKIP_REASONS
            if reason not in allowed:
                errors.append(f"{tag} {outcome} reason_code 须为 {allowed} 之一")
    missing = [c for c in CATEGORIES if c not in seen_cats]
    if missing:
        errors.append(f"结果未覆盖六类来源，缺 {missing}（缺类不得报结论）")
    derived = _derive_status(counts["ok"], len(seen_cats)) \
        if not missing else None
    base["derived_status"] = derived
    base["derived_ok_count"] = counts["ok"]
    base["derived_failed_count"] = counts["failed"]
    base["derived_skipped_count"] = counts["skipped"]
    base["derived_total_bytes"] = total_bytes
    base["failed_categories"] = sorted(
        c for c, it in by_cat.items() if it.get("outcome") == "failed")
    base["skipped_categories"] = sorted(
        c for c, it in by_cat.items() if it.get("outcome") == "skipped")
    if derived is not None and status in STATUSES and status != derived:
        errors.append(f"status 宣称 {status} 与逐类派生 {derived} 不对平"
                      "（部分失败/跳过不得报全成，全败不得报部分）")
    if derived == "success" and _is_int(exit_code) and exit_code != 0:
        errors.append("success 退出码须为 0")
    if derived in ("partial", "failed") and exit_code == 0:
        errors.append(f"{derived} 退出码不得为 0，不得冒充全成")
    if derived in NEXT_BY_STATUS and next_action in NEXT_ACTIONS and \
            next_action not in NEXT_BY_STATUS[derived]:
        errors.append(f"{derived} 的 next_action 须为 "
                      f"{NEXT_BY_STATUS[derived]} 之一")
    if rec.get("declared_ok_count") != counts["ok"]:
        errors.append("declared_ok_count 与逐类派生不对平")
    if rec.get("declared_failed_count") != counts["failed"]:
        errors.append("declared_failed_count 与逐类派生不对平")
    if rec.get("declared_skipped_count") != counts["skipped"]:
        errors.append("declared_skipped_count 与逐类派生不对平")
    if rec.get("declared_total_bytes") != total_bytes:
        errors.append("declared_total_bytes 与逐类派生不对平")
    if duration is not None and \
            rec.get("declared_duration_seconds") != duration:
        errors.append("declared_duration_seconds 与起止时刻派生不对平")
    if rec.get("result_hash") != result_hash(rec):
        errors.append("result_hash 复算不对平，结论后可能改口")
    if outputs is not None:
        errors.extend(_outputs_errors(by_cat, outputs))
    if errors:
        base["issues"] = errors
        return base
    if finished_at and as_of - finished_at > timedelta(days=max_age_days):
        base["verdict"] = "stale_result"
        base["issues"] = [f"最新运行结果已超 {max_age_days} 天，明报过期"
                          "不冒充新鲜（失败结果过期同样不算已处理）"]
        return base
    base["ok"] = True
    base["verdict"] = f"result_{derived}"
    return base


def _outputs_errors(by_cat, outputs):
    """与 backup_output 输出清单互证：ok 对平，非 ok 不得冒充产出。"""
    if not isinstance(outputs, list):
        return ["outputs 互证清单须为数组"]
    out_by_cat = {}
    for it in outputs:
        if isinstance(it, dict) and it.get("category") in CATEGORIES:
            out_by_cat.setdefault(it["category"], []).append(it)
    errors = []
    for cat, it in by_cat.items():
        outs = out_by_cat.get(cat, [])
        if it.get("outcome") == "ok":
            if len(outs) != 1:
                errors.append(f"{cat} 宣称 ok 但输出清单同类 {len(outs)} 件，"
                              "须恰一件对平")
            elif outs[0].get("content_sha256") != it.get("content_sha256") \
                    or outs[0].get("bytes") != it.get("bytes"):
                errors.append(f"{cat} 结果 sha/字节与输出清单漂移")
        elif outs:
            errors.append(f"{cat} 宣称 {it.get('outcome')} 却在输出清单"
                          "出现，冒充产出拒绝")
    return errors


def main(argv=None):
    ap = argparse.ArgumentParser(description="备份运行最终结果校验（只读）")
    ap.add_argument("path", nargs="?", help="运行结果 JSON 路径，缺省明报无实物")
    ap.add_argument("--max-age-days", type=int, default=7)
    ap.add_argument("--outputs", help="backup_output 输出清单 JSON，互证 ok 类")
    args = ap.parse_args(argv)
    if not args.path:
        print(json.dumps(check(None), ensure_ascii=False))
        return 1
    try:
        rec = json.loads(open(args.path, encoding="utf-8").read())
        outputs = None
        if args.outputs:
            doc = json.loads(open(args.outputs, encoding="utf-8").read())
            outputs = doc.get("outputs") if isinstance(doc, dict) else doc
    except Exception as exc:
        print(json.dumps({"ok": False, "verdict": "unreadable",
                          "issues": [f"读不了: {type(exc).__name__}"],
                          "true_number": "0/4", "flips_true_number": False,
                          "price": None}, ensure_ascii=False))
        return 2
    result = check(rec, max_age_days=args.max_age_days, outputs=outputs)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
