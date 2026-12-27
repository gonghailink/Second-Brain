#!/usr/bin/env python3
"""撤离第6步验收代码v2: 六步实物+影子未归因0+回滚单开关+地址零外露+指挥官回读, 缺一不销, 不自销账。"""
import sys, json
STEPS=["step1_inventory","step2_shadow","step3_cutover","step4_loop","step5_page_removed","step6_commander_readback"]
def accept(ev):
    if ev.get("systems",4)!=4: return False,"not_four_systems"
    for s in STEPS:
        if not ev.get(s): return False,f"missing_{s}"
    if ev.get("self_close"): return False,"self_close_forbidden"
    if ev.get("unattributed",1)!=0: return False,"unattributed_not_zero"
    if ev.get("dual_write"): return False,"dual_write_forbidden"
    if not ev.get("rollback_single_switch"): return False,"rollback_missing"
    if ev.get("address_exposed"): return False,"address_exposed"
    if not ev.get("cutover_approved_by_james"): return False,"cutover_no_james_approval"
    if ev.get("sellable",0) and not ev.get("legal"): return False,"sellable_before_legal"
    if ev.get("charging") and not ev.get("first_charge_ruled"): return False,"charging_before_ruling"
    if ev.get("strategist_api_sold"): return False,"strategist_api_never_sold"
    return True,"ready_for_commander_close"
def selftest():
    full={s:True for s in STEPS}|{"systems":4,"unattributed":0,"rollback_single_switch":True,"cutover_approved_by_james":True}
    cases=[(accept(full)[0],True),(accept({})[0],False),
      (accept({**full,"step6_commander_readback":False})[0],False),
      (accept({**full,"unattributed":3})[0],False),
      (accept({**full,"dual_write":True})[0],False),
      (accept({**full,"address_exposed":True})[0],False),
      (accept({**full,"cutover_approved_by_james":False})[0],False),
      (accept({**full,"rollback_single_switch":False})[0],False),
      (accept({**full,"self_close":True})[0],False),
      (accept({**full,"sellable":1})[0],False),
      (accept({**full,"strategist_api_sold":True})[0],False),
      (accept({**full,"systems":5})[0],False)]
    ok=sum(a==b for a,b in cases)
    cur={s:True for s in STEPS[:5]}|{"step6_commander_readback":False,"unattributed":0,"rollback_single_switch":True}
    print(f"selftest {ok}/{len(cases)} current={accept(cur)} sellable=0 charging=false")
    return 0 if ok==len(cases) else 1
if __name__=="__main__":
    sys.exit(selftest() if "--selftest" in sys.argv else (print(json.dumps(accept(json.load(sys.stdin)))) or 0))
