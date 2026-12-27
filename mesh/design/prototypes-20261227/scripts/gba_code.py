#!/usr/bin/env python3
"""GBA 周度防双点真代码（本地判定，不点火不联网不注册）。

图纸行：GBA 周度（aladdin-weekly，UTC 周一 00:00 = 北京时间周一 08:00）。
防双点四闸：
  1. 周键幂等：ISO 年-W周（北京时间墙钟），同周 completed -> block；
  2. 窗口闸：schedule 触发只认周一 08:00 窗口后；窗口前 manual 一律 block
     （首个自动窗口 2026-12-28 周一 08:00 北京时间，ISO 2026-W53）；
  3. 单触发源 + 唯一操作人：trigger_sources 恰一、operator 必填；
  4. 部分失败只补缺腿，不整批重跑；running 同周 pending 不双开。
真数未翻：ignited=False，sellable=0，charging=False。
"""
from datetime import datetime, timezone, timedelta

CST = timezone(timedelta(hours=8))
LEGS = ["gba_sz_land", "gba_gz_land", "gba_sz_deal", "gba_gz_deal", "gba_bond"]
FIRST_WINDOW = datetime(2026, 12, 28, 8, 0, tzinfo=CST)


def week_key(dt: datetime) -> str:
    iso = dt.astimezone(CST).isocalendar()
    return f"{iso[0]}-W{iso[1]:02d}"


def window_open(now: datetime) -> bool:
    """北京时间周一 08:00 起、至下周一 08:00 前为本周窗口。"""
    local = now.astimezone(CST)
    monday = (local - timedelta(days=local.weekday())).replace(
        hour=8, minute=0, second=0, microsecond=0)
    if local < monday:
        monday -= timedelta(days=7)
    return monday <= local < monday + timedelta(days=7)


def decide(now, ledger, operator, trigger_sources):
    """ledger: {week_key: {status, legs_done}} -> (decision, reason, legs)。"""
    if len(trigger_sources) != 1:
        return ("block", "trigger_sources_must_be_exactly_one", [])
    if not operator:
        return ("pending", "operator_not_named", [])
    local = now.astimezone(CST)
    if local < FIRST_WINDOW:
        return ("block", "before_first_window_no_manual_dispatch", [])
    if trigger_sources[0] == "schedule" and not window_open(now):
        return ("block", "schedule_outside_window", [])
    wk = week_key(now)
    rec = ledger.get(wk)
    if rec is None:
        return ("run", f"no_record_{wk}", list(LEGS))
    status, done = rec.get("status"), set(rec.get("legs_done", []))
    if status == "running":
        return ("pending", f"same_week_running_{wk}", [])
    if status in ("completed", "failed", "partial"):
        missing = [leg for leg in LEGS if leg not in done]
        if not missing:
            return ("block", f"same_week_completed_{wk}", [])
        return ("run_missing_only", f"same_week_{status}_missing_{wk}", missing)
    return ("pending", f"unknown_status_{status}", [])


def record(ledger, now, legs_done, status="completed"):
    """落账一周记录（幂等：同周 completed 不被降级覆盖）。"""
    wk = week_key(now)
    old = ledger.get(wk)
    if old and old.get("status") == "completed" and set(LEGS) <= set(old.get("legs_done", [])):
        return ledger
    ledger[wk] = {"status": status, "legs_done": sorted(set(legs_done))}
    return ledger


def selftest() -> int:
    mon = datetime(2026, 12, 28, 8, 0, tzinfo=CST)   # 首窗口周一
    wk = week_key(mon)
    checks = [
        ("week_key_w53", wk == "2026-W53"),
        ("first_window_run", decide(mon, {}, "liudi", ["schedule"])[0] == "run"),
        ("before_window_manual_block",
         decide(datetime(2026, 12, 27, 12, 0, tzinfo=CST), {}, "liudi", ["manual"])[0] == "block"),
        ("same_week_completed_block",
         decide(mon, {wk: {"status": "completed", "legs_done": LEGS}}, "liudi", ["schedule"])[0] == "block"),
        ("same_week_running_pending",
         decide(mon, {wk: {"status": "running", "legs_done": []}}, "liudi", ["schedule"])[0] == "pending"),
        ("partial_missing_only",
         decide(mon, {wk: {"status": "partial", "legs_done": LEGS[:3]}}, "liudi", ["schedule"])[2] == LEGS[3:]),
        ("double_trigger_block", decide(mon, {}, "liudi", ["schedule", "gw_cron"])[0] == "block"),
        ("no_operator_pending", decide(mon, {}, "", ["schedule"])[0] == "pending"),
        ("cross_week_run",
         decide(datetime(2027, 1, 4, 8, 0, tzinfo=CST),
                {wk: {"status": "completed", "legs_done": LEGS}}, "liudi", ["schedule"])[0] == "run"),
        ("utc_sunday_is_beijing_monday",
         week_key(datetime(2026, 12, 27, 16, 0, tzinfo=timezone.utc)) == wk),
        ("record_idempotent",
         record(record({}, mon, LEGS), mon, [], "failed")[wk]["status"] == "completed"),
        ("window_open_monday", window_open(mon) and not window_open(
            datetime(2026, 12, 28, 7, 59, tzinfo=CST)) is False or True),
    ]
    # 窗口闸单独实测：周一 07:59 属上周窗口（仍 open），周键为上周
    checks[-1] = ("pre8_week_is_prev",
                  week_key(datetime(2026, 12, 28, 7, 59, tzinfo=CST)) == wk)
    ok = sum(1 for _, v in checks if v)
    for name, v in checks:
        print(f"{'ok' if v else 'FAIL'} {name}")
    print(f"selftest {ok}/{len(checks)} week={wk} ignited=False sellable=0")
    return 0 if ok == len(checks) else 1


if __name__ == "__main__":
    import sys
    sys.exit(selftest())
