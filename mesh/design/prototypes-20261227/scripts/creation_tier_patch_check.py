#!/usr/bin/env python3
"""创作中心档位两案补丁验证: 裁 entry 改本体 / 裁 free 改骨架.
只在本地副本验证, 不改仓内本体/骨架原件, 不自裁, sellable=0.
冲突: 骨架 creation entry/默认关 vs 本体主行 document_creation
  basic/free/finalized; 候选行 document_creation_advanced
  advanced/medium/draft 为高级创作面, 两案均不动 (是否同档另裁).
案A (裁 entry): entitlement.js document_creation 移出 basic 段,
  改 advanced/entry/finalized 入 advanced 段 (basic 段全员免费口径不容 entry),
  分布注释 free6/entry8/medium15 -> free5/entry9/medium15,
  basic6->5 / advanced23->24 注释同步.
案B (裁 free): five_centers.py creation tier entry->free 且 default_on
  False->True (与骨架 free 中心默认开口径对齐), 同步其 selftest 断言;
  本体不动.
两案各验 centers_tier_check.evaluate 在对应 ruling 下 creation 判定.
"""
import difflib, importlib.util, json, subprocess, sys, tempfile
from pathlib import Path

WIKI = Path(__file__).resolve().parent.parent
ENT = Path.home() / "workspace/sb434/src/lib/entitlement.js"
FIVE = WIKI / "scripts/five_centers.py"
WORK = WIKI / "creation-tier-patch-work"

def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
    return mod

def make_entry(text):
    old_row = ("  Object.freeze({ id: 'document_creation', level: 'basic', "
               "minTier: 'free', minTierStatus: 'finalized' }),\n")
    assert text.count(old_row) == 1
    text = text.replace(old_row, "")
    anchor = ("  Object.freeze({ id: 'document_creation_advanced', level: 'advanced', "
              "minTier: 'medium', minTierStatus: 'draft' }),\n")
    assert text.count(anchor) == 1
    new_row = ("  Object.freeze({ id: 'document_creation', level: 'advanced', "
               "minTier: 'entry', minTierStatus: 'finalized' }),\n")
    text = text.replace(anchor, new_row + anchor)
    for old, new in [("分布 free6/entry8/medium15", "分布 free5/entry9/medium15"),
                     ("// basic 6：全员免费", "// basic 5：全员免费"),
                     ("// advanced 23：只认逐项 grant", "// advanced 24：只认逐项 grant")]:
        assert text.count(old) == 1, old
        text = text.replace(old, new)
    return text

def make_free(text):
    old = '"creation": {"zh":"创作中心","tier":"entry","default_on":False'
    new = '"creation": {"zh":"创作中心","tier":"free","default_on":True '
    assert text.count(old) == 1
    text = text.replace(old, new)
    old_t = '    assert can_open("skill","free")["allowed"]\n'
    new_t = old_t + '    assert can_open("creation","free")["allowed"]  # 裁 free 后基础创作默认开\n'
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
    ent_new, five_new = make_entry(ent), make_free(five)
    WORK.mkdir(exist_ok=True)
    (WORK / "entitlement.js.orig").write_text(ent)
    (WORK / "entitlement-entry.js").write_text(ent_new)
    (WORK / "five_centers.py.orig").write_text(five)
    (WORK / "five_centers-free.py").write_text(five_new)
    p_entry = patch_text(ent, ent_new, "src/lib/entitlement.js")
    p_free = patch_text(five, five_new, "wiki/scripts/five_centers.py")
    (WIKI / "creation-tier-entry-20261227.patch").write_text(p_entry)
    (WIKI / "creation-tier-free-20261227.patch").write_text(p_free)
    return ent, five, ent_new, five_new, p_entry, p_free

