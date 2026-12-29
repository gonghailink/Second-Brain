"""Responsive layout contract for the cockpit skeleton.

The holographic Jarvis skin is attached later; this module only fixes how
the six skeleton regions reflow across phone, tablet and desktop widths.
Every breakpoint keeps the centre brain, the bottom input and the
text/AI-face toggle reachable, never hides the camera indicator, and
never turns a reserved grey surface on. Preview resolves a layout only;
it applies no skin and claims no deployment.
"""

import cockpit_skeleton
import skeleton_chat_mode

REGION_IDS = [r["id"] for r in cockpit_skeleton.REGIONS]
ORIENTATIONS = ["portrait", "landscape"]
MIN_WIDTH = 240
MAX_WIDTH = 5120

BREAKPOINTS = [
    {
        "id": "compact", "label": "手机", "min_width": 240, "max_width": 640,
        "columns": 1, "chart_columns": 2, "touch_target_min_px": 44,
        "left_categories": "horizontal_scroll_below_top_bar",
        "right_charts": "below_centre_stage",
        "region_order": ["top_bar", "left_categories", "centre_stage",
                         "right_charts", "bottom_input", "overlay"],
    },
    {
        "id": "medium", "label": "平板", "min_width": 641, "max_width": 1024,
        "columns": 2, "chart_columns": 3, "touch_target_min_px": 44,
        "left_categories": "narrow_icon_rail",
        "right_charts": "below_centre_stage_full_width",
        "region_order": ["top_bar", "left_categories", "centre_stage",
                         "right_charts", "bottom_input", "overlay"],
    },
    {
        "id": "wide", "label": "桌面", "min_width": 1025, "max_width": 5120,
        "columns": 3, "chart_columns": 2, "touch_target_min_px": 40,
        "left_categories": "full_left_column",
        "right_charts": "right_column_six_slots_two_by_three",
        "region_order": ["top_bar", "left_categories", "centre_stage",
                         "right_charts", "bottom_input", "overlay"],
    },
]
BREAKPOINT_IDS = [b["id"] for b in BREAKPOINTS]

FORBIDDEN = [
    "hide_centre_brain_at_any_breakpoint",
    "swap_centre_brain_for_small_screen",
    "hide_bottom_input_or_chat_mode_toggle",
    "hide_camera_indicator_when_camera_on",
    "horizontal_overflow",
    "reserved_surface_activated_by_layout",
    "tier_locked_chart_unlocked_by_layout",
    "touch_target_below_minimum",
    "skin_invents_own_breakpoints",
    "expose_bus_to_skin",
    "expose_membership_address_to_skin",
    "claim_responsive_contract_is_design_attached",
]
BLOCKERS = cockpit_skeleton.BLOCKERS + [
    "ai_face_design_pending_attach", "dialogue_engine_not_connected",
]


def _layout(bp):
    return dict(
        bp,
        regions=list(bp["region_order"]),
        centre_brain_visible=True,
        centre_swappable=False,
        bottom_input_sticky=True,
        bottom_input_reachable=True,
        chat_mode_toggle_visible=True,
        camera_indicator_never_hidden=True,
        horizontal_overflow=False,
        safe_area_inset_respected=True,
        reserved_grey_same=True,
    )


def _closure():
    contiguous = (
        BREAKPOINTS[0]["min_width"] == MIN_WIDTH
        and BREAKPOINTS[-1]["max_width"] == MAX_WIDTH
        and all(BREAKPOINTS[i]["max_width"] + 1
                == BREAKPOINTS[i + 1]["min_width"]
                for i in range(len(BREAKPOINTS) - 1)))
    regions_closed = all(
        sorted(b["region_order"]) == sorted(REGION_IDS)
        and len(b["region_order"]) == len(REGION_IDS)
        for b in BREAKPOINTS)
    return contiguous and regions_closed


def payload():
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
        "breakpoints": [_layout(b) for b in BREAKPOINTS],
        "breakpoint_total": len(BREAKPOINTS),
        "breakpoint_ids": BREAKPOINT_IDS,
        "width_range": {"min": MIN_WIDTH, "max": MAX_WIDTH},
        "region_total": len(REGION_IDS),
        "regions": REGION_IDS,
        "orientations": ORIENTATIONS,
        "chat_modes": skeleton_chat_mode.MODE_IDS,
        "centre_brain_visible_all_breakpoints": True,
        "bottom_input_sticky_all_breakpoints": True,
        "chat_mode_toggle_visible_all_breakpoints": True,
        "camera_indicator_never_hidden": True,
        "horizontal_overflow": False,
        "reserved_grey": cockpit_skeleton.RESERVED,
        "reserved_grey_same_all_breakpoints": True,
        "layout_closure": _closure(),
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
        "centre_brain_visible": True,
        "bottom_input_sticky": True,
        "chat_mode_toggle_visible": True,
        "camera_indicator_never_hidden": True,
        "horizontal_overflow": False,
        "reserved_grey_same": True,
        "judge": "membership",
        "bus_role": "verify_only_can_use",
        "verdict": "待补",
        "blockers": BLOCKERS,
        "sellable": 0,
        "charging": False,
        "purchasable": False,
        "price": None,
    }


def preview(width="", orientation="portrait", chat_mode="text"):
    orientation = (orientation or "").strip()
    chat_mode = (chat_mode or "").strip()
    try:
        width_px = int(str(width).strip())
    except (TypeError, ValueError):
        return dict(_base(), ok=False, error="invalid_viewport_width")
    if width_px < MIN_WIDTH or width_px > MAX_WIDTH:
        return dict(_base(), ok=False, error="viewport_width_out_of_range",
                    width=width_px)
    if orientation not in ORIENTATIONS:
        return dict(_base(), ok=False, error="unknown_orientation",
                    width=width_px)
    if chat_mode not in skeleton_chat_mode.MODE_IDS:
        return dict(_base(), ok=False, error="unknown_chat_mode",
                    width=width_px)
    bp = next(b for b in BREAKPOINTS
              if b["min_width"] <= width_px <= b["max_width"])
    layout = _layout(bp)
    return dict(
        _base(), ok=True, state="responsive_layout_preview",
        width=width_px, orientation=orientation, chat_mode=chat_mode,
        breakpoint=bp["id"], breakpoint_label=bp["label"],
        columns=bp["columns"], chart_columns=bp["chart_columns"],
        touch_target_min_px=bp["touch_target_min_px"],
        left_categories=bp["left_categories"],
        right_charts=bp["right_charts"],
        regions=layout["regions"],
        # Layout never opens the camera; in AI-face mode the indicator
        # slot stays reserved and visible whenever the eyes are on.
        camera_state="closed",
        camera_indicator_slot_reserved=chat_mode == "ai_face",
        toggle_is_camera_consent=False,
    )
