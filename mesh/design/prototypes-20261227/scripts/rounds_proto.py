#!/usr/bin/env python3
"""采集四轮样机（本地纯计算，不点火、不改 workflow、不首抓）。

四轮（北京时间锚点）：10:00 亚太 / 17:30 欧洲 / 22:00 美东 / 02:00 美西+补漏。
- 时区换算走 zoneinfo，DST 自动（美东/美西/欧洲夏令时由 tz 数据库决定，不手写偏移）。
- 慢数据按官方日历：未到官方发布日不跑该源（skip:not_official_day），不空抓。
- 预算闸 80/90/95：用量占比 >=80 预警降频、>=90 只跑硬节点轮、>=95 停非必要轮
  （只保异常/硬节点），未知用量 fail-closed 报 unknown 不放行扩轮。
- 与现役两轮对照：aladdin-daily 北京 08:00/20:00（UTC cron 0 0,12），四轮为提案未施工。
三锁未齐（0/17）+ 首装首抓须掌舵人放行：本样机只算时刻与闸，不触发任何抓取。
"""
import argparse, json, sys
from datetime import datetime, date, time, timedelta
from zoneinfo import ZoneInfo

BJ = ZoneInfo("Asia/Shanghai")
ROUNDS = [
    {"name": "apac",   "bj": time(10, 0),  "zone": "Asia/Tokyo",      "label": "亚太"},
    {"name": "europe", "bj": time(17, 30), "zone": "Europe/London",   "label": "欧洲"},
    {"name": "us_east","bj": time(22, 0),  "zone": "America/New_York","label": "美东"},
    {"name": "us_west","bj": time(2, 0),   "zone": "America/Los_Angeles","label": "美西+补漏"},
]
CURRENT = [time(8, 0), time(20, 0)]  # 现役 aladdin-daily 北京两轮

def round_instants(day: date):
    """给定北京日期，返回四轮的北京时刻 + 各区本地时刻（DST 自动）。"""
    out = []
    for r in ROUNDS:
        bj_dt = datetime.combine(day, r["bj"], tzinfo=BJ)
        local = bj_dt.astimezone(ZoneInfo(r["zone"]))
        out.append({"round": r["name"], "label": r["label"],
                    "beijing": bj_dt.isoformat(timespec="minutes"),
                    "zone": r["zone"], "local": local.isoformat(timespec="minutes"),
                    "utc_offset_h": local.utcoffset().total_seconds() / 3600})
    return out

def next_round(now_bj: datetime):
    cands = []
    for d in (now_bj.date(), now_bj.date() + timedelta(days=1)):
        for r in ROUNDS:
            dt = datetime.combine(d, r["bj"], tzinfo=BJ)
            if dt > now_bj:
                cands.append((dt, r["name"]))
    dt, name = min(cands)
    return {"next_round": name, "at_beijing": dt.isoformat(timespec="minutes"),
            "wait_minutes": round((dt - now_bj).total_seconds() / 60, 1)}

def slow_data_gate(today: date, official_days):
    """慢数据官方日历闸：official_days 为官方发布日集合（date），不在册不跑。"""
    if today in set(official_days):
        return {"run": True, "reason": "official_day"}
    return {"run": False, "reason": "not_official_day"}

def budget_gate(used_pct, round_name, hard_node=False):
    """80/90/95 预算闸。used_pct=None 未知 fail-closed。"""
    if used_pct is None:
        return {"allow": False, "level": "unknown", "reason": "usage_unknown_fail_closed"}
    if used_pct >= 95:
        return {"allow": bool(hard_node), "level": "stop_nonessential",
                "reason": ">=95_only_hard_node" if hard_node else ">=95_stopped"}
    if used_pct >= 90:
        return {"allow": bool(hard_node), "level": "hard_node_only",
                "reason": ">=90_hard_node_only"}
    if used_pct >= 80:
        return {"allow": True, "level": "warn_throttle", "reason": ">=80_throttle_top_sources"}
    return {"allow": True, "level": "normal", "reason": "below_80"}

