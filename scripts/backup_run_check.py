#!/usr/bin/env python3
"""单包日备份整轮运行记录校验（图纸行:备份，只本地只读，永不联网/删除）。

分工：event_check 管单次尝试的状态迁移序列，receipt_check 管真同步
回执本身，audit_check 管一段时期审计链，age/fresh 管时效；本件专管
「一个 package_date 的整轮运行」——全部尝试拼成一轮时对不对平：
尝试号 1..n 连续不重不缺、尝试间不重叠、只有 failed 后才许重试
（completed/skipped_same_sha 是终局，其后再有尝试判错）、in_progress
只许出现在最后一试且整轮明报未完成、首试来源 scheduler、重试来源
manual_retry/catch_up（与 event_check 同口径防漂移）、每试 event_id
日期与包日对平且不重复、成功/同 sha 跳过须带真回执键而失败/进行中
回执键须为 null、声明终局/尝试数/总时长/幂等键须与逐试派生对平。
可选 --receipts 与真回执快照互证：成功试的 receipt_key 须能在回执
里按 receipt_check 的确定性键公式找到且包名对平，找不到判错不猜。
整轮完整 != 已同步 != 已解密 != 翻证（真数仍 0/4，price=null）；
synthetic 永不计真，空记录明报无实物，凭证形态字段递归拒绝只报
字段名不回显。删除/解密不属本轮，outcome 出现即判越界。
退出码 0 整轮终局完整 / 1 无效·未完成·合成·空 / 2 读不了。
"""
import argparse, json, re, sys
from datetime import datetime, timedelta, timezone

CST = timezone(timedelta(hours=8))
RUN_VERSION = 1
RUN_KIND = "backup-run"
SOURCES_FIRST = ("scheduler",)
SOURCES_RETRY = ("manual_retry", "catch_up")
OUTCOMES = ("completed", "failed", "skipped_same_sha", "in_progress")
FINAL = ("completed", "skipped_same_sha")
RECEIPT_PREFIX = "backup-sync-run-receipt/"
REQUIRED_KEYS = {"run_version", "kind", "run_id", "package_date",
                 "package_name", "synthetic", "declared_outcome",
                 "declared_attempts", "declared_duration_seconds",
                 "idempotency_key", "attempts"}
ATTEMPT_KEYS = {"attempt", "event_id", "source", "started_at",
                "ended_at", "outcome", "receipt_key"}
MAX_ATTEMPTS = 10
MAX_ATTEMPT_SECONDS = 12 * 3600
MAX_RETRY_GAP_DAYS = 7
CREDENTIAL_HINTS = ("passphrase", "password", "secret", "token",
                    "credential", "private_key", "api_key")
_RUN_ID_RE = re.compile(r"^backup-run-(\d{4}-\d{2}-\d{2})-[0-9a-z]{4,32}$")
_EVENT_ID_RE = re.compile(r"^backup-event-(\d{4}-\d{2}-\d{2})-[0-9a-z]{4,32}$")
_DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
_FORBIDDEN = ("delete", "decrypt", "purge", "wipe")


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


def _receipt_keys(receipts):
    """按 receipt_check 确定性键公式派生回执键集（不 import 防落点漂移）。"""
    if isinstance(receipts, dict):
        receipts = receipts.get("receipts", [receipts])
    keys = {}
    if not isinstance(receipts, list):
        return keys
    for r in receipts:
        if not isinstance(r, dict):
            continue
        started, name = r.get("started_at"), r.get("package_name")
        if isinstance(started, str) and isinstance(name, str):
            stamp = started.replace(":", "-").replace(".", "-")
            keys[f"{RECEIPT_PREFIX}{stamp}-{name}.json"] = name
    return keys


