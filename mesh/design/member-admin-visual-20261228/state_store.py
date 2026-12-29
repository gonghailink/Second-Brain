"""Local preference persistence for the undeployed cockpit sample.

Only an explicit whitelist of non-secret preferences may be stored.  The
store is opt-in through MEMBER_ADMIN_STATE_PATH in app.py; without that
environment variable the sample remains purely in memory.
"""

import json
import os
import pathlib
import tempfile


class StateStoreError(ValueError):
    """Named, fail-closed persistence error."""


SCHEMA = {
    "settings": {"language": str, "salutation": str, "weather_city": str,
                 "timezone": str},
    "chart": {"mother_basic": str, "user_added": str},
    "media": {"kind": str, "volume": int, "muted": bool},
    "appearance": {
        "skin": str,
        "glass_opacity": int,
        "light_intensity": int,
        "rotation_speed": int,
        "star_density": int,
        "daily_unlock_reminder": bool,
        "auto_lock_seconds": int,
    },
}
FORBIDDEN_PARTS = ("key", "password", "token", "secret", "credential", "session")
# Per-user settings (skeleton gap 6): owner sha256 hex -> language/salutation/weather_city/timezone
# only. Raw user ids, BYO keys and sessions never persist.
USER_SETTINGS_MAX = 1000
_HEX = set("0123456789abcdef")


