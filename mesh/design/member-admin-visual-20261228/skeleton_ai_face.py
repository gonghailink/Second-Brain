"""AI face dialogue fused into the cockpit main-interface skeleton.

The face lives on the centre stage (centre brain, never swapped) and talks
with the user through the bottom input. Its eyes are the user's own camera:
closed by default, opened only after the user's explicit in-session consent,
local preview only. Frames never reach the server, nothing is recorded or
stored, and no face recognition runs. Consent is revocable at any time and
dies with the session, lock screen, or page hide. An admin can never consent
on a user's behalf. Preview validates state transitions; it opens no camera
server-side and invents no dialogue answer.
"""

import cockpit_skeleton

EXPRESSIONS = [
    "neutral", "happy", "smile", "laugh", "surprised", "curious",
    "thinking", "listening", "speaking", "blink", "wink", "sleepy",
    "concerned", "sad", "excited", "focused",
]
EXPRESSION_LABELS = {
    "neutral": "平静", "happy": "开心", "smile": "微笑", "laugh": "大笑",
    "surprised": "惊讶", "curious": "好奇", "thinking": "思考",
    "listening": "聆听", "speaking": "说话", "blink": "眨眼",
    "wink": "眨单眼", "sleepy": "困倦", "concerned": "关切",
    "sad": "难过", "excited": "兴奋", "focused": "专注",
}
ACTIONS = [
    "grant_camera_consent", "revoke_camera_consent", "camera_start",
    "camera_stop", "set_expression", "dialogue_preview",
]
CONSENT_SCOPES = ["local_preview_only"]
FORBIDDEN = [
    "open_camera_without_user_consent", "admin_consents_for_user",
    "upload_camera_frames_to_server", "record_or_store_camera_video",
    "face_recognition_or_biometric_template", "camera_on_by_default",
    "persist_camera_consent_across_sessions", "hide_camera_indicator",
    "open_microphone_with_camera", "swap_centre_brain",
    "expose_bus_to_skin", "expose_membership_address_to_skin",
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
        "placement": "centre_stage_main_interface",
        "centre": "brain",
        "centre_swappable": False,
        "face_is_centre_brain": True,
        "dialogue_channel": "bottom_input_own_brain_first_default_private",
        "expressions": [
            {"id": item, "label": EXPRESSION_LABELS[item]}
            for item in EXPRESSIONS
        ],
        "expression_total": len(EXPRESSIONS),
        "default_expression": "neutral",
        "eyes": "user_camera",
        "camera_default": "closed",
        "camera_requires_explicit_user_consent": True,
        "consent_scopes": CONSENT_SCOPES,
        "consent_per_session_only": True,
        "consent_revocable_anytime": True,
        "consent_dies_on": ["revoke", "logout", "lock_screen", "page_hide",
                            "session_expiry"],
        "admin_can_consent_for_user": False,
        "camera_indicator_always_visible_when_on": True,
        "frames_leave_device": False,
        "frames_reach_server": False,
        "recording": False,
        "storage": False,
        "face_recognition": False,
        "biometric_template": False,
        "microphone_opened_with_camera": False,
        "audio_requested": False,
        "actions": ACTIONS,
        "judge": "membership",
        "bus_role": "verify_only_can_use",
        "dual_write": False,
        "bus_exposed": False,
        "membership_address_exposed": False,
        "audit_records_private_text": False,
        "audit_records_camera_frames": False,
        "face_closure": len(EXPRESSIONS) == 16 and len(ACTIONS) == 6,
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
        "placement": "centre_stage_main_interface",
        "centre": "brain",
        "centre_swappable": False,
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


def preview(action, consent="", scope="", expression="", text="",
            on_behalf=""):
    action = (action or "").strip()
    if action not in ACTIONS:
        return dict(_base(action), ok=False, error="unknown_ai_face_action")
    if (on_behalf or "").strip():
        return dict(_base(action), ok=False,
                    error="admin_cannot_consent_for_user",
                    camera_state="closed")
    if action == "grant_camera_consent":
        if consent != "yes":
            return dict(_base(action), ok=False,
                        error="explicit_user_consent_required",
                        camera_state="closed")
        if scope not in CONSENT_SCOPES:
            return dict(_base(action), ok=False,
                        error="unknown_camera_consent_scope",
                        camera_state="closed")
        return dict(_base(action), ok=True, state="consent_granted_preview",
                    camera_state="closed_until_user_starts",
                    consent_scope=scope, consent_per_session_only=True,
                    revocable=True)
    if action == "camera_start":
        if consent != "yes":
            return dict(_base(action), ok=False,
                        error="camera_consent_required",
                        camera_state="closed", indicator_visible=False)
        if scope not in CONSENT_SCOPES:
            return dict(_base(action), ok=False,
                        error="unknown_camera_consent_scope",
                        camera_state="closed", indicator_visible=False)
        return dict(_base(action), ok=True, state="local_preview_allowed",
                    camera_state="open_local_only",
                    indicator_visible=True, local_only=True)
    if action in ("revoke_camera_consent", "camera_stop"):
        return dict(_base(action), ok=True, state="camera_closed",
                    camera_state="closed", indicator_visible=False,
                    consent_revoked=action == "revoke_camera_consent")
    if action == "set_expression":
        if expression not in EXPRESSIONS:
            return dict(_base(action), ok=False,
                        error="unknown_ai_face_expression")
        return dict(_base(action), ok=True, state="expression_preview",
                    expression=expression,
                    expression_label=EXPRESSION_LABELS[expression])
    if not isinstance(text, str) or not text.strip() or len(text) > 2000:
        return dict(_base(action), ok=False, error="invalid_dialogue_text")
    return dict(_base(action), ok=True, state="pending_dialogue",
                expression="listening", answer=None)
