#!/usr/bin/env python3
"""意义引擎 rae 接口发现代码（本地准备，未入本体、未部署、sellable=0）。

图纸行：意义引擎 rae——网址→接口发现→目录卡→三源核验→采集源。
选路：官方 API > rae 逆向发现 > 爬虫兜底。
边界：开关默认关 fail-closed；只生成目录卡草案，不真抓取、不首装、不首抓、
不注册采集源；许可未明停门外；三锁未齐（0/17）不点火；sellable=0、charging=false。
"""
from urllib.parse import urlparse

ROUTES = ("official_api", "rae_discovery", "crawler_fallback")


def discover(url, config, hints=None):
    """从网址发现接口候选，生成目录卡草案。hints 为已核信号，不真抓取。"""
    if not config.get("rae_enabled"):
        return {"ok": False, "reason": "switch_off", "sellable": 0}
    p = urlparse(url or "")
    if p.scheme not in ("http", "https") or not p.netloc:
        return {"ok": False, "reason": "bad_url", "sellable": 0}
    hints = hints or {}
    # 选路：官方 API 优先，其次 rae 逆向发现，最后爬虫兜底
    if hints.get("official_api"):
        route = "official_api"
    elif hints.get("network_calls"):
        route = "rae_discovery"
    else:
        route = "crawler_fallback"
    card = {
        "host": p.netloc,
        "path": p.path or "/",
        "route": route,
        "endpoints": list(hints.get("network_calls") or []),
        "licence": hints.get("licence") or "unknown",
        "official": bool(hints.get("official")),
        "status": "draft",
        "sellable": 0,
        "charging": False,
    }
    return {"ok": True, "card": card}


def three_source_check(card, evidence):
    """三源核验：官方源/许可/字段三面齐才过；缺一停门外，不冒充已锁。"""
    ev = evidence or {}
    checks = {
        "official_source": bool(card.get("official") and ev.get("official_text")),
        "licence_clear": card.get("licence") not in (None, "", "unknown")
        and bool(ev.get("licence_text")),
        "fields_known": bool(ev.get("fields")),
    }
    passed = all(checks.values())
    return {
        "ok": passed,
        "checks": checks,
        "locks": "0/17",  # 三锁全局未齐，本件不自报已锁
        "next": "await_james_release" if passed else "stop_at_gate",
        "sellable": 0,
    }


def to_collection_source(card, check, config):
    """目录卡转采集源：三源未过/未放行一律拒绝，永不自点火。"""
    if not check.get("ok"):
        return {"ok": False, "reason": "three_source_not_passed", "ignited": False}
    if not config.get("james_first_grab_release"):
        return {"ok": False, "reason": "await_james_release", "ignited": False}
    return {"ok": True, "source": card["host"], "route": card["route"],
            "ignited": False, "sellable": 0}  # 放行后仍由指挥官排格点火


def selftest():
    c = {"rae_enabled": True}
    r1 = discover("https://example.gov/data", c,
                  {"official_api": True, "official": True, "licence": "cc-by-4.0"})
    r2 = discover("https://example.com/app", c,
                  {"network_calls": ["/api/v1/items"]})
    r3 = discover("https://example.com/page", c, {})
    card = r1["card"]
    ok_check = three_source_check(card, {"official_text": "x",
                                         "licence_text": "y", "fields": ["id"]})
    bad_check = three_source_check(r2["card"], {})
    t = [
        r1["ok"] and card["route"] == "official_api",
        r2["card"]["route"] == "rae_discovery",
        r3["card"]["route"] == "crawler_fallback",
        not discover("https://example.gov/data", {})["ok"],  # 开关默认关
        not discover("not-a-url", c)["ok"],
        card["status"] == "draft" and card["sellable"] == 0,
        ok_check["ok"] and ok_check["next"] == "await_james_release",
        not bad_check["ok"] and bad_check["next"] == "stop_at_gate",
        ok_check["locks"] == "0/17",
        not to_collection_source(card, ok_check, c)["ok"],  # 未放行不转源
        not to_collection_source(card, bad_check,
                                 {"james_first_grab_release": True})["ok"],
        to_collection_source(card, ok_check,
                             {"james_first_grab_release": True})["ignited"] is False,
    ]
    print(f"selftest {sum(t)}/{len(t)} sellable=0")
    return all(t)


if __name__ == "__main__":
    import sys
    sys.exit(0 if selftest() else 1)
