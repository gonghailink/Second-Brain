"""State-restore contract for the cockpit skeleton.

After a reload the skeleton may restore only a whitelisted navigation
and preference snapshot. It must never restore camera consent or an
open camera, microphone state, credentials, session material, private
conversation text, or a permission grant. Role and tier are re-judged
by the membership system on every restore; the bus only verifies
can_use. Reserved faces stay grey for admin too. Preview only resolves
a snapshot; it applies no skin and opens no camera.
"""

import cockpit_skeleton
import skeleton_chat_mode
import skeleton_i18n
import skeleton_router

SNAPSHOT_VERSION = 1
RESTORABLE_FIELDS = [
    "version", "category", "face_id", "chat_mode", "language",
    "chart_slot", "locked",
]
NEVER_RESTORED = [
    "camera_consent", "camera_open", "microphone_open",
    "session_token", "password", "api_key", "byo_key",
    "private_conversation_text", "camera_frames",
    "role_grant", "tier_grant", "reserved_face_activation",
]
ROLES = ["user", "admin"]
TIERS = list(cockpit_skeleton.TIER_ORDER)
CHART_SLOTS = [1, 2, 3, 4, 5, 6]
FORBIDDEN = [
    "restore_camera_consent_or_open_camera",
    "restore_session_password_or_key_material",
    "restore_private_conversation_text",
    "snapshot_grants_role_tier_or_permission",
    "restore_reserved_face_as_activatable",
    "silent_fallback_hiding_stale_snapshot",
    "skin_invents_snapshot_fields",
    "expose_bus_to_skin",
    "expose_membership_address_to_skin",
    "claim_restore_contract_is_design_attached",
]
BLOCKERS = cockpit_skeleton.BLOCKERS + [
    "ai_face_design_pending_attach", "dialogue_engine_not_connected",
    "production_session_store_not_connected",
]


def _closure(faces):
    ids = [f.get("id") for f in faces]
    return (
        len(ids) == 34 and len(set(ids)) == 34
        and set(skeleton_router.FACE_CATEGORY) == set(ids)
        and len(RESTORABLE_FIELDS) == len(set(RESTORABLE_FIELDS))
        and not set(RESTORABLE_FIELDS) & set(NEVER_RESTORED)
        and "camera_consent" in NEVER_RESTORED
        and "session_token" in NEVER_RESTORED
        and SNAPSHOT_VERSION == 1)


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
        "snapshot_version": SNAPSHOT_VERSION,
        "restorable_fields": RESTORABLE_FIELDS,
        "restorable_field_total": len(RESTORABLE_FIELDS),
        "never_restored": NEVER_RESTORED,
        "never_restored_total": len(NEVER_RESTORED),
        "face_total": len(faces),
        "category_total": len(skeleton_router.CATEGORY_IDS),
        "chat_modes": skeleton_chat_mode.MODE_IDS,
        "default_chat_mode": "text",
        "languages": skeleton_i18n.LANGUAGE_CODES,
        "default_language": skeleton_i18n.DEFAULT_LANGUAGE,
        "chart_slots": CHART_SLOTS,
        "permission_rejudged_on_restore": True,
        "snapshot_grants_permission": False,
        "camera_consent_restored": False,
        "camera_default": "closed",
        "microphone_open": False,
        "locked_stays_locked": True,
        "stale_snapshot_fallback_named": True,
        "restore_closure": _closure(faces),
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
        "snapshot_version": SNAPSHOT_VERSION,
        "permission_rejudged_on_restore": True,
        "snapshot_grants_permission": False,
        "camera_consent_restored": False,
        "camera_state": "closed",
        "toggle_is_camera_consent": False,
        "microphone_open": False,
        "judge": "membership",
        "bus_role": "verify_only_can_use",
        "verdict": "待补",
        "blockers": BLOCKERS,
        "sellable": 0,
        "charging": False,
        "purchasable": False,
        "price": None,
    }


def preview(faces, version="1", category="browse", face_id="blueprint",
            chat_mode="text", language="en", chart_slot="1",
            locked="false", role="user", tier="free"):
    version = (version or "").strip()
    category = (category or "").strip()
    face_id = (face_id or "").strip()
    chat_mode = (chat_mode or "").strip()
    language = (language or "").strip()
    chart_slot = (chart_slot or "").strip()
    locked = (locked or "").strip().lower()
    role = (role or "").strip()
    tier = (tier or "").strip()
    if version != str(SNAPSHOT_VERSION):
        return dict(_base(), ok=False, error="stale_snapshot_version",
                    fallback="skeleton_home_named")
    if category not in skeleton_router.CATEGORY_IDS:
        return dict(_base(), ok=False, error="unknown_skeleton_category",
                    fallback="skeleton_home_named")
    by_id = {f.get("id"): f for f in faces}
    if face_id not in by_id:
        return dict(_base(), ok=False, error="unknown_skeleton_face",
                    fallback="skeleton_home_named")
    if skeleton_router.FACE_CATEGORY.get(face_id) != category:
        return dict(_base(), ok=False, error="face_category_mismatch",
                    fallback="skeleton_home_named")
    if chat_mode not in skeleton_chat_mode.MODE_IDS:
        return dict(_base(), ok=False, error="unknown_chat_mode")
    if language not in skeleton_i18n.LANGUAGE_CODES:
        return dict(_base(), ok=False, error="unknown_language")
    if not chart_slot.isdigit() or int(chart_slot) not in CHART_SLOTS:
        return dict(_base(), ok=False, error="unknown_chart_slot")
    if locked not in ("true", "false"):
        return dict(_base(), ok=False, error="unknown_locked_state")
    if role not in ROLES:
        return dict(_base(), ok=False, error="unknown_role")
    if tier not in TIERS:
        return dict(_base(), ok=False, error="unknown_membership_tier")
    face = by_id[face_id]
    reserved = (face.get("class") == "reserved"
                or face_id in cockpit_skeleton.RESERVED)
    internal = face.get("class") in ("admin", "internal")
    access_state = "allowed"
    restored_path = face.get("path")
    if reserved:
        access_state = "reserved_grey"
        restored_path = None
    elif internal and role != "admin":
        access_state = "admin_internal_grey"
        restored_path = None
    is_locked = locked == "true"
    return dict(
        _base(), ok=True, state="restore_preview",
        category=category, face_id=face_id,
        face_label=face.get("label"), face_class=face.get("class"),
        access_state=access_state,
        activatable=access_state == "allowed" and not is_locked,
        restored_path=None if is_locked else restored_path,
        chat_mode=chat_mode, language=language,
        chart_slot=int(chart_slot), locked=is_locked,
        locked_stays_locked=is_locked,
        role=role, tier=tier,
        camera_indicator_slot_reserved=chat_mode == "ai_face",
        restored_fields=list(RESTORABLE_FIELDS),
        never_restored=list(NEVER_RESTORED),
    )
