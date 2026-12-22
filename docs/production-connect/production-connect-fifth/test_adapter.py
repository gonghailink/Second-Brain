import json, tempfile
from pathlib import Path
from audit_production_adapter import load_letters, run

passed = failed = 0
def check(name, cond):
    global passed, failed
    if cond: passed += 1
    else: failed += 1; print("FAIL", name)

with tempfile.TemporaryDirectory() as td:
    Path(td, "CMD202612220001.json").write_text(json.dumps(
        {"id": "CMD202612220001", "from_member": "commander", "switch_word": "开工", "title": "t", "ts_bj": "2026-12-22T01:00:00+08:00"}))
    Path(td, "LIUDI20261222001.json").write_text(json.dumps(
        {"id": "LIUDI20261222001", "from_member": "liudi", "switch_word": "交付", "title": "u", "ts_bj": "2026-12-22T02:00:00+08:00"}))
    Path(td, "BAD.json").write_text("{not json")
    letters = load_letters(td)
    check("3 files seen", len(letters) == 3)
    check("parse error flagged", sum(1 for x in letters if x.get("parse_error")) == 1)
    r = run(td)
    check("chain ok 2 entries", r["chain"]["ok"] and r["chain"]["entries"] == 2)
    check("by actor", r["by_actor"] == {"commander": 1, "liudi": 1})
    check("public denied", r["denied"]["public_query"] == "PERMISSION_DENIED")
    check("delete reserved", r["denied"]["delete"] == "APPEND_ONLY_DELETE_RESERVED")

print(f"{passed}/{passed+failed} passed")
assert failed == 0
