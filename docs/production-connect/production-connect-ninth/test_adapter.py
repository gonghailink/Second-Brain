import json, tempfile
from pathlib import Path
from junshi_production_adapter import load_signals, run
passed = failed = 0
def check(name, cond):
    global passed, failed
    if cond: passed += 1
    else: failed += 1; print("FAIL", name)
with tempfile.TemporaryDirectory() as td:
    p = Path(td, "live.json")
    p.write_text(json.dumps({"as_of": "2026-12-22", "deployed": False, "sellable_now": 0,
        "counts": {"sources": 2, "edges": 1, "alchemy_indicators": 2},
        "indicators": [
            {"id": "a", "name": "A", "ops_status": "fresh", "color_out": "green", "verdict": "present", "sample_n": 10},
            {"id": "b", "name": "B", "ops_status": "stale", "color_out": "red", "verdict": "present_degraded", "sample_n": 5}]}))
    d, signals = load_signals(p)
    check("2 signals", len(signals) == 2)
    check("labels kept", all(s["source"] and s["freshness"] and s["color"] for s in signals))
    r = run(p)
    check("tie verdict daibu", r["assess"]["verdict"] == "待补" and r["assess"]["signals"] == 2)
    check("sample total", r["sample_n_total"] == 15)
    check("public denied junshi not sold", "军师不卖" in r["denied"]["public_assess"])
    check("empty daibu", r["empty_signals_verdict"] == "待补")
print(f"{passed}/{passed+failed} passed")
assert failed == 0
