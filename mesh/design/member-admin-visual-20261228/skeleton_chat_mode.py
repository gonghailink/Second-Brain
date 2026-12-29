"""Text / AI-face chat mode toggle for the cockpit main-interface skeleton.

One toggle button switches the main dialogue between text chat (default)
and dynamic AI-face chat. Toggling to the face is NOT camera consent:
the eyes (the user's own camera) stay closed until the user separately
and explicitly consents and starts local preview. Toggling back to text
closes the camera and revokes consent. Frames never leave the device,
nothing is recorded, no face recognition runs, microphone stays closed.
Preview validates transitions only; it opens no camera server-side and
invents no dialogue answer.
"""

import cockpit_skeleton
import skeleton_ai_face

MODES = [
    {"id": "text", "label": "文字对话", "default": True},
    {"id": "ai_face", "label": "AI脸动态对话", "default": False},
]
MODE_IDS = [m["id"] for m in MODES]
ACTIONS = ["toggle", "set_mode"]
FORBIDDEN = [
    "toggle_counts_as_camera_consent",
    "open_camera_on_toggle_to_face",
    "keep_camera_open_in_text_mode",
    "persist_camera_consent_across_mode_switch",
    "admin_switches_user_mode_or_consents",
    "upload_camera_frames_to_server",
    "record_or_store_camera_video",
    "face_recognition_or_biometric_template",
    "open_microphone_with_face_mode",
    "hide_camera_indicator",
    "swap_centre_brain",
    "expose_bus_to_skin",
    "expose_membership_address_to_skin",
    "claim_dialogue_answered_from_preview",
]
BLOCKERS = cockpit_skeleton.BLOCKERS + [
    "ai_face_design_pending_attach", "dialogue_engine_not_connected",
]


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
        "placement": "main_interface_dialogue",
        "toggle_button": True,
        "toggle_button_id": "chat-mode-toggle",
        "modes": MODES,
        "mode_total": len(MODES),
        "default_mode": "text",
        "user_chooses_mode": True,
        "admin_can_switch_for_user": False,
        "centre": "brain",
        "centre_swappable": False,
        "text_mode": {
            "channel": "bottom_input_own_brain_first_default_private",
            "camera_state": "closed",
            "camera_consent_required": False,
        },
        "ai_face_mode": {
            "placement": "centre_stage_main_interface",
            "dynamic_face": True,
            "expression_total": len(skeleton_ai_face.EXPRESSIONS),
            "eyes": "user_camera",
            "camera_default": "closed",
            "toggle_is_camera_consent": False,
            "camera_requires_separate_explicit_user_consent": True,
            "consent_scopes": skeleton_ai_face.CONSENT_SCOPES,
            "consent_per_session_only": True,
            "consent_revocable_anytime": True,
            "camera_indicator_always_visible_when_on": True,
        },
        "switch_to_text_closes_camera": True,
        "switch_to_text_revokes_consent": True,
        "frames_leave_device": False,
        "frames_reach_server": False,
        "recording": False,
        "storage": False,
        "face_recognition": False,
        "biometric_template": False,
        "microphone_opened": False,
        "audio_requested": False,
        "actions": ACTIONS,
        "judge": "membership",
        "bus_role": "verify_only_can_use",
        "dual_write": False,
        "bus_exposed": False,
        "membership_address_exposed": False,
        "audit_records_private_text": False,
        "audit_records_camera_frames": False,
        "mode_closure": len(MODES) == 2 and MODE_IDS == ["text", "ai_face"],
        "forbidden": FORBIDDEN,
        "blockers": BLOCKERS,
    }


def _base(action):
    return {
        "applied": False,
        "executed": False,
        "design_attached": False,
        "deployed": False,
        "action": action,
        "toggle_button": True,
        "centre": "brain",
        "centre_swappable": False,
        "toggle_is_camera_consent": False,
        "frames_leave_device": False,
        "frames_reach_server": False,
        "recording": False,
        "storage": False,
        "face_recognition": False,
        "microphone_opened": False,
        "audit_records_private_text": False,
        "audit_records_camera_frames": False,
        "judge": "membership",
        "bus_role": "verify_only_can_use",
        "verdict": "待补",
        "blockers": BLOCKERS,
        "sellable": 0,
        "charging": False,
        "purchasable": False,
        "price": None,
    }


def preview(action, current_mode="", target_mode="", consent="",
            scope="", on_behalf=""):
    action = (action or "").strip()
    current_mode = (current_mode or "").strip()
    target_mode = (target_mode or "").strip()
    if action not in ACTIONS:
        return dict(_base(action), ok=False,
                    error="unknown_chat_mode_action")
    if (on_behalf or "").strip():
        return dict(_base(action), ok=False,
                    error="admin_cannot_switch_or_consent_for_user",
                    mode=current_mode or "text", camera_state="closed")
    if current_mode not in MODE_IDS:
        return dict(_base(action), ok=False,
                    error="unknown_current_chat_mode",
                    camera_state="closed")
    if action == "toggle":
        target_mode = "ai_face" if current_mode == "text" else "text"
    elif target_mode not in MODE_IDS:
        return dict(_base(action), ok=False,
                    error="unknown_target_chat_mode",
                    mode=current_mode, camera_state="closed")
    if target_mode == "text":
        return dict(_base(action), ok=True, state="text_mode_preview",
                    from_mode=current_mode, mode="text",
                    camera_state="closed", consent_revoked=True,
                    indicator_visible=False)
    # Switching to the face never opens the camera by itself.
    if consent == "yes":
        if scope not in skeleton_ai_face.CONSENT_SCOPES:
            return dict(_base(action), ok=False,
                        error="unknown_camera_consent_scope",
                        mode=current_mode, camera_state="closed")
        return dict(_base(action), ok=True, state="ai_face_mode_preview",
                    from_mode=current_mode, mode="ai_face",
                    camera_state="closed_until_user_starts",
                    consent_scope=scope, consent_per_session_only=True,
                    revocable=True, indicator_visible=False)
    return dict(_base(action), ok=True, state="ai_face_mode_preview",
                from_mode=current_mode, mode="ai_face",
                camera_state="closed",
                camera_consent_required_to_open_eyes=True,
                indicator_visible=False)
