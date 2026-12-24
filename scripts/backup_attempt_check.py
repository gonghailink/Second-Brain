#!/usr/bin/env python3
"""单次备份尝试回执校验（图纸行:备份，只本地只读，永不联网/删除）。

分工：event_check 管单次尝试的状态迁移序列，run_check 管一个包日
整轮全部尝试拼合，receipt_check 管真同步回执本身；本件专管「单次
尝试回执本身」——尝试号/来源/retry_of 链、到达阶段与 outcome 是否
自洽（completed 须到 sync_readback、skipped_same_sha 须止于
packaged）、包证据 bytes/sha256 与阶段对平（未打包不得编造、已打包
不得缺）、remote_key/receipt_key 只在该有的阶段出现、失败须带
error_code 且 retryable 与错误类对平、失败可重试时 next_retry_at
须满足退避下限（5/15/60/360 分钟阶梯）且不超 7 天、终局/不可重试/
达上限不得再排重试、声明时长/幂等键与派生对平。可选 --previous
与上一试互证：号递增一、retry_of 指向上试、同轮同包、上试须失败
可重试、本试不早于其 next_retry_at、两试包 sha 不得漂移。可选
--receipt 与真同步回执互证：包名/bytes/sha/remote_key/outcome
映射与确定性回执键逐字对平。尝试回执有效 != 已同步 != 已解密 !=
翻证（真数仍 0/4，price=null）；synthetic 永不计真，空回执明报
无实物，明文在场/源未保留判错，凭证形态字段递归拒绝只报字段名
不回显。删除/解密不属本尝试，outcome 出现即判越界。
退出码 0 尝试终局回执有效 / 1 无效·进行中·合成·空 / 2 读不了。
"""
import argparse, json, re, sys
from datetime import datetime, timedelta, timezone

CST = timezone(timedelta(hours=8))
ATTEMPT_VERSION = 1
ATTEMPT_KIND = "backup-attempt"
SOURCES_FIRST = ("scheduler",)
SOURCES_RETRY = ("manual_retry", "catch_up")
OUTCOMES = ("completed", "failed", "skipped_same_sha", "in_progress")
FINAL = ("completed", "skipped_same_sha")
PHASES = ("started", "packaged", "manifest_written",
          "sync_started", "sync_readback")
ERROR_CODES = ("unavailable", "timeout", "mismatch", "error")
RETRYABLE_ERRORS = ("unavailable", "timeout")
COLD_PREFIX = "NexusPrime/brain-cold/"
RECEIPT_PREFIX = "backup-sync-run-receipt/"
RECEIPT_OUTCOME = {"completed": "synced_readback_ok",
                   "skipped_same_sha": "skipped_same_sha"}
REQUIRED_KEYS = {"attempt_version", "kind", "attempt_id", "run_id",
                 "package_date", "package_name", "attempt", "source",
                 "retry_of", "synthetic", "started_at", "ended_at",
                 "outcome", "phase_reached", "bytes", "sha256",
                 "remote_key", "receipt_key", "error_code",
                 "retryable", "next_retry_at",
                 "declared_duration_seconds", "idempotency_key",
                 "plaintext_present", "source_retained"}
MAX_ATTEMPTS = 10
MAX_ATTEMPT_SECONDS = 12 * 3600
MAX_RETRY_GAP_DAYS = 7
BACKOFF_MINUTES = {1: 5, 2: 15, 3: 60}
BACKOFF_CAP_MINUTES = 360
CREDENTIAL_HINTS = ("passphrase", "password", "secret", "token",
                    "credential", "private_key", "api_key")
_ATTEMPT_ID_RE = re.compile(
    r"^backup-attempt-(\d{4}-\d{2}-\d{2})-[0-9a-z]{4,32}$")
_RUN_ID_RE = re.compile(r"^backup-run-(\d{4}-\d{2}-\d{2})-[0-9a-z]{4,32}$")
_DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
_SHA_RE = re.compile(r"^[0-9a-f]{64}$")
_FORBIDDEN = ("delete", "decrypt", "purge", "wipe")


def backoff_minutes(attempt):
    """第 attempt 试失败后重试退避下限（分钟）。"""
    return BACKOFF_MINUTES.get(attempt, BACKOFF_CAP_MINUTES)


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


