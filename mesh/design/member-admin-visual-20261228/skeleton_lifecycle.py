"""Skeleton lifecycle state machine for cockpit mounts.

Skeleton first, holographic Jarvis design later. The skin renders the
current state and fires named events; it must not invent states, skip
loading, activate reserved faces, or claim production readiness from
sample data. Transitions are dry-run previews until production wiring
is released; nothing here applies state.
"""

import cockpit_skeleton
import skeleton_mounts

STATES = skeleton_mounts.STATES
UNREACHABLE_STATES = skeleton_mounts.UNREACHABLE_STATES

# event -> {from_state: to_state}. Absence means named rejection, never
# a silent no-op. ready_production has no incoming transition at all
# until the production gates pass.
TRANSITIONS = {
    "fetch_start": {
        "empty": "loading", "error": "loading",
        "ready_sample": "loading", "tier_locked_grey": "loading",
    },
    "fetch_empty": {"loading": "empty"},
    "fetch_error": {"loading": "error", "ready_sample": "error"},
    "fetch_sample_ready": {"loading": "ready_sample"},
    "tier_locked": {
        "loading": "tier_locked_grey", "empty": "tier_locked_grey",
        "error": "tier_locked_grey", "ready_sample": "tier_locked_grey",
    },
    "reserved": {
        "loading": "reserved_grey", "empty": "reserved_grey",
        "error": "reserved_grey", "ready_sample": "reserved_grey",
        "tier_locked_grey": "reserved_grey",
    },
    "retry": {"error": "loading", "empty": "loading"},
    "refresh": {"ready_sample": "loading", "empty": "loading"},
    "upgrade": {"tier_locked_grey": "loading"},
    "production_ready": {},
}
EVENTS = sorted(TRANSITIONS)
FORBIDDEN = [
    "skin_invents_state", "skin_invents_event", "skip_loading",
    "activate_reserved_face", "claim_ready_production_from_sample",
    "silent_noop_transition", "swap_centre_brain",
    "expose_bus_to_skin", "expose_membership_address_to_skin",
]


def allowed_events(state):
    return sorted(ev for ev, table in TRANSITIONS.items()
                  if state in table)


def payload(faces, face_id=None):
    mounts = skeleton_mounts.payload(faces)
    if not mounts.get("ok"):
        return mounts
    rows = []
    for mount in mounts["mounts"]:
        state = mount["current_state"]
        rows.append({
            "face_id": mount["face_id"],
            "label": mount["label"],
            "category": mount["category"],
            "region": mount["region"],
            "current_state": state,
            "allowed_events": allowed_events(state),
            "next_states": sorted({TRANSITIONS[ev][state]
                                   for ev in allowed_events(state)}),
            "activatable": mount["activatable"],
            "terminal_until_release": state == "reserved_grey",
        })
    selected = None
    if face_id is not None:
        selected = next((r for r in rows if r["face_id"] == face_id), None)
        if selected is None:
            return {"ok": False, "error": "unknown_skeleton_face"}
    state_counts = {s: sum(1 for r in rows if r["current_state"] == s)
                    for s in STATES}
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
        "states": STATES,
        "events": EVENTS,
        "transitions": TRANSITIONS,
        "unreachable_states": UNREACHABLE_STATES,
        "state_counts": state_counts,
        "rows": rows,
        "row_total": len(rows),
        "face_total": len(faces),
        "lifecycle_closure": (
            len(rows) == len(faces) and mounts["mount_closure"]
            and sum(state_counts.values()) == len(rows)
            and state_counts["ready_production"] == 0),
        "mount_closure": mounts["mount_closure"],
        "selected": selected,
        "forbidden": FORBIDDEN,
        "blockers": cockpit_skeleton.BLOCKERS,
    }


def preview_transition(faces, face_id, event):
    face_id = (face_id or "").strip()
    event = (event or "").strip()
    if not face_id:
        return {"ok": False, "error": "lifecycle_face_required",
                "applied": False}
    if event not in TRANSITIONS:
        return {"ok": False, "error": "unknown_lifecycle_event",
                "applied": False}
    d = payload(faces, face_id=face_id)
    if not d.get("ok"):
        return dict(d, applied=False)
    row = d["selected"]
    state = row["current_state"]
    if event == "production_ready":
        return {"ok": False,
                "error": "ready_production_unreachable_before_gates",
                "applied": False, "face_id": face_id,
                "from_state": state}
    if state == "reserved_grey":
        return {"ok": False, "error": "reserved_face_cannot_activate",
                "applied": False, "face_id": face_id,
                "from_state": state}
    to_state = TRANSITIONS[event].get(state)
    if to_state is None:
        return {"ok": False, "error": "illegal_lifecycle_transition",
                "applied": False, "face_id": face_id,
                "from_state": state, "event": event,
                "allowed_events": row["allowed_events"]}
    return {
        "ok": True,
        "applied": False,
        "design_attached": False,
        "face_id": face_id,
        "event": event,
        "from_state": state,
        "to_state": to_state,
        "route": ["skeleton_acceptance", "attach_holographic_design",
                  "helmsman_seen", "production_gates",
                  "deploy_then_readback"],
        "verdict": "待补",
        "blockers": cockpit_skeleton.BLOCKERS,
        "sellable": 0,
        "charging": False,
    }
