#!/usr/bin/env python3
"""Evac step2: membership verdict interface shadow reconciliation.

Shadow computes only, never judges production. Reconcile shadow vs current.
"""
import sys

TIERS = {"free": 0, "entry": 1500, "medium": 3500, "advanced": 7000}
RESERVED = {"call"}


def shadow_verdict(req, state):
    """Membership-system verdict interface (shadow). req: user/tool; state in membership."""
    if not req.get("user") or not req.get("tool"):
        return {"allowed": False, "reason": "bad_request", "tier": None, "switch": None, "judge": "shadow_only"}
    if req["tool"] in RESERVED:
        return {"allowed": False, "reason": "reserved_off", "tier": state.get("tier"), "switch": "off", "judge": "shadow_only"}
    if state.get("sales_stopped") and state.get("tier") != "free":
        return {"allowed": False, "reason": "sales_stopped", "tier": state.get("tier"), "switch": "off", "judge": "shadow_only"}
    if state.get("tier") not in TIERS:
        return {"allowed": False, "reason": "unknown_tier", "tier": None, "switch": None, "judge": "shadow_only"}
    if not state.get("paid") and state["tier"] != "free":
        return {"allowed": False, "reason": "unpaid", "tier": state["tier"], "switch": "off", "judge": "shadow_only"}
    return {"allowed": True, "reason": "ok", "tier": state["tier"], "switch": "on", "judge": "shadow_only"}


def reconcile(pairs):
    """pairs: [(shadow, current)] -> diffs with attribution; shadow never overrides."""
    diffs = []
    for i, (s, c) in enumerate(pairs):
        if s["allowed"] != c["allowed"] or s["reason"] != c["reason"]:
            diffs.append({"i": i, "shadow": s, "current": c, "attribution": "pending_ruling"})
    return {"total": len(pairs), "diff": len(diffs), "diffs": diffs,
            "production_judge": "current_only", "shadow_judges": False}


def gate(cfg):
    if cfg.get("systems") != 4:
        return "systems_not_four"
    if cfg.get("shadow_judges"):
        return "shadow_must_not_judge"
    if cfg.get("dual_judge"):
        return "dual_judge_forbidden"
    if cfg.get("permission_owner") != "membership_system":
        return "permission_not_membership"
    if cfg.get("bus_role") != "wiring_only":
        return "bus_not_wiring_only"
    if cfg.get("address_exposed"):
        return "address_exposed"
    if cfg.get("diff_unattributed", 0) > 0:
        return "diff_unattributed"
    if cfg.get("sellable") and not cfg.get("legal_pass"):
        return "sellable_before_legal"
    if cfg.get("charging") and not cfg.get("first_charge_ruled"):
        return "charging_before_ruling"
    return "ok"


BASE = dict(systems=4, shadow_judges=False, dual_judge=False,
            permission_owner="membership_system", bus_role="wiring_only",
            address_exposed=False, diff_unattributed=0, sellable=0,
            legal_pass=False, charging=False, first_charge_ruled=False)


def selftest():
    cases = []
    def chk(name, cond):
        cases.append((name, bool(cond)))
    paid = {"tier": "medium", "paid": True, "sales_stopped": False}
    v = shadow_verdict({"user": "u1", "tool": "data"}, paid)
    chk("paid_ok", v["allowed"] and v["switch"] == "on" and v["judge"] == "shadow_only")
    chk("unpaid_refused", not shadow_verdict({"user": "u1", "tool": "data"},
        {"tier": "medium", "paid": False})["allowed"])
    chk("free_ok", shadow_verdict({"user": "u1", "tool": "data"},
        {"tier": "free", "paid": False})["allowed"])
    chk("reserved_off", shadow_verdict({"user": "u1", "tool": "call"}, paid)["reason"] == "reserved_off")
    chk("sales_stopped", shadow_verdict({"user": "u1", "tool": "data"},
        {"tier": "entry", "paid": True, "sales_stopped": True})["reason"] == "sales_stopped")
    chk("unknown_tier", shadow_verdict({"user": "u1", "tool": "data"},
        {"tier": "gold", "paid": True})["reason"] == "unknown_tier")
    chk("bad_request", shadow_verdict({}, paid)["reason"] == "bad_request")
    cur_ok = {"allowed": True, "reason": "ok"}
    r = reconcile([(v, cur_ok), (v, cur_ok)])
    chk("reconcile_clean", r["diff"] == 0 and r["production_judge"] == "current_only" and not r["shadow_judges"])
    r2 = reconcile([(v, {"allowed": False, "reason": "unpaid"})])
    chk("reconcile_diff_attributed", r2["diff"] == 1 and r2["diffs"][0]["attribution"] == "pending_ruling")
    chk("gate_ok", gate(BASE) == "ok")
    chk("gate_shadow_judge_refused", gate({**BASE, "shadow_judges": True}) != "ok")
    chk("gate_dual_refused", gate({**BASE, "dual_judge": True}) != "ok")
    chk("gate_perm_bus_refused", gate({**BASE, "permission_owner": "bus"}) != "ok")
    chk("gate_diff_refused", gate({**BASE, "diff_unattributed": 1}) != "ok")
    chk("gate_charging_refused", gate({**BASE, "charging": True}) != "ok")
    bad = [n for n, ok in cases if not ok]
    print(f"selftest {'ok' if not bad else 'FAIL'} {len(cases)-len(bad)}/{len(cases)}"
          " systems=4 shadow_judges=false production_judge=current_only"
          " permission_owner=membership_system bus_role=wiring_only sellable=0 charging=false")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(selftest() if "--selftest" in sys.argv else selftest())
