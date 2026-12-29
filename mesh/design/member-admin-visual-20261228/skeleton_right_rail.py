"""Right-rail chart-grid contract for the cockpit skeleton.

The right rail is exactly six chart slots in two columns by three rows.
Membership tier (judged in the membership system; the bus only verifies
can_use) locks slots by tier, with the admin superset on the same path.
Both chart classes from the blueprint -- mother-basic and user-added --
self-select among the same twelve chart types; each slot carries a data
shape and the shape-recommended chart. Every slot must carry source,
freshness and the eight-dimension verdict colour with its text label:
without a verified source and observed-at time the value stays
named-empty (None), sample/stale data is labelled and never fresh.
Preview only resolves a rail plan; it fetches nothing, stores no user
key, opens no camera or microphone, and grants no permission.
"""

import cockpit_skeleton
import skeleton_chat_mode

SLOT_SHAPES = {
    "knowledge_nodes": "graph",
    "knowledge_links": "flow",
    "growth_trend": "time_series",
    "group_activity": "calendar",
    "task_completion": "funnel_stages",
    "market": "ohlc",
}
FRESHNESS_STATES = ["unavailable", "stale", "sample", "fresh_verified"]
ROLES = ["user", "admin"]
TIERS = list(cockpit_skeleton.TIER_ORDER)
TIER_UNLOCKED = {"free": 2, "entry": 3, "medium": 5, "advanced": 6}
GUARANTEES = [
    "right_rail_six_slots_two_by_three_closed_no_seventh",
    "tier_locks_judged_in_membership_bus_only_verifies_can_use",
    "admin_superset_same_path_all_six_slots",
    "both_chart_classes_self_select_same_twelve_types",
    "shape_recommendation_from_data_shape_never_guessed",
    "source_freshness_verdict_colour_and_text_on_every_slot",
    "chart_values_never_invented_without_verified_source",
    "stale_and_sample_labelled_never_fresh",
    "user_key_user_layer_not_bus_never_stored_by_skeleton",
    "view_only_no_trading_no_custody",
    "centre_brain_never_swapped_from_right_rail",
    "toggle_is_not_camera_consent",
    "skin_renders_rail_state_never_invents_slots_or_values",
]
FORBIDDEN = [
    "add_seventh_chart_slot_in_skin",
    "unlock_tier_locked_slot_in_skin",
    "invent_chart_value_or_freshness",
    "label_stale_or_sample_data_fresh",
    "drop_source_freshness_or_verdict_from_slot",
    "store_user_key_in_bus_or_skeleton",
    "trade_or_custody_from_right_rail",
    "open_camera_from_right_rail",
    "swap_centre_brain_from_right_rail",
    "claim_right_rail_contract_is_design_attached",
    "expose_bus_to_skin",
    "expose_membership_address_to_skin",
]
BLOCKERS = cockpit_skeleton.BLOCKERS + [
    "ai_face_design_pending_attach", "dialogue_engine_not_connected",
    "production_chart_source_not_connected",
    "user_chart_source_not_connected",
]


def _recommendations(chart_types):
    return {c["shape"]: c["id"] for c in chart_types}


def _closure(chart_types, chart_classes):
    slots = cockpit_skeleton.CHART_SLOTS
    type_ids = [c["id"] for c in chart_types]
    shapes = [c["shape"] for c in chart_types]
    recommend = _recommendations(chart_types)
    return (
        len(slots) == 6
        and [s["slot"] for s in slots] == [1, 2, 3, 4, 5, 6]
        and len({s["id"] for s in slots}) == 6
        and set(SLOT_SHAPES) == {s["id"] for s in slots}
        and all(SLOT_SHAPES[s["id"]] in recommend for s in slots)
        and len(type_ids) == len(set(type_ids)) == 12
        and len(shapes) == len(set(shapes)) == 12
        and [c["id"] for c in chart_classes]
        == ["mother_basic", "user_added"]
        and all(sum(1 for s in slots
                    if cockpit_skeleton.TIER_ORDER[tier]
                    >= cockpit_skeleton.TIER_ORDER[s["min_tier"]])
                == TIER_UNLOCKED[tier] for tier in TIERS)
        and len(FRESHNESS_STATES) == len(set(FRESHNESS_STATES)) == 4
        and len(GUARANTEES) == len(set(GUARANTEES)))


def _slots(chart_types, verdict_colors, role="user", tier="free"):
    recommend = _recommendations(chart_types)
    rows = []
    for slot in cockpit_skeleton.CHART_SLOTS:
        unlocked = (role == "admin" or cockpit_skeleton.TIER_ORDER[tier]
                    >= cockpit_skeleton.TIER_ORDER[slot["min_tier"]])
        shape = SLOT_SHAPES[slot["id"]]
        rows.append({
            **slot,
            "shape": shape,
            "recommended_chart": recommend.get(shape),
            "unlocked": unlocked,
            "state": "skeleton_slot" if unlocked else "tier_locked_grey",
            "activatable": unlocked,
            "source": None,
            "source_state": "named_empty_no_verified_source",
            "freshness_state": "unavailable",
            "fresh": False,
            "value": None,
            "value_invented": False,
            "verdict": "待补",
            "verdict_color": verdict_colors.get("待补"),
        })
    return rows


