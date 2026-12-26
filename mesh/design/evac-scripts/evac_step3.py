#!/usr/bin/env python3
"""Evac step3: bus rewires to pull-line, cutover by ONE switch.

Single switch `judge_source` in {current, membership}: exactly one judge
at any moment, never dual-judge. Flip only after shadow reconciliation
diffs are attributed/cleared, in a freeze window, by the sole operator.
After flip the bus is wiring_only: pull line to membership, read verdict,
fail-closed on missing/denied verdict. Old bus face read-only frozen,
not deleted (deletion is a later step after per-face readback).
Rollback: flip back only if no post-cutover writes, else backflow
reconciliation first. Skeleton only; no production cutover performed.
"""
import sys

SWITCH = "judge_source"
VALUES = ("current", "membership")


def gate(cfg):
    if cfg.get("systems") != 4:
        return "systems_not_four"
    if cfg.get("switch_count") != 1:
        return "not_single_switch"
    if cfg.get("judge_source") not in VALUES:
        return "bad_switch_value"
    if cfg.get("dual_judge"):
        return "dual_judge_forbidden"
    if cfg.get("diff_unattributed", 0) > 0:
        return "diff_unattributed_blocks_cutover"
    if not cfg.get("sole_operator"):
        return "no_sole_operator"
    if not cfg.get("freeze_window"):
        return "outside_freeze_window"
    if cfg.get("permission_owner") != "membership_system":
        return "permission_not_membership"
    if cfg.get("switch_owner") != "membership_system":
        return "switch_not_membership"
    if cfg.get("bus_role") != "wiring_only":
        return "bus_not_wiring_only"
    if cfg.get("bus_self_judges"):
        return "bus_must_not_judge"
    if cfg.get("address_exposed"):
        return "address_exposed"
    if cfg.get("delete_old_before_readback"):
        return "delete_before_readback"
    if cfg.get("sellable") and not cfg.get("legal_pass"):
        return "sellable_before_legal"
    if cfg.get("charging") and not cfg.get("first_charge_ruled"):
        return "charging_before_ruling"
    return "ok"


BASE = dict(systems=4, switch_count=1, judge_source="current",
            dual_judge=False, diff_unattributed=0, sole_operator=True,
            freeze_window=True, permission_owner="membership_system",
            switch_owner="membership_system", bus_role="wiring_only",
            bus_self_judges=False, address_exposed=False,
            delete_old_before_readback=False, sellable=0,
            legal_pass=False, charging=False, first_charge_ruled=False)


def cutover(cfg):
    """Flip the single switch current -> membership atomically."""
    verdict = gate(cfg)
    if verdict != "ok":
        return {"flipped": False, "reason": verdict,
                "judge_source": cfg.get("judge_source")}
    if cfg["judge_source"] != "current":
        return {"flipped": False, "reason": "already_membership",
                "judge_source": cfg["judge_source"]}
    return {"flipped": True, "reason": "ok", "judge_source": "membership",
            "old_face": "read_only_frozen", "bus_role": "wiring_only",
            "new_writes_to": "membership_system"}


def rollback(cfg, post_cutover_writes=0, backflow_reconciled=False):
    if cfg.get("judge_source") != "membership":
        return {"rolled_back": False, "reason": "not_cut_over"}
    if post_cutover_writes > 0 and not backflow_reconciled:
        return {"rolled_back": False, "reason": "backflow_reconciliation_first"}
    return {"rolled_back": True, "reason": "ok", "judge_source": "current"}


def bus_can_use(verdict):
    """Bus after rewiring: read membership verdict only, fail-closed."""
    if not verdict:
        return {"allowed": False, "reason": "no_verdict_fail_closed"}
    if verdict.get("judge") != "membership_system":
        return {"allowed": False, "reason": "verdict_not_membership_fail_closed"}
    return {"allowed": bool(verdict.get("allowed")),
            "reason": verdict.get("reason", "denied")}


def selftest():
    cases = []
    def chk(name, cond):
        cases.append((name, bool(cond)))
    r = cutover(dict(BASE))
    chk("flip_ok", r["flipped"] and r["judge_source"] == "membership"
        and r["old_face"] == "read_only_frozen")
    chk("already_membership_noop",
        not cutover(dict(BASE, judge_source="membership"))["flipped"])
    chk("two_switches_refused",
        gate(dict(BASE, switch_count=2)) == "not_single_switch")
    chk("bad_value_refused",
        gate(dict(BASE, judge_source="both")) == "bad_switch_value")
    chk("dual_judge_refused",
        gate(dict(BASE, dual_judge=True)) == "dual_judge_forbidden")
    chk("diff_blocks",
        gate(dict(BASE, diff_unattributed=1))
        == "diff_unattributed_blocks_cutover")
    chk("no_operator_refused",
        gate(dict(BASE, sole_operator=False)) == "no_sole_operator")
    chk("outside_freeze_refused",
        gate(dict(BASE, freeze_window=False)) == "outside_freeze_window")
    chk("permission_bus_refused",
        gate(dict(BASE, permission_owner="bus")) == "permission_not_membership")
    chk("bus_self_judge_refused",
        gate(dict(BASE, bus_self_judges=True)) == "bus_must_not_judge")
    chk("address_refused",
        gate(dict(BASE, address_exposed=True)) == "address_exposed")
    chk("delete_early_refused",
        gate(dict(BASE, delete_old_before_readback=True))
        == "delete_before_readback")
    after = dict(BASE, judge_source="membership")
    chk("rollback_clean_ok", rollback(after)["rolled_back"])
    chk("rollback_writes_blocked",
        not rollback(after, post_cutover_writes=3)["rolled_back"]
        and rollback(after, post_cutover_writes=3,
                     backflow_reconciled=True)["rolled_back"])
    chk("bus_reads_verdict_fail_closed",
        bus_can_use({"allowed": True, "reason": "ok",
                     "judge": "membership_system"})["allowed"]
        and not bus_can_use(None)["allowed"]
        and not bus_can_use({"allowed": True, "reason": "ok",
                             "judge": "bus"})["allowed"])
    chk("sellable_charging_gates",
        gate(dict(BASE, sellable=1)) == "sellable_before_legal"
        and gate(dict(BASE, charging=True)) == "charging_before_ruling")
    failed = [n for n, ok in cases if not ok]
    print(f"selftest {'ok' if not failed else 'FAIL'} "
          f"{len(cases) - len(failed)}/{len(cases)}"
          + (f" failed={failed}" if failed else ""))
    print("switch=judge_source values=current|membership switch_count=1 "
          "systems=4 permission_owner=membership_system "
          "switch_owner=membership_system bus_role=wiring_only "
          "address_exposed=false sellable=0 charging=false")
    return 0 if not failed else 1


if __name__ == "__main__":
    if "--selftest" in sys.argv:
        sys.exit(selftest())
    print(__doc__)
