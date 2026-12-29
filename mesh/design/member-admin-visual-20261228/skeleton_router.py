"""Skeleton navigation state machine: categories, active face, breadcrumbs.

Design-agnostic: the holographic Jarvis skin later renders this state; it
must not invent its own navigation. Reserved faces stay grey for admin too.
"""

import cockpit_skeleton

# Explicit face -> left-category assignment. Every blueprint face must be
# listed exactly once; unlisted faces are named, never silently dropped.
FACE_CATEGORY = {
    "blueprint": "browse", "brain": "browse", "meaning": "browse",
    "junshi": "browse", "engines": "browse", "education": "browse",
    "teaching": "browse",
    "internal_groups": "bookmarks", "office": "bookmarks",
    "cloud": "bookmarks", "runtime": "bookmarks", "backup": "bookmarks",
    "data_types": "tools", "charts": "tools", "aladdin": "tools",
    "alchemy": "tools", "bus": "tools", "licence": "tools",
    "erp": "tools", "things": "tools",
    "market": "extensions", "matrix": "extensions", "call": "extensions",
    "membership_admin": "account", "membership_shop": "account",
    "settings": "account", "registration": "account",
    "privacy": "account", "password_reset": "account",
    "email_verification": "account", "safety": "account",
    "appearance": "settings", "media": "settings", "release": "settings",
}

CATEGORY_IDS = [c["id"] for c in cockpit_skeleton.CATEGORIES]


def _face_state(face):
    if face.get("class") == "reserved" or face.get("id") in cockpit_skeleton.RESERVED:
        return "reserved_grey"
    return "skeleton_slot"


def resolve(faces, category=None, face_id=None, tier="free"):
    if tier not in cockpit_skeleton.TIER_ORDER:
        return {"ok": False, "error": "unknown_membership_tier"}
    by_id = {}
    duplicates = []
    for face in faces:
        if face.get("id") in by_id:
            duplicates.append(face.get("id"))
        by_id[face.get("id")] = face
    unassigned = sorted(fid for fid in by_id if fid not in FACE_CATEGORY)
    unknown_mapped = sorted(fid for fid in FACE_CATEGORY if fid not in by_id)
    if category is not None and category not in CATEGORY_IDS:
        return {"ok": False, "error": "unknown_skeleton_category"}
    active = None
    if face_id is not None:
        if face_id not in by_id:
            return {"ok": False, "error": "unknown_skeleton_face"}
        active = by_id[face_id]
        owner = FACE_CATEGORY.get(face_id)
        if category is not None and owner != category:
            return {"ok": False, "error": "face_category_mismatch",
                    "face_id": face_id, "category": owner}
        category = owner
    if category is None:
        category = "browse"
    members = []
    for face in faces:
        if FACE_CATEGORY.get(face.get("id")) != category:
            continue
        state = _face_state(face)
        members.append({
            "face_id": face.get("id"), "label": face.get("label"),
            "path": face.get("path"), "system": face.get("system"),
            "class": face.get("class"), "state": state,
            "activatable": state != "reserved_grey",
            "active": bool(active and face.get("id") == active.get("id")),
        })
    if active is None:
        first = next((m for m in members if m["activatable"]), None)
        if first:
            first["active"] = True
            active = by_id[first["face_id"]]
    idx = next((i for i, m in enumerate(members) if m["active"]), None)
    prev_face = members[idx - 1]["face_id"] if idx else None
    next_face = (members[idx + 1]["face_id"]
                 if idx is not None and idx + 1 < len(members) else None)
    cat = next(c for c in cockpit_skeleton.CATEGORIES if c["id"] == category)
    counts = {cid: sum(1 for f in faces
                        if FACE_CATEGORY.get(f.get("id")) == cid)
              for cid in CATEGORY_IDS}
    active_state = _face_state(active) if active else None
    return {
        "ok": True,
        "skeleton_only": True,
        "design_attached": False,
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
        "tier": tier,
        "category": cat,
        "categories": [{**c, "face_total": counts[c["id"]],
                        "active": c["id"] == category}
                       for c in cockpit_skeleton.CATEGORIES],
        "category_counts": counts,
        "category_closure": (sum(counts.values()) == len(faces)
                             and not unassigned and not duplicates),
        "unassigned_faces": unassigned,
        "unknown_mapped_faces": unknown_mapped,
        "duplicate_faces": duplicates,
        "members": members,
        "member_total": len(members),
        "active_face": ({"face_id": active.get("id"),
                         "label": active.get("label"),
                         "path": active.get("path"),
                         "state": active_state,
                         "activatable": active_state != "reserved_grey"}
                        if active else None),
        "breadcrumb": ["Nexus Prime中心", cat["label"]]
                      + ([active.get("label")] if active else []),
        "back_path": "/cockpit/skeleton",
        "prev_face": prev_face,
        "next_face": next_face,
        "reserved_grey": cockpit_skeleton.RESERVED,
        "blockers": cockpit_skeleton.BLOCKERS,
    }
