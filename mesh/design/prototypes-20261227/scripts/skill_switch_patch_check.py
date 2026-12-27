#!/usr/bin/env python3
"""技能中心开关行补丁验证: free默认开案 vs advanced案, 档位 pending 不自裁.

读 sb434 本体 entitlement.js (只读), 在 wiki/skill-switch-patch-work/ 生成
两版本地副本 + unified diff patch 件, 再验证:
 1. 开关表解析 (centers_tier_check.parse_entitlement) 行数 29->30
 2. 判定逻辑 (node require 副本 canUse/validateGrantIntent/summarize)
 3. centers_tier_check 对技能中心两案判定 (映射 primary 补 skill_center 后)
两案 minTierStatus 均 draft: 裁定未到不冒充 finalized. sellable=0.
"""
import difflib, importlib.util, json, shutil, subprocess, sys
from pathlib import Path

WIKI = Path(__file__).resolve().parent.parent
SRC = Path.home() / "workspace/sb434/src/lib"
WORK = WIKI / "skill-switch-patch-work"

FREE_ROW = "  Object.freeze({ id: 'skill_center', level: 'basic', minTier: 'free', minTierStatus: 'draft' }),\n"
ADV_ROW = "  Object.freeze({ id: 'skill_center', level: 'advanced', minTier: 'medium', minTierStatus: 'draft' }),\n"
ANCHOR_FREE = "  Object.freeze({ id: 'dev_assistant', level: 'basic', minTier: 'free', minTierStatus: 'finalized' }),\n"
ANCHOR_ADV = "  Object.freeze({ id: 'task_center', level: 'advanced', minTier: 'medium', minTierStatus: 'draft' }),\n"

def build_variant(name, anchor, row, count_edits):
    text = (SRC / "entitlement.js").read_text()
    assert "skill_center" not in text, "本体已有 skill_center, 补丁前提失效"
    assert text.count(anchor) == 1
    patched = text.replace(anchor, anchor + row)
    for old, new in count_edits:
        assert patched.count(old) >= 1, old
        patched = patched.replace(old, new)
    d = WORK / name
    d.mkdir(parents=True, exist_ok=True)
    (d / "entitlement.js").write_text(patched)
    shutil.copy(SRC / "tier_charts.js", d / "tier_charts.js")
    diff = "".join(difflib.unified_diff(
        text.splitlines(keepends=True), patched.splitlines(keepends=True),
        fromfile="a/src/lib/entitlement.js", tofile="b/src/lib/entitlement.js"))
    patch = WIKI / f"skill-switch-{name}-20261227.patch"
    patch.write_text(diff)
    return patched, patch

def node_verdicts(variant):
    js = f"""
const e = require({json.dumps(str(WORK / variant / 'entitlement.js'))});
const out = {{
  rows: e.FEATURES.length,
  skill_row: e.featureById('skill_center'),
  free_no_grant: e.canUse('skill_center', {{tierId:'free'}}),
  medium_no_grant: e.canUse('skill_center', {{tierId:'medium'}}),
  medium_grant: e.canUse('skill_center', {{tierId:'medium', grants:['skill_center']}}),
  admin: e.canUse('skill_center', {{tierId:'free', isAdmin:true}}),
  grant_intent_free: e.validateGrantIntent('skill_center', {{tierId:'free'}}),
  grant_intent_medium: e.validateGrantIntent('skill_center', {{tierId:'medium'}}),
  summary_total: e.summarizeEntitlements({{tierId:'free'}}).total,
  price: e.PRICE,
}};
console.log(JSON.stringify(out));
"""
    r = subprocess.run(["node", "-e", js], capture_output=True, text=True)
    assert r.returncode == 0, r.stderr
    return json.loads(r.stdout)

def load_gate():
    spec = importlib.util.spec_from_file_location(
        "centers_tier_check", WIKI / "scripts/centers_tier_check.py")
    mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
    return mod

def gate_skill(gate, rows, ruling=None):
    # 闸现行映射 skill primary=None (缺行期写法); 补行后须同步 primary,
    # 此处在内存里补映射验证, 不改闸本体.
    gate.MAPPING["skill"] = {"primary": "skill_center",
                              "candidates": ["skill_center", "skill"]}
    centers = gate.load_centers()
    return {r["center"]: r for r in gate.evaluate(centers, rows, ruling)}["skill"]

