#!/usr/bin/env python3
"""X 订阅阀门样机（本地纯逻辑，不真订阅、不联网、不发信）。

口径（James 2026-12-12 用量防爆护栏）：
- X 订阅每天每类一封汇总；
- 常态每类前 5 条；用量 80% 前 3 条；90% 前 1 条+标题；95% 停汇总只保异常；
- 开关默认关（fail-closed）：未开开关一律不汇总、不发。
用量百分比由调用方喂入（CF/DB 读写用量），本样机不查生产、不冒充已接自动阀门。
"""
import sys

SWITCH_DEFAULT = "off"
SELLABLE = 0

# (用量下限%, 每类条数, 是否只标题, 是否停汇总)
BANDS = [
    (95.0, 0, False, True),    # 停汇总，只保异常
    (90.0, 1, True, False),    # 前1条+标题
    (80.0, 3, False, False),   # 前3条
    (0.0, 5, False, False),    # 常态前5条
]


def band_for(usage_pct):
    if usage_pct is None or not isinstance(usage_pct, (int, float)):
        return None  # 用量未知 fail-closed
    if usage_pct < 0 or usage_pct > 1000:
        return None
    for floor, limit, title_only, stopped in BANDS:
        if usage_pct >= floor:
            return {"floor": floor, "limit": limit,
                    "title_only": title_only, "stopped": stopped}
    return None


def summarize(categories, usage_pct, switch=SWITCH_DEFAULT, date=None):
    """categories: {类名: [ {title, anomaly?bool, ...}, ... ]}（已按重要性排序）
    返回每日汇总包：每类至多一封。"""
    if switch != "on":
        return {"ok": False, "reason": "switch_off_default", "letters": [],
                "sellable": SELLABLE}
    band = band_for(usage_pct)
    if band is None:
        return {"ok": False, "reason": "usage_unknown_fail_closed",
                "letters": [], "sellable": SELLABLE}
    if not isinstance(categories, dict) or not categories:
        return {"ok": False, "reason": "no_categories", "letters": [],
                "sellable": SELLABLE}
    letters = []
    for cat in sorted(categories):
        items = categories[cat] or []
        anomalies = [i for i in items if isinstance(i, dict) and i.get("anomaly")]
        if band["stopped"]:
            # 95%：停汇总，只保异常（异常单独成封，无异常不发）
            if anomalies:
                letters.append({"category": cat, "date": date, "kind": "anomaly_only",
                                "items": [{"title": a.get("title", "")} for a in anomalies]})
            continue
        picked = []
        for it in items[:band["limit"]]:
            if not isinstance(it, dict) or not it.get("title"):
                continue
            if band["title_only"]:
                picked.append({"title": it["title"]})
            else:
                picked.append({"title": it["title"],
                               "summary": it.get("summary", ""),
                               "anomaly": bool(it.get("anomaly"))})
        # 异常永不被条数阀门吞掉：未入选异常补进本类封尾
        picked_titles = {p["title"] for p in picked}
        for a in anomalies:
            if a.get("title") and a["title"] not in picked_titles:
                picked.append({"title": a["title"], "anomaly": True,
                               "overflow_anomaly": True})
        if picked:
            letters.append({"category": cat, "date": date, "kind": "daily_summary",
                            "limit": band["limit"], "title_only": band["title_only"],
                            "items": picked})
    return {"ok": True, "usage_pct": usage_pct, "band_floor": band["floor"],
            "letters": letters, "letters_per_category_max": 1,
            "sellable": SELLABLE}


def selftest():
    cats = {
        "ai": [{"title": f"ai-{i}", "summary": "s"} for i in range(8)],
        "data": [{"title": f"data-{i}", "summary": "s"} for i in range(4)],
        "ops": [{"title": "ops-0", "summary": "s"},
                {"title": "ops-alert", "summary": "s", "anomaly": True}],
    }
    checks = []
    def chk(name, cond):
        checks.append((name, bool(cond)))

    r = summarize(cats, 10)  # 开关默认关
    chk("switch_default_off", not r["ok"] and r["reason"] == "switch_off_default")
    r = summarize(cats, None, switch="on")
    chk("usage_unknown_fail_closed", not r["ok"])
    r = summarize(cats, 10, switch="on", date="2026-12-27")
    by = {l["category"]: l for l in r["letters"]}
    chk("normal_top5", len(by["ai"]["items"]) == 5)
    chk("one_letter_per_category", len(r["letters"]) == 3)
    chk("normal_keeps_summary", by["ai"]["items"][0].get("summary") == "s")
    r = summarize(cats, 80, switch="on")
    by = {l["category"]: l for l in r["letters"]}
    chk("band80_top3", len(by["ai"]["items"]) == 3 and by["ai"]["limit"] == 3)
    r = summarize(cats, 89.9, switch="on")
    chk("band80_below90", r["band_floor"] == 80.0)
    r = summarize(cats, 90, switch="on")
    by = {l["category"]: l for l in r["letters"]}
    chk("band90_top1_title_only",
        by["ai"]["items"] == [{"title": "ai-0"}] and by["ai"]["title_only"])
    chk("band90_anomaly_overflow_kept",
        any(i.get("overflow_anomaly") for i in by["ops"]["items"]))
    r = summarize(cats, 95, switch="on")
    chk("band95_stop_summary_anomaly_only",
        len(r["letters"]) == 1 and r["letters"][0]["kind"] == "anomaly_only"
        and r["letters"][0]["category"] == "ops")
    r = summarize({"ai": cats["ai"]}, 99, switch="on")
    chk("band95_no_anomaly_no_letter", r["ok"] and r["letters"] == [])
    r = summarize({}, 10, switch="on")
    chk("empty_categories_rejected", not r["ok"])
    chk("sellable_locked_0", summarize(cats, 10, switch="on")["sellable"] == 0)
    passed = sum(1 for _, ok in checks if ok)
    for name, ok in checks:
        if not ok:
            print(f"FAIL {name}")
    print(f"selftest {'ok' if passed == len(checks) else 'FAIL'} "
          f"pass={passed} fail={len(checks)-passed} bands=5/3/1+title/stop "
          f"switchDefault=off sellable=0")
    return 0 if passed == len(checks) else 1


if __name__ == "__main__":
    if "--selftest" in sys.argv:
        sys.exit(selftest())
    print("xvalve_proto: local prototype, switch default off, use --selftest")
