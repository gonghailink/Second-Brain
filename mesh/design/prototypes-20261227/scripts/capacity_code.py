#!/usr/bin/env python3
"""Capacity guardrails for 100k-user scale (blueprint: 容量十万).
Local prototype only: no load test, assumptions labelled, not deployed.
Thresholds 80/90/95% configurable, never hard-coded into callers.
"""
DEFAULTS = {"target_users": 100000, "warn": 0.80, "degrade": 0.90, "stop": 0.95,
            "reads_per_user_day": 50, "writes_per_user_day": 5,
            "read_quota_day": 5000000, "write_quota_day": 100000}

def level(ratio, cfg=DEFAULTS):
    if ratio >= cfg["stop"]: return "stop_nonessential"
    if ratio >= cfg["degrade"]: return "degrade"
    if ratio >= cfg["warn"]: return "warn"
    return "ok"

def project(users, cfg=DEFAULTS):
    reads = users * cfg["reads_per_user_day"]
    writes = users * cfg["writes_per_user_day"]
    rr, wr = reads / cfg["read_quota_day"], writes / cfg["write_quota_day"]
    first = "writes" if wr > rr else "reads"
    return {"users": users, "reads_day": reads, "writes_day": writes,
            "read_ratio": round(rr, 4), "write_ratio": round(wr, 4),
            "level": level(max(rr, wr), cfg), "explodes_first": first,
            "assumptions_labelled": True, "load_tested": False,
            "sellable": 0, "charging": False}

def admit(users, essential=True, cfg=DEFAULTS):
    p = project(users, cfg)
    if p["level"] == "stop_nonessential" and not essential:
        return {"admitted": False, "reason": "capacity_stop", **p}
    if users > cfg["target_users"] and not essential:
        return {"admitted": False, "reason": "over_target_queue", **p}
    return {"admitted": True, "reason": p["level"], **p}

def selftest():
    t = []
    t.append(level(0.5) == "ok"); t.append(level(0.85) == "warn")
    t.append(level(0.92) == "degrade"); t.append(level(0.99) == "stop_nonessential")
    p = project(100000); t.append(p["users"] == 100000)
    t.append(p["explodes_first"] == "writes")  # write quota tighter
    t.append(admit(1000)["admitted"] is True)
    t.append(admit(100000, essential=False)["admitted"] is False)
    t.append(admit(100000, essential=True)["admitted"] is True)
    t.append(project(100000, {**DEFAULTS, "target_users": 200000})["sellable"] == 0)
    print(f"selftest {sum(t)}/{len(t)}")
    return 0 if all(t) else 1

if __name__ == "__main__":
    raise SystemExit(selftest())