def check(run, receipts=None, as_of=None):
    as_of = as_of or datetime.now(CST)
    base = {"ok": False, "verdict": "invalid", "true_number": "0/4",
            "price": None, "flips_true_number": False, "issues": []}
    if run is None:
        base["verdict"] = "no_run"
        base["issues"] = ["无备份整轮运行记录实物，不冒充已运行"]
        return base
    if not isinstance(run, dict) or not run:
        base["verdict"] = "empty_not_evidence"
        base["issues"] = ["空记录明报无实物"]
        return base
    errors = []
    cred = _credential_fields(run)
    if cred:
        errors.append(f"凭证形态字段拒绝（只报字段名）: {cred}")
    extra = sorted(set(run) - REQUIRED_KEYS)
    missing = sorted(REQUIRED_KEYS - set(run))
    if extra:
        errors.append(f"多出字段: {extra}")
    if missing:
        errors.append(f"缺字段: {missing}")
    if run.get("run_version") != RUN_VERSION:
        errors.append("run_version 须为 1")
    if run.get("kind") != RUN_KIND:
        errors.append(f"kind 须为 {RUN_KIND}")
    synthetic = run.get("synthetic")
    if not isinstance(synthetic, bool):
        errors.append("synthetic 须布尔明标不默认")
    elif synthetic:
        errors.append("synthetic 合成记录永不计真")
    pkg_date = run.get("package_date")
    if not isinstance(pkg_date, str) or not _DATE_RE.match(pkg_date):
        errors.append("package_date 须为 YYYY-MM-DD")
        pkg_date = None
    else:
        try:
            datetime.strptime(pkg_date, "%Y-%m-%d")
        except ValueError:
            errors.append("package_date 日期非法")
            pkg_date = None
    if pkg_date and run.get("package_name") != f"brain-{pkg_date}.json.gpg":
        errors.append("package_name 须派生为 brain-<package_date>.json.gpg，"
                      "串包停手")
    m = _RUN_ID_RE.match(run.get("run_id") or "")
    if not m:
        errors.append("run_id 形态须 backup-run-<日期>-<后缀>")
    elif pkg_date and m.group(1) != pkg_date:
        errors.append("run_id 日期与 package_date 不对平，串日停手")
    if pkg_date and run.get("idempotency_key") != f"backup-run:{pkg_date}":
        errors.append(f"idempotency_key 须派生为 backup-run:{pkg_date}，"
                      "同一包日只许一轮，重复投递靠此键去重")
    attempts = run.get("attempts")
    if not isinstance(attempts, list) or not attempts:
        errors.append("attempts 须为非空数组，无尝试不冒充已运行")
        attempts = []
    if len(attempts) > MAX_ATTEMPTS:
        errors.append(f"attempts 超上限 {MAX_ATTEMPTS}，停手查运行")
    seen_events, rows = set(), []
    for i, a in enumerate(attempts):
        where = f"attempts[{i}]"
        if not isinstance(a, dict):
            errors.append(f"{where} 非对象")
            continue
        aextra = sorted(set(a) - ATTEMPT_KEYS)
        amissing = sorted(ATTEMPT_KEYS - set(a))
        if aextra:
            errors.append(f"{where} 多出字段: {aextra}")
        if amissing:
            errors.append(f"{where} 缺字段: {amissing}")
        num = a.get("attempt")
        if num != i + 1 or isinstance(num, bool):
            errors.append(f"{where} attempt 须为 {i + 1}，"
                          "尝试号连续不重不缺不乱序")
        outcome = a.get("outcome")
        if isinstance(outcome, str) and any(f in outcome.lower()
                                            for f in _FORBIDDEN):
            errors.append(f"{where} 删除/解密不属本轮，保留域另行批准")
            outcome = None
        elif outcome not in OUTCOMES:
            errors.append(f"{where} 未知 outcome: {outcome!r}")
            outcome = None
        source = a.get("source")
        if i == 0 and source not in SOURCES_FIRST:
            errors.append(f"{where} 首试来源须 scheduler，不得冒充重试")
        if i >= 1 and source not in SOURCES_RETRY:
            errors.append(f"{where} 重试来源须 manual_retry/catch_up")
        em = _EVENT_ID_RE.match(a.get("event_id") or "")
        if not em:
            errors.append(f"{where} event_id 形态须 "
                          "backup-event-<日期>-<后缀>")
        elif pkg_date and em.group(1) != pkg_date:
            errors.append(f"{where} event_id 日期与包日不对平，串日停手")
        if a.get("event_id") in seen_events:
            errors.append(f"{where} event_id 重复，同一尝试不得重放")
        seen_events.add(a.get("event_id"))
        started = _parse_dt(a.get("started_at"))
        ended = _parse_dt(a.get("ended_at")) \
            if a.get("ended_at") is not None else None
        if started is None:
            errors.append(f"{where} started_at 须带时区 ISO 时刻")
        if outcome == "in_progress" and a.get("ended_at") is not None:
            errors.append(f"{where} in_progress ended_at 须为 null，"
                          "未结束不得编造结束时刻")
        if outcome in FINAL + ("failed",) and ended is None:
            errors.append(f"{where} 已终局尝试 ended_at 须带时区 ISO 时刻")
        if started and pkg_date and \
                started.astimezone(CST).strftime("%Y-%m-%d") < pkg_date:
            errors.append(f"{where} started 早于 package_date，"
                          "未到期不得提前跑")
        if started and started > as_of + timedelta(minutes=5):
            errors.append(f"{where} started 超未来容差 5min")
        if started and ended:
            if ended < started:
                errors.append(f"{where} ended 早于 started，时序停手")
            if (ended - started).total_seconds() > MAX_ATTEMPT_SECONDS:
                errors.append(f"{where} 单试时长超 {MAX_ATTEMPT_SECONDS}s，"
                              "疑挂死/编造停手")
            if ended > as_of + timedelta(minutes=5):
                errors.append(f"{where} ended 超未来容差 5min")
        receipt_key = a.get("receipt_key")
        if outcome in FINAL:
            expect_tail = f"-{run.get('package_name')}.json"
            if not isinstance(receipt_key, str) \
                    or not receipt_key.startswith(RECEIPT_PREFIX) \
                    or not receipt_key.endswith(expect_tail) \
                    or "dryrun" in receipt_key:
                errors.append(f"{where} 成功/同 sha 跳过须带真回执键 "
                              f"{RECEIPT_PREFIX}…{expect_tail}，"
                              "演练键永不作证")
        elif outcome in ("failed", "in_progress") \
                and receipt_key is not None:
            errors.append(f"{where} 失败/进行中 receipt_key 须为 null，"
                          "不得拿回执冒充本试成功")
        rows.append({"outcome": outcome, "started": started,
                     "ended": ended, "receipt_key": receipt_key})
    # 尝试间关系：不重叠、只有 failed 后可重试、终局后无下试。
    for i in range(1, len(rows)):
        prev, cur = rows[i - 1], rows[i]
        if prev["outcome"] in FINAL:
            errors.append(f"attempts[{i}] 前一试已终局 "
                          f"{prev['outcome']}，其后不得再有尝试")
        elif prev["outcome"] == "in_progress":
            errors.append(f"attempts[{i}] 前一试仍 in_progress，"
                          "未结束不得开重试")
        if prev["ended"] and cur["started"]:
            if cur["started"] < prev["ended"]:
                errors.append(f"attempts[{i}] 与前一试时间重叠，"
                              "同一包不得并发两试")
            if cur["started"] - prev["ended"] > \
                    timedelta(days=MAX_RETRY_GAP_DAYS):
                errors.append(f"attempts[{i}] 距前一试超 "
                              f"{MAX_RETRY_GAP_DAYS} 天，"
                              "隔太久应另起一轮不冒充重试")
    final_outcome = rows[-1]["outcome"] if rows else None
    if run.get("declared_outcome") != final_outcome:
        errors.append(f"declared_outcome={run.get('declared_outcome')!r} "
                      f"与末试派生 {final_outcome!r} 不对平")
    if run.get("declared_attempts") != len(attempts):
        errors.append(f"declared_attempts 与实际 {len(attempts)} 不对平")
    if rows and rows[0]["started"] and rows[-1]["ended"]:
        duration = int((rows[-1]["ended"]
                        - rows[0]["started"]).total_seconds())
        declared = run.get("declared_duration_seconds")
        if not isinstance(declared, int) or isinstance(declared, bool) \
                or abs(declared - duration) > 1:
            errors.append(f"declared_duration_seconds 与派生 {duration}s "
                          "不对平（容差 1s，含重试间隔）")
    elif final_outcome == "in_progress" \
            and run.get("declared_duration_seconds") is not None:
        errors.append("整轮未完成 declared_duration_seconds 须为 null，"
                      "不得编造总时长")
    if receipts is not None:
        keys = _receipt_keys(receipts)
        for i, row in enumerate(rows):
            if row["outcome"] in FINAL:
                name = keys.get(row["receipt_key"])
                if name is None:
                    errors.append(f"attempts[{i}] receipt_key 不在真回执"
                                  "快照，整轮自证与回执实况不符")
                elif name != run.get("package_name"):
                    errors.append(f"attempts[{i}] 回执包名 {name} 与本轮"
                                  "包名不对平，串包停手")
    if errors:
        base["issues"] = errors
        if synthetic is True:
            base["verdict"] = "synthetic_not_counted"
        elif final_outcome == "in_progress" and all(
                "declared_outcome" in e or "declared_duration" in e
                for e in errors):
            base["verdict"] = "not_finished"
        return base
    if final_outcome == "in_progress":
        base["verdict"] = "run_in_progress"
        base["issues"] = ["整轮仍在进行，明报未完成不冒充已运行完"]
        base["attempts"] = len(rows)
        return base
    base["ok"] = True
    base["verdict"] = f"run_{final_outcome}"
    base["outcome"] = final_outcome
    base["attempts"] = len(rows)
    return base


