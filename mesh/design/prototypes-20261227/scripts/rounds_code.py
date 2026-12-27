#!/usr/bin/env python3
"""全球采集轮次代码 (本地准备, 未点火).

图纸行: 全球采集轮次 — 按各国时差与官方发布时间算轮次.
四轮 (北京时间): 10:00 / 17:30 / 22:00 / 02:00, 卡各洲官方早上发布后.
慢数据按官方节奏日历; 预算阀门 80/90/95; 三锁未齐/James未放行不点火.
sellable=0, charging=false, 真数未翻.
"""
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

BJ = ZoneInfo("Asia/Shanghai")
ROUNDS_BJ = [(10, 0), (17, 30), (22, 0), (2, 0)]  # 北京时间轮次, 可配置不写死业务数值外
# 各洲官方发布时区示例 (DST 由 zoneinfo 自动)
REGIONS = {
    "asia": "Asia/Shanghai",
    "europe": "Europe/London",
    "americas_east": "America/New_York",
    "americas_west": "America/Los_Angeles",
    "oceania": "Australia/Sydney",
}

def next_round(now_bj):
    """返回下一个轮次北京时间 (严格大于 now)."""
    cands = []
    for d in (0, 1):
        base = (now_bj + timedelta(days=d)).replace(second=0, microsecond=0)
        for h, m in ROUNDS_BJ:
            c = base.replace(hour=h, minute=m)
            if c > now_bj:
                cands.append(c)
    return min(cands)

def round_local_times(round_bj):
    """一轮在各洲的本地时间 (DST 自动)."""
    return {r: round_bj.astimezone(ZoneInfo(tz)).strftime("%Y-%m-%d %H:%M %Z")
            for r, tz in REGIONS.items()}

def budget_gate(used_pct):
    """用量阀门: <80 normal / 80-90 trim / 90-95 minimal / >=95 stop_nonessential."""
    if used_pct >= 95: return "stop_nonessential"
    if used_pct >= 90: return "minimal"
    if used_pct >= 80: return "trim"
    return "normal"

def can_ignite(locks_locked, james_release):
    """三锁 0/17 现状: 未齐或 James 未放行 -> 不点火不首抓不注册."""
    return bool(locks_locked >= 17 and james_release)

def slow_due(last_run_bj, now_bj, period_days):
    """慢数据按官方节奏: 到期才跑."""
    if last_run_bj is None: return True
    return (now_bj - last_run_bj) >= timedelta(days=period_days)

def selftest():
    checks = []
    def ck(name, cond): checks.append((name, bool(cond)))
    t = datetime(2026, 12, 27, 9, 0, tzinfo=BJ)
    ck("next_1000", next_round(t).hour == 10)
    ck("next_1730", next_round(datetime(2026,12,27,11,0,tzinfo=BJ)).strftime("%H:%M") == "17:30")
    ck("next_0200_tomorrow", next_round(datetime(2026,12,27,23,0,tzinfo=BJ)).strftime("%d %H:%M") == "28 02:00")
    lt = round_local_times(datetime(2026,12,27,10,0,tzinfo=BJ))
    ck("regions_5", len(lt) == 5)
    ck("london_behind", "02:00" in lt["europe"])  # 冬令时伦敦 UTC+0, 北京10点=伦敦02点
    summer = round_local_times(datetime(2026,7,1,10,0,tzinfo=BJ))
    ck("dst_london", "03:00" in summer["europe"])  # 夏令时 BST UTC+1 自动
    ck("budget_normal", budget_gate(50) == "normal")
    ck("budget_trim", budget_gate(85) == "trim")
    ck("budget_minimal", budget_gate(92) == "minimal")
    ck("budget_stop", budget_gate(96) == "stop_nonessential")
    ck("no_ignite_locks0", can_ignite(0, True) is False)
    ck("no_ignite_no_release", can_ignite(17, False) is False)
    ck("ignite_both", can_ignite(17, True) is True)
    ck("slow_due", slow_due(datetime(2026,12,20,tzinfo=BJ), t, 7) is True)
    ck("slow_not_due", slow_due(datetime(2026,12,26,tzinfo=BJ), t, 7) is False)
    passed = sum(1 for _, ok in checks if ok)
    for name, ok in checks:
        print(f"{'PASS' if ok else 'FAIL'} {name}")
    print(f"selftest {passed}/{len(checks)} sellable=0 charging=false ignited=false")
    return 0 if passed == len(checks) else 1

if __name__ == "__main__":
    import sys
    if "--selftest" in sys.argv:
        raise SystemExit(selftest())
    now = datetime.now(BJ)
    nr = next_round(now)
    print("next_round_bj", nr.isoformat())
    print(round_local_times(nr))
