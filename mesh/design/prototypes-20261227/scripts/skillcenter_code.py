#!/usr/bin/env python3
"""技能中心代码:图纸行技能中心(五中心之一)。
口径:技能管理中心盘点只读不删;用户AI技能中心开关式、会员决定能用什么,
基础免费高级默认关、档位 pending_ruling 待裁不写死;外部技能只认GitHub
开源源头逐件核查,Skill.sh来源拒绝;开关默认关 fail-closed;sellable=0。
本地准备明标:未入本体、未部署、真数未翻。
"""
CENTERS = ("skill", "data", "creation", "task", "membership")

def inventory(skills):
    """只读盘点:计数/缺frontmatter清单,永不删除。"""
    return {"total": len(skills),
            "custom": sum(1 for s in skills if s.get("origin") == "custom"),
            "system": sum(1 for s in skills if s.get("origin") == "system"),
            "no_frontmatter": [s["name"] for s in skills if not s.get("frontmatter")],
            "deleted": 0, "read_only": True}

def install_check(skill, config):
    """外部技能准入:来源+许可+注入核查,缺一拒绝。"""
    if not config.get("skillcenter_enabled"):
        return {"ok": False, "reason": "switch_off"}
    src = (skill.get("source") or "").lower()
    if "skill.sh" in src or "skills.sh" in src:
        return {"ok": False, "reason": "source_banned_skill_sh"}
    if skill.get("origin") == "external" and "github.com" not in src:
        return {"ok": False, "reason": "github_origin_only"}
    if not skill.get("licence_checked") or not skill.get("injection_checked"):
        return {"ok": False, "reason": "unchecked"}
    return {"ok": True, "sellable": 0}

def can_use(tier, feature, config):
    """会员开关:档位表来自配置(灵活不写死),未裁定 pending_ruling 拒绝不冒充。"""
    if not config.get("skillcenter_enabled"):
        return {"ok": False, "reason": "switch_off"}
    tiers = config.get("skill_tiers") or {}
    if tiers.get(feature) == "pending_ruling" or feature not in tiers:
        return {"ok": False, "reason": "pending_ruling"}
    order = ["free", "entry", "medium", "advanced"]
    if tier not in order:
        return {"ok": False, "reason": "unknown_tier"}
    return {"ok": order.index(tier) >= order.index(tiers[feature]),
            "reason": "tier_gate" if order.index(tier) < order.index(tiers[feature]) else "ok"}

def selftest():
    c = {"skillcenter_enabled": True,
         "skill_tiers": {"browse": "free", "publish": "medium",
                         "market": "pending_ruling"}}
    skills = [{"name": "a", "origin": "custom", "frontmatter": True},
              {"name": "b", "origin": "system", "frontmatter": False},
              {"name": "c", "origin": "system", "frontmatter": True}]
    inv = inventory(skills)
    t = [inv["total"] == 3, inv["custom"] == 1 and inv["system"] == 2,
         inv["no_frontmatter"] == ["b"], inv["deleted"] == 0 and inv["read_only"],
         install_check({"origin": "external", "source": "https://github.com/x/y",
                        "licence_checked": True, "injection_checked": True}, c)["ok"],
         not install_check({"origin": "external", "source": "https://skill.sh/x",
                            "licence_checked": True, "injection_checked": True}, c)["ok"],
         not install_check({"origin": "external", "source": "https://example.com/x",
                            "licence_checked": True, "injection_checked": True}, c)["ok"],
         not install_check({"origin": "external", "source": "https://github.com/x/y",
                            "licence_checked": False, "injection_checked": True}, c)["ok"],
         can_use("free", "browse", c)["ok"],
         not can_use("entry", "publish", c)["ok"] and can_use("advanced", "publish", c)["ok"],
         can_use("advanced", "market", c)["reason"] == "pending_ruling",
         not can_use("advanced", "browse", {})["ok"]
         and not install_check({"origin": "custom"}, {})["ok"]]
    print(f"selftest {sum(t)}/{len(t)} sellable=0")
    return all(t)

if __name__ == "__main__":
    import sys
    sys.exit(0 if selftest() else 1)
