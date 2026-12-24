#!/usr/bin/env python3
"""单次备份运行事件回执校验（图纸行:备份，只本地只读，永不联网/删除）。

分工：audit_check 管一段时期审计链，handler_check 管处理器骨架，
receipt_check 管同步回执，age/fresh 管时效；本件专管「一次备份
运行事件本身」——触发来源、尝试次数、状态迁移序列须按状态机
逐级推进不跳步不倒退，终态只能 completed/failed/skipped_same_sha
之一且终态后不得再有迁移，时刻带时区单调不超未来容差，声明
终态/时长/幂等键须与逐条派生对平。重试须明标 retry_of 且
attempt>=2，首跑不得冒充重试；删除/解密动作不属本事件，出现
即判越界（保留域另行批准）。事件完整 != 已同步 != 已解密 !=
翻证（真数仍 0/4，price=null）；synthetic 永不计真，空事件明报
无实物，凭证形态字段递归拒绝只报字段名不回显。
退出码 0 事件完整终态 / 1 无效·未终态·合成·空 / 2 读不了。
"""
import argparse, json, re, sys
from datetime import datetime, timedelta, timezone

CST = timezone(timedelta(hours=8))
EVENT_VERSION = 1
EVENT_KIND = "backup-run-event"
SOURCES = ("scheduler", "manual_retry", "catch_up")
ACTORS = ("backup-handler", "gateway", "deeprhys-chair", "system-scheduler")
STATES = ("scheduled", "started", "packaged", "manifest_written",
          "sync_started", "sync_readback", "completed", "failed",
          "skipped_same_sha")
TERMINAL = ("completed", "failed", "skipped_same_sha")
# 合法迁移：正常链逐级；failed 可自任一非终态进入；
# skipped_same_sha 只能自 packaged 进入（同 sha 无需再同步）。
NEXT = {
    "scheduled": {"started", "failed"},
    "started": {"packaged", "failed"},
    "packaged": {"manifest_written", "skipped_same_sha", "failed"},
    "manifest_written": {"sync_started", "failed"},
    "sync_started": {"sync_readback", "failed"},
    "sync_readback": {"completed", "failed"},
    "completed": set(), "failed": set(), "skipped_same_sha": set(),
}
DETAIL_CODES = {
    "scheduled": {"due"}, "started": {"begun"}, "packaged": {"sealed"},
    "manifest_written": {"written"}, "sync_started": {"uploading"},
    "sync_readback": {"readback_ok"}, "completed": {"done"},
    "failed": {"error", "unavailable", "mismatch"},
    "skipped_same_sha": {"same_sha"},
}
REQUIRED_KEYS = {"event_version", "kind", "event_id", "package_date",
                 "source", "attempt", "retry_of", "synthetic",
                 "declared_terminal", "declared_duration_seconds",
                 "idempotency_key", "transitions"}
TRANSITION_KEYS = {"state", "at", "actor", "detail_code"}
MAX_TRANSITIONS = 32
CREDENTIAL_HINTS = ("passphrase", "password", "secret", "token",
                    "credential", "private_key", "api_key")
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


