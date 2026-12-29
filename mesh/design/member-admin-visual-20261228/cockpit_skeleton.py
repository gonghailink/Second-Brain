"""Cockpit skeleton contract: layout first, holographic design attached later.

The skeleton owns regions, slots, navigation categories, chart-grid access,
and face-to-slot assignment. It deliberately owns no visual skin assets and
does not claim deployment. The centre brain is invariant across skins.
"""

REGIONS = [
    {"id": "top_bar", "label": "顶栏", "role": "brand_brain_identity"},
    {"id": "left_categories", "label": "左栏大类", "role": "navigation"},
    {"id": "centre_stage", "label": "中心舞台", "role": "brain_and_active_face"},
    {"id": "right_charts", "label": "右栏图表", "role": "chart_grid"},
    {"id": "bottom_input", "label": "底部输入", "role": "own_brain_input"},
    {"id": "overlay", "label": "覆盖层", "role": "lock_and_reserved_states"},
]

CATEGORIES = [
    {"id": "browse", "label": "浏览", "path": "/cockpit/blueprint"},
    {"id": "bookmarks", "label": "收藏记忆", "path": "/cockpit/brain"},
    {"id": "tools", "label": "数据工具", "path": "/data-types"},
    {"id": "extensions", "label": "扩展商店", "path": "/cockpit/market"},
    {"id": "account", "label": "团队账号", "path": "/cockpit/settings"},
    {"id": "settings", "label": "设置显示", "path": "/cockpit/appearance"},
]

CENTRE_SLOTS = [
    {"id": "centre_brain", "label": "中心大脑", "invariant": True},
    {"id": "theme", "label": "主题", "path": "/cockpit/appearance"},
    {"id": "nebula", "label": "星云", "path": "/cockpit/appearance"},
    {"id": "light_flow", "label": "光流", "path": "/cockpit/appearance"},
    {"id": "control", "label": "控制设置", "path": "/cockpit/settings"},
    {"id": "display_settings", "label": "显示设置总入口", "path": "/cockpit/charts"},
]

CHART_SLOTS = [
    {"slot": 1, "id": "knowledge_nodes", "label": "知识节点", "min_tier": "free"},
    {"slot": 2, "id": "knowledge_links", "label": "知识链接", "min_tier": "free"},
    {"slot": 3, "id": "growth_trend", "label": "成长趋势", "min_tier": "entry"},
    {"slot": 4, "id": "group_activity", "label": "群聊活跃", "min_tier": "medium"},
    {"slot": 5, "id": "task_completion", "label": "任务完成", "min_tier": "medium"},
    {"slot": 6, "id": "market", "label": "市场", "min_tier": "advanced"},
]

TIER_ORDER = {"free": 0, "entry": 1, "medium": 2, "advanced": 3}
RESERVED = ["teaching", "matrix", "call"]
BLOCKERS = [
    "skeleton_acceptance_pending",
    "holographic_design_not_attached",
    "cockpit_not_deployed",
    "production_auth_not_switched",
    "helmsman_release_pending",
]


def _slot_for_face(face):
    if face.get("class") == "reserved" or face.get("id") in RESERVED:
        return "overlay"
    if face.get("system") == "membership":
        return "left_categories"
    if face.get("class") in ("admin", "internal"):
        return "left_categories"
    return "centre_stage"


def assignments(faces):
    rows = []
    seen = set()
    duplicates = []
    for face in faces:
        face_id = face.get("id")
        if face_id in seen:
            duplicates.append(face_id)
        seen.add(face_id)
        rows.append({
            "face_id": face_id,
            "path": face.get("path"),
            "system": face.get("system"),
            "class": face.get("class"),
            "region": _slot_for_face(face),
            "state": "reserved_grey" if face.get("class") == "reserved" else "skeleton_slot",
        })
    region_counts = {region["id"]: 0 for region in REGIONS}
    for row in rows:
        region_counts[row["region"]] += 1
    return rows, region_counts, duplicates


def payload(faces, tier="free"):
    if tier not in TIER_ORDER:
        return {"ok": False, "error": "unknown_membership_tier"}
    rows, region_counts, duplicates = assignments(faces)
    chart_slots = []
    for slot in CHART_SLOTS:
        unlocked = TIER_ORDER[tier] >= TIER_ORDER[slot["min_tier"]]
        chart_slots.append({**slot, "unlocked": unlocked,
                            "state": "skeleton_slot" if unlocked else "tier_locked_grey"})
    return {
        "ok": True,
        "skeleton_only": True,
        "design_attached": False,
        "design": "holographic_jarvis_pending_attach",
        "deployed": False,
        "online": False,
        "sellable": 0,
        "charging": False,
        "purchasable": False,
        "price": None,
        "sample_data": True,
        "admin_superset_same_path": True,
        "centre": "brain",
        "centre_swappable": False,
        "regions": REGIONS,
        "region_total": len(REGIONS),
        "categories": CATEGORIES,
        "category_total": len(CATEGORIES),
        "centre_slots": CENTRE_SLOTS,
        "chart_slots": chart_slots,
        "chart_slot_total": len(chart_slots),
        "chart_unlocked": sum(1 for slot in chart_slots if slot["unlocked"]),
        "tier": tier,
        "bottom_input": {
            "own_brain_first": True,
            "default_private": True,
            "matrix_social_state": "OFF_RESERVED",
            "matrix_social_enabled": False,
            "microphone_enabled": False,
        },
        "reserved_grey": RESERVED,
        "assignments": rows,
        "assignment_total": len(rows),
        "face_total": len(faces),
        "assignment_closure": len(rows) == len(faces) and not duplicates,
        "duplicate_faces": duplicates,
        "region_counts": region_counts,
        "region_closure": sum(region_counts.values()) == len(rows),
        "blockers": BLOCKERS,
    }


def preview_design_attach(skin):
    skin = (skin or "").strip()
    if not skin:
        return {"ok": False, "error": "design_skin_required"}
    return {
        "ok": True,
        "applied": False,
        "design_attached": False,
        "skin": skin,
        "route": ["skeleton_acceptance", "attach_holographic_design",
                  "helmsman_seen", "production_gates", "deploy_then_readback"],
        "verdict": "待补",
        "blockers": BLOCKERS,
        "sellable": 0,
        "charging": False,
    }
