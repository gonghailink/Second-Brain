#!/usr/bin/env python3
"""D1 写治理探针 · api_key_request_logs 分级聚合影子计数模拟。

边界：
- 只做本地影子计数模拟：不查 CF/D1、不改 gw、不碰生产、不碰凭证。
- 基线真数：2026-12-26 约 18:37 CST D1 日结（额度日 08:00 重置，
  取数时全日未封口）：总写 10,635（越 10,000 线）、gw 写 9,687
  （越 8,500 线）、api_key_request_logs INSERT 5,210 行 / 521 次执行。
- 分级聚合口径（影子方案，待指挥官裁定后才许施工）：
  错误/限流/鉴权失败全量明细；成功请求按 (key, 小时桶) 聚合，
  每桶每轮 flush 一次 upsert 写；成功明细抽样率可调（默认 0）。
- 投影因子全部是情景假设、明标在 ASSUMPTIONS，不是实测；
  真上线后以同口径日结回读对投影，偏差归因后才算数。
- 回滚开关：mode=full 即全量写（回滚态），mode=graded 才聚合；
  默认 full（影子计数不改变现行写路径），切 graded 须裁定。
- 护栏 80/90/95（定版口径）：<80 normal / 80-90 warn /
  90-95 degrade / >=95 stop；未知用量 fail-closed 报 unknown，
  不冒充 normal。
"""
import argparse
import hashlib
import json
import math
import sys

BASELINE = {  # 2026-12-26 日结真数，来源见文件头
    "total_writes": 10635,
    "gw_writes": 9687,
    "log_insert_rows": 5210,
    "log_insert_execs": 521,
}
TOTAL_LINE = 10000   # 总写线（日结口径）
GW_LINE = 8500       # gw 写线（日结口径）

ASSUMPTIONS = {
    "bucket": "key+hour（成功请求聚合桶）",
    "flush_writes_per_bucket": 1,      # 假设：每桶每小时 flush 一次 upsert
    "success_detail_sample_rate": 0.0,  # 假设：成功明细抽样率，默认不留
    "detail_statuses": ["error", "rate_limited", "auth_failed"],  # 全量明细
    "synthetic_traffic": "合成流量形状仅验计数逻辑，非生产流量分布",
    "projection": "日志写按影子比例缩放基线 5,210，其余写面不变（保守）",
}

DETAIL_STATUSES = frozenset(ASSUMPTIONS["detail_statuses"])


def gen_synthetic(n_keys=12, hours=24):
    """确定性合成流量：成功为主，错误/限流/鉴权失败稀疏。非生产分布。"""
    events = []
    for k in range(n_keys):
        for h in range(hours):
            n_success = 5 + ((k * 7 + h * 3) % 11)          # 5..15
            events.extend({"key": f"key{k}", "hour": h, "status": "success"}
                          for _ in range(n_success))
            if (k + h) % 17 == 0:
                events.append({"key": f"key{k}", "hour": h, "status": "error"})
            if (k * 3 + h) % 29 == 0:
                events.append({"key": f"key{k}", "hour": h, "status": "rate_limited"})
            if (k + h * 5) % 41 == 0:
                events.append({"key": f"key{k}", "hour": h, "status": "auth_failed"})
    return events


def _sampled(event, rate):
    """确定性抽样：同事件恒同判定，不用随机。"""
    if rate <= 0:
        return False
    if rate >= 1:
        return True
    digest = hashlib.sha256(
        f"{event['key']}|{event['hour']}|{event['status']}".encode()).digest()
    return (int.from_bytes(digest[:4], "big") % 10000) < rate * 10000


def count_writes(events, mode="full", sample_rate=0.0):
    """影子计数：full=每事件一写；graded=明细写 + 聚合桶写。"""
    if mode not in ("full", "graded"):
        raise ValueError(f"mode must be full|graded: {mode!r}")
    if not 0.0 <= sample_rate <= 1.0:
        raise ValueError(f"sample_rate out of [0,1]: {sample_rate}")
    for e in events:
        if not all(f in e for f in ("key", "hour", "status")):
            raise ValueError(f"event missing fields: {e!r}")
    if mode == "full":
        return {"mode": mode, "writes": len(events), "detail_writes": len(events),
                "bucket_writes": 0, "buckets": 0}
    detail = 0
    buckets = set()
    for e in events:
        if e["status"] in DETAIL_STATUSES or _sampled(e, sample_rate):
            detail += 1
        if e["status"] == "success":
            buckets.add((e["key"], e["hour"]))
    bucket_writes = len(buckets) * ASSUMPTIONS["flush_writes_per_bucket"]
    return {"mode": mode, "writes": detail + bucket_writes,
            "detail_writes": detail, "bucket_writes": bucket_writes,
            "buckets": len(buckets)}


def guardrail(pct):
    """80/90/95 护栏；pct 为用量占线百分比，None=未知 fail-closed。"""
    if pct is None:
        return "unknown"
    if pct < 0:
        raise ValueError("pct must be >= 0")
    if pct >= 95:
        return "stop"
    if pct >= 90:
        return "degrade"
    if pct >= 80:
        return "warn"
    return "normal"


