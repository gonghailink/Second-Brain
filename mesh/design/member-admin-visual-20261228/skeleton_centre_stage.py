"""Centre-stage contract for the cockpit skeleton.

The centre stage owns exactly the six skeleton centre slots: the
invariant centre brain, theme, nebula, light flow, control and the
display-settings master entry. The centre brain is never swapped by
any skin, mode or tier; skins only render glass, nebula, light flow
and control feel around it. Nebula stars are the user's knowledge
points, never decorative rings: without a verified knowledge-graph
source the star count stays named-empty (None) and sample stars are
labelled sample. One toggle button switches text chat and the AI-face
dynamic dialogue on this stage; toggling is not camera consent. The
camera (the AI face's eyes) stays closed until the user personally
consents and starts it for this session only, local preview only,
microphone closed, indicator always visible, and no admin can toggle
or consent for the user. Preview only resolves a stage plan; it
attaches no design, opens no camera and grants no permission.
"""

import cockpit_skeleton
import skeleton_chat_mode

EXPECTED_SLOTS = ["centre_brain", "theme", "nebula", "light_flow",
                  "control", "display_settings"]
CONTROLS = [
    {"id": "glass_opacity", "label": "玻璃透明度", "min": 0, "max": 100},
    {"id": "light_intensity", "label": "光强", "min": 0, "max": 100},
    {"id": "rotation_speed", "label": "旋转速度", "min": 0, "max": 100},
    {"id": "star_density", "label": "星点密度", "min": 0, "max": 100},
]
STAR_SOURCE_STATES = ["unavailable", "sample", "verified_graph"]
MOTION_STATES = ["full", "reduced"]
ROLES = ["user", "admin"]
TIERS = list(cockpit_skeleton.TIER_ORDER)
GUARANTEES = [
    "centre_stage_six_slots_closed_no_seventh",
    "centre_brain_invariant_never_swapped_by_skin_mode_or_tier",
    "nebula_stars_are_knowledge_points_never_decorative_rings",
    "star_count_never_invented_without_verified_graph_source",
    "sample_stars_labelled_sample_never_production_graph",
    "theme_skins_closed_set_skin_never_invents_theme",
    "glass_light_rotation_star_density_user_controls_bounded",
    "reduced_motion_stops_rotation_and_animation",
    "display_settings_one_master_entry_for_stage_display",
    "one_toggle_button_text_default_ai_face_dynamic_dialogue",
    "toggle_is_not_camera_consent",
    "camera_closed_until_user_personally_consents_and_starts",
    "camera_local_preview_only_no_upload_no_record_no_recognition",
    "camera_indicator_always_visible_microphone_closed",
    "admin_cannot_toggle_or_consent_for_user_same_grey_reserved",
    "skin_renders_stage_state_never_invents_slots_or_stars",
]
FORBIDDEN = [
    "swap_centre_brain_from_centre_stage",
    "add_seventh_centre_slot_in_skin",
    "decorative_rings_or_stars_without_knowledge_points",
    "invent_star_count_or_knowledge_graph",
    "label_sample_stars_production_graph",
    "open_camera_by_toggling_to_ai_face",
    "admin_toggle_or_camera_consent_for_user",
    "upload_record_or_recognise_camera_frames",
    "open_microphone_with_camera",
    "hide_camera_indicator_on_centre_stage",
    "claim_centre_stage_contract_is_design_attached",
    "expose_bus_to_skin",
    "expose_membership_address_to_skin",
]
BLOCKERS = cockpit_skeleton.BLOCKERS + [
    "ai_face_design_pending_attach", "dialogue_engine_not_connected",
    "production_knowledge_graph_not_connected",
    "skin_asset_not_connected",
]


def _closure(skins):
    slots = cockpit_skeleton.CENTRE_SLOTS
    return (
        [s["id"] for s in slots] == EXPECTED_SLOTS
        and len({s["id"] for s in slots}) == 6
        and [s["id"] for s in slots if s.get("invariant")]
        == ["centre_brain"]
        and len(skins) == len({s["id"] for s in skins}) == 4
        and all(isinstance(s.get("dynamic"), bool) for s in skins)
        and len(CONTROLS) == len({c["id"] for c in CONTROLS}) == 4
        and all(c["min"] == 0 and c["max"] == 100 for c in CONTROLS)
        and skeleton_chat_mode.MODE_IDS == ["text", "ai_face"]
        and len(STAR_SOURCE_STATES) == len(set(STAR_SOURCE_STATES)) == 3
        and len(MOTION_STATES) == len(set(MOTION_STATES)) == 2
        and len(GUARANTEES) == len(set(GUARANTEES)))


