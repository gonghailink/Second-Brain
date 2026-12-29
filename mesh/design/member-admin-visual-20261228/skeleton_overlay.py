"""Overlay contract for the cockpit skeleton.

The overlay region owns exactly five closed overlay kinds: the lock
screen, a confirm dialog, an irreversible-action confirm, a detail
drawer and the reserved-grey notice. The lock screen is never
dismissed by Esc, backdrop or cancel; it only leaves through
re-authentication, and locking closes the camera and revokes the
session camera consent. Esc always means cancel/close and returns
focus to the trigger, never confirm. An irreversible action needs a
typed confirmation plus a second explicit step, defaults focus to
cancel, and cannot be dismissed by backdrop. Reserved faces
(teaching, matrix social, call) stay grey behind the notice for
everyone, admin included, and no overlay can activate them. The
camera indicator lives on a layer above every overlay and is never
covered or hidden by one. Preview only resolves an overlay plan; it
executes nothing, opens no camera and grants no permission.
"""

import cockpit_skeleton
import skeleton_chat_mode

OVERLAYS = [
    {"id": "lock_screen", "label": "锁屏", "priority": 100,
     "modal": True, "aria_role": "dialog",
     "esc_dismiss": False, "backdrop_dismiss": False,
     "focus_trap": True, "return_focus": True,
     "default_focus": "unlock_credential",
     "dismiss_paths": ["unlock"]},
    {"id": "irreversible_confirm", "label": "不可逆确认",
     "priority": 90, "modal": True, "aria_role": "alertdialog",
     "esc_dismiss": True, "backdrop_dismiss": False,
     "focus_trap": True, "return_focus": True,
     "default_focus": "cancel",
     "dismiss_paths": ["esc", "cancel", "confirm"]},
    {"id": "confirm_dialog", "label": "确认对话框", "priority": 80,
     "modal": True, "aria_role": "alertdialog",
     "esc_dismiss": True, "backdrop_dismiss": True,
     "focus_trap": True, "return_focus": True,
     "default_focus": "cancel",
     "dismiss_paths": ["esc", "backdrop", "cancel", "confirm"]},
    {"id": "reserved_grey_notice", "label": "预留灰显通知",
     "priority": 60, "modal": True, "aria_role": "dialog",
     "esc_dismiss": True, "backdrop_dismiss": True,
     "focus_trap": True, "return_focus": True,
     "default_focus": "close",
     "dismiss_paths": ["esc", "backdrop", "close"]},
    {"id": "detail_drawer", "label": "详情抽屉", "priority": 40,
     "modal": False, "aria_role": "dialog",
     "esc_dismiss": True, "backdrop_dismiss": True,
     "focus_trap": False, "return_focus": True,
     "default_focus": "close",
     "dismiss_paths": ["esc", "backdrop", "close"]},
]
EXPECTED_OVERLAYS = ["lock_screen", "irreversible_confirm",
                     "confirm_dialog", "reserved_grey_notice",
                     "detail_drawer"]
DISMISS_PATHS = ["esc", "backdrop", "cancel", "confirm", "close",
                 "unlock"]
ROLES = ["user", "admin"]
TIERS = list(cockpit_skeleton.TIER_ORDER)
INDICATOR_LAYER = 1000
GUARANTEES = [
    "overlay_five_kinds_closed_no_sixth",
    "lock_screen_never_dismissed_by_esc_backdrop_or_cancel",
    "lock_screen_leaves_only_through_reauthentication",
    "locking_closes_camera_and_revokes_session_consent",
    "esc_always_cancel_or_close_never_confirm",
    "esc_and_close_return_focus_to_trigger",
    "modal_overlays_trap_focus_no_keyboard_trap_escape",
    "confirm_defaults_focus_to_cancel_safe_choice",
    "irreversible_needs_typed_confirm_plus_second_step",
    "irreversible_backdrop_never_dismisses",
    "detail_drawer_esc_backdrop_close_return_focus",
    "reserved_grey_notice_never_activates_reserved_face",
    "reserved_grey_admin_same_grey_no_bypass",
    "camera_indicator_layer_above_every_overlay_never_covered",
    "one_modal_at_a_time_lock_preempts_all_overlays",
    "skin_renders_overlay_state_never_invents_overlay_kind",
]
FORBIDDEN = [
    "dismiss_lock_screen_by_esc_backdrop_or_cancel",
    "treat_esc_as_confirm",
    "close_overlay_without_returning_focus",
    "irreversible_confirm_without_typed_word_and_second_step",
    "dismiss_irreversible_confirm_by_backdrop",
    "activate_reserved_face_through_overlay",
    "admin_bypass_reserved_grey_overlay",
    "cover_or_hide_camera_indicator_with_overlay",
    "stack_two_modal_overlays",
    "open_camera_or_microphone_from_overlay",
    "claim_overlay_contract_is_design_attached",
    "expose_bus_to_skin",
    "expose_membership_address_to_skin",
]
BLOCKERS = cockpit_skeleton.BLOCKERS + [
    "production_auth_not_switched", "overlay_execution_not_connected",
    "skin_asset_not_connected",
]


def _closure(faces):
    reserved = [f["id"] for f in faces
                if f.get("class") == "reserved"
                or f.get("id") in cockpit_skeleton.RESERVED]
    return (
        [o["id"] for o in OVERLAYS] == EXPECTED_OVERLAYS
        and len({o["id"] for o in OVERLAYS}) == 5
        and len({o["priority"] for o in OVERLAYS}) == 5
        and all(o["priority"] < INDICATOR_LAYER for o in OVERLAYS)
        and all(set(o["dismiss_paths"]) <= set(DISMISS_PATHS)
                for o in OVERLAYS)
        and sorted(reserved) == sorted(cockpit_skeleton.RESERVED)
        and skeleton_chat_mode.MODE_IDS == ["text", "ai_face"]
        and len(GUARANTEES) == len(set(GUARANTEES)))


