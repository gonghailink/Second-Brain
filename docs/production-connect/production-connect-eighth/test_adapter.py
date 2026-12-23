import json, pathlib, sys, tempfile
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from chart_production_adapter import run
passed = 0
def ok(cond, name):
    global passed; assert cond, name; passed += 1; print("PASS", name)
with tempfile.TemporaryDirectory() as td:
    p = pathlib.Path(td)
    (p/"CMD1.json").write_text(json.dumps({"id":"CMD1","from_member":"commander","ts_bj":"2026-12-22T01:10:00+08:00"}))
    (p/"CMD2.json").write_text(json.dumps({"id":"CMD2","from_member":"commander","ts_bj":"2026-12-22T01:40:00+08:00"}))
    (p/"LIUDI1.json").write_text(json.dumps({"id":"LIUDI1","ts_bj":"2026-12-22T02:05:00+08:00"}))
    (p/"BAD.json").write_text("{not json")
    r = run(p)
    ok(r["ledger_files"]==4 and r["letters_parsed"]==3 and len(r["parse_errors"])==1, "坏信隔离")
    ok(r["hourly_series"]==[{"hour":"2026-12-22T01","letters":2},{"hour":"2026-12-22T02","letters":1}], "逐时序列对平")
    ok(r["by_actor"]=={"commander":2,"liudi":1}, "双席计数")
    ok(r["render_line"]["ok"] and r["render_line"]["chart"]=="line" and r["render_line"]["points"]==2, "折线渲染")
    ok(r["render_bar"]["ok"] and r["render_bar"]["chart"]=="bar", "柱图渲染")
    ok(r["denied"]["trade"]=="view_only_no_trading", "交易红线拒")
    ok(r["denied"]["user_source_no_key"]=="user_key_ref_required", "用户源无钥匙指针拒")
    ok(r["denied"]["mother_by_user"]=="mother_platform_only", "母体源仅平台")
    ok(r["denied"]["no_freshness"]=="freshness_required" and r["denied"]["no_color"]=="bazi_color_required", "新鲜度与八维色必带")
print(f"ALL PASS {passed}/9")
