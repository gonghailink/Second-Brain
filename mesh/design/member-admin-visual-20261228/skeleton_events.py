"""Skeleton event envelope: the only way a future skin may ask for action.

Skeleton first, holographic Jarvis design later. The skin renders state and
emits named events; it never decides permission, invents actions, carries
secrets, or exposes the bus / membership address. Membership judges access,
the bus only verifies can_use. Preview validates an envelope and computes an
idempotency fingerprint; it executes nothing and applies no state.
"""

import hashlib
import json
import re

import cockpit_skeleton
import skeleton_input
import skeleton_lifecycle
import skeleton_permissions

REQUIRED_KEYS = [
    "event_id", "idempotency_key", "sequence", "type", "face_id",
    "role", "tier", "payload",
]
OPTIONAL_KEYS = ["client_ts", "source"]
ACTION_PAYLOAD_KEYS = {
    "navigate_face": [],
    "refresh_face": [],
    "retry_face": [],
    "upgrade_preview": ["target_tier"],
    "input_preview": ["text", "target"],
    "preference_preview": ["key", "value"],
    "chart_slot_preview": ["slot"],
    "lock_preview": [],
    "unlock_preview": [],
}
ACTION_TYPES = sorted(ACTION_PAYLOAD_KEYS)
PREFERENCE_KEYS = [
    "language", "appearance", "chart_type", "media_kind", "glass",
    "light", "rotation", "star_density", "volume", "muted",
]
SECRET_KEY_PARTS = (
    "password", "token", "secret", "api_key", "apikey", "authorization",
    "cookie", "session", "bus_url", "membership_address", "private_key",
)
FORBIDDEN = [
    "skin_invents_event", "skin_decides_permission",
    "event_carries_secret", "event_echoes_private_text",
    "activate_reserved_face", "user_activates_internal_face",
    "claim_event_executed_from_preview", "swap_centre_brain",
    "expose_bus_to_skin", "expose_membership_address_to_skin",
]
_ID_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._:-]{7,127}$")


def sample_envelope():
    return {
        "event_id": "evt-skeleton-0001",
        "idempotency_key": "idem-skeleton-0001",
        "sequence": 1,
        "type": "refresh_face",
        "face_id": "charts",
        "role": "admin",
        "tier": "free",
        "payload": {},
        "source": "holographic_skin_pending_attach",
    }


def _secret_paths(value, path="payload"):
    found = []
    if isinstance(value, dict):
        for key, item in value.items():
            key_text = str(key).lower()
            child = f"{path}.{key}"
            if any(part in key_text for part in SECRET_KEY_PARTS):
                found.append(child)
            found.extend(_secret_paths(item, child))
    elif isinstance(value, list):
        for index, item in enumerate(value):
            found.extend(_secret_paths(item, f"{path}[{index}]"))
    return found


def _violations(faces, envelope):
    violations = []
    if not isinstance(envelope, dict):
        return [{"code": "event_envelope_object_required"}]
    unknown = sorted(set(envelope) - set(REQUIRED_KEYS) - set(OPTIONAL_KEYS))
    if unknown:
        violations.append({"code": "event_envelope_unknown_keys",
                           "items": unknown})
    missing = [key for key in REQUIRED_KEYS if key not in envelope]
    if missing:
        violations.append({"code": "event_envelope_missing_keys",
                           "items": missing})
    for key in ("event_id", "idempotency_key"):
        if not isinstance(envelope.get(key), str) or not _ID_RE.match(
                envelope.get(key, "")):
            violations.append({"code": f"invalid_{key}"})
    sequence = envelope.get("sequence")
    if isinstance(sequence, bool) or not isinstance(sequence, int) \
            or sequence < 0:
        violations.append({"code": "invalid_event_sequence"})
    action = envelope.get("type")
    if action not in ACTION_PAYLOAD_KEYS:
        violations.append({"code": "unknown_skeleton_event_type"})
    face_ids = {face.get("id") for face in faces}
    if envelope.get("face_id") not in face_ids:
        violations.append({"code": "unknown_skeleton_face"})
    if envelope.get("role") not in skeleton_permissions.ROLES:
        violations.append({"code": "unknown_skeleton_role"})
    if envelope.get("tier") not in cockpit_skeleton.TIER_ORDER:
        violations.append({"code": "unknown_membership_tier"})
    payload = envelope.get("payload")
    if not isinstance(payload, dict):
        violations.append({"code": "event_payload_object_required"})
        payload = {}
    if action in ACTION_PAYLOAD_KEYS:
        allowed = ACTION_PAYLOAD_KEYS[action]
        extra = sorted(set(payload) - set(allowed))
        absent = [key for key in allowed if key not in payload]
        if extra:
            violations.append({"code": "event_payload_unknown_keys",
                               "items": extra})
        if absent:
            violations.append({"code": "event_payload_missing_keys",
                               "items": absent})
    secret_paths = _secret_paths(payload)
    if secret_paths:
        violations.append({"code": "event_carries_secret",
                           "items": secret_paths})
    if action == "upgrade_preview" and payload.get("target_tier") not in \
            cockpit_skeleton.TIER_ORDER:
        violations.append({"code": "unknown_target_tier"})
    if action == "input_preview":
        text = payload.get("text")
        if not isinstance(text, str) or not text.strip() or len(text) > 2000:
            violations.append({"code": "invalid_input_text"})
        if payload.get("target") not in skeleton_input.TARGET_IDS:
            violations.append({"code": "unknown_input_target"})
    if action == "preference_preview":
        if payload.get("key") not in PREFERENCE_KEYS:
            violations.append({"code": "unknown_preference_key"})
        value = payload.get("value")
        if isinstance(value, (dict, list)) or (
                isinstance(value, str) and len(value) > 128):
            violations.append({"code": "invalid_preference_value"})
    if action == "chart_slot_preview":
        slot = payload.get("slot")
        if isinstance(slot, bool) or not isinstance(slot, int) \
                or slot < 1 or slot > len(cockpit_skeleton.CHART_SLOTS):
            violations.append({"code": "unknown_chart_slot"})
    return violations


