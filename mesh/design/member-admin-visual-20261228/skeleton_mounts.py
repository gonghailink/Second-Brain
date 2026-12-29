"""Skeleton mount contract: how each face plugs into the cockpit skeleton.

Skeleton first, holographic Jarvis design later. The skin renders mounts;
it must not invent data endpoints, states, or navigation. Every face has
exactly one mount: region, category, page path, data endpoint, lifecycle
states, and hard gates. Reserved faces mount grey and cannot activate,
including for admin (superset same path).
"""

import cockpit_skeleton
import skeleton_router

# Lifecycle states every mount must be able to render. The design attaches
# visuals to these names; it does not add silent states of its own.
STATES = ["loading", "empty", "error", "tier_locked_grey",
          "reserved_grey", "ready_sample", "ready_production"]
# ready_production is named in the contract but unreachable until the
# production gates pass; nothing may claim it from local sample data.
UNREACHABLE_STATES = ["ready_production"]

# Explicit data endpoint per face. None means the face has no JSON data
# port yet and the mount must say so, never fabricate one.
DATA_ENDPOINT = {
    "membership_admin": "/api/users",
    "data_types": "/api/data-types",
    "teaching": "/api/teaching",
    "membership_shop": "/api/cockpit/membership",
    "internal_groups": "/api/cockpit/groups",
    "settings": "/api/cockpit/settings",
    "charts": "/api/cockpit/charts",
    "media": "/api/cockpit/media",
    "appearance": "/api/cockpit/appearance",
    "matrix": "/api/cockpit/matrix",
    "market": "/api/cockpit/market",
    "things": "/api/cockpit/things",
    "erp": "/api/cockpit/erp",
    "alchemy": "/api/cockpit/alchemy",
    "junshi": "/api/cockpit/junshi",
    "meaning": "/api/cockpit/meaning",
    "aladdin": "/api/cockpit/aladdin",
    "bus": "/api/cockpit/bus",
    "brain": "/api/cockpit/brain",
    "runtime": "/api/cockpit/runtime",
    "backup": "/api/cockpit/backup",
    "call": "/api/cockpit/call",
    "safety": "/api/cockpit/safety",
    "engines": "/api/cockpit/engines",
    "office": "/api/cockpit/office",
    "cloud": "/api/cockpit/cloud",
    "licence": "/api/cockpit/licence",
    "education": "/api/cockpit/education",
    "blueprint": "/api/cockpit/blueprint",
    "release": "/api/cockpit/release",
    "registration": "/api/cockpit/registration",
    "privacy": "/api/cockpit/privacy",
    "password_reset": "/api/cockpit/password-reset",
    "email_verification": "/api/cockpit/email-verification",
}

FORBIDDEN = ["skin_invents_endpoint", "skin_invents_state",
             "skin_invents_navigation", "claim_ready_production_from_sample",
             "activate_reserved_face", "swap_centre_brain",
             "expose_bus_to_skin", "expose_membership_address_to_skin"]


def _region(face):
    rows, _counts, _dup = cockpit_skeleton.assignments([face])
    return rows[0]["region"]


def _state(face):
    if face.get("class") == "reserved" or face.get("id") in cockpit_skeleton.RESERVED:
        return "reserved_grey"
    return "ready_sample"


def mounts(faces):
    rows = []
    seen = set()
    duplicates = []
    for face in faces:
        fid = face.get("id")
        if fid in seen:
            duplicates.append(fid)
        seen.add(fid)
        state = _state(face)
        rows.append({
            "face_id": fid,
            "label": face.get("label"),
            "system": face.get("system"),
            "class": face.get("class"),
            "region": _region(face),
            "category": skeleton_router.FACE_CATEGORY.get(fid),
            "page_path": face.get("path"),
            "data_endpoint": DATA_ENDPOINT.get(fid),
            "data_endpoint_named_missing": fid not in DATA_ENDPOINT,
            "states": STATES,
            "current_state": state,
            "activatable": state != "reserved_grey",
            "centre_swappable": False,
            "bus_exposed": False,
            "membership_address_exposed": False,
        })
    return rows, duplicates


def payload(faces, face_id=None):
    rows, duplicates = mounts(faces)
    face_ids = {r["face_id"] for r in rows}
    unmapped_endpoint = sorted(fid for fid in face_ids
                               if fid not in DATA_ENDPOINT)
    unknown_endpoint = sorted(fid for fid in DATA_ENDPOINT
                              if fid not in face_ids)
    uncategorised = sorted(r["face_id"] for r in rows if not r["category"])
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
        "unreachable_states": UNREACHABLE_STATES,
        "state_counts": state_counts,
        "mounts": rows,
        "mount_total": len(rows),
        "face_total": len(faces),
        "mount_closure": (len(rows) == len(faces) and not duplicates
                          and not unmapped_endpoint and not unknown_endpoint
                          and not uncategorised),
        "duplicate_faces": duplicates,
        "unmapped_endpoint_faces": unmapped_endpoint,
        "unknown_endpoint_faces": unknown_endpoint,
        "uncategorised_faces": uncategorised,
        "reserved_grey": cockpit_skeleton.RESERVED,
        "selected": selected,
        "forbidden": FORBIDDEN,
        "blockers": cockpit_skeleton.BLOCKERS,
    }


def preview_mount(faces, face_id, state):
    face_id = (face_id or "").strip()
    state = (state or "").strip()
    if not face_id:
        return {"ok": False, "error": "mount_face_required"}
    if state not in STATES:
        return {"ok": False, "error": "unknown_mount_state"}
    d = payload(faces, face_id=face_id)
    if not d.get("ok"):
        return d
    mount = d["selected"]
    if state == "ready_production":
        return {"ok": False,
                "error": "ready_production_unreachable_before_gates",
                "applied": False}
    if mount["current_state"] == "reserved_grey" and state != "reserved_grey":
        return {"ok": False, "error": "reserved_face_cannot_activate",
                "applied": False}
    return {
        "ok": True,
        "applied": False,
        "design_attached": False,
        "face_id": face_id,
        "preview_state": state,
        "mount": mount,
        "route": ["skeleton_acceptance", "attach_holographic_design",
                  "helmsman_seen", "production_gates",
                  "deploy_then_readback"],
        "verdict": "待补",
        "blockers": cockpit_skeleton.BLOCKERS,
        "sellable": 0,
        "charging": False,
    }