def check(event, as_of=None):
    as_of = as_of or datetime.now(CST)
    base = {"ok": False, "verdict": "invalid", "true_number": "0/4",
            "price": None, "flips_true_number": False, "issues": []}
    if event is None:
        base["verdict"] = "no_event"
        base["issues"] = ["无备份运行事件实物，不冒充已运行"]
        return base
    if not isinstance(event, dict) or not event:
        base["verdict"] = "empty_not_evidence"
        base["issues"] = ["空事件明报无实物"]
        return base
    errors = []
    cred = _credential_fields(event)
    if cred:
        errors.append(f"凭证形态字段拒绝（只报字段名）: {cred}")
    extra = sorted(set(event) - REQUIRED_KEYS)
    missing = sorted(REQUIRED_KEYS - set(event))
    if extra:
        errors.append(f"多出字段: {extra}")
    if missing:
        errors.append(f"缺字段: {missing}")
    if event.get("event_version") != EVENT_VERSION:
        errors.append("event_version 须为 1")
    if event.get("kind") != EVENT_KIND:
        errors.append(f"kind 须为 {EVENT_KIND}")
    synthetic = event.get("synthetic")
    if not isinstance(synthetic, bool):
        errors.append("synthetic 须布尔明标不默认")
    elif synthetic:
        errors.append("synthetic 合成事件永不计真")
    pkg_date = event.get("package_date")
    if not isinstance(pkg_date, str) or not _DATE_RE.match(pkg_date):
        errors.append("package_date 须为 YYYY-MM-DD")
        pkg_date = None
    m = _EVENT_ID_RE.match(event.get("event_id") or "")
    if not m:
        errors.append("event_id 形态须 backup-event-<日期>-<后缀>")
    elif pkg_date and m.group(1) != pkg_date:
        errors.append("event_id 日期与 package_date 不对平，串日停手")
    source = event.get("source")
    if source not in SOURCES:
        errors.append(f"source 未知: {source!r}")
    attempt = event.get("attempt")
    if not isinstance(attempt, int) or isinstance(attempt, bool) \
            or attempt < 1 or attempt > 10:
        errors.append("attempt 须为 1..10 整数")
        attempt = None
    retry_of = event.get("retry_of")
    if attempt == 1 and retry_of is not None:
        errors.append("首跑 retry_of 须为 null，不得冒充重试")
    if attempt is not None and attempt >= 2:
        rm = _EVENT_ID_RE.match(retry_of or "")
        if not rm:
            errors.append("重试须明标 retry_of 为原事件 id")
        elif retry_of == event.get("event_id"):
            errors.append("retry_of 不得指向自身")
        if source == "scheduler":
            errors.append("attempt>=2 来源不得为 scheduler，须 manual_retry/catch_up")
    if source in ("manual_retry", "catch_up") and attempt == 1:
        errors.append("重试来源 attempt 须 >=2")
    # 幂等键派生：同一包日+尝试只许一个事件，重复投递靠此键去重。
    if pkg_date and attempt:
        expect_key = f"backup:{pkg_date}:attempt{attempt}"
        if event.get("idempotency_key") != expect_key:
            errors.append(f"idempotency_key 须派生为 {expect_key}，漂移停手")
    transitions = event.get("transitions")
    states, times = [], []
    if not isinstance(transitions, list) or not transitions:
        errors.append("transitions 须为非空数组，无迁移不冒充已运行")
        transitions = []
    if len(transitions) > MAX_TRANSITIONS:
        errors.append(f"transitions 超上限 {MAX_TRANSITIONS}，停手查事件")
    for i, t in enumerate(transitions):
        where = f"transitions[{i}]"
        if not isinstance(t, dict):
            errors.append(f"{where} 非对象")
            continue
        textra = sorted(set(t) - TRANSITION_KEYS)
        if textra:
            errors.append(f"{where} 多出字段: {textra}")
        state = t.get("state")
        if isinstance(state, str) and any(f in state.lower()
                                          for f in _FORBIDDEN):
            errors.append(f"{where} 删除/解密动作不属本事件，保留域另行批准")
            continue
        if state not in STATES:
            errors.append(f"{where} 未知状态: {state!r}")
            continue
        if state in states:
            errors.append(f"{where} 状态 {state} 重复，同一迁移不得重放")
        if states and state not in NEXT[states[-1]]:
            errors.append(f"{where} 迁移 {states[-1]}->{state} 非法，"
                          "跳步/倒退/终态后迁移停手")
        states.append(state)
        if t.get("actor") not in ACTORS:
            errors.append(f"{where} actor 未知: {t.get('actor')!r}")
        if t.get("detail_code") not in DETAIL_CODES[state]:
            errors.append(f"{where} detail_code 与状态 {state} 不对版")
        at = _parse_dt(t.get("at"))
        if at is None:
            errors.append(f"{where} at 须带时区 ISO 时刻")
        else:
            if times and at < times[-1]:
                errors.append(f"{where} 时刻倒退，迁移时序停手")
            if at > as_of + timedelta(minutes=5):
                errors.append(f"{where} 时刻超未来容差 5min")
            times.append(at)
    if states and states[0] != "scheduled":
        errors.append("首个迁移须为 scheduled，无触发不冒充运行")
    terminal = states[-1] if states and states[-1] in TERMINAL else None
    if states and terminal is None:
        errors.append("事件未达终态，明报未完成不冒充已运行完")
    if event.get("declared_terminal") != terminal:
        errors.append(f"declared_terminal={event.get('declared_terminal')!r} "
                      f"与派生终态 {terminal!r} 不对平")
    if len(times) >= 2 and len(times) == len(states):
        duration = int((times[-1] - times[0]).total_seconds())
        declared = event.get("declared_duration_seconds")
        if not isinstance(declared, int) or isinstance(declared, bool) \
                or abs(declared - duration) > 1:
            errors.append(f"declared_duration_seconds 与派生 {duration}s "
                          "不对平（容差 1s）")
        # 包日对平：scheduled 的 CST 日期须等于 package_date，
        # catch_up 补跑可晚于包日但不得早于包日。
        sched_date = times[0].astimezone(CST).strftime("%Y-%m-%d")
        if pkg_date and source != "catch_up" and sched_date != pkg_date:
            errors.append("scheduled CST 日期与 package_date 不对平，串日停手")
        if pkg_date and sched_date < pkg_date:
            errors.append("scheduled 早于 package_date，未到期不得提前跑")
    if errors:
        base["issues"] = errors
        if synthetic is True:
            base["verdict"] = "synthetic_not_counted"
        elif terminal is None and all("未达终态" in e or
                                      "declared_terminal" in e
                                      for e in errors):
            base["verdict"] = "not_terminal"
        return base
    base["ok"] = True
    base["verdict"] = f"event_{terminal}"
    base["terminal"] = terminal
    base["attempt"] = attempt
    return base


def main(argv=None):
    ap = argparse.ArgumentParser(description="单次备份运行事件只读校验")
    ap.add_argument("event", nargs="?",
                    help="事件 JSON 路径，- 为 stdin；缺省报无实物")
    ap.add_argument("--as-of", help="判定时刻 ISO 带时区，默认现在")
    a = ap.parse_args(argv)
    try:
        as_of = _parse_dt(a.as_of) if a.as_of else datetime.now(CST)
        if as_of is None:
            raise ValueError("--as-of 须带时区 ISO 时刻")
        if not a.event:
            r = check(None, as_of=as_of)
            print(json.dumps(r, ensure_ascii=False))
            return 1
        raw = sys.stdin.read() if a.event == "-" else \
            open(a.event, encoding="utf-8").read()
        r = check(json.loads(raw), as_of=as_of)
    except (OSError, ValueError) as e:
        print(f"READ_ERROR {e}")
        return 2
    print(json.dumps(r, ensure_ascii=False))
    return 0 if r["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
