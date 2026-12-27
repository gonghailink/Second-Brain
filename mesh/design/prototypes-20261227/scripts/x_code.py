#!/usr/bin/env python3
"""X订阅阀门代码:订阅开关默认关,每天每类一封汇总,用量分档限条,95%停汇总只保异常.

图纸行:X订阅(用量防爆护栏 2026-12-12 定版)。
口径:常态前5条 / 80%前3条 / 90%前1条加标题 / 95%停汇总只保异常。
阈值与条数走 config 注入不写死;本地准备明标,不抓取、不发信、sellable=0。
"""
DEFAULTS = {
    "x_subscription_enabled": False,   # 开关默认关,开时只进专线汇总
    "warn_pct": 80, "degrade_pct": 90, "stop_pct": 95,
    "limit_normal": 5, "limit_warn": 3, "limit_degrade": 1,
    "digests_per_category_per_day": 1,
}


def _cfg(config):
    c = dict(DEFAULTS)
    if config:
        c.update(config)
    return c


def valve_level(usage_pct, config=None):
    """用量百分比 -> 阀门档位 normal/warn/degrade/stop;坏输入 fail-closed=stop。"""
    c = _cfg(config)
    if usage_pct is None or not isinstance(usage_pct, (int, float)):
        return "stop"
    if usage_pct >= c["stop_pct"]:
        return "stop"
    if usage_pct >= c["degrade_pct"]:
        return "degrade"
    if usage_pct >= c["warn_pct"]:
        return "warn"
    return "normal"


def summary_limit(usage_pct, config=None):
    c = _cfg(config)
    return {"normal": c["limit_normal"], "warn": c["limit_warn"],
            "degrade": c["limit_degrade"], "stop": 0}[valve_level(usage_pct, c)]


def decide(category, usage_pct, config=None, is_anomaly=False, sent_today=0):
    """一类订阅本轮是否汇总、取几条。异常在 stop 档仍放行(只保异常)。"""
    c = _cfg(config)
    if not c["x_subscription_enabled"]:
        return {"ok": False, "reason": "switch_off", "limit": 0, "sellable": 0}
    if not category:
        return {"ok": False, "reason": "no_category", "limit": 0, "sellable": 0}
    level = valve_level(usage_pct, c)
    if is_anomaly:
        return {"ok": True, "reason": "anomaly_kept", "level": level,
                "limit": 1, "title_only": level in ("degrade", "stop"), "sellable": 0}
    if level == "stop":
        return {"ok": False, "reason": "usage_stop", "level": level, "limit": 0, "sellable": 0}
    if sent_today >= c["digests_per_category_per_day"]:
        return {"ok": False, "reason": "daily_digest_done", "level": level, "limit": 0, "sellable": 0}
    return {"ok": True, "reason": "digest", "level": level,
            "limit": summary_limit(usage_pct, c),
            "title_only": level == "degrade", "sellable": 0}


def digest(items, usage_pct, config=None, is_anomaly=False, sent_today=0, category="x"):
    """按阀门截取汇总条目;degrade 档只留标题,stop 档非异常为空。"""
    d = decide(category, usage_pct, config, is_anomaly, sent_today)
    if not d["ok"]:
        return {"items": [], **d}
    picked = list(items or [])[:d["limit"]]
    if d.get("title_only"):
        picked = [{"title": (it.get("title") if isinstance(it, dict) else str(it))}
                  for it in picked]
    return {"items": picked, **d}


def selftest():
    on = {"x_subscription_enabled": True}
    items = [{"title": f"t{i}", "body": "b"} for i in range(9)]
    t = [
        not decide("ai", 10)["ok"],                                  # 默认关
        decide("ai", 10, on)["limit"] == 5,                          # 常态前5
        decide("ai", 80, on)["limit"] == 3,                          # 80%前3
        decide("ai", 90, on)["limit"] == 1,                          # 90%前1
        decide("ai", 90, on)["title_only"],                          # 90%只标题
        not decide("ai", 95, on)["ok"],                              # 95%停汇总
        decide("ai", 99, on, is_anomaly=True)["ok"],                 # 95%只保异常
        not decide("ai", 10, on, sent_today=1)["ok"],                # 每天每类一封
        len(digest(items, 10, on)["items"]) == 5,
        digest(items, 90, on)["items"] == [{"title": "t0"}],
        digest(items, 95, on)["items"] == [],
        valve_level(None, on) == "stop",                             # 坏输入fail-closed
        decide("ai", 85, {**on, "warn_pct": 70, "limit_warn": 2})["limit"] == 2,  # 配置不写死
        decide("ai", 10, on)["sellable"] == 0,
    ]
    print(f"selftest {sum(t)}/{len(t)} sellable=0")
    return all(t)


if __name__ == "__main__":
    import sys
    sys.exit(0 if selftest() else 1)
