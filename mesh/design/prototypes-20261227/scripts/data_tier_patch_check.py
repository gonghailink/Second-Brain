#!/usr/bin/env python3
"""数据中心档位两案补丁验证: 裁 entry 改本体 / 裁 medium 改骨架.
只在本地副本验证, 不改仓内本体/骨架原件, 不自裁, sellable=0.
案A (裁 entry): entitlement.js data_interface minTier medium->entry (finalized 保留),
  分布注释 entry8/medium15 -> entry9/medium14; data_sale 候选行不动 (另裁).
案B (裁 medium): five_centers.py data tier entry->medium (default_off 不变),
  同步其 selftest 断言; 本体不动.
两案各验 centers_tier_check.evaluate 在对应 ruling 下 data 中心判定.
"""
import difflib, importlib.util, json, subprocess, sys, tempfile
from pathlib import Path

WIKI = Path(__file__).resolve().parent.parent
ENT = Path.home() / "workspace/sb434/src/lib/entitlement.js"
FIVE = WIKI / "scripts/five_centers.py"
WORK = WIKI / "data-tier-patch-work"

def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
    return mod

def make_entry(text):
    old = "Object.freeze({ id: 'data_interface', level: 'advanced', minTier: 'medium', minTierStatus: 'finalized' })"
    new = "Object.freeze({ id: 'data_interface', level: 'advanced', minTier: 'entry', minTierStatus: 'finalized' })"
    assert text.count(old) == 1
    text = text.replace(old, new)
    assert text.count("分布 free6/entry8/medium15") == 1
    return text.replace("分布 free6/entry8/medium15", "分布 free6/entry9/medium14")

def make_medium(text):
    old = '"data":     {"zh":"数据中心","tier":"entry","default_on":False'
    new = '"data":     {"zh":"数据中心","tier":"medium","default_on":False'
    assert text.count(old) == 1
    text = text.replace(old, new)
    old_t = '''    assert not can_open("data","entry")["allowed"]         # 高级默认关
    assert can_open("data","entry",True)["allowed"]'''
    new_t = '''    assert not can_open("data","entry",True)["allowed"]    # 裁 medium 后 entry 不够
    assert not can_open("data","medium")["allowed"]        # 高级默认关
    assert can_open("data","medium",True)["allowed"]'''
    assert text.count(old_t) == 1
    return text.replace(old_t, new_t)

def patch_text(orig, new, path):
    return "".join(difflib.unified_diff(
        orig.splitlines(keepends=True), new.splitlines(keepends=True),
        fromfile=f"a/{path}", tofile=f"b/{path}"))

def apply_check(patch, relpath, orig_text, expect_text):
    """干净副本 git apply --check + apply + cmp 一致."""
    with tempfile.TemporaryDirectory() as td:
        root = Path(td); target = root / relpath
        target.parent.mkdir(parents=True); target.write_text(orig_text)
        pf = root / "x.patch"; pf.write_text(patch)
        subprocess.run(["git", "apply", "--check", str(pf)], cwd=root,
                       check=True, capture_output=True, text=True)
        subprocess.run(["git", "apply", str(pf)], cwd=root,
                       check=True, capture_output=True, text=True)
        return target.read_text() == expect_text

def build():
    ent, five = ENT.read_text(), FIVE.read_text()
    ent_new, five_new = make_entry(ent), make_medium(five)
    WORK.mkdir(exist_ok=True)
    (WORK / "entitlement.js.orig").write_text(ent)
    (WORK / "entitlement-entry.js").write_text(ent_new)
    (WORK / "five_centers.py.orig").write_text(five)
    (WORK / "five_centers-medium.py").write_text(five_new)
    p_entry = patch_text(ent, ent_new, "src/lib/entitlement.js")
    p_medium = patch_text(five, five_new, "wiki/scripts/five_centers.py")
    (WIKI / "data-tier-entry-20261227.patch").write_text(p_entry)
    (WIKI / "data-tier-medium-20261227.patch").write_text(p_medium)
    return ent, five, ent_new, five_new, p_entry, p_medium

