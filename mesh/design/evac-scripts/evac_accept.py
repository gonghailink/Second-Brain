#!/usr/bin/env python3
"""撤离六步验收闸: 实物齐+指挥官回读才销账, 缺一不销, 不自销账。"""
import sys
STEPS = ["step1_inventory","step2_shadow","step3_cutover","step4_loop","step5_page_removed","step6_commander_readback"]
def accept(ev, systems=4, sellable=0, charging=False, legal=False, first_charge_ruled=False):
    if systems != 4: return False, "not_four_systems"
    for s in STEPS:
        if not ev.get(s): return False, f"missing_{s}"
    if ev.get("self_close"): return False, "self_close_forbidden"
    if sellable and not legal: return False, "sellable_before_legal"
    if charging and not first_charge_ruled: return False, "charging_before_ruling"
    return True, "ready_for_commander_close"
def selftest():
    full = {s: True for s in STEPS}
    cases = [
        (accept(full)[0], True),
        (accept({})[0], False),
        (accept({**full, "step6_commander_readback": False})[0], False),
        (accept({**full, "step1_inventory": False})[0], False),
        (accept({**full, "step5_page_removed": False})[0], False),
        (accept({**full, "self_close": True})[0], False),
        (accept(full, systems=5)[0], False),
        (accept(full, sellable=1)[0], False),
        (accept(full, charging=True)[0], False),
        (accept(full, sellable=1, legal=True, charging=True, first_charge_ruled=True)[0], True),
    ]
    ok = sum(1 for a,b in cases if a==b)
    # current true state: step1-5 skeleton evidence, step6 not yet
    cur = {s: True for s in STEPS[:5]}; cur["step6_commander_readback"]=False
    print(f"selftest ok {ok}/{len(cases)} current={accept(cur)} systems=4 sellable=0 charging=false")
    return 0 if ok==len(cases) else 1
if __name__ == "__main__":
    sys.exit(selftest() if "--selftest" in sys.argv else 0)
