"""Skeleton-first gate: deterministic, 0 model hops.
Declaration per work item:
 {id, interface_card:bool, skeleton_tests:[passed,total], skeleton_true_number:str,
  ui_started:bool, ui_touches_core:bool, core_hash_before_ui:str, core_hash_after_ui:str}
Rules:
 R1 no interface card -> BLOCK (bone shape undefined)
 R2 ui_started and skeleton tests not all-pass (or total==0) -> BLOCK ui-before-bone
 R3 ui_started and no skeleton_true_number delta stated -> BLOCK
 R4 ui_touches_core -> BLOCK (UI must attach, not rewrite bone)
 R5 core hash changed during UI phase (both present, differ) -> WARN bone-moved
 else PASS
"""
def evaluate(item):
    v=[]
    if not item.get("interface_card"):
        v.append(("BLOCK","R1-no-interface-card"))
    p,t=(item.get("skeleton_tests") or [0,0])
    if item.get("ui_started") and (t==0 or p<t):
        v.append(("BLOCK","R2-ui-before-skeleton-pass"))
    if item.get("ui_started") and not item.get("skeleton_true_number"):
        v.append(("BLOCK","R3-no-skeleton-true-number"))
    if item.get("ui_touches_core"):
        v.append(("BLOCK","R4-ui-touches-core"))
    a,b=item.get("core_hash_before_ui"),item.get("core_hash_after_ui")
    if a and b and a!=b:
        v.append(("WARN","R5-bone-moved-during-ui"))
    if any(s=="BLOCK" for s,_ in v):
        verdict="BLOCK"
    elif v:
        verdict="WARN"
    else:
        verdict="PASS"
    return {"id":item.get("id"),"verdict":verdict,"violations":[r for _,r in v]}
def evaluate_all(items):
    out=[evaluate(i) for i in items]
    return {"total":len(out),
            "pass":sum(1 for o in out if o["verdict"]=="PASS"),
            "warn":sum(1 for o in out if o["verdict"]=="WARN"),
            "block":sum(1 for o in out if o["verdict"]=="BLOCK"),
            "items":out}
if __name__=="__main__":
    import json,sys
    data=json.load(open(sys.argv[1]))
    print(json.dumps(evaluate_all(data),ensure_ascii=False,indent=2))