def payload(chart_types, chart_classes, verdict_colors):
    rows = _slots(chart_types, verdict_colors)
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
        "layout": "right_column_six_slots_two_by_three",
        "columns": 2,
        "rows": 3,
        "slots": rows,
        "slot_total": len(rows),
        "chart_classes": chart_classes,
        "chart_class_total": len(chart_classes),
        "both_classes_self_select": True,
        "chart_types": chart_types,
        "chart_type_total": len(chart_types),
        "shape_recommendations": _recommendations(chart_types),
        "freshness_states": FRESHNESS_STATES,
        "freshness_state_total": len(FRESHNESS_STATES),
        "tier_unlocked": dict(TIER_UNLOCKED),
        "admin_unlocked": 6,
        "guarantees": GUARANTEES,
        "guarantee_total": len(GUARANTEES),
        "value_invented": False,
        "user_key_storage": "user_layer_not_bus",
        "key_stored": False,
        "view_only": True,
        "trading": False,
        "custody": False,
        "camera_indicator_hidden": False,
        "camera_default": "closed",
        "microphone_open": False,
        "right_rail_closure": _closure(chart_types, chart_classes),
        "reserved_grey": cockpit_skeleton.RESERVED,
        "judge": "membership",
        "bus_role": "verify_only_can_use",
        "dual_write": False,
        "bus_exposed": False,
        "membership_address_exposed": False,
        "forbidden": FORBIDDEN,
        "blockers": BLOCKERS,
    }


def _base():
    return {
        "applied": False,
        "executed": False,
        "design_attached": False,
        "deployed": False,
        "centre": "brain",
        "centre_swappable": False,
        "value": None,
        "value_invented": False,
        "fresh": False,
        "key_stored": False,
        "view_only": True,
        "trading": False,
        "custody": False,
        "camera_state": "closed",
        "camera_indicator_hidden": False,
        "toggle_is_camera_consent": False,
        "microphone_open": False,
        "permission_granted": False,
        "judge": "membership",
        "bus_role": "verify_only_can_use",
        "verdict": "待补",
        "blockers": BLOCKERS,
        "sellable": 0,
        "charging": False,
        "purchasable": False,
        "price": None,
    }


def preview(chart_types, chart_classes, verdict_colors, slot="1",
            chart_class="mother_basic", chart_type="",
            freshness_state="unavailable", role="user", tier="free",
            chat_mode="text"):
    slot = (slot or "").strip()
    chart_class = (chart_class or "").strip()
    chart_type = (chart_type or "").strip()
    freshness_state = (freshness_state or "").strip()
    role = (role or "").strip()
    tier = (tier or "").strip()
    chat_mode = (chat_mode or "").strip()
    slot_ids = {str(s["slot"]): s for s in cockpit_skeleton.CHART_SLOTS}
    if slot not in slot_ids:
        return dict(_base(), ok=False, error="unknown_chart_slot")
    if chart_class not in {c["id"] for c in chart_classes}:
        return dict(_base(), ok=False, error="unknown_chart_class")
    if chart_type and chart_type not in {c["id"] for c in chart_types}:
        return dict(_base(), ok=False, error="unknown_chart_type")
    if freshness_state not in FRESHNESS_STATES:
        return dict(_base(), ok=False, error="unknown_freshness_state")
    if role not in ROLES:
        return dict(_base(), ok=False, error="unknown_role")
    if tier not in TIERS:
        return dict(_base(), ok=False, error="unknown_membership_tier")
    if chat_mode not in skeleton_chat_mode.MODE_IDS:
        return dict(_base(), ok=False, error="unknown_chat_mode")
    rows = _slots(chart_types, verdict_colors, role=role, tier=tier)
    row = rows[int(slot) - 1]
    freshness_display = {
        "unavailable": "named_empty_no_verified_source",
        "stale": "stale_labelled_with_age_never_fresh",
        "sample": "sample_labelled_never_fresh",
        "fresh_verified": "pending_verified_source_and_observed_at",
    }[freshness_state]
    selected = None
    if row["unlocked"]:
        selected = chart_type or row["recommended_chart"]
    return dict(
        _base(), ok=True, state="right_rail_preview",
        slot=row["slot"], slot_id=row["id"], slot_label=row["label"],
        min_tier=row["min_tier"], shape=row["shape"],
        recommended_chart=row["recommended_chart"],
        selected_chart=selected,
        chart_class=chart_class,
        both_classes_self_select=True,
        unlocked=row["unlocked"], slot_state=row["state"],
        activatable=row["activatable"],
        unlocked_total=sum(1 for r in rows if r["unlocked"]),
        slot_total=len(rows), slots=rows,
        freshness_state=freshness_state,
        freshness_display=freshness_display,
        source=None, source_state="named_empty_no_verified_source",
        verdict_color=verdict_colors.get("待补"),
        chat_toggle_visible=True, camera_indicator_visible=True,
        role=role, tier=tier, chat_mode=chat_mode,
        reserved_grey=list(cockpit_skeleton.RESERVED),
        guarantees=list(GUARANTEES),
    )