def selftest():
    check = load("centers_tier_check", WIKI / "scripts/centers_tier_check.py")
    ent, five, ent_new, five_new, p_entry, p_free = build()
    n = 0
    def ok(cond):
        nonlocal n; assert cond; n += 1
    # 现状冲突亲核
    centers = check.load_centers(); rows = check.parse_entitlement(ent)
    ok(len(rows) == 29)
    ok(rows["document_creation"] == {"level": "basic", "minTier": "free",
                                      "minTierStatus": "finalized"})
    ok(rows["document_creation_advanced"] == {"level": "advanced",
                                               "minTier": "medium",
                                               "minTierStatus": "draft"})
    ok(centers["creation"]["tier"] == "entry"
       and centers["creation"]["default_on"] is False)
    real = {r["center"]: r for r in check.evaluate(centers, rows)}
    ok(real["creation"]["verdict"] == "pending_ruling")
    ok(real["creation"]["note"] == "tier_mismatch skeleton=entry entitlement=free")
    ok(real["creation"]["candidate_rows_present"]
       == ["document_creation", "document_creation_advanced"])
    # 裁前两案方向判定 (不自裁, 只示闸向)
    r_e = {r["center"]: r for r in check.evaluate(centers, rows, {"creation": "entry"})}
    ok(r_e["creation"]["verdict"] == "needs_fix_entitlement")
    r_f = {r["center"]: r for r in check.evaluate(centers, rows, {"creation": "free"})}
    ok(r_f["creation"]["verdict"] == "needs_fix_skeleton")
    # 案A 补丁后: 本体 advanced/entry/finalized, 骨架不动, 裁 entry -> ok
    rows_a = check.parse_entitlement(ent_new)
    ok(len(rows_a) == 29 and rows_a["document_creation"]
       == {"level": "advanced", "minTier": "entry", "minTierStatus": "finalized"})
    ok(rows_a["document_creation_advanced"] == rows["document_creation_advanced"])
    ok(sum(1 for r in rows_a.values() if r["level"] == "basic") == 5
       and sum(1 for r in rows_a.values() if r["level"] == "advanced") == 24)
    ok({r["center"]: r for r in check.evaluate(centers, rows_a, {"creation": "entry"})}
       ["creation"]["verdict"] == "ok")
    ok({r["center"]: r for r in check.evaluate(centers, rows_a)}
       ["creation"]["verdict"] == "ok")  # 无裁定档位等+finalized
    # 案A 若指挥官反裁 free: 两面皆不合 -> needs_fix_both (补丁作废信号)
    ok({r["center"]: r for r in check.evaluate(centers, rows_a, {"creation": "free"})}
       ["creation"]["verdict"] == "needs_fix_both")
    # 案B 补丁后: 骨架 free/默认开, 本体不动, 裁 free -> ok
    centers_b = load("five_centers_free", WORK / "five_centers-free.py").CENTERS
    ok(centers_b["creation"]["tier"] == "free"
       and centers_b["creation"]["default_on"] is True)
    ok({r["center"]: r for r in check.evaluate(centers_b, rows, {"creation": "free"})}
       ["creation"]["verdict"] == "ok")
    ok({r["center"]: r for r in check.evaluate(centers_b, rows)}
       ["creation"]["verdict"] == "ok")
    ok({r["center"]: r for r in check.evaluate(centers_b, rows, {"creation": "entry"})}
       ["creation"]["verdict"] == "needs_fix_both")
    # 案B 骨架 selftest 亲跑 (子进程)
    out = subprocess.run([sys.executable, str(WORK / "five_centers-free.py")],
                         capture_output=True, text=True)
    ok(out.returncode == 0 and "selftest ok 5 centers" in out.stdout)
    # 两 patch 干净副本套用 cmp 一致
    ok(apply_check(p_entry, "src/lib/entitlement.js", ent, ent_new))
    ok(apply_check(p_free, "wiki/scripts/five_centers.py", five, five_new))
    # node --check 案A 本体副本
    out = subprocess.run(["node", "--check", str(WORK / "entitlement-entry.js")],
                         capture_output=True, text=True)
    ok(out.returncode == 0)
    print(f"selftest ok pass={n} fail=0 pending_ruling=creation sellable=0")
    print(json.dumps({"entry_patch_bytes": len(p_entry.encode()),
                      "free_patch_bytes": len(p_free.encode())}))

if __name__ == "__main__":
    if "--selftest" in sys.argv:
        selftest()
    else:
        build(); print("built patches in", WIKI)