def payload(faces):
    overlays = [dict(o, layer=o["priority"],
                     indicator_covered=False) for o in OVERLAYS]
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
        "overlays": overlays,
        "overlay_total": len(overlays),
        "dismiss_paths": DISMISS_PATHS,
        "max_modal_at_once": 1,
        "lock_preempts_all": True,
        "camera_indicator_layer": INDICATOR_LAYER,
        "camera_indicator_above_overlay": True,
        "camera_indicator_covered": False,
        "camera_indicator_hidden": False,
        "camera_default": "closed",
        "toggle_is_camera_consent": False,
        "microphone_open": False,
        "reserved_grey": cockpit_skeleton.RESERVED,
        "reserved_activatable_through_overlay": False,
        "guarantees": GUARANTEES,
        "guarantee_total": len(GUARANTEES),
        "overlay_closure": _closure(faces),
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
        "camera_state": "closed",
        "camera_consent": False,
        "camera_indicator_layer": INDICATOR_LAYER,
        "camera_indicator_above_overlay": True,
        "camera_indicator_covered": False,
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


def preview(faces, overlay="confirm_dialog", dismiss_via="esc",
            target_face="charts", typed_confirm="false",
            role="user", tier="free", chat_mode="text"):
    overlay = (overlay or "").strip()
    dismiss_via = (dismiss_via or "").strip()
    target_face = (target_face or "").strip()
    role = (role or "").strip()
    tier = (tier or "").strip()
    chat_mode = (chat_mode or "").strip()
    typed = typed_confirm is True or str(
        typed_confirm).strip().lower() in ("true", "1", "yes")
    overlays = {o["id"]: o for o in OVERLAYS}
    if overlay not in overlays:
        return dict(_base(), ok=False, error="unknown_overlay_kind")
    if dismiss_via not in DISMISS_PATHS:
        return dict(_base(), ok=False, error="unknown_dismiss_path")
    face_ids = {f["id"]: f for f in faces}
    if target_face not in face_ids:
        return dict(_base(), ok=False, error="unknown_target_face")
    if role not in ROLES:
        return dict(_base(), ok=False, error="unknown_role")
    if tier not in TIERS:
        return dict(_base(), ok=False,
                    error="unknown_membership_tier")
    if chat_mode not in skeleton_chat_mode.MODE_IDS:
        return dict(_base(), ok=False, error="unknown_chat_mode")
    spec = overlays[overlay]
    face = face_ids[target_face]
    reserved = (face.get("class") == "reserved"
                or target_face in cockpit_skeleton.RESERVED)
    common = dict(
        overlay=overlay, overlay_label=spec["label"],
        overlay_total=len(overlays), layer=spec["priority"],
        modal=spec["modal"], aria_role=spec["aria_role"],
        focus_trap=spec["focus_trap"],
        default_focus=spec["default_focus"],
        dismiss_via=dismiss_via,
        target_face=target_face, target_label=face["label"],
        target_reserved=reserved,
        chat_mode=chat_mode, role=role, tier=tier,
        reserved_grey=list(cockpit_skeleton.RESERVED),
        guarantees=list(GUARANTEES))
    if reserved and overlay != "lock_screen":
        return dict(
            _base(), ok=True, state="reserved_grey_notice",
            outcome="notice_only_no_activation",
            activatable=False, target_path=None,
            admin_same_grey=True, return_focus=True,
            esc_means="close_notice_never_activate", **common)
    if dismiss_via not in spec["dismiss_paths"]:
        error = ("lock_screen_not_dismissible"
                 if overlay == "lock_screen"
                 else "dismiss_path_not_allowed_for_overlay")
        return dict(_base(), ok=False, error=error, **common)
    if overlay == "lock_screen":
        return dict(
            _base(), ok=True, state="lock_screen_preview",
            outcome="pending_reauthentication",
            activatable=False, target_path=None,
            return_focus=True, reauthentication_required=True,
            camera_closed_on_lock=True,
            camera_consent_revoked_on_lock=True, **common)
    if overlay == "irreversible_confirm":
        if dismiss_via in ("esc", "cancel"):
            outcome = "cancelled_no_execution"
        elif typed:
            outcome = "pending_second_explicit_confirmation"
        else:
            outcome = "pending_typed_confirmation"
        return dict(
            _base(), ok=True, state="irreversible_confirm_preview",
            outcome=outcome, activatable=False, target_path=None,
            return_focus=True, esc_means="cancel_never_confirm",
            typed_confirm_required=True, typed_confirm_given=typed,
            second_step_required=True,
            backdrop_dismiss=False, **common)
    if overlay == "confirm_dialog":
        outcome = ("pending_execution_not_connected"
                   if dismiss_via == "confirm"
                   else "cancelled_no_execution")
        return dict(
            _base(), ok=True, state="confirm_dialog_preview",
            outcome=outcome, activatable=False, target_path=None,
            return_focus=True, esc_means="cancel_never_confirm",
            **common)
    return dict(
        _base(), ok=True, state=overlay + "_preview",
        outcome="closed_return_focus",
        activatable=False, target_path=None,
        return_focus=True, esc_means="close_never_activate",
        **common)