def compare_current():
    return {"current_rounds_beijing": [t.strftime("%H:%M") for t in CURRENT],
            "proposed_rounds_beijing": [r["bj"].strftime("%H:%M") for r in ROUNDS],
            "current_per_day": len(CURRENT), "proposed_per_day": len(ROUNDS),
            "constructed": False, "ignition": False, "locks": "0/17"}

def selftest():
    checks = []
    def ck(name, cond): checks.append((name, bool(cond)))
    # 四轮锚点
    ck("four_rounds", [r["bj"].strftime("%H:%M") for r in ROUNDS] == ["10:00", "17:30", "22:00", "02:00"])
    # 冬令时：2026-12-27 美东 EST UTC-5，北京22:00 = 美东09:00
    winter = {x["round"]: x for x in round_instants(date(2026, 12, 27))}
    ck("winter_us_east_offset", winter["us_east"]["utc_offset_h"] == -5)
    ck("winter_us_east_local", winter["us_east"]["local"].startswith("2026-12-27T09:00"))
    ck("winter_europe_offset", winter["europe"]["utc_offset_h"] == 0)
    ck("apac_tokyo", winter["apac"]["local"].startswith("2026-12-27T11:00"))
    # 夏令时 DST 自动：2026-07-01 美东 EDT UTC-4，北京22:00 = 美东10:00；伦敦 BST UTC+1
    summer = {x["round"]: x for x in round_instants(date(2026, 7, 1))}
    ck("summer_us_east_dst", summer["us_east"]["utc_offset_h"] == -4
       and summer["us_east"]["local"].startswith("2026-07-01T10:00"))
    ck("summer_europe_dst", summer["europe"]["utc_offset_h"] == 1)
    ck("summer_us_west_dst", summer["us_west"]["utc_offset_h"] == -7)
    ck("winter_us_west_offset", winter["us_west"]["utc_offset_h"] == -8)
    # 下一轮
    nxt = next_round(datetime(2026, 12, 27, 8, 30, tzinfo=BJ))
    ck("next_round_apac", nxt["next_round"] == "apac" and nxt["wait_minutes"] == 90.0)
    nxt2 = next_round(datetime(2026, 12, 27, 23, 0, tzinfo=BJ))
    ck("next_round_us_west", nxt2["next_round"] == "us_west")
    # 慢数据官方日历
    ck("slow_official", slow_data_gate(date(2026, 12, 28), [date(2026, 12, 28)])["run"])
    ck("slow_skip", not slow_data_gate(date(2026, 12, 27), [date(2026, 12, 28)])["run"])
    # 预算闸 80/90/95 + 未知
    ck("budget_normal", budget_gate(50, "apac")["level"] == "normal")
    ck("budget_80", budget_gate(80, "apac")["level"] == "warn_throttle" and budget_gate(80, "apac")["allow"])
    ck("budget_90_block", not budget_gate(90, "apac")["allow"] and budget_gate(90, "apac", hard_node=True)["allow"])
    ck("budget_95_block", not budget_gate(95, "apac")["allow"] and budget_gate(99, "apac", hard_node=True)["allow"])
    ck("budget_unknown_fail_closed", not budget_gate(None, "apac")["allow"])
    # 现役对照
    cmp_ = compare_current()
    ck("compare_current", cmp_["current_rounds_beijing"] == ["08:00", "20:00"]
       and cmp_["constructed"] is False and cmp_["ignition"] is False)
    failed = [n for n, ok in checks if not ok]
    print(f"selftest {'ok' if not failed else 'FAIL'} pass={len(checks)-len(failed)} "
          f"fail={len(failed)} rounds=4 current=2 constructed=false ignition=false locks=0/17")
    if failed:
        print("failed:", failed)
    return 0 if not failed else 1

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--selftest", action="store_true")
    ap.add_argument("--date", default=None, help="北京日期 YYYY-MM-DD，默认今天")
    a = ap.parse_args()
    if a.selftest:
        return selftest()
    day = date.fromisoformat(a.date) if a.date else datetime.now(BJ).date()
    print(json.dumps({"date_beijing": str(day), "rounds": round_instants(day),
                      "compare": compare_current()}, ensure_ascii=False, indent=1))
    return 0

if __name__ == "__main__":
    sys.exit(main())