def main(argv=None):
    ap = argparse.ArgumentParser(description="单包日备份整轮运行只读校验")
    ap.add_argument("run", nargs="?",
                    help="整轮运行 JSON 路径，- 为 stdin；缺省报无实物")
    ap.add_argument("--receipts", help="真回执快照 JSON，与成功试互证")
    ap.add_argument("--as-of", help="判定时刻 ISO 带时区，默认现在")
    a = ap.parse_args(argv)
    try:
        as_of = _parse_dt(a.as_of) if a.as_of else datetime.now(CST)
        if as_of is None:
            raise ValueError("--as-of 须带时区 ISO 时刻")
        receipts = None
        if a.receipts:
            raw_r = sys.stdin.read() if a.receipts == "-" else \
                open(a.receipts, encoding="utf-8").read()
            receipts = json.loads(raw_r)
        if not a.run:
            r = check(None, receipts=receipts, as_of=as_of)
            print(json.dumps(r, ensure_ascii=False))
            return 1
        raw = sys.stdin.read() if a.run == "-" else \
            open(a.run, encoding="utf-8").read()
        r = check(json.loads(raw), receipts=receipts, as_of=as_of)
    except (OSError, ValueError) as e:
        print(f"READ_ERROR {e}")
        return 2
    print(json.dumps(r, ensure_ascii=False))
    return 0 if r["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
