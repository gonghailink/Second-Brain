from skeleton_gate import evaluate, evaluate_all
cases=[
 ({"id":"ok","interface_card":True,"skeleton_tests":[7,7],"skeleton_true_number":"auth 0->1","ui_started":True}, "PASS"),
 ({"id":"ui-first","interface_card":True,"skeleton_tests":[0,0],"ui_started":True,"skeleton_true_number":"x"}, "BLOCK"),
 ({"id":"no-card","interface_card":False,"skeleton_tests":[3,3],"ui_started":False}, "BLOCK"),
 ({"id":"ui-core","interface_card":True,"skeleton_tests":[3,3],"skeleton_true_number":"x","ui_started":True,"ui_touches_core":True}, "BLOCK"),
 ({"id":"bone-moved","interface_card":True,"skeleton_tests":[3,3],"skeleton_true_number":"x","ui_started":True,"core_hash_before_ui":"a","core_hash_after_ui":"b"}, "WARN"),
 ({"id":"skeleton-only","interface_card":True,"skeleton_tests":[12,12],"ui_started":False}, "PASS"),
]
for item,exp in cases:
    got=evaluate(item)["verdict"]
    assert got==exp,(item,exp,got)
print(f"{len(cases)}/{len(cases)} pass")
