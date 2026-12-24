#!/usr/bin/env python3
"""备份失败后重试决策记录校验（图纸行:备份，只本地只读，永不联网/删除）。

分工：attempt_check 管单次尝试回执（含 next_retry_at 退避下限），
run_check 管整轮尝试拼合，event_check 管状态迁移；本件专管「一试
失败之后那一次决策本身」——排重试 / 放弃 / 升级三选一是否合法：
只有可重试错误（unavailable/timeout，口径复用 attempt_check）且未
达尝试上限才许排重试，退避阶梯复用 attempt_check.backoff_minutes
防漂移，排期不得早于退避下限、不得晚于失败后 7 天截止，抖动
须声明且与排期差逐秒对平；mismatch 是数据完整性问题，恒升级
掌舵人、不许悄悄放弃或盲目重试；可重试却提前放弃须主席亲决；
升级须指明升级给谁。可选 --attempt 与失败试回执互证：号/错误/
可重试/结束时刻/包名逐字对平，失败试本身须经 attempt_check 验
为有效失败。决策有效 != 已重试 != 已同步 != 翻证（真数仍 0/4，
price=null）；synthetic 永不计真，空记录明报无实物，凭证形态
字段递归拒绝只报字段名不回显。删除/解密不属本决策，出现即越界。
退出码 0 决策有效 / 1 无效·合成·空 / 2 读不了。
入仓注意：本件 import 同目录 attempt_check，落点须同目录或改 import。
"""
import argparse, json, re, sys
from datetime import datetime, timedelta, timezone

import attempt_check

CST = timezone(timedelta(hours=8))
RETRY_VERSION = 1
RETRY_KIND = "backup-retry-decision"
DECISIONS = ("schedule_retry", "give_up", "escalate")
DECIDERS = ("deeprhys-chair", "liudi-seat", "sentinel")
ESCALATE_TO = ("user-helmsman", "deeprhys-chair")
ERROR_CODES = attempt_check.ERROR_CODES
RETRYABLE_ERRORS = attempt_check.RETRYABLE_ERRORS
MAX_ATTEMPTS = attempt_check.MAX_ATTEMPTS
MAX_RETRY_GAP_DAYS = attempt_check.MAX_RETRY_GAP_DAYS
MAX_JITTER_SECONDS = 3600
REQUIRED_KEYS = {"retry_version", "kind", "decision_id", "run_id",
                 "package_date", "package_name", "synthetic",
                 "failed_attempt", "next_attempt", "error_code",
                 "retryable", "decision", "decided_at", "decided_by",
                 "failed_ended_at", "earliest_retry_at", "deadline_at",
                 "scheduled_for", "backoff_minutes", "jitter_seconds",
                 "escalate_to", "reason", "idempotency_key"}
CREDENTIAL_HINTS = attempt_check.CREDENTIAL_HINTS
_DECISION_ID_RE = re.compile(
    r"^backup-retry-(\d{4}-\d{2}-\d{2})-[0-9a-z]{4,32}$")
_RUN_ID_RE = re.compile(r"^backup-run-(\d{4}-\d{2}-\d{2})-[0-9a-z]{4,32}$")
_DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
_FORBIDDEN = ("delete", "decrypt", "purge", "wipe")
_PLACEHOLDERS = ("", "todo", "tbd", "placeholder", "待定", "无", "n/a")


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