def check(att, previous=None, receipt=None, as_of=None):
    as_of = as_of or datetime.now(CST)
    base = {"ok": False, "verdict": "invalid", "true_number": "0/4",
            "price": None, "flips_true_number": False, "issues": []}
    if att is None:
        base["verdict"] = "no_attempt"
        base["issues"] = ["无单次备份尝试回执实物，不冒充已尝试"]
        return base
    if not isinstance(att, dict) or not att:
        base["verdict"] = "empty_not_evidence"
        base["issues"] = ["空回执明报无实物"]
        return base
    errors = []
    cred = _credential_fields(att)
    if cred:
        errors.append(f"凭证形态字段拒绝（只报字段名）: {cred}")
    extra = sorted(set(att) - REQUIRED_KEYS)
    missing = sorted(REQUIRED_KEYS - set(att))
    if extra:
        errors.append(f"多出字段: {extra}")
    if missing:
        errors.append(f"缺字段: {missing}")
    if att.get("attempt_version") != ATTEMPT_VERSION:
        errors.append("attempt_version 须为 1")
    if att.get("kind") != ATTEMPT_KIND:
        errors.append(f"kind 须为 {ATTEMPT_KIND}")
    synthetic = att.get("synthetic")
    if not isinstance(synthetic, bool):
        errors.append("synthetic 须布尔明标不默认")
    elif synthetic:
        errors.append("synthetic 合成回执永不计真")
    if att.get("plaintext_present") is not False:
        errors.append("plaintext_present 须逐字 false，明文在场停手")
    if att.get("source_retained") is not True:
        errors.append("source_retained 须逐字 true，尝试永不连带删源")
    pkg_date = att.get("package_date")
    if not isinstance(pkg_date, str) or not _DATE_RE.match(pkg_date):
        errors.append("package_date 须为 YYYY-MM-DD")
        pkg_date = None
    else:
        try:
            datetime.strptime(pkg_date, "%Y-%m-%d")
        except ValueError:
            errors.append("package_date 日期非法")
            pkg_date = None
    if pkg_date and att.get("package_name") != f"brain-{pkg_date}.json.gpg":
        errors.append("package_name 须派生为 brain-<package_date>.json.gpg，"
                      "串包停手")
    m = _ATTEMPT_ID_RE.match(att.get("attempt_id") or "")
    if not m:
        errors.append("attempt_id 形态须 backup-attempt-<日期>-<后缀>")
    elif pkg_date and m.group(1) != pkg_date:
        errors.append("attempt_id 日期与 package_date 不对平，串日停手")
    rm = _RUN_ID_RE.match(att.get("run_id") or "")
    if not rm:
        errors.append("run_id 形态须 backup-run-<日期>-<后缀>")
    elif pkg_date and rm.group(1) != pkg_date:
        errors.append("run_id 日期与 package_date 不对平，串日停手")
    num = att.get("attempt")
    if not isinstance(num, int) or isinstance(num, bool) \
            or not 1 <= num <= MAX_ATTEMPTS:
        errors.append(f"attempt 须为 1..{MAX_ATTEMPTS} 整数，"
                      "超上限停手查运行")
        num = None
    source = att.get("source")
    retry_of = att.get("retry_of")
    if num == 1:
        if source not in SOURCES_FIRST:
            errors.append("首试来源须 scheduler，不得冒充重试")
        if retry_of is not None:
            errors.append("首试 retry_of 须为 null")
    elif num is not None:
        if source not in SOURCES_RETRY:
            errors.append("重试来源须 manual_retry/catch_up")
        pm = _ATTEMPT_ID_RE.match(retry_of or "")
        if not pm:
            errors.append("重试 retry_of 须指向上试 attempt_id")
        elif pkg_date and pm.group(1) != pkg_date:
            errors.append("retry_of 日期与 package_date 不对平，串日停手")
        elif retry_of == att.get("attempt_id"):
            errors.append("retry_of 不得指向自己")
    if num is not None and pkg_date and att.get("idempotency_key") != \
            f"backup-attempt:{pkg_date}:{num}":
        errors.append(f"idempotency_key 须派生为 "
                      f"backup-attempt:{pkg_date}:{num}，"
                      "同一试重复投递靠此键去重")
    outcome = att.get("outcome")
    if isinstance(outcome, str) and any(f in outcome.lower()
                                        for f in _FORBIDDEN):
        errors.append("删除/解密不属本尝试，保留域另行批准")
        outcome = None
    elif outcome not in OUTCOMES:
        errors.append(f"未知 outcome: {outcome!r}")
        outcome = None
    phase = att.get("phase_reached")
    if phase not in PHASES:
        errors.append(f"phase_reached 须为 {PHASES} 之一")
        phase = None
    if outcome == "completed" and phase is not None \
            and phase != "sync_readback":
        errors.append("completed 须到达 sync_readback，"
                      "未回读不得冒充完成")
    if outcome == "skipped_same_sha" and phase is not None \
            and phase != "packaged":
        errors.append("skipped_same_sha 须止于 packaged，"
                      "同 sha 跳过不进同步阶段")
    # 包证据与阶段对平：started 未打包须空，packaged 起须齐。
    size, sha = att.get("bytes"), att.get("sha256")
    if phase == "started":
        if size is not None or sha is not None:
            errors.append("phase=started 未打包，bytes/sha256 须为 null，"
                          "不得编造包证据")
    elif phase is not None:
        if not isinstance(size, int) or isinstance(size, bool) or size <= 0:
            errors.append("已打包 bytes 须为正整数")
        if not isinstance(sha, str) or not _SHA_RE.match(sha):
            errors.append("已打包 sha256 须 64 位小写十六进制")
    remote_key = att.get("remote_key")
    expect_remote = COLD_PREFIX + str(att.get("package_name"))
    needs_remote = outcome in FINAL or phase in ("sync_started",
                                                 "sync_readback")
    if needs_remote:
        if remote_key != expect_remote:
            errors.append(f"remote_key 须为 {expect_remote}，串包停手")
    elif phase is not None and remote_key is not None:
        errors.append("未进同步阶段 remote_key 须为 null，"
                      "不得冒充已触远端")
    receipt_key = att.get("receipt_key")
    if outcome in FINAL:
        expect_tail = f"-{att.get('package_name')}.json"
        if not isinstance(receipt_key, str) \
                or not receipt_key.startswith(RECEIPT_PREFIX) \
                or not receipt_key.endswith(expect_tail) \
                or "dryrun" in receipt_key:
            errors.append(f"终局成功/跳过须带真回执键 "
                          f"{RECEIPT_PREFIX}…{expect_tail}，演练键永不作证")
    elif outcome in ("failed", "in_progress") and receipt_key is not None:
        errors.append("失败/进行中 receipt_key 须为 null，"
                      "不得拿回执冒充本试成功")
    error_code = att.get("error_code")
    retryable = att.get("retryable")
    if not isinstance(retryable, bool):
        errors.append("retryable 须布尔明标不默认")
        retryable = None
    if outcome == "failed":
        if error_code not in ERROR_CODES:
            errors.append(f"failed error_code 须为 {ERROR_CODES} 之一")
        elif retryable is not None and \
                retryable != (error_code in RETRYABLE_ERRORS):
            errors.append("retryable 须与 error_code 对平："
                          "unavailable/timeout 可重试，"
                          "mismatch/error 不自动重试")
    elif outcome is not None:
        if error_code is not None:
            errors.append("非 failed error_code 须为 null")
        if retryable:
            errors.append("非 failed retryable 须为 false")
    started = _parse_dt(att.get("started_at"))
    ended = _parse_dt(att.get("ended_at")) \
        if att.get("ended_at") is not None else None
    if started is None:
        errors.append("started_at 须带时区 ISO 时刻")
    if outcome == "in_progress" and att.get("ended_at") is not None:
        errors.append("in_progress ended_at 须为 null，"
                      "未结束不得编造结束时刻")
    if outcome in FINAL + ("failed",) and ended is None:
        errors.append("已终局尝试 ended_at 须带时区 ISO 时刻")
    if started and pkg_date and \
            started.astimezone(CST).strftime("%Y-%m-%d") < pkg_date:
        errors.append("started 早于 package_date，未到期不得提前跑")
    if started and started > as_of + timedelta(minutes=5):
        errors.append("started 超未来容差 5min")
    if started and ended:
        if ended < started:
            errors.append("ended 早于 started，时序停手")
        if (ended - started).total_seconds() > MAX_ATTEMPT_SECONDS:
            errors.append(f"单试时长超 {MAX_ATTEMPT_SECONDS}s，"
                          "疑挂死/编造停手")
        if ended > as_of + timedelta(minutes=5):
            errors.append("ended 超未来容差 5min")
        duration = int((ended - started).total_seconds())
        declared = att.get("declared_duration_seconds")
        if not isinstance(declared, int) or isinstance(declared, bool) \
                or abs(declared - duration) > 1:
            errors.append(f"declared_duration_seconds 与派生 {duration}s "
                          "不对平（容差 1s）")
    elif outcome == "in_progress" and \
            att.get("declared_duration_seconds") is not None:
        errors.append("进行中 declared_duration_seconds 须为 null，"
                      "不得编造时长")
    # 重试排期：失败可重试且未达上限才许有，且守退避阶梯。
    next_retry = _parse_dt(att.get("next_retry_at")) \
        if att.get("next_retry_at") is not None else None
    may_retry = outcome == "failed" and retryable is True \
        and num is not None and num < MAX_ATTEMPTS
    if may_retry:
        if next_retry is None:
            errors.append("失败可重试 next_retry_at 须带时区 ISO 时刻，"
                          "不排期不得冒充会重试")
        elif ended:
            floor = ended + timedelta(minutes=backoff_minutes(num))
            if next_retry < floor:
                errors.append(f"next_retry_at 早于退避下限 "
                              f"{backoff_minutes(num)}min，"
                              "连打远端停手")
            if next_retry - ended > timedelta(days=MAX_RETRY_GAP_DAYS):
                errors.append(f"next_retry_at 距本试超 "
                              f"{MAX_RETRY_GAP_DAYS} 天，"
                              "隔太久应另起一轮不冒充重试")
    elif att.get("next_retry_at") is not None:
        errors.append("终局/不可重试/达上限/进行中 next_retry_at 须为 "
                      "null，不得再排重试")
    if previous is not None:
        if not isinstance(previous, dict):
            errors.append("--previous 上试回执须为对象")
        else:
            if num is not None and previous.get("attempt") != num - 1:
                errors.append("上试 attempt 须为本试减一，跳号停手")
            if retry_of != previous.get("attempt_id"):
                errors.append("retry_of 与上试 attempt_id 不对平")
            if previous.get("run_id") != att.get("run_id") or \
                    previous.get("package_name") != att.get("package_name"):
                errors.append("上试 run_id/package_name 与本试不对平，"
                              "串轮/串包停手")
            if previous.get("outcome") != "failed" or \
                    previous.get("retryable") is not True:
                errors.append("上试须 failed 且 retryable，"
                              "终局/不可重试后不得开本试")
            prev_ended = _parse_dt(previous.get("ended_at"))
            prev_next = _parse_dt(previous.get("next_retry_at"))
            if started and prev_ended and started < prev_ended:
                errors.append("本试与上试时间重叠，同一包不得并发两试")
            if started and prev_next and started < prev_next:
                errors.append("本试早于上试 next_retry_at，退避未满停手")
            if previous.get("sha256") and sha and \
                    previous.get("sha256") != sha:
                errors.append("两试包 sha256 漂移，同包重试不得换包")
    if receipt is not None:
        if outcome not in FINAL:
            errors.append("--receipt 互证只许终局成功/跳过尝试")
        elif not isinstance(receipt, dict):
            errors.append("--receipt 真回执须为对象")
        else:
            if receipt.get("package_name") != att.get("package_name"):
                errors.append("回执 package_name 与本试不对平，串包停手")
            if receipt.get("bytes") != size or \
                    receipt.get("sha256") != sha:
                errors.append("回执 bytes/sha256 与本试包证据不对平")
            if receipt.get("remote_key") != remote_key:
                errors.append("回执 remote_key 与本试不对平")
            if receipt.get("outcome") != RECEIPT_OUTCOME.get(outcome):
                errors.append("回执 outcome 与本试 outcome 映射不对平")
            r_started = receipt.get("started_at")
            if isinstance(r_started, str):
                stamp = r_started.replace(":", "-").replace(".", "-")
                expect_key = (f"{RECEIPT_PREFIX}{stamp}-"
                              f"{att.get('package_name')}.json")
                if receipt_key != expect_key:
                    errors.append("receipt_key 与回执确定性键公式不对平")
            else:
                errors.append("回执 started_at 缺失，键无法复算不猜")
    if errors:
        base["issues"] = errors
        if synthetic is True:
            base["verdict"] = "synthetic_not_counted"
        return base
    if outcome == "in_progress":
        base["verdict"] = "attempt_in_progress"
        base["issues"] = ["本试仍在进行，明报未完成不冒充已尝试完"]
        base["attempt"] = num
        return base
    base["ok"] = True
    base["verdict"] = f"attempt_{outcome}"
    base["outcome"] = outcome
    base["attempt"] = num
    base["retryable"] = bool(may_retry)
    return base


