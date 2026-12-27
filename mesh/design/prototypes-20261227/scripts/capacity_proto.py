#!/usr/bin/env python3
"""容量压测样机: 10万注册情景模拟, 假设明标, 写先爆判定, 80/90/95护栏, 扩容触发清单.

本地纯模拟, 不接生产、不查CF/D1、不收费. 所有情景参数为假设(assumption=True),
非生产实测; 真数基线只引用 2026-12-26 日结 (读1,563,174/写10,635).
"""
import argparse, json, math

# 假设明标: 以下全部可配, 默认值仅为情景假设
ASSUMPTIONS = {
    "users": 100000,            # James 规模预期: 上线可能爆满10万
    "dau_ratio": 0.2,           # 假设日活率
    "req_per_dau_day": 50,      # 假设人均日请求
    "read_ratio": 0.9,          # 假设读占比
    "peak_factor": 5.0,         # 假设峰值倍数
    "burst_hours": 3.0,         # 假设注册涌入窗
    "read_cap_day": 5_000_000,  # D1免费读上限(日结口径)
    "write_cap_day": 100_000,   # D1免费写上限(假设口径, 待生产回读)
    "write_guard_line": 10_000, # 内部写护栏线(12-26日结越线口径)
}
TIER_MB = {"free": 4, "entry": 300, "medium": 1024, "high": 10240}  # 定版档位可配
TRUE_BASELINE = {"date": "2026-12-26", "reads": 1_563_174, "writes": 10_635,
                 "source": "d1-daily-close-2026-12-26", "assumption": False}

def guard_level(pct):
    """80/90/95 三线护栏."""
    if pct is None or (isinstance(pct, float) and math.isnan(pct)):
        return "unknown"  # fail-closed: 未知不报normal
    return ("stop_nonessential" if pct >= 95 else "degrade" if pct >= 90
            else "warn" if pct >= 80 else "normal")

def scenario(name, **over):
    cfg = {**ASSUMPTIONS, **over}
    if cfg["users"] <= 0 or not (0 < cfg["dau_ratio"] <= 1) or cfg["req_per_dau_day"] <= 0:
        raise ValueError("bad_input")
    if not (0 <= cfg["read_ratio"] <= 1) or cfg["peak_factor"] < 1 or cfg["burst_hours"] <= 0:
        raise ValueError("bad_input")
    if cfg["read_cap_day"] <= 0 or cfg["write_cap_day"] <= 0:
        raise ValueError("bad_cap")
    dau = cfg["users"] * cfg["dau_ratio"]
    req_day = dau * cfg["req_per_dau_day"]
    reads, writes = req_day * cfg["read_ratio"], req_day * (1 - cfg["read_ratio"])
    read_pct = reads / cfg["read_cap_day"] * 100
    write_pct = writes / cfg["write_cap_day"] * 100
    write_guard_pct = writes / cfg["write_guard_line"] * 100
    # 写先爆判定: 写占上限比例高于读, 或写先越内部护栏线
    write_first = write_pct > read_pct or write_guard_pct >= 100 > read_pct
    worst = max(read_pct, write_pct)
    level = guard_level(worst)
    triggers = []
    if level in ("warn", "degrade", "stop_nonessential"):
        triggers.append("usage_warn_report")
    if level in ("degrade", "stop_nonessential"):
        triggers += ["degrade_nonessential", "request_log_grading_agg"]
    if level == "stop_nonessential":
        triggers += ["stop_nonessential_writes", "expansion_ruling_required"]
    if write_first and worst >= 80:
        triggers.append("write_path_governance_first")
    if writes >= cfg["write_guard_line"]:
        triggers.append("write_guard_line_crossed")
    return dict(name=name, assumption=True, users=cfg["users"], dau=round(dau),
                req_day=round(req_day), reads_day=round(reads), writes_day=round(writes),
                read_pct=round(read_pct, 1), write_pct=round(write_pct, 1),
                write_guard_pct=round(write_guard_pct, 1),
                peak_rps=round(req_day / 86400 * cfg["peak_factor"], 2),
                signup_per_s=round(cfg["users"] / (cfg["burst_hours"] * 3600), 2),
                write_first=write_first, level=level, triggers=triggers,
                sellable=0, charging=False)

def run_all():
    return {
        "baseline_true": TRUE_BASELINE,
        "scenarios": [
            scenario("base_100k"),
            scenario("hot_100k", dau_ratio=0.5, req_per_dau_day=200, read_ratio=0.5),
            scenario("burst_signup_100k", burst_hours=1.0, dau_ratio=0.5),
            scenario("calm_10k", users=10000, dau_ratio=0.1, req_per_dau_day=20),
        ],
        "expansion_checklist": [
            "影子计数一额度日对实数后才切分级聚合",
            "写治理: 请求日志分级聚合/presence合并/last_used合并",
            "读治理: integrations/mcp_server_items 缓存",
            "扩容/升级付费档须掌舵人裁(钱保留域), 样机不自开",
            "压测真跑须唯一操作人+隔离环境, 不打生产",
        ],
        "sellable": 0, "charging": False,
    }

def selftest():
    n = 0
    def ok(cond):
        nonlocal n; assert cond; n += 1
    base = scenario("base_100k")
    ok(base["dau"] == 20000 and base["req_day"] == 1_000_000)
    ok(base["reads_day"] == 900_000 and base["writes_day"] == 100_000)
    ok(base["read_pct"] == 18.0 and base["write_pct"] == 100.0)
    ok(base["write_first"] is True)            # 写先爆: 写100% vs 读18%
    ok(base["level"] == "stop_nonessential")
    ok("write_path_governance_first" in base["triggers"])
    ok("expansion_ruling_required" in base["triggers"])
    ok(base["signup_per_s"] == 9.26 and base["assumption"] is True)
    hot = scenario("hot", dau_ratio=0.5, req_per_dau_day=200, read_ratio=0.5)
    ok(hot["level"] == "stop_nonessential" and hot["write_first"] is True)
    calm = scenario("calm", users=10000, dau_ratio=0.1, req_per_dau_day=20)
    ok(calm["level"] == "normal" and calm["triggers"] == [])
    ok(guard_level(79.9) == "normal" and guard_level(80) == "warn")
    ok(guard_level(90) == "degrade" and guard_level(95) == "stop_nonessential")
    ok(guard_level(None) == "unknown" and guard_level(float("nan")) == "unknown")
    read_heavy = scenario("rh", read_ratio=0.999, req_per_dau_day=500)
    ok(read_heavy["write_first"] is False)     # 极端读重才读先爆
    for bad in (dict(users=0), dict(dau_ratio=2), dict(read_cap_day=0)):
        try:
            scenario("bad", **bad); ok(False)
        except ValueError:
            ok(True)
    allr = run_all()
    ok(allr["baseline_true"]["writes"] == 10635 and allr["sellable"] == 0)
    ok(len(allr["scenarios"]) == 4 and len(allr["expansion_checklist"]) == 5)
    print(f"selftest ok pass={n} fail=0 scenarios=4 write_first=base sellable=0")
    return n

if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("--selftest", action="store_true")
    a = ap.parse_args()
    selftest() if a.selftest else print(json.dumps(run_all(), ensure_ascii=False, indent=1))
