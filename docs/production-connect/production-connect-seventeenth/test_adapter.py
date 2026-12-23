import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from erp_production_adapter import run, classify
r = run()
assert r["letters"] > 200 and r["parse_errors"] == 0
assert r["cmd"] + r["liudi"] == r["letters"] == r["orders"]
assert r["internal"] + r["reserved"] == r["orders"]
assert r["awaiting_approval"] == r["internal"]
assert r["in_progress_reserved_held"] == r["reserved"]
assert sum(r["reserved_by_action"].values()) == r["reserved"]
assert all(r["negative"].values()), r["negative"]
assert r["executed_actions"] == 0
assert classify("备份删包待批") == "delete"
assert classify("普通交付信") == "internal"
print("PASS 10/10", r["letters"], "orders internal", r["internal"], "reserved", r["reserved"])
