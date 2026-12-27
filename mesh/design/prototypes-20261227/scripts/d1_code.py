#!/usr/bin/env python3
"""D1读写护栏代码:80预警/90降级/95停非必要,配额日08:00滚动,数值走配置不写死,本地准备明标未碰生产D1."""
from datetime import datetime, timedelta, timezone

BJ = timezone(timedelta(hours=8))
DEFAULT = {"read_limit": 5_000_000, "write_limit": 10_000,
           "warn_pct": 80, "degrade_pct": 90, "stop_pct": 95,
           "reset_hour_bj": 8}


def _cfg(config):
    c = dict(DEFAULT); c.update(config or {}); return c


def usage_pct(used, limit):
    if limit <= 0:
        return 100.0
    return used * 100.0 / limit


def band(pct, config=None):
    c = _cfg(config)
    if pct >= c["stop_pct"]:
        return "stop"
    if pct >= c["degrade_pct"]:
        return "degrade"
    if pct >= c["warn_pct"]:
        return "warn"
    return "ok"


def decide(kind, used, projected_add=0, essential=False, config=None):
    """kind=read|write. 投影用量判档:stop档非必要拒,degrade档只放必要,warn档放行带预警."""
    c = _cfg(config)
    if kind not in ("read", "write"):
        return {"ok": False, "reason": "unknown_kind", "band": "stop"}
    limit = c["read_limit"] if kind == "read" else c["write_limit"]
    pct = usage_pct(used + max(projected_add, 0), limit)
    b = band(pct, c)
    if b == "stop" and not essential:
        return {"ok": False, "reason": "stop_nonessential", "band": b, "pct": pct}
    if b == "degrade" and not essential:
        return {"ok": False, "reason": "degrade_essential_only", "band": b, "pct": pct}
    return {"ok": True, "reason": "warn_cache_batch" if b == "warn" else "allow",
            "band": b, "pct": pct, "headroom": max(limit - used, 0)}


def valve_count(pct, config=None):
    """订阅汇总阀门:常态5条,warn3,degrade1,stop0(只保异常)."""
    return {"ok": 5, "warn": 3, "degrade": 1, "stop": 0}[band(pct, config)]


def quota_day(now=None, config=None):
    """配额日以北京时间reset_hour滚动,返回配额日日期字符串."""
    c = _cfg(config)
    t = (now or datetime.now(BJ)).astimezone(BJ)
    if t.hour < c["reset_hour_bj"]:
        t -= timedelta(days=1)
    return t.date().isoformat()


def selftest():
    c = dict(DEFAULT)
    t = [
        band(79.9, c) == "ok",
        band(80, c) == "warn",
        band(90, c) == "degrade",
        band(95, c) == "stop",
        decide("read", 1_563_174, 0, config=c)["ok"],          # 12-26实读31.3%放行
        not decide("write", 10_635, 1, config=c)["ok"],        # 12-26实写越线非必要拒
        decide("write", 10_635, 1, essential=True, config=c)["ok"],  # 必要放行
        not decide("read", 4_600_000, 0, config=c)["ok"],      # 92%降级非必要拒
        decide("read", 4_100_000, 0, config=c)["reason"] == "warn_cache_batch",
        valve_count(50, c) == 5 and valve_count(85, c) == 3
        and valve_count(92, c) == 1 and valve_count(99, c) == 0,
        quota_day(datetime(2026, 12, 27, 7, 59, tzinfo=BJ), c) == "2026-12-26",
        quota_day(datetime(2026, 12, 27, 8, 0, tzinfo=BJ), c) == "2026-12-27",
        # 数值不写死:改配置限额逻辑不变
        decide("write", 500, 0, config={**c, "write_limit": 1000})["band"] == "ok",
        not decide("bogus", 0, config=c)["ok"],
    ]
    print(f"selftest {sum(t)}/{len(t)} local_only=True production_touched=False")
    return all(t)


if __name__ == "__main__":
    import sys
    sys.exit(0 if selftest() else 1)
