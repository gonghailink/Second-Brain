"""Skeleton skin contract: gate a future holographic skin before attach.

Skeleton first, Jarvis holographic design later. A skin manifest must cover
exactly the skeleton regions, categories, centre slots, chart slots, faces,
lifecycle states/events, access states, and input targets. It may not swap
the centre brain, activate reserved faces, invent contract items, or expose
the bus / membership address. Passing this contract still does not attach
the design or deploy anything; helmsman-seen and production gates remain.
"""

import json

import cockpit_skeleton
import skeleton_input
import skeleton_lifecycle
import skeleton_permissions

REQUIRED_KEYS = [
    "skin_id", "centre", "centre_swappable", "regions", "categories",
    "centre_slots", "chart_slots", "faces", "states", "events",
    "access_states", "input_targets", "reserved_grey", "bus_exposed",
    "membership_address_exposed",
]
OPTIONAL_KEYS = ["version"]
FORBIDDEN = [
    "skin_missing_skeleton_item", "skin_invents_skeleton_item",
    "skin_duplicates_skeleton_item", "swap_centre_brain",
    "activate_reserved_face", "expose_bus_to_skin",
    "expose_membership_address_to_skin", "claim_design_attached_by_contract",
]


def required(faces):
    return {
        "regions": [x["id"] for x in cockpit_skeleton.REGIONS],
        "categories": [x["id"] for x in cockpit_skeleton.CATEGORIES],
        "centre_slots": [x["id"] for x in cockpit_skeleton.CENTRE_SLOTS],
        "chart_slots": [x["id"] for x in cockpit_skeleton.CHART_SLOTS],
        "faces": [x["id"] for x in faces],
        "states": list(skeleton_lifecycle.STATES),
        "events": list(skeleton_lifecycle.EVENTS),
        "access_states": list(skeleton_permissions.ACCESS_STATES),
        "input_targets": list(skeleton_input.TARGET_IDS),
        "reserved_grey": list(cockpit_skeleton.RESERVED),
    }


def sample_manifest(faces):
    req = required(faces)
    return {
        "skin_id": "holographic_jarvis_pending_attach",
        "version": "skeleton-contract-1",
        "centre": "brain",
        "centre_swappable": False,
        **req,
        "bus_exposed": False,
        "membership_address_exposed": False,
    }


def _check_list(name, value, expected, violations):
    if not isinstance(value, list) or not all(
            isinstance(x, str) for x in value):
        violations.append({"code": "skin_contract_list_required",
                           "field": name})
        return
    duplicates = sorted({x for x in value if value.count(x) > 1})
    if duplicates:
        violations.append({"code": "skin_duplicates_skeleton_item",
                           "field": name, "items": duplicates})
    missing = sorted(set(expected) - set(value))
    if missing:
        violations.append({"code": "skin_missing_skeleton_item",
                           "field": name, "items": missing})
    invented = sorted(set(value) - set(expected))
    if invented:
        violations.append({"code": "skin_invents_skeleton_item",
                           "field": name, "items": invented})


def validate(faces, manifest):
    violations = []
    if not isinstance(manifest, dict):
        return [{"code": "skin_manifest_object_required"}]
    unknown_keys = sorted(set(manifest) - set(REQUIRED_KEYS)
                          - set(OPTIONAL_KEYS))
    if unknown_keys:
        violations.append({"code": "skin_manifest_unknown_keys",
                           "items": unknown_keys})
    missing_keys = [k for k in REQUIRED_KEYS if k not in manifest]
    if missing_keys:
        violations.append({"code": "skin_manifest_missing_keys",
                           "items": missing_keys})
    if not isinstance(manifest.get("skin_id"), str) or not manifest.get(
            "skin_id", "").strip():
        violations.append({"code": "skin_id_required"})
    if manifest.get("centre") != "brain":
        violations.append({"code": "centre_must_be_brain"})
    if manifest.get("centre_swappable") is not False:
        violations.append({"code": "swap_centre_brain"})
    if manifest.get("bus_exposed") is not False:
        violations.append({"code": "expose_bus_to_skin"})
    if manifest.get("membership_address_exposed") is not False:
        violations.append({"code": "expose_membership_address_to_skin"})
    req = required(faces)
    for field, expected in req.items():
        if field in manifest:
            _check_list(field, manifest[field], expected, violations)
    return violations


def payload(faces):
    sample = sample_manifest(faces)
    violations = validate(faces, sample)
    req = required(faces)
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
        "bus_exposed": False,
        "membership_address_exposed": False,
        "required_keys": REQUIRED_KEYS,
        "optional_keys": OPTIONAL_KEYS,
        "required": req,
        "required_counts": {k: len(v) for k, v in req.items()},
        "sample_manifest": sample,
        "sample_violations": violations,
        "contract_closure": not violations,
        "face_total": len(faces),
        "reserved_grey": cockpit_skeleton.RESERVED,
        "forbidden": FORBIDDEN,
        "blockers": cockpit_skeleton.BLOCKERS,
    }


def preview(faces, manifest_json):
    text = (manifest_json or "").strip()
    if not text:
        return {"ok": False, "error": "skin_manifest_required",
                "applied": False, "design_attached": False}
    try:
        manifest = json.loads(text)
    except (ValueError, TypeError):
        return {"ok": False, "error": "skin_manifest_invalid_json",
                "applied": False, "design_attached": False}
    violations = validate(faces, manifest)
    if violations:
        return {
            "ok": False,
            "error": "skin_contract_violations",
            "violations": violations,
            "applied": False,
            "design_attached": False,
            "deployed": False,
            "sellable": 0,
            "charging": False,
        }
    return {
        "ok": True,
        "applied": False,
        "design_attached": False,
        "deployed": False,
        "skin_id": manifest["skin_id"],
        "contract_passed": True,
        "route": ["skeleton_acceptance", "attach_holographic_design",
                  "helmsman_seen", "production_gates",
                  "deploy_then_readback"],
        "verdict": "待补",
        "blockers": cockpit_skeleton.BLOCKERS,
        "sellable": 0,
        "charging": False,
        "purchasable": False,
        "price": None,
    }