def project(events, mode="graded", sample_rate=0.0, baseline=BASELINE):
    """把影子比例投影到 12-26 基线：只缩放日志写面，其余不变（保守）。"""
    full = count_writes(events, "full", sample_rate)
    chosen = count_writes(events, mode, sample_rate)
    if full["writes"] == 0:
        raise ValueError("empty traffic: ratio undefined, fail-closed")
    ratio = chosen["writes"] / full["writes"]
    log_after = math.ceil(baseline["log_insert_rows"] * ratio)
    saved = baseline["log_insert_rows"] - log_after
    gw_after = baseline["gw_writes"] - saved
    total_after = baseline["total_writes"] - saved
    return {
        "mode": mode,
        "shadow_full_writes": full["writes"],
        "shadow_chosen_writes": chosen["writes"],
        "shadow_detail_writes": chosen["detail_writes"],
        "shadow_bucket_writes": chosen["bucket_writes"],
        "shadow_buckets": chosen["buckets"],
        "ratio": round(ratio, 4),
        "log_rows_before": baseline["log_insert_rows"],
        "log_rows_after": log_after,
        "saved_rows": saved,
        "gw_before": baseline["gw_writes"], "gw_after": gw_after,
        "gw_pct_of_line": round(gw_after / GW_LINE * 100, 1),
        "gw_guardrail": guardrail(gw_after / GW_LINE * 100),
        "total_before": baseline["total_writes"], "total_after": total_after,
        "total_pct_of_line": round(total_after / TOTAL_LINE * 100, 1),
        "total_guardrail": guardrail(total_after / TOTAL_LINE * 100),
        "assumptions": ASSUMPTIONS,
        "sellable": 0,
    }


def _selftest():
    events = gen_synthetic()
    cases = []

    def check(name, cond):
        cases.append((name, bool(cond)))

    full = count_writes(events, "full")
    graded = count_writes(events, "graded")
    check("full=事件数", full["writes"] == len(events) and full["bucket_writes"] == 0)
    check("graded<full", 0 < graded["writes"] < full["writes"])
    check("桶数=key*hour", graded["buckets"] == 12 * 24)
    n_detail = sum(1 for e in events if e["status"] in DETAIL_STATUSES)
    check("明细=非成功全量", graded["detail_writes"] == n_detail and n_detail > 0)
    check("graded=明细+桶", graded["writes"] == graded["detail_writes"] + graded["bucket_writes"])
    # 回滚开关：mode=full 即全量，投影零节省
    rb = project(events, mode="full")
    check("回滚full零节省", rb["saved_rows"] == 0 and rb["total_after"] == 10635)
    check("基线总写越线stop", rb["total_guardrail"] == "stop"
          and rb["total_pct_of_line"] == 106.3)
    p = project(events, mode="graded")
    check("投影日志缩减", 0 < p["log_rows_after"] < 5210 and p["saved_rows"] > 0)
    check("投影对平", p["gw_after"] == 9687 - p["saved_rows"]
          and p["total_after"] == 10635 - p["saved_rows"])
    check("投影回线下", p["gw_after"] < GW_LINE and p["total_after"] < TOTAL_LINE)
    # 抽样率调高只增明细写、不减
    s = count_writes(events, "graded", sample_rate=0.5)
    check("抽样增写", graded["writes"] < s["writes"] <= full["writes"] + graded["bucket_writes"])
    # 护栏边界
    check("护栏79.9normal", guardrail(79.9) == "normal")
    check("护栏80warn", guardrail(80) == "warn" and guardrail(89.9) == "warn")
    check("护栏90degrade", guardrail(90) == "degrade" and guardrail(94.9) == "degrade")
    check("护栏95stop", guardrail(95) == "stop")
    check("护栏未知fail-closed", guardrail(None) == "unknown")
    # 非法输入拒绝
    for bad in (lambda: count_writes(events, "bogus"),
                lambda: count_writes(events, "graded", sample_rate=1.5),
                lambda: count_writes([{"key": "k"}], "graded"),
                lambda: project([], "graded"),
                lambda: guardrail(-1)):
        try:
            bad()
            check("非法输入应拒", False)
        except ValueError:
            check("非法输入应拒", True)
    ok = all(c for _, c in cases)
    failed = [n for n, c in cases if not c]
    print(f"selftest {'ok' if ok else 'FAIL'} {sum(c for _, c in cases)}/{len(cases)}"
          + (f" failed={failed}" if failed else ""))
    print(json.dumps({"synthetic_events": len(events), "full": full,
                      "graded": graded, "projection": p},
                     ensure_ascii=False, indent=1))
    return 0 if ok else 1


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--selftest", action="store_true")
    ap.add_argument("--mode", default="graded", choices=("full", "graded"))
    ap.add_argument("--sample-rate", type=float, default=0.0)
    a = ap.parse_args()
    if a.selftest:
        raise SystemExit(_selftest())
    print(json.dumps(project(gen_synthetic(), a.mode, a.sample_rate),
                     ensure_ascii=False, indent=1))