def selftest():
    check = load("centers_tier_check", WIKI / "scripts/centers_tier_check.py")
    ent, five, ent_new, five_new, p_entry, p_medium = build()
    n = 0
    def ok(cond):
        nonlocal n; assert cond; n += 1
    # 现状冲突亲核
    centers = check.load_centers(); rows = check.parse_entitlement(ent)
    ok(len(rows) == 29)
    ok(rows["data_interface"] == {"level": "advanced", "minTier": "medium",
                                  "minTierStatus": "finalized"})
    ok(rows["data_sale"]["minTier"] == "medium"
       and rows["data_sale"]["minTierStatus"] == "draft")
    ok(centers["data"]["tier"] == "entry" and centers["data"]["default_on"] is False)
    real = {r["center"]: r for r in check.evaluate(centers, rows)}
    ok(real["data"]["verdict"] == "pending_ruling")
    ok(real["data"]["note"] == "tier_mismatch skeleton=entry entitlement=medium")
    # 裁前两案方向判定 (不自裁, 只示闸向)
    r_e = {r["center"]: r for r in check.evaluate(centers, rows, {"data": "entry"})}
    ok(r_e["data"]["verdict"] == "needs_fix_entitlement")
    r_m = {r["center"]: r for r in check.evaluate(centers, rows, {"data": "medium"})}
    ok(r_m["data"]["verdict"] == "needs_fix_skeleton")
    # 案A 补丁后: 本体 entry/finalized, 骨架不动, 裁 entry -> ok; data_sale 不动
    rows_a = check.parse_entitlement(ent_new)
    ok(len(rows_a) == 29 and rows_a["data_interface"]["minTier"] == "entry"
       and rows_a["data_interface"]["minTierStatus"] == "finalized")
    ok(rows_a["data_sale"] == rows["data_sale"])
    ok({r["center"]: r for r in check.evaluate(centers, rows_a, {"data": "entry"})}
       ["data"]["verdict"] == "ok")
    ok({r["center"]: r for r in check.evaluate(centers, rows_a)}
       ["data"]["verdict"] == "ok")  # 无裁定档位等+finalized
    # 案A 若指挥官反裁 medium: 两面皆不合 -> needs_fix_both (补丁作废信号)
    ok({r["center"]: r for r in check.evaluate(centers, rows_a, {"data": "medium"})}
       ["data"]["verdict"] == "needs_fix_both")
    # 案B 补丁后: 骨架 medium/关, 本体不动, 裁 medium -> ok
    centers_b = load("five_centers_medium", WORK / "five_centers-medium.py").CENTERS
    ok(centers_b["data"]["tier"] == "medium" and centers_b["data"]["default_on"] is False)
    ok({r["center"]: r for r in check.evaluate(centers_b, rows, {"data": "medium"})}
       ["data"]["verdict"] == "ok")
    ok({r["center"]: r for r in check.evaluate(centers_b, rows, {"data": "entry"})}
       ["data"]["verdict"] == "needs_fix_both")
    # 案B 骨架 selftest 亲跑 (子进程)
    out = subprocess.run([sys.executable, str(WORK / "five_centers-medium.py")],
                         capture_output=True, text=True)
    ok(out.returncode == 0 and "selftest ok 5 centers" in out.stdout)
    # 两 patch 干净副本套用 cmp 一致
    ok(apply_check(p_entry, "src/lib/entitlement.js", ent, ent_new))
    ok(apply_check(p_medium, "wiki/scripts/five_centers.py", five, five_new))
    # node --check 案A 本体副本
    out = subprocess.run(["node", "--check", str(WORK / "entitlement-entry.js")],
                         capture_output=True, text=True)
    ok(out.returncode == 0)
    print(f"selftest ok pass={n} fail=0 pending_ruling=data sellable=0")
    print(json.dumps({"entry_patch_bytes": len(p_entry.encode()),
                      "medium_patch_bytes": len(p_medium.encode())}))

if __name__ == "__main__":
    if "--selftest" in sys.argv:
        selftest()
    else:
        build(); print("built patches in", WIKI)