def _fingerprint(envelope):
    canonical = json.dumps(envelope, ensure_ascii=False, sort_keys=True,
                           separators=(",", ":")).encode()
    return hashlib.sha256(canonical).hexdigest()


def payload(faces):
    sample = sample_envelope()
    violations = _violations(faces, sample)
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
        "judge": "membership",
        "bus_role": "verify_only_can_use",
        "dual_write": False,
        "bus_exposed": False,
        "membership_address_exposed": False,
        "required_keys": REQUIRED_KEYS,
        "optional_keys": OPTIONAL_KEYS,
        "action_types": ACTION_TYPES,
        "action_payload_keys": ACTION_PAYLOAD_KEYS,
        "preference_keys": PREFERENCE_KEYS,
        "input_targets": skeleton_input.TARGET_IDS,
        "reserved_input_targets": skeleton_input.RESERVED_TARGETS,
        "sample_envelope": sample,
        "sample_violations": violations,
        "event_closure": not violations and len(faces) == 34,
        "face_total": len(faces),
        "reserved_grey": cockpit_skeleton.RESERVED,
        "audit_records_private_text": False,
        "audit_records_secrets": False,
        "forbidden": FORBIDDEN,
        "blockers": cockpit_skeleton.BLOCKERS,
    }


def preview(faces, envelope_json):
    text = (envelope_json or "").strip()
    if not text:
        return {"ok": False, "error": "event_envelope_required",
                "applied": False, "executed": False}
    try:
        envelope = json.loads(text)
    except (ValueError, TypeError):
        return {"ok": False, "error": "event_envelope_invalid_json",
                "applied": False, "executed": False}
    violations = _violations(faces, envelope)
    if violations:
        return {
            "ok": False,
            "error": "event_envelope_violations",
            "violations": violations,
            "applied": False,
            "executed": False,
            "design_attached": False,
            "deployed": False,
            "sellable": 0,
            "charging": False,
        }
    access = skeleton_permissions.preview_access(
        faces, envelope["face_id"], envelope["role"], envelope["tier"])
    face = next(face for face in faces if face["id"] == envelope["face_id"])
    action = envelope["type"]
    base = {
        "applied": False,
        "executed": False,
        "design_attached": False,
        "deployed": False,
        "event_id": envelope["event_id"],
        "idempotency_key": envelope["idempotency_key"],
        "fingerprint": _fingerprint(envelope),
        "sequence": envelope["sequence"],
        "type": action,
        "face_id": envelope["face_id"],
        "role": envelope["role"],
        "tier": envelope["tier"],
        "access_state": access["access_state"],
        "judge": "membership",
        "bus_role": "verify_only_can_use",
        "audit_records_private_text": False,
        "audit_records_secrets": False,
        "verdict": "待补",
        "blockers": cockpit_skeleton.BLOCKERS,
        "sellable": 0,
        "charging": False,
        "purchasable": False,
        "price": None,
    }
    if access["access_state"] != "allowed":
        if action == "navigate_face":
            return dict(base, ok=True, state=access["access_state"],
                        activatable=False, path=None)
        return dict(base, ok=False, error="event_face_not_activatable",
                    state=access["access_state"], activatable=False,
                    path=None)
    if action in ("refresh_face", "retry_face"):
        lifecycle_event = "refresh" if action == "refresh_face" else "retry"
        transition = skeleton_lifecycle.preview_transition(
            faces, envelope["face_id"], lifecycle_event)
        if not transition.get("ok"):
            return dict(base, ok=False, error=transition["error"],
                        lifecycle_event=lifecycle_event,
                        from_state=transition.get("from_state"),
                        allowed_events=transition.get("allowed_events", []))
        return dict(base, ok=True, state="preview_ready",
                    activatable=True, lifecycle_event=lifecycle_event,
                    from_state=transition["from_state"],
                    to_state=transition["to_state"], path=face.get("path"))
    if action == "input_preview":
        target = envelope["payload"]["target"]
        if target in skeleton_input.RESERVED_TARGETS:
            return dict(base, ok=False, error="input_target_off_reserved",
                        state="reserved_grey", activatable=False,
                        target=target)
        return dict(base, ok=True, state="pending_skeleton_input",
                    activatable=True, target=target, answer=None)
    if action == "chart_slot_preview":
        slot = cockpit_skeleton.CHART_SLOTS[envelope["payload"]["slot"] - 1]
        unlocked = envelope["role"] == "admin" or \
            cockpit_skeleton.TIER_ORDER[envelope["tier"]] >= \
            cockpit_skeleton.TIER_ORDER[slot["min_tier"]]
        return dict(base, ok=True,
                    state="preview_ready" if unlocked else "tier_locked_grey",
                    activatable=unlocked, slot=slot["slot"],
                    slot_id=slot["id"], min_tier=slot["min_tier"])
    return dict(base, ok=True, state="preview_ready", activatable=True,
                path=face.get("path"))