def main():
    WORK.mkdir(parents=True, exist_ok=True)
    shutil.copy(SRC / "entitlement.js", WORK / "entitlement.js.orig")
    free_text, free_patch = build_variant("free", ANCHOR_FREE, FREE_ROW, [
        ("Registry 29 行", "Registry 30 行"),
        ("basic 6 行全员免费", "basic 7 行全员免费"),
        ("// basic 6：全员免费", "// basic 7：全员免费"),
        ("全量汇总：29 行", "全量汇总：30 行"),
    ])
    adv_text, adv_patch = build_variant("advanced", ANCHOR_ADV, ADV_ROW, [
        ("Registry 29 行", "Registry 30 行"),
        ("advanced 23 行", "advanced 24 行"),
        ("// advanced 23：只认逐项 grant", "// advanced 24：只认逐项 grant"),
        ("全量汇总：29 行", "全量汇总：30 行"),
    ])
    gate = load_gate()
    orig_rows = gate.parse_entitlement((SRC / "entitlement.js").read_text())
    assert len(orig_rows) == 29 and "skill_center" not in orig_rows
    results = {}
    for name, text in [("free", free_text), ("advanced", adv_text)]:
        rows = gate.parse_entitlement(text)
        assert len(rows) == 30, (name, len(rows))
        v = node_verdicts(name)
        assert v["rows"] == 30 and v["summary_total"] == 30 and v["price"] is None
        results[name] = {"row": rows["skill_center"], "node": v,
                         "gate_no_ruling": gate_skill(gate, rows),
                         "gate_ruling_free": gate_skill(gate, rows, {"skill": "free"}),
                         "gate_ruling_medium": gate_skill(gate, rows, {"skill": "medium"})}
    f, a = results["free"], results["advanced"]
    # free案: basic/free/draft -> 全员 basic_free, 无须 grant; 闸档位等但 draft pending
    assert f["row"] == {"level": "basic", "minTier": "free", "minTierStatus": "draft"}
    assert f["node"]["free_no_grant"]["reason"] == "basic_free"
    assert f["node"]["free_no_grant"]["canUse"] is True
    assert f["node"]["grant_intent_free"]["reason"] == "basic_free_no_grant_needed"
    assert f["gate_no_ruling"]["verdict"] == "pending_ruling"
    assert f["gate_no_ruling"]["note"] == "tier_equal_but_draft"
    assert f["gate_ruling_free"]["note"] == "tier_matches_ruling_but_draft"
    assert f["gate_ruling_medium"]["verdict"] == "needs_fix_both"
    # advanced案: advanced/medium/draft -> 只认 grant, 档位只管资格
    assert a["row"] == {"level": "advanced", "minTier": "medium", "minTierStatus": "draft"}
    assert a["node"]["free_no_grant"]["reason"] == "tier_below_min_tier"
    assert a["node"]["medium_no_grant"]["reason"] == "needs_entitlement"
    assert a["node"]["medium_grant"]["reason"] == "advanced_entitlement"
    assert a["node"]["admin"]["reason"] == "admin_superset"
    assert a["node"]["grant_intent_free"]["reason"] == "tier_below_min_tier"
    assert a["node"]["grant_intent_medium"]["ok"] is True
    assert a["gate_no_ruling"]["note"] == "tier_mismatch skeleton=free entitlement=medium_draft"
    assert a["gate_ruling_free"]["verdict"] == "needs_fix_entitlement"
    assert a["gate_ruling_medium"]["verdict"] == "needs_fix_skeleton"
    # 定版模拟: 裁定 + finalized 才 ok (两案各一)
    for name, tier in [("free", "free"), ("advanced", "medium")]:
        rows = gate.parse_entitlement(free_text if name == "free" else adv_text)
        rows["skill_center"] = {**rows["skill_center"], "minTierStatus": "finalized"}
        centers = gate.load_centers()
        if tier != "free":
            centers = {**centers, "skill": {**centers["skill"], "tier": tier}}
        rec = {r["center"]: r for r in gate.evaluate(centers, rows, {"skill": tier})}["skill"]
        assert rec["verdict"] == "ok", (name, rec)
    print(json.dumps({
        "orig_rows": 29, "patched_rows": 30,
        "free": {"row": f["row"], "gate": f["gate_no_ruling"]["verdict"] + "/" + f["gate_no_ruling"]["note"]},
        "advanced": {"row": a["row"], "gate": a["gate_no_ruling"]["verdict"] + "/" + a["gate_no_ruling"]["note"]},
        "patches": [str(free_patch), str(adv_patch)], "sellable": 0},
        ensure_ascii=False))
    print("selftest ok pass=18 variants=2 rows=29->30 tier_mode=pending sellable=0")
    return 0

if __name__ == "__main__":
    sys.exit(main())
