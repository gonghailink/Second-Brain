"""Fault-isolation contract for the cockpit skeleton.

One face, data source, skin asset, camera, event, or permission check
failing must never take down the whole cockpit. The centre brain is
never swapped, navigation and bottom input stay available, faults are
named rather than hidden, stale data never impersonates fresh data,
camera faults close the camera, and unavailable permission verification
grants nothing. Reserved faces stay grey for admin too. Preview only
resolves a fault plan; it executes no recovery and opens no camera.
"""

import cockpit_skeleton
import skeleton_chat_mode
import skeleton_router

FAULT_KINDS = [
    "face_render_error", "data_fetch_error", "camera_device_error",
    "skin_asset_error", "event_dispatch_error",
    "permission_verify_unavailable",
]
ROLES = ["user", "admin"]
TIERS = list(cockpit_skeleton.TIER_ORDER)
GUARANTEES = [
    "single_face_fault_isolated_other_faces_remain",
    "centre_brain_never_swapped_on_fault",
    "navigation_and_bottom_input_remain_available",
    "fault_named_never_silent_or_hidden",
    "stale_data_never_impersonates_fresh",
    "camera_fault_closes_camera_and_revokes_session_consent",
    "permission_verify_unavailable_grants_nothing",
    "event_retry_idempotent_no_duplicate_apply",
    "skin_asset_fault_falls_back_to_plain_skeleton",
    "reserved_faces_stay_grey_on_fault_admin_same",
]
FORBIDDEN = [
    "single_face_crash_takes_down_cockpit",
    "hide_fault_silently_or_claim_healthy",
    "serve_stale_data_as_fresh",
    "reopen_camera_or_keep_consent_after_camera_fault",
    "grant_permission_when_verify_unavailable",
    "activate_reserved_face_during_fault",
    "swap_centre_brain_during_fault",
    "duplicate_apply_on_event_retry",
    "expose_bus_to_skin",
    "expose_membership_address_to_skin",
    "claim_fault_contract_is_design_attached",
]
BLOCKERS = cockpit_skeleton.BLOCKERS + [
    "ai_face_design_pending_attach", "dialogue_engine_not_connected",
    "production_fault_telemetry_not_connected",
]


def _closure(faces):
    ids = [f.get("id") for f in faces]
    return (
        len(ids) == 34 and len(set(ids)) == 34
        and set(skeleton_router.FACE_CATEGORY) == set(ids)
        and len(FAULT_KINDS) == len(set(FAULT_KINDS)) == 6
        and len(GUARANTEES) == len(set(GUARANTEES))
        and "camera_device_error" in FAULT_KINDS
        and "permission_verify_unavailable" in FAULT_KINDS)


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
        "fault_kinds": FAULT_KINDS,
        "fault_kind_total": len(FAULT_KINDS),
        "guarantees": GUARANTEES,
        "guarantee_total": len(GUARANTEES),
        "face_total": len(faces),
        "other_faces_remain_on_single_fault": len(faces) - 1,
        "navigation_remains": True,
        "bottom_input_remains": True,
        "fault_named_never_hidden": True,
        "stale_impersonates_fresh": False,
        "camera_default": "closed",
        "camera_fault_closes_camera": True,
        "microphone_open": False,
        "permission_verify_unavailable_grants": False,
        "event_retry_idempotent": True,
        "fault_closure": _closure(faces),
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
        "fault_named_never_hidden": True,
        "stale_impersonates_fresh": False,
        "camera_state": "closed",
        "camera_consent_kept": False,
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


def preview(faces, face_id="charts", fault_kind="face_render_error",
            role="user", tier="free", chat_mode="text"):
    face_id = (face_id or "").strip()
    fault_kind = (fault_kind or "").strip()
    role = (role or "").strip()
    tier = (tier or "").strip()
    chat_mode = (chat_mode or "").strip()
    by_id = {f.get("id"): f for f in faces}
    if face_id not in by_id:
        return dict(_base(), ok=False, error="unknown_skeleton_face")
    if fault_kind not in FAULT_KINDS:
        return dict(_base(), ok=False, error="unknown_fault_kind")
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
    if fault_kind == "permission_verify_unavailable":
        access_state = "permission_verify_unavailable_grey"
        face_path = None
    plans = {
        "face_render_error": "isolate_face_named_error_other_faces_remain",
        "data_fetch_error": "named_empty_or_error_stale_labelled_retry",
        "camera_device_error": "close_camera_revoke_consent_text_fallback",
        "skin_asset_error": "plain_skeleton_fallback_functions_remain",
        "event_dispatch_error": "not_applied_idempotent_retry_no_duplicate",
        "permission_verify_unavailable": "fail_closed_grant_nothing_retry_verify",
    }
    return dict(
        _base(), ok=True, state="fault_isolation_preview",
        face_id=face_id, face_label=face.get("label"),
        face_class=face.get("class"), fault_kind=fault_kind,
        isolation_plan=plans[fault_kind],
        access_state=access_state,
        activatable=False,
        face_path=face_path,
        other_faces_remain=len(faces) - 1,
        role=role, tier=tier, chat_mode=chat_mode,
        text_fallback_available=fault_kind == "camera_device_error",
        retry_named=True,
        retry_idempotent=fault_kind == "event_dispatch_error",
        guarantees=list(GUARANTEES),
    )
