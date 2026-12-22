import sys, pathlib, json, tempfile
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from collab_production_adapter import run
passed = 0
def ok(cond, name):
    global passed
    assert cond, name
    passed += 1
    print("PASS", name)
with tempfile.TemporaryDirectory() as td:
    p = pathlib.Path(td)
    (p / "CMD1.json").write_text(json.dumps({"id": "CMD1", "title": "开工信", "from_member": "commander", "switch_word": "开工", "ts_bj": "2026-12-22T01:00:00+08:00"}), encoding="utf-8")
    (p / "LIUDI1.json").write_text(json.dumps({"id": "LIUDI1", "title": "回信", "switch_word": "敲门", "ts_bj": "2026-12-22T02:00:00+08:00"}), encoding="utf-8")
    (p / "BAD.json").write_text("{not json", encoding="utf-8")
    r = run(p)
    ok(r["ledger_files"] == 3 and r["letters_parsed"] == 2, "坏信隔离不崩")
    ok(r["posted"] == 2 and r["by_actor"] == {"commander": 1, "liudi": 1}, "双席入账")
    ok(r["switch_mapped"] == {"开工": 1} and r["switch_unmapped_kept_as_plain"] == {"敲门": 1}, "开关词映射/未映射降普通")
    ok(r["idempotent_ok"] and r["poll_tail_empty"], "幂等+游标")
    ok("outsider_poll" in r["denied"], "非成员拒读")
    ok(r["realtime_tier"] == "poll_2min", "明标轮询非真实时")
print(f"{passed}/{passed} pass")