def validate_state(state):
    if not isinstance(state, dict):
        raise StateStoreError("state_must_be_object")
    unknown_sections = set(state) - set(SCHEMA) - {"user_settings", "admin_notes", "user_appearance", "user_chart", "user_media", "appearance_presets", "blind_reviewer_nominations", "trial_budget_proposal", "matrix_participants", "erp_templates", "thing_scenes", "support_service"}
    if unknown_sections:
        raise StateStoreError("unknown_state_section:" + ",".join(sorted(unknown_sections)))
    clean = {}
    for section, values in state.items():
        if section == "admin_notes":
            # Admin-only member notes (skeleton gap 6): target user
            # sha256 hex -> short note + epoch. Raw user ids never
            # persist; notes are admin metadata, never user export.
            if not isinstance(values, dict):
                raise StateStoreError("state_section_must_be_object:admin_notes")
            if len(values) > USER_SETTINGS_MAX:
                raise StateStoreError("state_admin_notes_too_many")
            section_clean = {}
            for owner_hash, entry in values.items():
                if (not isinstance(owner_hash, str) or len(owner_hash) != 64
                        or any(c not in _HEX for c in owner_hash)):
                    raise StateStoreError("state_admin_notes_owner_invalid")
                if not isinstance(entry, dict) or set(entry) != {"note", "updated_at"}:
                    raise StateStoreError("state_admin_notes_entry_invalid")
                note, updated = entry["note"], entry["updated_at"]
                if (not isinstance(note, str) or not note.strip()
                        or len(note) > 500
                        or not isinstance(updated, int)
                        or isinstance(updated, bool) or updated < 0):
                    raise StateStoreError("state_admin_notes_value_invalid")
                section_clean[owner_hash] = {"note": note, "updated_at": updated}
            clean[section] = section_clean
            continue
        if section == "user_appearance":
            # Per-user appearance (skeleton gap 6): owner sha256 hex ->
            # appearance whitelist only; lock state never persists.
            if not isinstance(values, dict):
                raise StateStoreError(
                    "state_section_must_be_object:user_appearance")
            if len(values) > USER_SETTINGS_MAX:
                raise StateStoreError("state_user_appearance_too_many")
            section_clean = {}
            for owner_hash, entry in values.items():
                if (not isinstance(owner_hash, str) or len(owner_hash) != 64
                        or any(c not in _HEX for c in owner_hash)):
                    raise StateStoreError(
                        "state_user_appearance_owner_invalid")
                if not isinstance(entry, dict) or not entry or set(entry) - set(SCHEMA["appearance"]):
                    raise StateStoreError(
                        "state_user_appearance_entry_invalid")
                entry_clean = {}
                for key, value in entry.items():
                    expected = SCHEMA["appearance"][key]
                    if expected is int and isinstance(value, bool):
                        raise StateStoreError(
                            f"state_value_type_invalid:user_appearance.{key}")
                    if not isinstance(value, expected):
                        raise StateStoreError(
                            f"state_value_type_invalid:user_appearance.{key}")
                    if expected is str and (not value.strip()
                                            or len(value) > 64):
                        raise StateStoreError(
                            f"state_value_invalid:user_appearance.{key}")
                    if expected is int and not (
                            value in (0, 300, 900, 1800)
                            if key == "auto_lock_seconds"
                            else 0 <= value <= 100):
                        raise StateStoreError(
                            f"state_value_out_of_range:user_appearance.{key}")
                    entry_clean[key] = value
                section_clean[owner_hash] = entry_clean
            clean[section] = section_clean
            continue
        if section == "appearance_presets":
            # Own appearance presets (skeleton gap 6): owner sha256
            # hex -> preset name -> visual whitelist only (skin +
            # glass/light/rotation/stars). Lock, reminder and
            # auto-lock never ride a preset; raw ids never persist.
            if not isinstance(values, dict):
                raise StateStoreError(
                    "state_section_must_be_object:appearance_presets")
            if len(values) > USER_SETTINGS_MAX:
                raise StateStoreError("state_appearance_presets_too_many")
            preset_keys = {"skin", "glass_opacity", "light_intensity",
                           "rotation_speed", "star_density"}
            section_clean = {}
            for owner_hash, presets in values.items():
                if (not isinstance(owner_hash, str)
                        or len(owner_hash) != 64
                        or any(c not in _HEX for c in owner_hash)):
                    raise StateStoreError(
                        "state_appearance_presets_owner_invalid")
                if not isinstance(presets, dict) or len(presets) > 10:
                    raise StateStoreError(
                        "state_appearance_presets_entry_invalid")
                owner_clean = {}
                for name, preset in presets.items():
                    if (not isinstance(name, str)
                            or not name.strip() or name != name.strip()
                            or len(name) > 24
                            or not isinstance(preset, dict)
                            or set(preset) != preset_keys):
                        raise StateStoreError(
                            "state_appearance_presets_entry_invalid")
                    preset_clean = {}
                    for key, value in preset.items():
                        if key == "skin":
                            if (not isinstance(value, str)
                                    or not value.strip()
                                    or len(value) > 64):
                                raise StateStoreError(
                                    "state_appearance_presets_value_invalid")
                        elif (isinstance(value, bool)
                                or not isinstance(value, int)
                                or not 0 <= value <= 100):
                            raise StateStoreError(
                                "state_appearance_presets_value_invalid")
                        preset_clean[key] = value
                    owner_clean[name] = preset_clean
                section_clean[owner_hash] = owner_clean
            clean[section] = section_clean
            continue
        if section == "blind_reviewer_nominations":
            # Three-abilities blind reviewer nominations (gap 6):
            # nominee name + closed expertise/independence + epoch
            # only. Nomination is not consent or appointment; no
            # contact details, keys or verdicts persist.
            if not isinstance(values, list) or len(values) > 8:
                raise StateStoreError(
                    "state_blind_reviewer_nominations_invalid")
            seen = set()
            section_clean = []
            for entry in values:
                if (not isinstance(entry, dict)
                        or set(entry) != {"name", "expertise",
                                          "independence",
                                          "nominated_at"}
                        or not isinstance(entry["name"], str)
                        or not entry["name"].strip()
                        or entry["name"] != entry["name"].strip()
                        or len(entry["name"]) > 40
                        or entry["expertise"] not in {
                            "imagination", "creativity",
                            "judgment_ability", "general"}
                        or entry["independence"] not in {
                            "independent_no_conflict",
                            "conflict_declared"}
                        or not isinstance(entry["nominated_at"], int)
                        or isinstance(entry["nominated_at"], bool)
                        or entry["nominated_at"] < 0
                        or entry["name"].casefold() in seen):
                    raise StateStoreError(
                        "state_blind_reviewer_nominations_invalid")
                seen.add(entry["name"].casefold())
                section_clean.append(dict(entry))
            clean[section] = section_clean
            continue
        if section == "trial_budget_proposal":
            # Three-abilities trial budget proposal (gap 6): capped
            # runs/calls/tokens/hours-tenths + epoch + revisions only.
            # Registration is not presentation, approval or spend.
            if not isinstance(values, dict):
                raise StateStoreError(
                    "state_trial_budget_proposal_invalid")
            if values:
                caps = {"runs": 48, "calls": 384, "tokens": 576000,
                        "hours_tenths": 24}
                if (set(values) != set(caps) | {"registered_at",
                                                "revisions"}
                        or any(not isinstance(values[k], int)
                               or isinstance(values[k], bool)
                               or not 0 < values[k] <= caps[k]
                               for k in caps)
                        or not isinstance(values["registered_at"], int)
                        or isinstance(values["registered_at"], bool)
                        or values["registered_at"] < 0
                        or not isinstance(values["revisions"], int)
                        or isinstance(values["revisions"], bool)
                        or not 1 <= values["revisions"] <= 1000):
                    raise StateStoreError(
                        "state_trial_budget_proposal_invalid")
            clean[section] = dict(values)
            continue
        if section == "erp_templates":
            # ERP ticket templates (gap 6): structure only
            # (department/priority/mode/tier/assignee/tags/
            # checklist titles + counters). Applying a template
            # only drafts a ticket; no due dates, notes,
            # attachments or execution state persist.
            if not isinstance(values, list) or len(values) > 20:
                raise StateStoreError(
                    "state_erp_templates_invalid")
            seen = set()
            section_clean = []
            for entry in values:
                if (not isinstance(entry, dict)
                        or set(entry) != {
                            "name", "department", "priority",
                            "mode", "realtime_tier", "assignee",
                            "tags", "checklist_titles", "uses",
                            "revisions", "created_at",
                            "updated_at"}
                        or not isinstance(entry["name"], str)
                        or not entry["name"].strip()
                        or entry["name"] != entry["name"].strip()
                        or len(entry["name"]) > 40
                        or entry["department"] not in {
                            "会员", "数据", "驾驶舱", "总线", "大脑"}
                        or entry["priority"] not in {
                            "low", "normal", "high", "urgent"}
                        or entry["mode"] not in {
                            "auto_draft", "human_confirm",
                            "manual_only"}
                        or entry["realtime_tier"] not in {
                            "seconds", "minutes", "batch"}
                        or (entry["assignee"] is not None
                            and entry["assignee"] not in {
                                "掌舵人", "DeepRhys", "六弟"})
                        or not isinstance(entry["tags"], list)
                        or len(entry["tags"]) > 3
                        or any(t not in {
                            "阻塞", "待核实", "周期单", "跨系统",
                            "需亲看"} for t in entry["tags"])
                        or len(set(entry["tags"]))
                        != len(entry["tags"])
                        or not isinstance(
                            entry["checklist_titles"], list)
                        or len(entry["checklist_titles"]) > 20
                        or any(not isinstance(t, str)
                               or not t.strip()
                               or t != t.strip() or len(t) > 100
                               for t in entry["checklist_titles"])
                        or len({t.casefold() for t in
                                entry["checklist_titles"]})
                        != len(entry["checklist_titles"])
                        or any(not isinstance(entry[k], int)
                               or isinstance(entry[k], bool)
                               or entry[k] < 0
                               for k in ("uses", "created_at",
                                         "updated_at"))
                        or not isinstance(entry["revisions"], int)
                        or isinstance(entry["revisions"], bool)
                        or entry["revisions"] < 1
                        or entry["name"].casefold() in seen):
                    raise StateStoreError(
                        "state_erp_templates_invalid")
                seen.add(entry["name"].casefold())
                section_clean.append(
                    {**entry, "tags": list(entry["tags"]),
                     "checklist_titles":
                         list(entry["checklist_titles"])})
            clean[section] = section_clean
            continue
        if section == "matrix_participants":
            # Matrix third-party AI participants (gap 6): identity
            # label + vendor + closed circle/scope/restriction +
            # epoch only. Registration is not joining; no keys,
            # endpoints or credentials persist.
            if not isinstance(values, list) or len(values) > 20:
                raise StateStoreError(
                    "state_matrix_participants_invalid")
            seen = set()
            section_clean = []
            for entry in values:
                if (not isinstance(entry, dict)
                        or set(entry) != {"label", "vendor", "circle",
                                          "knowledge_scope",
                                          "restriction",
                                          "registered_at"}
                        or not isinstance(entry["label"], str)
                        or not entry["label"].strip()
                        or entry["label"] != entry["label"].strip()
                        or len(entry["label"]) > 40
                        or not isinstance(entry["vendor"], str)
                        or not entry["vendor"].strip()
                        or entry["vendor"] != entry["vendor"].strip()
                        or len(entry["vendor"]) > 40
                        or entry["circle"] not in {"vendor", "user"}
                        or entry["knowledge_scope"] not in {
                            "none_selected", "user_selected_subset",
                            "public_only"}
                        or entry["restriction"] not in {
                            "answer_only", "read_only", "no_tools"}
                        or not isinstance(entry["registered_at"], int)
                        or isinstance(entry["registered_at"], bool)
                        or entry["registered_at"] < 0
                        or (entry["label"].casefold(),
                            entry["vendor"].casefold()) in seen):
                    raise StateStoreError(
                        "state_matrix_participants_invalid")
                seen.add((entry["label"].casefold(),
                          entry["vendor"].casefold()))
                section_clean.append(dict(entry))
            clean[section] = section_clean
            continue
        if section == "thing_scenes":
            # Thing scenes (gap 6): name + closed trigger + bounded
            # steps (endpoint/action/reversible) + epoch only.
            # Registration is not execution; no keys or endpoints
            # URLs persist here.
            if not isinstance(values, list) or len(values) > 20:
                raise StateStoreError("state_thing_scenes_invalid")
            seen = set()
            section_clean = []
            for entry in values:
                if (not isinstance(entry, dict)
                        or set(entry) != {"name", "trigger", "steps",
                                          "registered_at"}
                        or not isinstance(entry["name"], str)
                        or not entry["name"].strip()
                        or entry["name"] != entry["name"].strip()
                        or len(entry["name"]) > 40
                        or entry["trigger"] not in {
                            "manual", "scheduled", "event"}
                        or not isinstance(entry["steps"], list)
                        or not 1 <= len(entry["steps"]) <= 8
                        or not isinstance(entry["registered_at"], int)
                        or isinstance(entry["registered_at"], bool)
                        or entry["registered_at"] < 0
                        or entry["name"].casefold() in seen):
                    raise StateStoreError(
                        "state_thing_scenes_invalid")
                for step in entry["steps"]:
                    if (not isinstance(step, dict)
                            or set(step) != {"endpoint", "action",
                                             "reversible"}
                            or not isinstance(step["endpoint"], str)
                            or not step["endpoint"].strip()
                            or step["endpoint"]
                            != step["endpoint"].strip()
                            or len(step["endpoint"]) > 80
                            or not isinstance(step["action"], str)
                            or not step["action"].strip()
                            or step["action"] != step["action"].strip()
                            or len(step["action"]) > 80
                            or not isinstance(step["reversible"],
                                              bool)):
                        raise StateStoreError(
                            "state_thing_scenes_invalid")
                seen.add(entry["name"].casefold())
                section_clean.append(
                    {**entry,
                     "steps": [dict(s) for s in entry["steps"]]})
            clean[section] = section_clean
            continue
        if section == "support_service":
            # Traditional articles + AI support (2026-12-29):
            # bounded outcome metadata only. Articles solve routine
            # issues; AI only verifies actual state and handles
            # exceptions. No user ids, emails, problem text, keys,
            # payment data or AI replies persist.
            if not isinstance(values, list) or len(values) > 200:
                raise StateStoreError("state_support_service_invalid")
            section_clean = []
            for entry in values:
                if (not isinstance(entry, dict)
                        or set(entry) != {
                            "kind", "article_id", "category",
                            "face_id", "direct_reason",
                            "current_face", "tier", "account_status",
                            "stuck_step", "candidate_title",
                            "created_at"}
                        or entry["kind"] not in {
                            "article_resolved", "article_unresolved",
                            "direct_ai", "article_candidate"}
                        or (entry["article_id"] is not None
                            and (not isinstance(entry["article_id"], str)
                                 or not entry["article_id"].strip()
                                 or entry["article_id"]
                                 != entry["article_id"].strip()
                                 or len(entry["article_id"]) > 80))
                        or entry["category"] not in {
                            "browse", "bookmarks", "tools",
                            "extensions", "account", "settings",
                            "panel_usage", "payment"}
                        or not isinstance(entry["face_id"], str)
                        or not entry["face_id"].strip()
                        or len(entry["face_id"]) > 80
                        or (entry["direct_reason"] is not None
                            and entry["direct_reason"] not in {
                                "account_security",
                                "funds_anomaly", "appeal"})
                        or not isinstance(entry["current_face"], str)
                        or not entry["current_face"].startswith("/")
                        or "?" in entry["current_face"]
                        or "#" in entry["current_face"]
                        or len(entry["current_face"]) > 80
                        or entry["tier"] not in {
                            "free", "entry", "medium", "advanced"}
                        or entry["account_status"] not in {
                            "clean", "warned", "restricted",
                            "suspended", "banned", "unknown"}
                        or (entry["stuck_step"] is not None
                            and (isinstance(entry["stuck_step"], bool)
                                 or not isinstance(
                                     entry["stuck_step"], int)
                                 or not 1 <= entry["stuck_step"] <= 20))
                        or (entry["candidate_title"] is not None
                            and (not isinstance(
                                     entry["candidate_title"], str)
                                 or not entry["candidate_title"].strip()
                                 or entry["candidate_title"]
                                 != entry["candidate_title"].strip()
                                 or len(entry["candidate_title"]) > 80))
                        or not isinstance(entry["created_at"], int)
                        or isinstance(entry["created_at"], bool)
                        or entry["created_at"] < 0):
                    raise StateStoreError(
                        "state_support_service_invalid")
                section_clean.append(dict(entry))
            clean[section] = section_clean
            continue
        if section in ("user_chart", "user_media"):
            # Per-user chart/media preference (skeleton gap 6): owner
            # sha256 hex -> same whitelist as the legacy chart/media
            # sections. Raw user ids and keys never persist.
            base = "chart" if section == "user_chart" else "media"
            if not isinstance(values, dict):
                raise StateStoreError(
                    f"state_section_must_be_object:{section}")
            if len(values) > USER_SETTINGS_MAX:
                raise StateStoreError(f"state_{section}_too_many")
            section_clean = {}
            for owner_hash, entry in values.items():
                if (not isinstance(owner_hash, str) or len(owner_hash) != 64
                        or any(c not in _HEX for c in owner_hash)):
                    raise StateStoreError(
                        f"state_{section}_owner_invalid")
                if not isinstance(entry, dict) or not entry \
                        or set(entry) - set(SCHEMA[base]):
                    raise StateStoreError(
                        f"state_{section}_entry_invalid")
                entry_clean = {}
                for key, value in entry.items():
                    expected = SCHEMA[base][key]
                    if expected is int and isinstance(value, bool):
                        raise StateStoreError(
                            f"state_value_type_invalid:{section}.{key}")
                    if not isinstance(value, expected):
                        raise StateStoreError(
                            f"state_value_type_invalid:{section}.{key}")
                    if expected is str and (not value.strip()
                                            or len(value) > 64):
                        raise StateStoreError(
                            f"state_value_invalid:{section}.{key}")
                    if expected is int and not 0 <= value <= 100:
                        raise StateStoreError(
                            f"state_value_out_of_range:{section}.{key}")
                    entry_clean[key] = value
                section_clean[owner_hash] = entry_clean
            clean[section] = section_clean
            continue
        if section == "user_settings":
            if not isinstance(values, dict):
                raise StateStoreError("state_section_must_be_object:user_settings")
            if len(values) > USER_SETTINGS_MAX:
                raise StateStoreError("state_user_settings_too_many")
            section_clean = {}
            for owner_hash, entry in values.items():
                if (not isinstance(owner_hash, str) or len(owner_hash) != 64
                        or any(c not in _HEX for c in owner_hash)):
                    raise StateStoreError("state_user_settings_owner_invalid")
                if not isinstance(entry, dict):
                    raise StateStoreError("state_user_settings_entry_invalid")
                unknown = set(entry) - {"language", "salutation",
                                        "weather_city",
                                        "timezone",
                                        "notifications",
                                        "accessibility",
                                        "pinned_faces",
                                        "recent_faces",
                                        "data_watchlist",
                                        "right_rail_slots",
                                        "dialogue_draft",
                                        "security_activity",
                                        "own_devices",
                                        "api_access_grants"}
                if unknown:
                    raise StateStoreError(
                        "unknown_state_key:user_settings."
                        + ",".join(sorted(unknown)))
                entry_clean = {}
                if "notifications" in entry:
                    # Own notification preferences (gap 6): six
                    # closed categories + quiet hours only; no
                    # channel addresses, no delivery state.
                    notif = entry["notifications"]
                    cats = {"group_mention", "dialogue_answer",
                            "erp_due", "safety_review",
                            "membership_term", "system_notice"}
                    keys = cats | {"quiet_enabled", "quiet_start",
                                   "quiet_end"}
                    def _clock(v):
                        return (isinstance(v, str) and len(v) == 5
                                and v[2] == ":"
                                and v[:2].isdigit()
                                and v[3:].isdigit()
                                and 0 <= int(v[:2]) <= 23
                                and 0 <= int(v[3:]) <= 59)
                    if (not isinstance(notif, dict)
                            or set(notif) != keys
                            or any(not isinstance(notif[c], bool)
                                   for c in cats)
                            or not isinstance(
                                notif["quiet_enabled"], bool)
                            or not _clock(notif["quiet_start"])
                            or not _clock(notif["quiet_end"])
                            or (notif["quiet_enabled"]
                                and notif["quiet_start"]
                                == notif["quiet_end"])):
                        raise StateStoreError(
                            "state_user_notifications_invalid")
                    entry_clean["notifications"] = dict(notif)
                if "accessibility" in entry:
                    # Own accessibility preferences (gap 6):
                    # five closed fields only; no device or
                    # OS preference state, no skin state.
                    acc = entry["accessibility"]
                    opts = {
                        "text_scale": {100, 112, 125, 150},
                        "contrast": {"normal", "high"},
                        "motion": {"full", "reduced"},
                        "announcements": {"polite",
                                          "assertive", "off"},
                        "focus_highlight": {"standard",
                                            "enhanced"}}
                    if (not isinstance(acc, dict)
                            or set(acc) != set(opts)
                            or isinstance(acc["text_scale"], bool)
                            or any(acc[k] not in opts[k]
                                   for k in opts)):
                        raise StateStoreError(
                            "state_user_accessibility_invalid")
                    entry_clean["accessibility"] = dict(acc)
                if "pinned_faces" in entry:
                    # Own pinned faces (gap 6): face ids only,
                    # bounded unique, no paths/keys/activation.
                    pins = entry["pinned_faces"]
                    if (not isinstance(pins, list)
                            or len(pins) > 8
                            or any(not isinstance(x, str)
                                   or not x.strip()
                                   or len(x) > 64 for x in pins)
                            or len(set(pins)) != len(pins)):
                        raise StateStoreError(
                            "state_user_pinned_faces_invalid")
                    entry_clean["pinned_faces"] = list(pins)
                if "recent_faces" in entry:
                    # Own recent faces (gap 6): face id +
                    # visited epoch only, bounded unique,
                    # newest first; no query/path/key state.
                    recent = entry["recent_faces"]
                    if (not isinstance(recent, list)
                            or len(recent) > 12
                            or any(not isinstance(x, dict)
                                   or set(x) != {"face_id",
                                                 "visited_at"}
                                   or not isinstance(
                                       x["face_id"], str)
                                   or not x["face_id"].strip()
                                   or len(x["face_id"]) > 64
                                   or isinstance(
                                       x["visited_at"], bool)
                                   or not isinstance(
                                       x["visited_at"], int)
                                   or x["visited_at"] <= 0
                                   for x in recent)
                            or len({x["face_id"]
                                    for x in recent})
                            != len(recent)
                            or any(recent[i]["visited_at"]
                                   < recent[i + 1]["visited_at"]
                                   for i in range(
                                       len(recent) - 1))):
                        raise StateStoreError(
                            "state_user_recent_faces_invalid")
                    entry_clean["recent_faces"] = [
                        dict(x) for x in recent]
                if "data_watchlist" in entry:
                    # Own data-type watchlist (gap 6): type ids
                    # only, bounded unique; watch is not a
                    # selection, purchase or delivery state.
                    watch = entry["data_watchlist"]
                    if (not isinstance(watch, list)
                            or len(watch) > 10
                            or any(not isinstance(x, str)
                                   or not x.strip()
                                   or len(x) > 64 for x in watch)
                            or len(set(watch)) != len(watch)):
                        raise StateStoreError(
                            "state_user_data_watchlist_invalid")
                    entry_clean["data_watchlist"] = list(watch)
                if "right_rail_slots" in entry:
                    # Own right-rail slot choices (gap 6): six
                    # closed slot ids -> twelve closed chart
                    # types only; layout is not permission, no
                    # values, keys or design state persist.
                    slots = entry["right_rail_slots"]
                    slot_ids = {"knowledge_nodes",
                                "knowledge_links",
                                "growth_trend", "group_activity",
                                "task_completion", "market"}
                    chart_ids = {"line", "bar", "donut",
                                 "scatter", "heatmap",
                                 "candlestick", "radar", "sankey",
                                 "geo_heatmap", "network",
                                 "calendar_heatmap", "funnel"}
                    if (not isinstance(slots, dict)
                            or len(slots) > 6
                            or any(k not in slot_ids
                                   or v not in chart_ids
                                   for k, v in slots.items())):
                        raise StateStoreError(
                            "state_user_right_rail_slots_invalid")
                    entry_clean["right_rail_slots"] = dict(slots)
                if "dialogue_draft" in entry:
                    # Own unsent dialogue draft (gap 6): bounded
                    # text + closed target/attachment + 7d window
                    # only; never sent/queued state, no keys.
                    dd = entry["dialogue_draft"]
                    if (not isinstance(dd, dict)
                            or set(dd) != {"text", "target",
                                           "attachment",
                                           "saved_at",
                                           "expires_at"}
                            or not isinstance(dd["text"], str)
                            or not dd["text"].strip()
                            or len(dd["text"]) > 2000
                            or dd["target"] not in {
                                "own_brain", "daily_group",
                                "dev_group", "third_party_ai"}
                            or dd["attachment"] not in {
                                "", "image", "file", "link",
                                "voice_note"}
                            or any(not isinstance(dd[k], int)
                                   or isinstance(dd[k], bool)
                                   for k in ("saved_at",
                                             "expires_at"))
                            or dd["expires_at"] - dd["saved_at"]
                            != 7 * 86400):
                        raise StateStoreError(
                            "state_user_dialogue_draft_invalid")
                    entry_clean["dialogue_draft"] = dict(dd)
                if "security_activity" in entry:
                    # Own account security activity (gap 6): closed
                    # event kinds + epoch + bounded count only.
                    # Email, IP, password and token never persist.
                    activity = entry["security_activity"]
                    kinds = {"login_success", "login_failed",
                             "login_locked", "logout",
                             "session_revoked",
                             "other_sessions_revoked",
                             "admin_sessions_revoked"}
                    if (not isinstance(activity, list)
                            or len(activity) > 50
                            or any(
                                not isinstance(x, dict)
                                or set(x) != {"kind", "at", "count"}
                                or x["kind"] not in kinds
                                or not isinstance(x["at"], int)
                                or isinstance(x["at"], bool)
                                or x["at"] < 0
                                or not isinstance(x["count"], int)
                                or isinstance(x["count"], bool)
                                or not 0 <= x["count"] <= 10000
                                for x in activity)):
                        raise StateStoreError(
                            "state_user_security_activity_invalid")
                    entry_clean["security_activity"] = [
                        dict(x) for x in activity]
                if "own_devices" in entry:
                    # Own device registry (gap 6): name + closed
                    # kind + epoch only; no serial/address/key,
                    # registration is not a connection.
                    devices = entry["own_devices"]
                    kinds = {"phone", "tablet", "computer",
                             "watch", "tv", "robot", "other"}
                    if (not isinstance(devices, list)
                            or len(devices) > 10
                            or any(
                                not isinstance(x, dict)
                                or set(x) != {"name", "kind",
                                              "registered_at"}
                                or not isinstance(x["name"], str)
                                or not x["name"].strip()
                                or len(x["name"].strip()) > 40
                                or x["kind"] not in kinds
                                or not isinstance(
                                    x["registered_at"], int)
                                or isinstance(
                                    x["registered_at"], bool)
                                or x["registered_at"] < 0
                                for x in devices)
                            or len({x["name"].strip()
                                    for x in devices})
                            != len(devices)):
                        raise StateStoreError(
                            "state_user_own_devices_invalid")
                    entry_clean["own_devices"] = [
                        dict(x) for x in devices]
                if "api_access_grants" in entry:
                    # Own MCP/API access registry (gap 6): label
                    # + closed scope + expiry window only; token
                    # value never issued or persisted, reserved
                    # scopes never enter.
                    grants = entry["api_access_grants"]
                    scopes = {"data_read", "mcp_read",
                              "usage_read"}
                    if (not isinstance(grants, list)
                            or len(grants) > 10
                            or any(
                                not isinstance(x, dict)
                                or set(x) != {"label", "scope",
                                              "created_at",
                                              "expires_at",
                                              "revoked_at",
                                              "rotations"}
                                or not isinstance(x["label"], str)
                                or not x["label"].strip()
                                or len(x["label"].strip()) > 40
                                or x["scope"] not in scopes
                                or any(
                                    not isinstance(x[k], int)
                                    or isinstance(x[k], bool)
                                    or x[k] < 0
                                    for k in ("created_at",
                                              "expires_at",
                                              "rotations"))
                                or x["rotations"] > 1000
                                or (x["expires_at"]
                                    - x["created_at"]) not in {
                                        7 * 86400, 30 * 86400,
                                        90 * 86400}
                                or not (
                                    x["revoked_at"] is None
                                    or (isinstance(
                                            x["revoked_at"], int)
                                        and not isinstance(
                                            x["revoked_at"], bool)
                                        and x["revoked_at"]
                                        >= x["created_at"]))
                                for x in grants)
                            or len({x["label"].strip()
                                    for x in grants})
                            != len(grants)):
                        raise StateStoreError(
                            "state_user_api_access_grants_invalid")
                    entry_clean["api_access_grants"] = [
                        dict(x) for x in grants]
                for key, value in entry.items():
                    if key in ("notifications", "accessibility",
                               "pinned_faces",
                               "recent_faces",
                               "data_watchlist",
                               "right_rail_slots",
                               "dialogue_draft",
                               "security_activity",
                               "own_devices",
                               "api_access_grants"):
                        continue
                    if any(part in key.lower() for part in FORBIDDEN_PARTS):
                        raise StateStoreError(
                            f"secret_state_key_forbidden:user_settings.{key}")
                    if not isinstance(value, str) or not value.strip() \
                            or len(value) > 64:
                        raise StateStoreError(
                            f"state_value_invalid:user_settings.{key}")
                    entry_clean[key] = value
                section_clean[owner_hash] = entry_clean
            clean[section] = section_clean
            continue
        if not isinstance(values, dict):
            raise StateStoreError(f"state_section_must_be_object:{section}")
        unknown = set(values) - set(SCHEMA[section])
        if unknown:
            raise StateStoreError(
                f"unknown_state_key:{section}." + ",".join(sorted(unknown)))
        clean[section] = {}
        for key, value in values.items():
            if any(part in key.lower() for part in FORBIDDEN_PARTS):
                raise StateStoreError(f"secret_state_key_forbidden:{section}.{key}")
            expected = SCHEMA[section][key]
            # bool is a subclass of int; keep the two types distinct.
            if expected is int and isinstance(value, bool):
                raise StateStoreError(f"state_value_type_invalid:{section}.{key}")
            if not isinstance(value, expected):
                raise StateStoreError(f"state_value_type_invalid:{section}.{key}")
            if expected is str and (not value.strip() or len(value) > 64):
                raise StateStoreError(f"state_value_invalid:{section}.{key}")
            if expected is int and not (
                    value in (0, 300, 900, 1800)
                    if key == "auto_lock_seconds"
                    else 0 <= value <= 100):
                raise StateStoreError(f"state_value_out_of_range:{section}.{key}")
            clean[section][key] = value
    return clean