def main(argv=None):
    ap = argparse.ArgumentParser(description="单次备份尝试回执只读校验")
    ap.add_argument("attempt", nargs="?",
                    help="尝试回执 JSON 路径，- 为 stdin；缺省报无实物")
    ap.add_argument("--previous", help="上一试回执 JSON，与本试互证")
    ap.add_argument("--receipt", help="真同步回执 JSON，与终局试互证")
    ap.add_argument("--as-of", help="判定时刻 ISO 带时区，默认现在")
    a = ap.parse_args(argv)

    def load(path):
        raw = sys.stdin.read() if path == "-" else \
            open(path, encoding="utf-8").read()
        return json.loads(raw)

    try:
        as_of = _parse_dt(a.as_of) if a.as_of else datetime.now(CST)
        if as_of is None:
            raise ValueError("--as-of 须带时区 ISO 时刻")
        previous = load(a.previous) if a.previous else None
        receipt = load(a.receipt) if a.receipt else None
        if not a.attempt:
            r = check(None, previous=previous, receipt=receipt,
                      as_of=as_of)
            print(json.dumps(r, ensure_ascii=False))
            return 1
        r = check(load(a.attempt), previous=previous, receipt=receipt,
                  as_of=as_of)
    except (OSError, ValueError) as e:
        print(f"READ_ERROR {e}")
        return 2
    print(json.dumps(r, ensure_ascii=False))
    return 0 if r["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
