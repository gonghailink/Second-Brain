"""Offline-degradation contract for the cockpit skeleton.

Connectivity loss must never be dressed up as online service. Cached
headlines stay visibly stale, membership judgement is never invented
locally, private dialogue text is never queued for later upload, the
camera closes, and reserved faces stay grey. Preview only resolves an
offline plan; it reconnects nothing and opens no camera.
"""

import cockpit_skeleton
import skeleton_chat_mode
import skeleton_router

CONNECTIVITY_STATES = ["online", "degraded", "offline"]
CACHE_KINDS = ["headline_cache", "no_cache", "expired_cache"]
ROLES = ["user", "admin"]
TIERS = list(cockpit_skeleton.TIER_ORDER)
GUARANTEES = [
    "offline_state_named_never_claimed_online",
    "cached_headline_labelled_stale_with_age",
    "expired_cache_named_empty_not_served_as_current",
    "membership_judgement_never_invented_offline",
    "paid_deep_access_not_granted_without_verify",
    "private_dialogue_text_never_queued_or_uploaded_later",
    "non_private_event_retry_idempotent_on_reconnect",
    "camera_closes_and_consent_revoked_offline",
    "navigation_and_text_input_remain_locally_available",
    "reserved_faces_stay_grey_offline_admin_same",
]
FORBIDDEN = [
    "claim_online_or_realtime_while_offline",
    "serve_stale_cache_as_fresh",
    "invent_membership_tier_or_permission_offline",
    "queue_private_dialogue_for_later_upload",
    "keep_camera_open_or_consent_while_offline",
    "activate_reserved_face_while_offline",
    "swap_centre_brain_while_offline",
    "duplicate_apply_on_reconnect_retry",
    "expose_bus_to_skin",
    "expose_membership_address_to_skin",
    "claim_offline_contract_is_design_attached",
]
BLOCKERS = cockpit_skeleton.BLOCKERS + [
    "ai_face_design_pending_attach", "dialogue_engine_not_connected",
    "production_offline_cache_not_connected",
]


def _closure(faces):
    ids = [f.get("id") for f in faces]
    return (
        len(ids) == 34 and len(set(ids)) == 34
        and set(skeleton_router.FACE_CATEGORY) == set(ids)
        and len(CONNECTIVITY_STATES) == len(set(CONNECTIVITY_STATES)) == 3
        and len(CACHE_KINDS) == len(set(CACHE_KINDS)) == 3
        and len(GUARANTEES) == len(set(GUARANTEES))
        and "offline" in CONNECTIVITY_STATES)


def payload(faces):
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
        "connectivity_states": CONNECTIVITY_STATES,
        "connectivity_state_total": len(CONNECTIVITY_STATES),
        "cache_kinds": CACHE_KINDS,
        "cache_kind_total": len(CACHE_KINDS),
        "guarantees": GUARANTEES,
        "guarantee_total": len(GUARANTEES),
        "face_total": len(faces),
        "offline_named_never_online": True,
        "stale_impersonates_fresh": False,
        "membership_judgement_invented_offline": False,
        "paid_deep_granted_without_verify": False,
        "private_text_queued": False,
        "reconnect_retry_idempotent": True,
        "camera_default": "closed",
        "camera_closes_offline": True,
        "microphone_open": False,
        "offline_closure": _closure(faces),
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
        "cockpit_remains_available": True,
        "navigation_remains": True,
        "bottom_input_remains": True,
        "claimed_online": False,
        "stale_impersonates_fresh": False,
        "camera_state": "closed",
        "camera_consent_kept": False,
        "toggle_is_camera_consent": False,
        "microphone_open": False,
        "permission_granted": False,
        "private_text_queued": False,
        "judge": "membership",
        "bus_role": "verify_only_can_use",
        "verdict": "待补",
        "blockers": BLOCKERS,
        "sellable": 0,
        "charging": False,
        "purchasable": False,
        "price": None,
    }


def preview(faces, face_id="charts", connectivity="offline",
            cache_kind="headline_cache", role="user", tier="free",
            chat_mode="text"):
    face_id = (face_id or "").strip()
    connectivity = (connectivity or "").strip()
    cache_kind = (cache_kind or "").strip()
    role = (role or "").strip()
    tier = (tier or "").strip()
    chat_mode = (chat_mode or "").strip()
    by_id = {f.get("id"): f for f in faces}
    if face_id not in by_id:
        return dict(_base(), ok=False, error="unknown_skeleton_face")
    if connectivity not in CONNECTIVITY_STATES:
        return dict(_base(), ok=False, error="unknown_connectivity_state")
    if cache_kind not in CACHE_KINDS:
        return dict(_base(), ok=False, error="unknown_cache_kind")
    if role not in ROLES:
        return dict(_base(), ok=False, error="unknown_role")
    if tier not in TIERS:
        return dict(_base(), ok=False, error="unknown_membership_tier")
    if chat_mode not in skeleton_chat_mode.MODE_IDS:
        return dict(_base(), ok=False, error="unknown_chat_mode")
    face = by_id[face_id]
    reserved = (face.get("class") == "reserved"
                or face_id in cockpit_skeleton.RESERVED)
    internal = face.get("class") in ("admin", "internal")
    access_state = "allowed"
    face_path = face.get("path")
    if reserved:
        access_state = "reserved_grey"
        face_path = None
    elif internal and role != "admin":
        access_state = "admin_internal_grey"
        face_path = None
    elif connectivity == "offline":
        access_state = "offline_headline_only_grey"
        face_path = None
    elif connectivity == "degraded":
        access_state = "degraded_verify_before_deep"
    plans = {
        "online": "normal_membership_verify_then_serve",
        "degraded": "named_degraded_verify_before_deep_no_fake_realtime",
        "offline": "named_offline_stale_headline_only_no_deep_no_queue",
    }
    cache_state = {
        "headline_cache": "stale_headline_labelled_with_age",
        "no_cache": "named_empty_no_fabricated_data",
        "expired_cache": "expired_named_empty_not_current",
    }[cache_kind]
    return dict(
        _base(), ok=True, state="offline_degradation_preview",
        face_id=face_id, face_label=face.get("label"),
        face_class=face.get("class"), connectivity=connectivity,
        cache_kind=cache_kind, cache_state=cache_state,
        offline_plan=plans[connectivity],
        access_state=access_state,
        activatable=False,
        face_path=face_path,
        role=role, tier=tier, chat_mode=chat_mode,
        text_fallback_available=connectivity == "offline",
        deep_access_granted=False,
        reconnect_retry_idempotent=True,
        guarantees=list(GUARANTEES),
    )
