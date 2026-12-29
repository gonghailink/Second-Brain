"""Skeleton permission gate: who may activate each cockpit mount.

Skeleton first, holographic Jarvis design later. The skin renders the
access state it is given; it never decides permission itself. Judgment
lives in the membership system, the bus only pulls a line through to
verify can_use, and neither the bus nor the membership address is ever
exposed to the skin. Reserved faces stay grey for everyone, admin
included (superset same path); the admin superset carries no membership
tier limit on chart slots, but it never bypasses a reserved face.
"""

import cockpit_skeleton
import skeleton_mounts

ROLES = ["user", "admin"]
TIERS = sorted(cockpit_skeleton.TIER_ORDER,
               key=cockpit_skeleton.TIER_ORDER.get)
ACCESS_STATES = ["allowed", "admin_required_grey", "tier_locked_grey",
                 "reserved_grey"]
ADMIN_CLASSES = ("admin", "internal")
FORBIDDEN = [
    "skin_decides_permission", "permission_judged_in_bus",
    "dual_write_membership", "admin_bypasses_reserved_face",
    "user_activates_internal_face",
    "tier_lock_mislabelled_as_reserved",
    "reserved_mislabelled_as_tier_lock", "swap_centre_brain",
    "expose_bus_to_skin", "expose_membership_address_to_skin",
]


def _required_role(face):
    if face.get("class") == "reserved" or \
            face.get("id") in cockpit_skeleton.RESERVED:
        return "none_until_release"
    if face.get("class") in ADMIN_CLASSES:
        return "admin"
    return "user"


def _face_access(face, role):
    required = _required_role(face)
    if required == "none_until_release":
        return "reserved_grey", "off_reserved_until_helmsman_release"
    if required == "admin" and role != "admin":
        return "admin_required_grey", "admin_or_internal_face"
    return "allowed", "membership_judged_allowed"


def _chart_access(slot, role, tier):
    if role == "admin":
        return "allowed", "admin_superset_no_membership_limit"
    if cockpit_skeleton.TIER_ORDER[tier] >= \
            cockpit_skeleton.TIER_ORDER[slot["min_tier"]]:
        return "allowed", "tier_meets_slot_minimum"
    return "tier_locked_grey", "upgrade_unlocks_chart_slot"


def _counts(states):
    return {s: sum(1 for x in states if x == s) for s in ACCESS_STATES}


def payload(faces, role="admin", tier="free", face_id=None):
    if role not in ROLES:
        return {"ok": False, "error": "unknown_skeleton_role"}
    if tier not in cockpit_skeleton.TIER_ORDER:
        return {"ok": False, "error": "unknown_membership_tier"}
    mounts = skeleton_mounts.payload(faces)
    if not mounts.get("ok"):
        return mounts
    mount_by_id = {m["face_id"]: m for m in mounts["mounts"]}
    rows = []
    for face in faces:
        mount = mount_by_id[face["id"]]
        access, reason = _face_access(face, role)
        rows.append({
            "face_id": face["id"],
            "label": face.get("label"),
            "system": face.get("system"),
            "class": face.get("class"),
            "region": mount["region"],
            "category": mount["category"],
            "required_role": _required_role(face),
            "access_state": access,
            "access_reason": reason,
            "activatable": access == "allowed",
            "lifecycle_state": mount["current_state"],
            "depth_judged_inside_face_by_membership_tier":
                face.get("class") == "user",
        })
    selected = None
    if face_id is not None:
        selected = next((r for r in rows if r["face_id"] == face_id), None)
        if selected is None:
            return {"ok": False, "error": "unknown_skeleton_face"}
    access_counts = _counts([r["access_state"] for r in rows])
    matrix = {}
    for matrix_role in ROLES:
        matrix[matrix_role] = _counts(
            [_face_access(face, matrix_role)[0] for face in faces])
    user_faces = sum(1 for f in faces if f.get("class") == "user")
    reserved_faces = sum(
        1 for f in faces if _required_role(f) == "none_until_release")
    chart_slots = []
    for slot in cockpit_skeleton.CHART_SLOTS:
        access, reason = _chart_access(slot, role, tier)
        chart_slots.append({**slot, "access_state": access,
                            "access_reason": reason,
                            "unlocked": access == "allowed"})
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
        "admin_membership_limit": False,
        "centre": "brain",
        "centre_swappable": False,
        "judge": "membership",
        "bus_role": "verify_only_can_use",
        "dual_write": False,
        "bus_exposed": False,
        "membership_address_exposed": False,
        "role": role,
        "tier": tier,
        "roles": ROLES,
        "tiers": TIERS,
        "access_states": ACCESS_STATES,
        "access_counts": access_counts,
        "role_matrix": matrix,
        "rows": rows,
        "row_total": len(rows),
        "face_total": len(faces),
        "permission_closure": (
            len(rows) == len(faces) and mounts["mount_closure"]
            and sum(access_counts.values()) == len(rows)
            and matrix["user"]["allowed"] == user_faces
            and matrix["admin"]["allowed"] == len(faces) - reserved_faces
            and matrix["user"]["reserved_grey"] == reserved_faces
            and matrix["admin"]["reserved_grey"] == reserved_faces),
        "mount_closure": mounts["mount_closure"],
        "chart_slots": chart_slots,
        "chart_slot_total": len(chart_slots),
        "chart_unlocked": sum(1 for s in chart_slots if s["unlocked"]),
        "selected": selected,
        "forbidden": FORBIDDEN,
        "blockers": cockpit_skeleton.BLOCKERS,
    }


def preview_access(faces, face_id, role, tier):
    face_id = (face_id or "").strip()
    role = (role or "").strip()
    tier = (tier or "").strip()
    if not face_id:
        return {"ok": False, "error": "permission_face_required",
                "applied": False}
    d = payload(faces, role=role, tier=tier, face_id=face_id)
    if not d.get("ok"):
        return dict(d, applied=False)
    row = d["selected"]
    return {
        "ok": True,
        "applied": False,
        "design_attached": False,
        "face_id": face_id,
        "role": role,
        "tier": tier,
        "access_state": row["access_state"],
        "access_reason": row["access_reason"],
        "allowed": row["activatable"],
        "required_role": row["required_role"],
        "judge": "membership",
        "bus_role": "verify_only_can_use",
        "route": ["membership_judges", "bus_verifies_can_use",
                  "skin_renders_access_state",
                  "helmsman_release_before_production"],
        "verdict": "待补",
        "blockers": cockpit_skeleton.BLOCKERS,
        "sellable": 0,
        "charging": False,
    }
