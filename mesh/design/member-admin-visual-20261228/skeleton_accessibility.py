"""Accessibility contract for the cockpit skeleton.

The holographic Jarvis skin is attached later; this module fixes the
non-visual contract first: landmarks, focus order, keyboard operation,
screen-reader names and live regions, contrast, reduced motion and
text alternatives. Colour is never the only encoding (the eight-
dimension verdict colours always travel with words), the camera
indicator is text as well as light, and reserved grey surfaces are
announced as unavailable without becoming activatable. Preview only
resolves settings; it applies no skin and opens no camera.
"""

import cockpit_skeleton
import skeleton_chat_mode

LANDMARKS = [
    {"region": "top_bar", "role": "banner", "label": "驾驶舱顶栏"},
    {"region": "left_categories", "role": "navigation",
     "label": "左栏六大类"},
    {"region": "centre_stage", "role": "main", "label": "中心舞台大脑"},
    {"region": "right_charts", "role": "complementary",
     "label": "右栏六格图表"},
    {"region": "bottom_input", "role": "form", "label": "底部对话输入"},
    {"region": "overlay", "role": "dialog", "label": "覆盖层"},
]
REGION_IDS = [r["id"] for r in cockpit_skeleton.REGIONS]

# One closed focus order for the whole skeleton; the skin renders it,
# it does not invent its own tab sequence.
FOCUS_ORDER = [
    "skip_to_centre", "left_categories", "centre_stage", "right_charts",
    "chat_mode_toggle", "camera_consent", "camera_start",
    "bottom_input", "send_button", "overlay_close",
]
KEYBOARD = {
    "tab_shift_tab": "move_through_focus_order",
    "enter_space": "activate_focused_control",
    "arrow_keys": "move_within_left_categories_and_chart_grid",
    "escape": "close_overlay_and_return_focus_to_opener",
    "keyboard_trap": False,
    "focus_visible_always": True,
    "focus_returns_after_overlay": True,
    "skip_link_first": True,
}
LIVE_REGIONS = [
    {"id": "status_polite", "aria_live": "polite",
     "announces": ["mode_switched", "camera_indicator_on_off",
                   "layout_breakpoint_changed", "verdict_word"]},
    {"id": "alert_assertive", "aria_live": "assertive",
     "announces": ["named_rejection", "session_expired"]},
]
INPUT_METHODS = ["keyboard", "screen_reader", "touch", "voice_text"]
MOTION_MODES = ["full", "reduced"]
CONTRAST_MODES = ["normal", "high"]

FORBIDDEN = [
    "hide_or_remove_focus_outline",
    "colour_as_only_encoding",
    "camera_indicator_visual_only_without_text",
    "aria_hidden_on_focusable_element",
    "reserved_grey_focusable_or_activatable",
    "autoplay_motion_ignoring_reduced_motion",
    "keyboard_trap_outside_modal_overlay",
    "unlabelled_control_or_chart",
    "skin_invents_own_focus_order",
    "expose_bus_to_skin",
    "expose_membership_address_to_skin",
    "claim_accessibility_contract_is_design_attached",
]
BLOCKERS = cockpit_skeleton.BLOCKERS + [
    "ai_face_design_pending_attach", "dialogue_engine_not_connected",
]


def _closure():
    landmarks_closed = (
        sorted(x["region"] for x in LANDMARKS) == sorted(REGION_IDS)
        and len({x["region"] for x in LANDMARKS}) == len(REGION_IDS)
        and all(x["role"] and x["label"] for x in LANDMARKS))
    focus_closed = (
        len(FOCUS_ORDER) == len(set(FOCUS_ORDER))
        and FOCUS_ORDER[0] == "skip_to_centre"
        and "chat_mode_toggle" in FOCUS_ORDER
        and FOCUS_ORDER.index("camera_consent")
        < FOCUS_ORDER.index("camera_start")
        < FOCUS_ORDER.index("bottom_input"))
    live_closed = {x["aria_live"] for x in LIVE_REGIONS} == {
        "polite", "assertive"}
    return landmarks_closed and focus_closed and live_closed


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
        "landmarks": LANDMARKS,
        "landmark_total": len(LANDMARKS),
        "region_total": len(REGION_IDS),
        "focus_order": FOCUS_ORDER,
        "focus_order_total": len(FOCUS_ORDER),
        "keyboard": KEYBOARD,
        "live_regions": LIVE_REGIONS,
        "input_methods": INPUT_METHODS,
        "motion_modes": MOTION_MODES,
        "contrast_modes": CONTRAST_MODES,
        "chat_modes": skeleton_chat_mode.MODE_IDS,
        "contrast_min_text": 4.5,
        "contrast_min_large_and_ui": 3.0,
        "colour_never_only_encoding": True,
        "verdict_colour_always_with_word": True,
        "camera_indicator_text_and_light": True,
        "camera_indicator_announced": True,
        "chat_mode_toggle_aria_pressed": True,
        "reserved_aria_disabled_not_activatable": True,
        "reserved_grey": cockpit_skeleton.RESERVED,
        "reduced_motion_honoured": True,
        "zoom_200_reflow_no_horizontal_scroll": True,
        "touch_target_min_px": 44,
        "captions_and_transcript_for_media": True,
        "language_attribute_follows_user_language": True,
        "heading_order_single_h1": True,
        "accessibility_closure": _closure(),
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
        "focus_visible_always": True,
        "colour_never_only_encoding": True,
        "camera_indicator_text_and_light": True,
        "reserved_aria_disabled_not_activatable": True,
        "judge": "membership",
        "bus_role": "verify_only_can_use",
        "verdict": "待补",
        "blockers": BLOCKERS,
        "sellable": 0,
        "charging": False,
        "purchasable": False,
        "price": None,
    }


def preview(input_method="keyboard", motion="full", contrast="normal",
            chat_mode="text"):
    input_method = (input_method or "").strip()
    motion = (motion or "").strip()
    contrast = (contrast or "").strip()
    chat_mode = (chat_mode or "").strip()
    if input_method not in INPUT_METHODS:
        return dict(_base(), ok=False, error="unknown_input_method")
    if motion not in MOTION_MODES:
        return dict(_base(), ok=False, error="unknown_motion_mode")
    if contrast not in CONTRAST_MODES:
        return dict(_base(), ok=False, error="unknown_contrast_mode")
    if chat_mode not in skeleton_chat_mode.MODE_IDS:
        return dict(_base(), ok=False, error="unknown_chat_mode")
    return dict(
        _base(), ok=True, state="accessibility_settings_preview",
        input_method=input_method, motion=motion, contrast=contrast,
        chat_mode=chat_mode,
        focus_order=FOCUS_ORDER,
        landmarks=[x["role"] for x in LANDMARKS],
        animation_enabled=motion == "full",
        star_rotation_enabled=motion == "full",
        contrast_min_text=7.0 if contrast == "high" else 4.5,
        screen_reader_names_required=True,
        live_region_polite=True,
        # Accessibility settings never open the camera and the mode
        # toggle is never camera consent.
        camera_state="closed",
        camera_indicator_slot_reserved=chat_mode == "ai_face",
        toggle_is_camera_consent=False,
    )
