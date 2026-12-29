"""Left-rail contract for the cockpit skeleton.

The Jarvis left rail carries the six browser categories from the
blueprint screenshot: browse, bookmarks, tools, extensions, account
and settings. Badge counts are never invented: without a verified
count source every badge stays named-empty (None). Reserved faces
stay grey for admin too, internal faces stay grey for ordinary
users, and collapsing the rail never hides the chat-mode toggle or
the camera indicator. Preview only resolves a rail plan; it opens
no camera or microphone and grants no permission.
"""

import cockpit_skeleton
import skeleton_chat_mode
import skeleton_router

CATEGORY_IDS = [c["id"] for c in cockpit_skeleton.CATEGORIES]
RAIL_STATES = ["expanded", "collapsed"]
BADGE_STATES = ["unavailable", "verified_count"]
ROLES = ["user", "admin"]
TIERS = list(cockpit_skeleton.TIER_ORDER)
GUARANTEES = [
    "left_rail_six_categories_closed_no_seventh",
    "badge_counts_never_invented_without_verified_source",
    "reserved_faces_stay_grey_admin_same",
    "internal_faces_grey_for_user_admin_superset_same_path",
    "collapsed_rail_never_hides_chat_toggle_or_camera_indicator",
    "active_category_named_never_guessed",
    "centre_brain_never_swapped_from_left_rail",
    "toggle_is_not_camera_consent",
    "face_counts_close_to_34_no_face_dropped",
    "skin_renders_rail_state_never_invents_categories",
]
FORBIDDEN = [
    "invent_badge_count_or_unread_number",
    "add_seventh_left_category_in_skin",
    "activate_reserved_face_from_left_rail",
    "open_internal_face_for_ordinary_user",
    "hide_camera_indicator_when_collapsed",
    "open_camera_from_left_rail",
    "swap_centre_brain_from_left_rail",
    "claim_left_rail_contract_is_design_attached",
    "expose_bus_to_skin",
    "expose_membership_address_to_skin",
]
BLOCKERS = cockpit_skeleton.BLOCKERS + [
    "ai_face_design_pending_attach", "dialogue_engine_not_connected",
    "production_badge_count_source_not_connected",
]


def _counts(faces):
    return {cid: sum(1 for f in faces
                     if skeleton_router.FACE_CATEGORY.get(f.get("id")) == cid)
            for cid in CATEGORY_IDS}


def _closure(faces):
    ids = [f.get("id") for f in faces]
    counts = _counts(faces)
    return (
        len(ids) == 34 and len(set(ids)) == 34
        and set(skeleton_router.FACE_CATEGORY) == set(ids)
        and len(CATEGORY_IDS) == len(set(CATEGORY_IDS)) == 6
        and sum(counts.values()) == 34
        and len(RAIL_STATES) == len(set(RAIL_STATES)) == 2
        and len(GUARANTEES) == len(set(GUARANTEES)))


def payload(faces):
    counts = _counts(faces)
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
        "categories": [{**c, "face_total": counts[c["id"]],
                        "badge": None,
                        "badge_state": "named_empty_no_verified_source"}
                       for c in cockpit_skeleton.CATEGORIES],
        "category_total": len(CATEGORY_IDS),
        "category_counts": counts,
        "rail_states": RAIL_STATES,
        "badge_states": BADGE_STATES,
        "guarantees": GUARANTEES,
        "guarantee_total": len(GUARANTEES),
        "face_total": len(faces),
        "badge_invented": False,
        "camera_indicator_hidden": False,
        "camera_default": "closed",
        "microphone_open": False,
        "left_rail_closure": _closure(faces),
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
        "badge": None,
        "badge_invented": False,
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


def preview(faces, category="browse", rail_state="expanded",
            badge_state="unavailable", role="user", tier="free",
            chat_mode="text"):
    category = (category or "").strip()
    rail_state = (rail_state or "").strip()
    badge_state = (badge_state or "").strip()
    role = (role or "").strip()
    tier = (tier or "").strip()
    chat_mode = (chat_mode or "").strip()
    if category not in CATEGORY_IDS:
        return dict(_base(), ok=False, error="unknown_left_category")
    if rail_state not in RAIL_STATES:
        return dict(_base(), ok=False, error="unknown_rail_state")
    if badge_state not in BADGE_STATES:
        return dict(_base(), ok=False, error="unknown_badge_state")
    if role not in ROLES:
        return dict(_base(), ok=False, error="unknown_role")
    if tier not in TIERS:
        return dict(_base(), ok=False, error="unknown_membership_tier")
    if chat_mode not in skeleton_chat_mode.MODE_IDS:
        return dict(_base(), ok=False, error="unknown_chat_mode")
    counts = _counts(faces)
    members = []
    for face in faces:
        if skeleton_router.FACE_CATEGORY.get(face.get("id")) != category:
            continue
        reserved = (face.get("class") == "reserved"
                    or face.get("id") in cockpit_skeleton.RESERVED)
        internal = face.get("class") in ("admin", "internal")
        if reserved:
            state = "reserved_grey"
        elif internal and role != "admin":
            state = "admin_required_grey"
        else:
            state = "skeleton_slot"
        members.append({"face_id": face.get("id"),
                        "label": face.get("label"),
                        "state": state,
                        "activatable": state == "skeleton_slot"})
    badge_display = {
        "unavailable": "named_empty_no_verified_source",
        "verified_count": "pending_verified_count_source",
    }[badge_state]
    return dict(
        _base(), ok=True, state="left_rail_preview",
        category=category, category_face_total=counts[category],
        category_counts=counts, members=members,
        member_total=len(members),
        activatable_total=sum(1 for m in members if m["activatable"]),
        rail_state=rail_state, badge_state=badge_state,
        badge_display=badge_display,
        chat_toggle_visible=True, camera_indicator_visible=True,
        role=role, tier=tier, chat_mode=chat_mode,
        reserved_grey=list(cockpit_skeleton.RESERVED),
        guarantees=list(GUARANTEES),
    )
