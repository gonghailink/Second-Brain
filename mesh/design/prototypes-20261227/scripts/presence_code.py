#!/usr/bin/env python3
"""Workbench presence lease (local prototype, not deployed).

Blueprint line: 工作台在场. Lease TTL configurable (default 600s);
fresh threshold configurable (A180/B330 pending ruling, default B330
leaning, never hard-coded as final). Paired-fresh is a phase signal,
never a stall verdict alone. production_ready=False.
"""
import sys

DEFAULTS = {"lease_ttl_s": 600, "fresh_s": 330, "fresh_options_s": (180, 330)}


class Presence:
    def __init__(self, cfg=None):
        self.cfg = {**DEFAULTS, **(cfg or {})}
        self.leases = {}  # seat -> {expires_at, heartbeat_at, artifact}

    def heartbeat(self, seat, now, artifact=None):
        if not seat:
            return {"ok": False, "reason": "no_seat"}
        self.leases[seat] = {"heartbeat_at": now,
                             "expires_at": now + self.cfg["lease_ttl_s"],
                             "artifact": artifact}
        return {"ok": True, "seat": seat, "expires_at": self.leases[seat]["expires_at"]}

    def status(self, seat, now):
        lease = self.leases.get(seat)
        if not lease:
            return {"seat": seat, "present": False, "fresh": False, "reason": "no_lease"}
        age = now - lease["heartbeat_at"]
        present = now < lease["expires_at"]
        return {"seat": seat, "present": present, "age_s": age,
                "fresh": present and age <= self.cfg["fresh_s"],
                "artifact": lease["artifact"],
                "production_ready": False}

    def paired_fresh(self, seats, now):
        states = [self.status(s, now) for s in seats]
        return {"paired_fresh": bool(states) and all(s["fresh"] for s in states),
                "states": states, "stall_verdict": None,
                "note": "paired_fresh is phase only, never stall alone"}

    def expire(self, now):
        gone = [s for s, l in self.leases.items() if now >= l["expires_at"]]
        for s in gone:
            del self.leases[s]
        return {"expired": gone}


def selftest():
    checks = []
    p = Presence()
    checks.append(p.heartbeat("liudi", 1000, "a.py")["ok"])
    checks.append(p.status("liudi", 1100)["fresh"] is True)
    checks.append(p.status("liudi", 1400)["fresh"] is False)      # age400 > 330
    checks.append(p.status("liudi", 1400)["present"] is True)     # lease still valid
    checks.append(p.status("liudi", 1601)["present"] is False)    # lease expired
    checks.append(p.status("ghost", 1000)["present"] is False)
    checks.append(p.heartbeat("", 1000)["ok"] is False)
    p.heartbeat("deeprhys", 1050, "b.py")
    checks.append(p.paired_fresh(["liudi", "deeprhys"], 1100)["paired_fresh"] is True)
    checks.append(p.paired_fresh(["liudi", "deeprhys"], 1500)["paired_fresh"] is False)
    checks.append(p.paired_fresh(["liudi"], 1100)["stall_verdict"] is None)
    # configurable thresholds: A180 stricter than B330, ruling pending
    pa = Presence({"fresh_s": 180})
    pa.heartbeat("liudi", 1000)
    checks.append(pa.status("liudi", 1250)["fresh"] is False)
    checks.append(p.status("liudi", 1250)["fresh"] is True)
    checks.append(p.status("liudi", 1100)["production_ready"] is False)
    checks.append(set(p.expire(2000)["expired"]) == {"liudi", "deeprhys"})
    n = sum(checks)
    print(f"selftest {n}/{len(checks)}")
    return 0 if n == len(checks) else 1


if __name__ == "__main__":
    sys.exit(selftest() if "--selftest" in sys.argv else selftest())