def payload(skins, appearance):
    slots = []
    for slot in cockpit_skeleton.CENTRE_SLOTS:
        slots.append({
            **slot,
            "state": ("invariant_centre_brain"
                      if slot["id"] == "centre_brain"
                      else "skeleton_slot"),
            "swappable": False,
        })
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
        "centre_brain_invariant": True,
        "slots": slots,
        "slot_total": len(slots),
        "skins": skins,
        "skin_total": len(skins),
        "selected_skin": appearance.get("skin"),
        "controls": CONTROLS,
        "control_total": len(CONTROLS),
        "appearance_sample": {
            key: appearance.get(key) for key in
            ("glass_opacity", "light_intensity", "rotation_speed",
             "star_density")},
        "display_settings_master_entry": True,
        "display_settings_path": "/cockpit/appearance",
        "stars_are_knowledge_points": True,
        "decorative_rings": False,
        "star_count": None,
        "star_count_invented": False,
        "star_source_state": "unavailable",
        "star_source_display": "named_empty_no_verified_graph_source",
        "chat_modes": list(skeleton_chat_mode.MODE_IDS),
        "chat_mode_default": "text",
        "chat_toggle_buttons": 1,
        "toggle_is_camera_consent": False,
        "camera_default": "closed",
        "camera_indicator_hidden": False,
        "microphone_open": False,
        "guarantees": GUARANTEES,
        "guarantee_total": len(GUARANTEES),
        "centre_stage_closure": _closure(skins),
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
        "centre_brain_invariant": True,
        "star_count": None,
        "star_count_invented": False,
        "decorative_rings": False,
        "camera_state": "closed",
        "camera_consent": False,
        "camera_indicator_hidden": False,
        "camera_indicator_visible": True,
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


def preview(skins, appearance, slot="centre_brain", skin="",
            chat_mode="text", motion="full",
            star_source_state="unavailable", role="user", tier="free"):
    slot = (slot or "").strip()
    skin = (skin or "").strip()
    chat_mode = (chat_mode or "").strip()
    motion = (motion or "").strip()
    star_source_state = (star_source_state or "").strip()
    role = (role or "").strip()
    tier = (tier or "").strip()
    slot_ids = {s["id"]: s for s in cockpit_skeleton.CENTRE_SLOTS}
    if slot not in slot_ids:
        return dict(_base(), ok=False, error="unknown_centre_slot")
    skin_ids = {s["id"]: s for s in skins}
    selected_skin = skin or appearance.get("skin")
    if selected_skin not in skin_ids:
        return dict(_base(), ok=False, error="unknown_skin")
    if chat_mode not in skeleton_chat_mode.MODE_IDS:
        return dict(_base(), ok=False, error="unknown_chat_mode")
    if motion not in MOTION_STATES:
        return dict(_base(), ok=False, error="unknown_motion_state")
    if star_source_state not in STAR_SOURCE_STATES:
        return dict(_base(), ok=False,
                    error="unknown_star_source_state")
    if role not in ROLES:
        return dict(_base(), ok=False, error="unknown_role")
    if tier not in TIERS:
        return dict(_base(), ok=False,
                    error="unknown_membership_tier")
    star_display = {
        "unavailable": "named_empty_no_verified_graph_source",
        "sample": "sample_stars_labelled_never_production_graph",
        "verified_graph": "pending_verified_graph_source_and_readback",
    }[star_source_state]
    dynamic = bool(skin_ids[selected_skin].get("dynamic"))
    return dict(
        _base(), ok=True, state="centre_stage_preview",
        slot=slot, slot_label=slot_ids[slot]["label"],
        slot_state=("invariant_centre_brain"
                    if slot == "centre_brain" else "skeleton_slot"),
        slot_total=len(slot_ids),
        skin=selected_skin, skin_dynamic=dynamic,
        skin_total=len(skin_ids),
        controls=CONTROLS, control_total=len(CONTROLS),
        display_settings_master_entry=True,
        display_settings_path="/cockpit/appearance",
        stars_are_knowledge_points=True,
        star_source_state=star_source_state,
        star_source_display=star_display,
        motion=motion,
        rotation_enabled=dynamic and motion == "full",
        animation_enabled=dynamic and motion == "full",
        chat_mode=chat_mode,
        chat_toggle_buttons=1,
        chat_toggle_visible=True,
        ai_face_on_stage=chat_mode == "ai_face",
        camera_consent_required=True,
        camera_consent_scope="session_only_user_personally",
        camera_local_preview_only=True,
        admin_can_toggle_for_user=False,
        admin_can_consent_for_user=False,
        role=role, tier=tier,
        reserved_grey=list(cockpit_skeleton.RESERVED),
        guarantees=list(GUARANTEES),
    )
