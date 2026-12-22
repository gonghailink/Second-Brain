from health import Health
h=Health()
assert h.check("team",{"d1_write_pct":4,"d1_read_pct":12,"embedding":"ok"})["ok"]
assert "d1_write_warn" in h.check("admin",{"d1_write_pct":75})["alarms"]
assert "d1_write_circuit" in h.check("team",{"d1_write_pct":95})["alarms"]
assert "embedding_degraded" in h.check("team",{"embedding":"degraded"})["alarms"]
try: h.check("public",{}); assert False
except PermissionError: pass
assert len(h.audit_log())==4
print("5/5")
