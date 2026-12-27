#!/usr/bin/env python3
"""创作中心代码:图纸行创作中心(五中心之一)。
口径:文档创作归创作中心;不搞视频创作,驾驶舱只给YouTube等播放入口;
内容存用户自己储存空间,团队只提供系统功能;分享链接可分享站外引流;
开关式、会员决定能用什么,基础免费高级默认关、档位 pending_ruling
待裁不写死;开关默认关 fail-closed;sellable=0、charging=false。
本地准备明标:未入本体、未部署、真数未翻。
"""
CENTERS = ("skill", "data", "creation", "task", "membership")
DOC_TYPES = ("document", "note", "deck", "sheet", "image")
PLAYBACK_ONLY = ("video", "music")

def create(user, kind, config):
    """创作准入:文档类可创,视频/音乐只给播放入口不创作。"""
    if not config.get("creation_enabled"):
        return {"ok": False, "reason": "switch_off"}
    if kind in PLAYBACK_ONLY:
        return {"ok": False, "reason": "playback_entry_only",
                "entry": "youtube" if kind == "video" else "player"}
    if kind not in DOC_TYPES:
        return {"ok": False, "reason": "unknown_kind"}
    gate = can_use(user.get("tier"), "create", config)
    if not gate["ok"]:
        return {"ok": False, "reason": gate["reason"]}
    return {"ok": True, "kind": kind, "storage": "user_warehouse",
            "team_holds_content": False, "sellable": 0, "charging": False}

def share(work, config):
    """分享链接:用户自愿分享站外引流,内容仍在用户仓。"""
    if not config.get("creation_enabled"):
        return {"ok": False, "reason": "switch_off"}
    if not work.get("owner_consent"):
        return {"ok": False, "reason": "no_owner_consent"}
    return {"ok": True, "link": "share/" + str(work.get("id", "")),
            "storage": "user_warehouse", "raw_exposed": False}

def can_use(tier, feature, config):
    """会员开关:档位表来自配置(灵活不写死),未裁定 pending_ruling 拒绝不冒充。"""
    if not config.get("creation_enabled"):
        return {"ok": False, "reason": "switch_off"}
    tiers = config.get("creation_tiers") or {}
    if tiers.get(feature) == "pending_ruling" or feature not in tiers:
        return {"ok": False, "reason": "pending_ruling"}
    order = ["free", "entry", "medium", "advanced"]
    if tier not in order:
        return {"ok": False, "reason": "unknown_tier"}
    ok = order.index(tier) >= order.index(tiers[feature])
    return {"ok": ok, "reason": "ok" if ok else "tier_gate"}

def selftest():
    c = {"creation_enabled": True,
         "creation_tiers": {"create": "free", "publish": "pending_ruling"}}
    u = {"tier": "free"}
    r = create(u, "document", c)
    t = [r["ok"] and r["storage"] == "user_warehouse",
         not r["team_holds_content"] and r["sellable"] == 0 and not r["charging"],
         create(u, "video", c)["reason"] == "playback_entry_only",
         create(u, "video", c)["entry"] == "youtube",
         create(u, "music", c)["reason"] == "playback_entry_only",
         create(u, "hologram", c)["reason"] == "unknown_kind",
         can_use("advanced", "publish", c)["reason"] == "pending_ruling",
         can_use("vip", "create", c)["reason"] == "unknown_tier",
         share({"id": "w1", "owner_consent": True}, c)["ok"],
         not share({"id": "w1"}, c)["ok"],
         not create(u, "document", {})["ok"]
         and not share({"id": "w1", "owner_consent": True}, {})["ok"],
         "creation" in CENTERS]
    print(f"selftest {sum(t)}/{len(t)} sellable=0")
    return all(t)

if __name__ == "__main__":
    import sys
    sys.exit(0 if selftest() else 1)
