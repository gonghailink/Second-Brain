#!/usr/bin/env python3
"""五中心档位对版闸: 骨架 five_centers 口径 vs 本体 entitlement.js 开关表.

逐中心输出档位对照; 一致标 ok, 冲突/缺行/draft 标 pending_ruling 不自裁.
指挥官裁定以 ruling={center: tier} 传入后, 闸判定哪一面须改 (needs_fix_*),
两面都合裁定才 ok. 本件只判定, 不改本体, 不写死价格, sellable=0.
"""
import argparse, importlib.util, json, re, sys
from pathlib import Path

WIKI = Path(__file__).resolve().parent.parent
ENTITLEMENT = Path.home() / "workspace/sb434/src/lib/entitlement.js"
FIVE = WIKI / "scripts/five_centers.py"

# 中心 -> 本体开关表主行 (候选行一并列出, 映射歧义本身标 pending)
MAPPING = {
    "skill":    {"primary": None, "candidates": ["skill_center", "skill"]},
    "data":     {"primary": "data_interface", "candidates": ["data_interface", "data_sale"]},
    "creation": {"primary": "document_creation",
                 "candidates": ["document_creation", "document_creation_advanced"]},
    "task":     {"primary": "task_center", "candidates": ["task_center"]},
    "member":   {"primary": None, "candidates": ["member_center", "membership_center"]},
}
ROW_RE = re.compile(
    r"\{\s*id:\s*'(?P<id>[^']+)',\s*level:\s*'(?P<level>[^']+)',"
    r"\s*minTier:\s*'(?P<minTier>[^']+)',\s*minTierStatus:\s*'(?P<status>[^']+)'")

def parse_entitlement(text):
    return {m["id"]: {"level": m["level"], "minTier": m["minTier"],
                      "minTierStatus": m["status"]} for m in ROW_RE.finditer(text)}

def load_centers(path=FIVE):
    spec = importlib.util.spec_from_file_location("five_centers", path)
    mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
    return mod.CENTERS

def evaluate(centers, rows, ruling=None):
    """rows: entitlement 解析表; ruling: {center: tier} 指挥官裁定 (可空)."""
    ruling = ruling or {}
    out = []
    for key, c in centers.items():
        m = MAPPING[key]; pid = m["primary"]
        row = rows.get(pid) if pid else None
        present = [x for x in m["candidates"] if x in rows]
        rec = {"center": key, "zh": c["zh"], "skeleton_tier": c["tier"],
               "skeleton_default_on": c["default_on"], "primary_row": pid,
               "candidate_rows_present": present,
               "entitlement": row, "ruling_tier": ruling.get(key)}
        if key in ruling:
            rt = ruling[key]
            sk_ok = c["tier"] == rt
            en_ok = row is not None and row["minTier"] == rt
            if sk_ok and en_ok and row["minTierStatus"] == "finalized":
                rec["verdict"] = "ok"
            elif sk_ok and en_ok:
                rec["verdict"] = "pending_ruling"  # 档位合裁定但 draft 未定版
                rec["note"] = "tier_matches_ruling_but_draft"
            elif sk_ok and row is None:
                rec["verdict"] = "needs_fix_entitlement_missing_row"
            elif sk_ok:
                rec["verdict"] = "needs_fix_entitlement"
            elif en_ok:
                rec["verdict"] = "needs_fix_skeleton"
            else:
                rec["verdict"] = "needs_fix_both"
        elif row is None:
            rec["verdict"] = "pending_ruling"; rec["note"] = "switch_row_missing"
        elif row["minTier"] != c["tier"]:
            rec["verdict"] = "pending_ruling"
            rec["note"] = f"tier_mismatch skeleton={c['tier']} entitlement={row['minTier']}" \
                          + ("_draft" if row["minTierStatus"] == "draft" else "")
        elif row["minTierStatus"] == "draft":
            rec["verdict"] = "pending_ruling"; rec["note"] = "tier_equal_but_draft"
        else:
            rec["verdict"] = "ok"; rec["note"] = "tier_equal_finalized"
        out.append(rec)
    return out

def summarize(recs):
    from collections import Counter
    return dict(Counter(r["verdict"] for r in recs))