def check(rec, attempt=None, as_of=None):
    """校验一份重试决策记录。返回 dict，ok=True 才算决策有效。"""
    as_of = as_of or datetime.now(CST)
    base = {"ok": False, "verdict": "invalid", "issues": [],
            "true_number": "0/4", "flips_true_number": False,
            "price": None, "retried": False}
    if rec is None or rec == {}:
        base["verdict"] = "no_retry_record"
        base["issues"] = ["无重试决策实物，明报无实物不冒充已决策"]
        return base
    if not isinstance(rec, dict):
        base["issues"] = ["决策记录须为 JSON 对象"]
        return base
    errors = []
    cred = _credential_fields(rec)
    if cred:
        errors.append(f"凭证形态字段拒绝（只报字段名）: {cred}")
    keys = set(rec)
    if keys != REQUIRED_KEYS:
        errors.append(f"字段集不对平 缺={sorted(REQUIRED_KEYS-keys)} "
                      f"多={sorted(keys-REQUIRED_KEYS)}")
    if rec.get("retry_version") != RETRY_VERSION:
        errors.append("retry_version 须为 1")
    if rec.get("kind") != RETRY_KIND:
        errors.append(f"kind 须为 {RETRY_KIND}")
    if "price" in rec and rec.get("price") is not None:
        errors.append("price 须为 null")
    synthetic = rec.get("synthetic")
    if not isinstance(synthetic, bool):
        errors.append("synthetic 须为布尔")
    package_date = rec.get("package_date")
    if not (isinstance(package_date, str)
            and _DATE_RE.match(package_date)):
        errors.append("package_date 须为 YYYY-MM-DD")
        package_date = None
    else:
        try:
            datetime.strptime(package_date, "%Y-%m-%d")
        except ValueError:
            errors.append("package_date 不是真实日期")
            package_date = None
    if package_date:
        if rec.get("package_name") != f"brain-{package_date}.json.gpg":
            errors.append("package_name 须派生 brain-<包日>.json.gpg")
        m = _DECISION_ID_RE.match(str(rec.get("decision_id", "")))
        if not m or m.group(1) != package_date:
            errors.append("decision_id 日期须与包日对平")
        m = _RUN_ID_RE.match(str(rec.get("run_id", "")))
        if not m or m.group(1) != package_date:
            errors.append("run_id 日期须与包日对平")
    failed = rec.get("failed_attempt")
    nxt = rec.get("next_attempt")
    if not isinstance(failed, int) or isinstance(failed, bool) \
            or not 1 <= failed <= MAX_ATTEMPTS:
        errors.append(f"failed_attempt 须为 1..{MAX_ATTEMPTS} 整数")
        failed = None
    if failed is not None and nxt != failed + 1:
        errors.append("next_attempt 须恰为 failed_attempt+1")
    if package_date and isinstance(nxt, int):
        expect_key = f"backup-retry:{package_date}:attempt{nxt}"
        if rec.get("idempotency_key") != expect_key:
            errors.append("idempotency_key 与派生不对平（同包同试只许一决）")
    error_code = rec.get("error_code")
    if error_code not in ERROR_CODES:
        errors.append(f"error_code 须为 {ERROR_CODES} 之一")
    retryable = rec.get("retryable")
    if not isinstance(retryable, bool):
        errors.append("retryable 须为布尔")
    elif error_code in ERROR_CODES \
            and retryable != (error_code in RETRYABLE_ERRORS):
        errors.append("retryable 与错误类不对平（仅 unavailable/timeout 可重试）")
    decision = rec.get("decision")
    if decision not in DECISIONS:
        errors.append(f"decision 须为 {DECISIONS} 之一")
    decided_by = rec.get("decided_by")
    if decided_by not in DECIDERS:
        errors.append(f"decided_by 须为 {DECIDERS} 之一")
    reason = rec.get("reason")
    if not isinstance(reason, str) \
            or reason.strip().lower() in _PLACEHOLDERS \
            or len(reason.strip()) < 4:
        errors.append("reason 须为真实理由，不得占位")
    elif any(w in reason.lower() for w in _FORBIDDEN):
        errors.append("reason 含删除/解密越界动作，保留域另行批准")
    decided_at = _parse_dt(rec.get("decided_at"))
    failed_ended = _parse_dt(rec.get("failed_ended_at"))
    earliest = _parse_dt(rec.get("earliest_retry_at"))
    deadline = _parse_dt(rec.get("deadline_at"))
    for name, dt in (("decided_at", decided_at),
                     ("failed_ended_at", failed_ended),
                     ("earliest_retry_at", earliest),
                     ("deadline_at", deadline)):
        if dt is None:
            errors.append(f"{name} 须为带时区 ISO 时刻")
    if decided_at and decided_at > as_of + timedelta(minutes=5):
        errors.append("decided_at 超未来容差 5min")
    if decided_at and failed_ended and decided_at < failed_ended:
        errors.append("decided_at 不得早于失败结束时刻")
    backoff = rec.get("backoff_minutes")
    if failed is not None:
        expect_backoff = attempt_check.backoff_minutes(failed)
        if backoff != expect_backoff:
            errors.append(f"backoff_minutes 须为阶梯值 {expect_backoff}，"
                          "与 attempt_check 同口径防漂移")
    if failed_ended and earliest and isinstance(backoff, int):
        if earliest != failed_ended + timedelta(minutes=backoff):
            errors.append("earliest_retry_at 须恰为失败结束+退避")
    if failed_ended and deadline:
        if deadline != failed_ended + timedelta(days=MAX_RETRY_GAP_DAYS):
            errors.append(f"deadline_at 须恰为失败结束+{MAX_RETRY_GAP_DAYS}天")
    scheduled = rec.get("scheduled_for")
    jitter = rec.get("jitter_seconds")
    if not isinstance(jitter, int) or isinstance(jitter, bool) \
            or not 0 <= jitter <= MAX_JITTER_SECONDS:
        errors.append(f"jitter_seconds 须为 0..{MAX_JITTER_SECONDS} 整数")
        jitter = None
    escalate_to = rec.get("escalate_to")
    if decision == "schedule_retry":
        if retryable is not True:
            errors.append("不可重试错误不许排重试")
        if failed is not None and failed >= MAX_ATTEMPTS:
            errors.append("已达尝试上限，不许再排重试")
        if error_code == "mismatch":
            errors.append("mismatch 恒升级，不许盲目重试")
        sched_dt = _parse_dt(scheduled)
        if sched_dt is None:
            errors.append("schedule_retry 须带带时区 scheduled_for")
        else:
            if earliest and sched_dt < earliest:
                errors.append("scheduled_for 早于退避下限")
            if deadline and sched_dt > deadline:
                errors.append("scheduled_for 晚于 7 天截止，另起一轮不冒充重试")
            if decided_at and sched_dt < decided_at:
                errors.append("scheduled_for 不得早于决策时刻")
            if earliest and jitter is not None:
                diff = int((sched_dt - earliest).total_seconds())
                if diff != jitter:
                    errors.append("jitter_seconds 须与排期-退避下限逐秒对平")
        if escalate_to is not None:
            errors.append("schedule_retry 的 escalate_to 须为 null")
    elif decision in ("give_up", "escalate"):
        if scheduled is not None:
            errors.append(f"{decision} 的 scheduled_for 须为 null，不冒充已排期")
        if jitter not in (0, None):
            errors.append(f"{decision} 的 jitter_seconds 须为 0")
        if decision == "give_up":
            if escalate_to is not None:
                errors.append("give_up 的 escalate_to 须为 null")
            if error_code == "mismatch":
                errors.append("mismatch 不许悄悄放弃，恒升级掌舵人")
            if retryable is True and failed is not None \
                    and failed < MAX_ATTEMPTS \
                    and decided_by != "deeprhys-chair":
                errors.append("可重试且未达上限却提前放弃，须主席亲决")
        else:
            if escalate_to not in ESCALATE_TO:
                errors.append(f"escalate 须指明 escalate_to {ESCALATE_TO} 之一")
            if escalate_to == decided_by:
                errors.append("不得升级给自己")
    if attempt is not None:
        att = attempt_check.check(attempt, as_of=as_of)
        if not att.get("ok") or att.get("outcome") != "failed":
            errors.append("互证失败试本身须经 attempt_check 验为有效 failed")
        else:
            if attempt.get("attempt") != failed:
                errors.append("互证尝试号与 failed_attempt 不对平")
            if attempt.get("error_code") != error_code:
                errors.append("互证 error_code 不对平")
            if attempt.get("retryable") != retryable:
                errors.append("互证 retryable 不对平")
            if attempt.get("package_date") != package_date:
                errors.append("互证 package_date 不对平")
            if _parse_dt(attempt.get("ended_at")) != failed_ended:
                errors.append("互证失败结束时刻不对平")
            if decision == "schedule_retry" \
                    and attempt.get("next_retry_at") is not None \
                    and _parse_dt(attempt.get("next_retry_at")) != earliest:
                errors.append("互证 next_retry_at 须与退避下限对平")
    if errors:
        base["issues"] = errors
        if synthetic is True:
            base["verdict"] = "synthetic_not_counted"
        return base
    if synthetic:
        base["verdict"] = "synthetic_not_counted"
        base["issues"] = ["synthetic 决策永不计真"]
        return base
    base["ok"] = True
    base["verdict"] = f"retry_{decision}"
    base["decision"] = decision
    base["failed_attempt"] = failed
    base["next_attempt"] = nxt
    return base


def main(argv=None):
    ap = argparse.ArgumentParser(description="备份重试决策只读校验")
    ap.add_argument("record", nargs="?",
                    help="重试决策 JSON 路径，- 为 stdin；缺省报无实物")
    ap.add_argument("--attempt", help="失败试回执 JSON，与决策互证")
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
        attempt = load(a.attempt) if a.attempt else None
        if not a.record:
            r = check(None, attempt=attempt, as_of=as_of)
            print(json.dumps(r, ensure_ascii=False))
            return 1
        r = check(load(a.record), attempt=attempt, as_of=as_of)
    except (OSError, ValueError) as e:
        print(f"READ_ERROR {e}")
        return 2
    print(json.dumps(r, ensure_ascii=False))
    return 0 if r["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