class JsonStateStore:
    def __init__(self, path):
        self.path = pathlib.Path(path).expanduser() if path else None

    @property
    def enabled(self):
        return self.path is not None

    def load(self):
        if not self.enabled or not self.path.exists():
            return {}
        try:
            raw = self.path.read_text(encoding="utf-8")
            state = json.loads(raw)
        except (OSError, UnicodeDecodeError, json.JSONDecodeError) as exc:
            raise StateStoreError("state_file_unreadable_or_corrupt") from exc
        return validate_state(state)

    def save(self, state, disabled_label="local_sample_only"):
        clean = validate_state(state)
        if not self.enabled:
            return {"persisted": disabled_label, "durable": False}
        self.path.parent.mkdir(parents=True, exist_ok=True)
        payload = json.dumps(clean, ensure_ascii=False, sort_keys=True, indent=2) + "\n"
        fd, tmp_name = tempfile.mkstemp(
            prefix=self.path.name + ".", suffix=".tmp", dir=str(self.path.parent))
        try:
            os.fchmod(fd, 0o600)
            with os.fdopen(fd, "w", encoding="utf-8") as handle:
                handle.write(payload)
                handle.flush()
                os.fsync(handle.fileno())
            os.replace(tmp_name, self.path)
            os.chmod(self.path, 0o600)
        except BaseException:
            try:
                os.unlink(tmp_name)
            except OSError:
                pass
            raise
        return {"persisted": "local_json_state", "durable": True}