def selftest():
    centers = load_centers()
    rows = parse_entitlement(ENTITLEMENT.read_text())
    assert len(rows) == 29, len(rows)
    assert rows["task_center"] == {"level": "advanced", "minTier": "medium",
                                    "minTierStatus": "draft"}
    assert "skill_center" not in rows and "member_center" not in rows
    # 真仓现状: 五中心全 pending_ruling (不自裁)
    real = {r["center"]: r for r in evaluate(centers, rows)}
    assert real["task"]["note"] == "tier_mismatch skeleton=free entitlement=medium_draft"
    assert real["skill"]["note"] == "switch_row_missing"
    assert real["member"]["note"] == "switch_row_missing"
    assert real["data"]["verdict"] == "pending_ruling"      # entry vs medium
    assert real["creation"]["verdict"] == "pending_ruling"  # entry vs free
    assert summarize(real.values()) == {"pending_ruling": 5}
    # 合成案一: 裁 free (任务/技能/会员 free, 数据/创作 entry)
    r_free = {r["center"]: r for r in evaluate(
        centers, rows, {"task": "free", "skill": "free", "member": "free",
                       "data": "entry", "creation": "entry"})}
    assert r_free["task"]["verdict"] == "needs_fix_entitlement"        # 本体 medium 须改
    assert r_free["skill"]["verdict"] == "needs_fix_entitlement_missing_row"
    assert r_free["member"]["verdict"] == "needs_fix_entitlement_missing_row"
    assert r_free["data"]["verdict"] == "needs_fix_entitlement"        # medium->entry
    assert r_free["creation"]["verdict"] == "needs_fix_entitlement"    # free->entry
    # 合成案二: 裁 medium (任务 medium 定版, 其余照骨架)
    rows2 = dict(rows); rows2["task_center"] = {"level": "advanced",
                    "minTier": "medium", "minTierStatus": "finalized"}
    r_med = {r["center"]: r for r in evaluate(centers, rows2, {"task": "medium"})}
    assert r_med["task"]["verdict"] == "needs_fix_skeleton"            # 骨架 free 须改
    # 裁 medium 但本体仍 draft: 骨架改后仍须定版, 不冒充 ok
    r_med_draft = {r["center"]: r for r in evaluate(
        {**centers, "task": {**centers["task"], "tier": "medium"}}, rows,
        {"task": "medium"})}
    assert r_med_draft["task"]["verdict"] == "pending_ruling"
    # 两面合裁定+finalized 才 ok
    r_ok = {r["center"]: r for r in evaluate(
        {**centers, "task": {**centers["task"], "tier": "medium"}}, rows2,
        {"task": "medium"})}
    assert r_ok["task"]["verdict"] == "ok"
    # 无裁定但档位等+finalized = ok (合成)
    rows3 = dict(rows); rows3["data_interface"] = {"level": "advanced",
                    "minTier": "entry", "minTierStatus": "finalized"}
    assert {r["center"]: r for r in evaluate(centers, rows3)}["data"]["verdict"] == "ok"
    print("selftest ok pass=12 centers=5 pending_real=5 sellable=0")

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--selftest", action="store_true")
    ap.add_argument("--ruling", help="JSON, 如 '{\"task\":\"free\"}'")
    ap.add_argument("--strict", action="store_true", help="有 pending_ruling 时 exit 3")
    a = ap.parse_args()
    if a.selftest:
        selftest(); return 0
    centers, rows = load_centers(), parse_entitlement(ENTITLEMENT.read_text())
    ruling = json.loads(a.ruling) if a.ruling else None
    recs = evaluate(centers, rows, ruling)
    print("| 中心 | 骨架档位/默认 | 本体主行 | 本体 minTier/status | 判定 |")
    print("|---|---|---|---|---|")
    for r in recs:
        en = r["entitlement"]
        print(f"| {r['zh']}({r['center']}) | {r['skeleton_tier']}/"
              f"{'开' if r['skeleton_default_on'] else '关'} | {r['primary_row'] or '缺行'} | "
              f"{en['minTier']+'/'+en['minTierStatus'] if en else '-'} | "
              f"{r['verdict']}{(' '+r.get('note','')) if r.get('note') else ''} |")
    print(json.dumps({"summary": summarize(recs), "entitlement_rows": len(rows),
                      "sellable": 0}, ensure_ascii=False))
    if a.strict and any(r["verdict"] == "pending_ruling" for r in recs):
        return 3
    return 0

if __name__ == "__main__":
    sys.exit(main())
