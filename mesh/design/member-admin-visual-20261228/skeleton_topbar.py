"""Top-bar contract for the cockpit skeleton.

The Jarvis top bar carries the Nexus Prime centre, the user's own
brain, clock, weather, connectivity, language, lock and the text/AI
face toggle. Weather is never invented: without a verified source and
observation time it stays named-empty, stale weather stays labelled
stale, and precise device location is never requested by the skeleton.
Preview only resolves a top-bar plan; it fetches nothing and opens no
camera or microphone.
"""

import hashlib as _hashlib
import json as _json
import os as _os
import pathlib as _pathlib
import re as _re
import secrets as _secrets
import threading as _threading
import time as _time
from datetime import datetime as _datetime, timezone as _tzutc
from zoneinfo import ZoneInfo as _ZoneInfo

import cockpit_skeleton
import skeleton_chat_mode
import skeleton_router

SLOTS = [
    "nexus_prime_centre", "my_brain", "clock", "weather",
    "connectivity", "language", "lock", "chat_mode_toggle",
]
TIMEZONES = [
    "UTC", "Asia/Shanghai", "Asia/Tokyo", "Europe/London",
    "Europe/Berlin", "America/New_York", "America/Los_Angeles",
    "Australia/Sydney",
]
WEATHER_STATES = ["unavailable", "stale", "fresh_verified"]
LOCATION_MODES = ["none", "user_set_city"]
ROLES = ["user", "admin"]
TIERS = list(cockpit_skeleton.TIER_ORDER)
GUARANTEES = [
    "centre_brain_never_swapped_in_topbar",
    "clock_timezone_named_never_guessed",
    "weather_never_invented_without_verified_source",
    "stale_weather_labelled_with_age_never_fresh",
    "precise_location_never_requested_by_skeleton",
    "user_set_city_only_with_user_choice",
    "camera_indicator_never_hidden_by_topbar",
    "chat_toggle_visible_and_toggle_is_not_camera_consent",
    "connectivity_state_named_never_claimed_realtime",
    "reserved_faces_stay_grey_admin_same",
]
FORBIDDEN = [
    "invent_weather_value_or_condition",
    "serve_stale_weather_as_fresh",
    "request_precise_device_location",
    "guess_timezone_from_ip_silently",
    "hide_camera_indicator",
    "open_camera_from_topbar_toggle",
    "swap_centre_brain_in_topbar",
    "claim_topbar_contract_is_design_attached",
    "expose_bus_to_skin",
    "expose_membership_address_to_skin",
]
BLOCKERS = cockpit_skeleton.BLOCKERS + [
    "ai_face_design_pending_attach", "dialogue_engine_not_connected",
    "production_weather_source_not_connected",
]


def _closure(faces):
    ids = [f.get("id") for f in faces]
    return (
        len(ids) == 34 and len(set(ids)) == 34
        and set(skeleton_router.FACE_CATEGORY) == set(ids)
        and len(SLOTS) == len(set(SLOTS)) == 8
        and len(TIMEZONES) == len(set(TIMEZONES)) == 8
        and len(WEATHER_STATES) == len(set(WEATHER_STATES)) == 3
        and len(GUARANTEES) == len(set(GUARANTEES)))


def clock_reading(timezone, now=None):
    """Real clock reading in a named timezone (skeleton top bar).

    The epoch comes from the local system clock; the timezone is
    always the named one the caller chose, never guessed from IP
    or device. Unknown timezone is named-rejected by preview.
    """
    epoch = int(_time.time() if now is None else now)
    dt = _datetime.fromtimestamp(epoch, _tzutc.utc).astimezone(
        _ZoneInfo(timezone))
    return {
        "timezone": timezone,
        "epoch": epoch,
        "iso": dt.isoformat(),
        "display": dt.strftime("%Y-%m-%d %H:%M:%S"),
        "utc_offset": dt.strftime("%z"),
        "source": "local_system_clock_named_timezone",
        "timezone_guessed": False,
    }


def clock_readings(now=None):
    epoch = int(_time.time() if now is None else now)
    return {tz: clock_reading(tz, epoch) for tz in TIMEZONES}


def payload(faces):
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
        "slots": SLOTS,
        "slot_total": len(SLOTS),
        "timezones": TIMEZONES,
        "timezone_total": len(TIMEZONES),
        "weather_states": WEATHER_STATES,
        "weather_state_total": len(WEATHER_STATES),
        "location_modes": LOCATION_MODES,
        "guarantees": GUARANTEES,
        "guarantee_total": len(GUARANTEES),
        "face_total": len(faces),
        "weather_value": None,
        "weather_invented": False,
        "clock_epoch": int(_time.time()),
        "clock_source": "local_system_clock_named_timezone",
        "clock_timezone_guessed": False,
        "clock_readings": clock_readings(),
        "precise_location_requested": False,
        "camera_indicator_hidden": False,
        "camera_default": "closed",
        "microphone_open": False,
        "topbar_closure": _closure(faces),
        "reserved_grey": cockpit_skeleton.RESERVED,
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
        "weather_value": None,
        "weather_invented": False,
        "precise_location_requested": False,
        "camera_state": "closed",
        "camera_indicator_hidden": False,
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


def preview(faces, timezone="Asia/Shanghai", weather_state="unavailable",
            location_mode="none", role="user", tier="free",
            chat_mode="text"):
    timezone = (timezone or "").strip()
    weather_state = (weather_state or "").strip()
    location_mode = (location_mode or "").strip()
    role = (role or "").strip()
    tier = (tier or "").strip()
    chat_mode = (chat_mode or "").strip()
    if timezone not in TIMEZONES:
        return dict(_base(), ok=False, error="unknown_timezone")
    if weather_state not in WEATHER_STATES:
        return dict(_base(), ok=False, error="unknown_weather_state")
    if location_mode == "device_precise":
        return dict(_base(), ok=False,
                    error="precise_location_forbidden")
    if location_mode not in LOCATION_MODES:
        return dict(_base(), ok=False, error="unknown_location_mode")
    if role not in ROLES:
        return dict(_base(), ok=False, error="unknown_role")
    if tier not in TIERS:
        return dict(_base(), ok=False, error="unknown_membership_tier")
    if chat_mode not in skeleton_chat_mode.MODE_IDS:
        return dict(_base(), ok=False, error="unknown_chat_mode")
    weather_display = {
        "unavailable": "named_empty_no_weather_source",
        "stale": "stale_labelled_with_age_never_fresh",
        "fresh_verified": "pending_verified_source_and_observed_at",
    }[weather_state]
    return dict(
        _base(), ok=True, state="topbar_preview",
        slots=list(SLOTS), timezone=timezone,
        clock_source="local_system_clock_named_timezone",
        clock=clock_reading(timezone),
        weather_state=weather_state, weather_display=weather_display,
        weather_fresh=weather_state == "fresh_verified",
        location_mode=location_mode, role=role, tier=tier,
        chat_mode=chat_mode, chat_toggle_visible=True,
        reserved_grey=list(cockpit_skeleton.RESERVED),
        guarantees=list(GUARANTEES),
    )


# Verified-observation ledger (skeleton gap 3): weather, left-rail
# badges, right-rail chart values and centre star count stay
# named-empty until a verified observation is recorded with source
# name, source reference, observed-at time and a freshness TTL.
# Recording is local bookkeeping only: it fetches nothing, connects
# no production source, and stale values are labelled with age,
# never served as fresh.
OBSERVATION_KINDS = ["weather", "badge", "chart", "star_count"]
OBSERVATION_MAX_ROWS = 1000
OBSERVATION_BULK_RETRACT_MAX = 50
OBSERVATION_QUARANTINE_MAX = 100
OBSERVATION_QUARANTINE_ACTIONS = ["quarantine", "release"]
# Quarantine expiry (gap 3): isolation used to be indefinite, so a
# fixed source stayed blocked until someone remembered to release
# it. New quarantines carry a closed-set review duration and lapse
# on their own; legacy rows without expires_at stay blocking
# (fail-closed) and are named legacy_no_expiry until renewed.
OBSERVATION_QUARANTINE_DURATIONS_DAYS = [1, 7, 30]
OBSERVATION_QUARANTINE_DEFAULT_DAYS = 7
# Full ledger evicts stale non-latest rows (oldest first) so new
# verified observations are never blocked forever by dead rows;
# the latest row per kind is kept for stale-labelled display.
OBSERVATION_EVICT_STALE_WHEN_FULL = True
_OBS_ID_RE = _re.compile(r"^obs_[0-9a-f]{32}$")
_OBS_KEY_RE = _re.compile(r"^[A-Za-z0-9_-]{8,64}$")


class ObservationLedgerError(Exception):
    pass


class VerifiedObservationLedger:
    def __init__(self, path=None):
        self._path = _pathlib.Path(path) if path else None
        self._lock = _threading.Lock()
        self._rows = []
        self._quarantines = []
        if self._path and self._path.exists():
            self._load()

    def _load(self):
        if self._path.is_symlink():
            raise ObservationLedgerError(
                "observation_ledger_path_symlink_forbidden")
        try:
            raw = _json.loads(self._path.read_text(encoding="utf-8"))
        except Exception:
            raise ObservationLedgerError("observation_ledger_corrupt")
        # v1 rows-only files stay readable; v2 adds source
        # quarantines (gap 3). Anything else is named corrupt.
        if not isinstance(raw, dict) or not (
                (set(raw) == {"version", "rows"}
                 and raw["version"] == 1)
                or (set(raw) == {"version", "rows", "quarantines"}
                    and raw["version"] == 2)) \
                or not isinstance(raw["rows"], list) \
                or not isinstance(raw.get("quarantines", []), list):
            raise ObservationLedgerError("observation_ledger_corrupt")
        for row in raw["rows"]:
            if not isinstance(row, dict) or not {
                    "id", "kind", "source_name", "source_ref",
                    "observed_at", "value", "ttl_seconds",
                    "idempotency_key", "digest"} <= set(row) \
                    or not set(row) <= {
                    "id", "kind", "source_name", "source_ref",
                    "observed_at", "value", "ttl_seconds",
                    "idempotency_key", "digest", "retracted_at",
                    "retract_reason"} \
                    or not _OBS_ID_RE.match(str(row["id"])) \
                    or row["kind"] not in OBSERVATION_KINDS \
                    or row["digest"] != self._digest(row):
                raise ObservationLedgerError(
                    "observation_ledger_corrupt")
        quarantines = raw.get("quarantines", [])
        seen = set()
        for item in quarantines:
            if not isinstance(item, dict) or not {
                    "source_name", "kind", "reason",
                    "quarantined_at"} <= set(item) \
                    or not set(item) <= {
                    "source_name", "kind", "reason",
                    "quarantined_at", "expires_at",
                    "renewed_at"} \
                    or not isinstance(item["source_name"], str) \
                    or not item["source_name"].strip() \
                    or len(item["source_name"]) > 120 \
                    or item["kind"] not in OBSERVATION_KINDS \
                    or not isinstance(item["reason"], str) \
                    or not item["reason"].strip() \
                    or len(item["reason"]) > 200 \
                    or not isinstance(item["quarantined_at"], int) \
                    or isinstance(item["quarantined_at"], bool) \
                    or item["quarantined_at"] <= 0 \
                    or ("expires_at" in item and (
                        not isinstance(item["expires_at"], int)
                        or isinstance(item["expires_at"], bool)
                        or item["expires_at"]
                        <= item["quarantined_at"]
                        or item["expires_at"]
                        - item["quarantined_at"]
                        > 30 * 86400)) \
                    or ("renewed_at" in item and (
                        not isinstance(item["renewed_at"], int)
                        or isinstance(item["renewed_at"], bool)
                        or item["renewed_at"]
                        < item["quarantined_at"])) \
                    or (item["source_name"], item["kind"]) in seen:
                raise ObservationLedgerError(
                    "observation_ledger_corrupt")
            seen.add((item["source_name"], item["kind"]))
        if len(quarantines) > OBSERVATION_QUARANTINE_MAX:
            raise ObservationLedgerError(
                "observation_ledger_corrupt")
        self._rows = raw["rows"]
        self._quarantines = quarantines

    @staticmethod
    def _digest(row):
        body = {k: row[k] for k in (
            "kind", "source_name", "source_ref", "observed_at",
            "value", "ttl_seconds")}
        return _hashlib.sha256(_json.dumps(
            body, ensure_ascii=False, sort_keys=True).encode()
        ).hexdigest()

    def _save_locked(self):
        if not self._path:
            return
        self._path.parent.mkdir(parents=True, exist_ok=True)
        tmp = self._path.with_suffix(self._path.suffix + ".tmp")
        data = _json.dumps(
            {"version": 2, "rows": self._rows,
             "quarantines": self._quarantines},
            ensure_ascii=False).encode()
        fd = _os.open(tmp, _os.O_WRONLY | _os.O_CREAT | _os.O_TRUNC,
                      0o600)
        try:
            _os.write(fd, data)
            _os.fsync(fd)
        finally:
            _os.close(fd)
        _os.replace(tmp, self._path)
        _os.chmod(self._path, 0o600)

    def record(self, kind, source_name, source_ref, observed_at,
               value, ttl_seconds, idempotency_key=None, now=None):
        kind = (kind or "").strip()
        source_name = (source_name or "").strip()
        source_ref = (source_ref or "").strip()
        value = (value or "").strip() if isinstance(value, str) \
            else value
        key = (idempotency_key or "").strip() or None
        now = int(_time.time()) if now is None else int(now)
        def reject(error):
            return {"ok": False, "error": error, "recorded": False,
                    "production_connected": False,
                    "sellable": 0, "charging": False}
        if kind not in OBSERVATION_KINDS:
            return reject("unknown_observation_kind")
        if not source_name or len(source_name) > 120:
            return reject("observation_source_name_required")
        if not source_ref or len(source_ref) > 512:
            return reject("observation_source_ref_required")
        try:
            observed_at = int(observed_at)
            ttl_seconds = int(ttl_seconds)
        except (TypeError, ValueError):
            return reject("observation_time_or_ttl_invalid")
        if observed_at <= 0 or observed_at > now:
            return reject("observation_time_in_future_or_invalid")
        if ttl_seconds < 60 or ttl_seconds > 604800:
            return reject("observation_ttl_out_of_bounds")
        if value is None or (isinstance(value, str)
                             and (not value or len(value) > 200)):
            return reject("observation_value_required")
        if key is not None and not _OBS_KEY_RE.match(key):
            return reject("invalid_idempotency_key")
        row = {"id": "obs_" + _secrets.token_hex(16), "kind": kind,
               "source_name": source_name, "source_ref": source_ref,
               "observed_at": observed_at, "value": value,
               "ttl_seconds": ttl_seconds, "idempotency_key": key,
               "retracted_at": None, "retract_reason": None}
        row["digest"] = self._digest(row)
        with self._lock:
            if key is not None:
                for old in self._rows:
                    if old["idempotency_key"] == key:
                        if old["digest"] != row["digest"]:
                            return reject("idempotency_key_conflict")
                        return self._public(old, now, duplicate=True)
            # Source quarantine (gap 3): a source that keeps
            # being retracted must not keep refilling the slot.
            # Idempotent replays above are not new ingestion;
            # existing rows stay until retracted, never deleted.
            _q = self._quarantine_for(source_name, kind, now)
            if _q is not None:
                return {"ok": False,
                        "error": "observation_source_quarantined",
                        "recorded": False, "kind": kind,
                        "source_name": source_name,
                        "quarantined_at": _q["quarantined_at"],
                        "quarantine_expires_at":
                            _q.get("expires_at"),
                        "quarantine_seconds_left": (
                            max(0, _q["expires_at"] - now)
                            if _q.get("expires_at") else None),
                        "production_connected": False,
                        "sellable": 0, "charging": False}
            evicted = []
            if len(self._rows) >= OBSERVATION_MAX_ROWS:
                latest_ids = set()
                for kind_name in OBSERVATION_KINDS:
                    kind_rows = [r for r in self._rows
                                 if r["kind"] == kind_name
                                 and not r.get("retracted_at")]
                    if kind_rows:
                        latest_ids.add(max(
                            kind_rows,
                            key=lambda r: r["observed_at"])["id"])
                stale = sorted(
                    (r for r in self._rows
                     if r["id"] not in latest_ids
                     and (r.get("retracted_at")
                          or now - r["observed_at"]
                          > r["ttl_seconds"])),
                    key=lambda r: r["observed_at"])
                need = len(self._rows) - OBSERVATION_MAX_ROWS + 1
                if len(stale) < need:
                    return reject("observation_ledger_full")
                evicted = stale[:need]
                evict_ids = {r["id"] for r in evicted}
                self._rows = [r for r in self._rows
                              if r["id"] not in evict_ids]
            self._rows.append(row)
            try:
                self._save_locked()
            except Exception:
                self._rows.pop()
                self._rows.extend(evicted)
                return reject("observation_ledger_write_failed")
            public = self._public(row, now, duplicate=False)
            public["evicted_stale_total"] = len(evicted)
            return public

    def _public(self, row, now, duplicate=False):
        age = max(0, now - row["observed_at"])
        fresh = age <= row["ttl_seconds"]
        return {"ok": True, "recorded": True, "duplicate": duplicate,
                "observation_id": row["id"], "kind": row["kind"],
                "source_name": row["source_name"],
                "observed_at": row["observed_at"], "age_seconds": age,
                "fresh": fresh and not row.get("retracted_at"),
                "retracted": bool(row.get("retracted_at")),
                "display_state": "fresh_verified" if fresh
                else "stale_labelled_with_age_never_fresh",
                "production_connected": False,
                "sellable": 0, "charging": False}

    @staticmethod
    def _quarantine_state(item, now):
        expires = item.get("expires_at")
        if expires is None:
            return "legacy_no_expiry"
        return "active" if expires > now else "expired"

    def _quarantine_for(self, source_name, kind, now=None):
        now = int(_time.time()) if now is None else int(now)
        return next((q for q in self._quarantines
                     if q["source_name"] == source_name
                     and q["kind"] == kind
                     and self._quarantine_state(q, now)
                     != "expired"), None)

    def _quarantine_view(self, item, now):
        view = dict(item)
        state = self._quarantine_state(item, now)
        expires = item.get("expires_at")
        view["state"] = state
        view["expires_at"] = expires
        view["seconds_left"] = (
            max(0, expires - now) if expires else None)
        view["expiring_within_86400"] = bool(
            state == "active" and expires - now <= 86400)
        return view

    def set_quarantine(self, source_name, kind, action,
                       reason="", now=None, duration_days=None):
        """Quarantine/release one source+kind (gap 3).

        Source summary shows which source keeps being
        retracted, but nothing stopped it recording again.
        Quarantine blocks new records named; existing rows
        are untouched (retract stays the removal path) and
        other kinds from the same source keep working.
        Release reopens ingestion; both are idempotent.
        New quarantines expire after a closed-set review
        duration (default 7 days) so a fixed source is not
        blocked forever by a forgotten isolation; expired
        rows stay listed named and no longer block. Legacy
        rows without expiry keep blocking until released or
        renewed with an explicit duration.
        """
        now = int(_time.time()) if now is None else int(now)
        source_name = (source_name or "").strip()
        kind = (kind or "").strip()
        action = (action or "").strip()
        reason = (reason or "").strip()
        def reject(error):
            return {"ok": False, "error": error,
                    "quarantined": None, "changed": False,
                    "production_connected": False,
                    "sellable": 0, "charging": False}
        if kind not in OBSERVATION_KINDS:
            return reject("unknown_observation_kind")
        if not source_name or len(source_name) > 120:
            return reject("observation_source_name_required")
        if action not in OBSERVATION_QUARANTINE_ACTIONS:
            return reject("unknown_observation_quarantine_action")
        if action == "quarantine" and (
                not reason or len(reason) > 200):
            return reject(
                "observation_quarantine_reason_required")
        explicit_duration = duration_days is not None \
            and str(duration_days).strip() != ""
        if explicit_duration:
            try:
                duration_days = int(duration_days)
            except (TypeError, ValueError):
                return reject(
                    "invalid_observation_quarantine_duration")
            if duration_days not in \
                    OBSERVATION_QUARANTINE_DURATIONS_DAYS:
                return reject(
                    "invalid_observation_quarantine_duration")
        else:
            duration_days = OBSERVATION_QUARANTINE_DEFAULT_DAYS
        expires_at = now + duration_days * 86400
        with self._lock:
            stored = next((q for q in self._quarantines
                           if q["source_name"] == source_name
                           and q["kind"] == kind), None)
            existing = stored if stored is not None and \
                self._quarantine_state(stored, now) != "expired" \
                else None
            active_total = sum(
                1 for q in self._quarantines
                if self._quarantine_state(q, now) != "expired")
            if action == "quarantine" and existing is not None:
                # Explicit duration renews (also converts a
                # legacy no-expiry row); no explicit duration
                # stays idempotent unchanged.
                if not explicit_duration:
                    view = self._quarantine_view(existing, now)
                    return {"ok": True, "quarantined": True,
                            "changed": False, "unchanged": True,
                            "source_name": source_name,
                            "kind": kind,
                            "quarantined_at":
                                existing["quarantined_at"],
                            "expires_at": view["expires_at"],
                            "seconds_left": view["seconds_left"],
                            "quarantine_state": view["state"],
                            "quarantine_total": active_total,
                            "production_connected": False,
                            "sellable": 0, "charging": False}
                before = [dict(q) for q in self._quarantines]
                existing["reason"] = reason
                existing["expires_at"] = expires_at
                existing["renewed_at"] = now
                try:
                    self._save_locked()
                except Exception:
                    self._quarantines = before
                    return reject("observation_ledger_write_failed")
                return {"ok": True, "quarantined": True,
                        "changed": True, "unchanged": False,
                        "renewed": True,
                        "source_name": source_name, "kind": kind,
                        "quarantined_at":
                            existing["quarantined_at"],
                        "expires_at": expires_at,
                        "seconds_left": expires_at - now,
                        "duration_days": duration_days,
                        "quarantine_state": "active",
                        "quarantine_total": active_total,
                        "quarantine_is_production": False,
                        "production_connected": False,
                        "sellable": 0, "charging": False}
            if action == "release" and existing is None:
                return {"ok": True, "quarantined": False,
                        "changed": False, "unchanged": True,
                        "source_name": source_name, "kind": kind,
                        "quarantine_total": active_total,
                        "production_connected": False,
                        "sellable": 0, "charging": False}
            if action == "quarantine" and stored is None and len(
                    self._quarantines) \
                    >= OBSERVATION_QUARANTINE_MAX:
                return reject(
                    "observation_quarantine_limit_reached")
            before = list(self._quarantines)
            if action == "quarantine":
                row = {"source_name": source_name, "kind": kind,
                       "reason": reason, "quarantined_at": now,
                       "expires_at": expires_at}
                if stored is not None:
                    # Expired row replaced in place: audit list
                    # does not grow past the cap on re-quarantine.
                    self._quarantines = [
                        row if q is stored else q
                        for q in self._quarantines]
                else:
                    self._quarantines.append(row)
            else:
                self._quarantines = [
                    q for q in self._quarantines
                    if q is not existing]
            try:
                self._save_locked()
            except Exception:
                self._quarantines = before
                return reject("observation_ledger_write_failed")
            return {"ok": True,
                    "quarantined": action == "quarantine",
                    "changed": True, "unchanged": False,
                    "source_name": source_name, "kind": kind,
                    "quarantined_at": (
                        now if action == "quarantine" else None),
                    "expires_at": (
                        expires_at if action == "quarantine"
                        else None),
                    "seconds_left": (
                        expires_at - now
                        if action == "quarantine" else None),
                    "duration_days": (
                        duration_days if action == "quarantine"
                        else None),
                    "quarantine_total": sum(
                        1 for q in self._quarantines
                        if self._quarantine_state(q, now)
                        != "expired"),
                    "quarantine_is_production": False,
                    "production_connected": False,
                    "sellable": 0, "charging": False}

    def retract(self, observation_id, reason="", now=None):
        """Withdraw a wrong observation (gap 3): slot falls back to
        the previous active row or named-empty; row kept as a
        tombstone with reason, never silently deleted, and the
        same idempotency key cannot resurrect it."""
        now = int(_time.time()) if now is None else int(now)
        reason = (reason or "").strip()
        def reject(error):
            return {"ok": False, "error": error,
                    "retracted": False,
                    "production_connected": False,
                    "sellable": 0, "charging": False}
        if not reason or len(reason) > 200:
            return reject("observation_retract_reason_required")
        with self._lock:
            row = next((r for r in self._rows
                        if r["id"] == (observation_id or "").strip()),
                       None)
            if row is None:
                return reject("observation_not_found")
            if row.get("retracted_at"):
                return reject("observation_already_retracted")
            row["retracted_at"] = now
            row["retract_reason"] = reason
            try:
                self._save_locked()
            except Exception:
                row["retracted_at"] = None
                row["retract_reason"] = None
                return reject("observation_ledger_write_failed")
            return {"ok": True, "retracted": True,
                    "observation_id": row["id"],
                    "kind": row["kind"], "retracted_at": now,
                    "slot": self.status(now=now)["slots"][row["kind"]],
                    "production_connected": False,
                    "sellable": 0, "charging": False}

    def retract_bulk(self, observation_ids, reason="", now=None):
        """Bulk-retract wrong observations (gap 3), all-or-nothing.

        History/source-summary now surface a bad source's rows,
        but retracting them one by one can half-apply. Any
        unknown/already-retracted id rejects the whole batch
        named, applied_total=0; one save, write failure rolls
        every row back. Tombstones keep the shared reason.
        """
        now = int(_time.time()) if now is None else int(now)
        reason = (reason or "").strip()
        ids = [str(i).strip() for i in (observation_ids or [])
               if str(i).strip()]
        def reject(error, **extra):
            return {"ok": False, "error": error, "retracted": False,
                    "applied_total": 0,
                    "bulk_max": OBSERVATION_BULK_RETRACT_MAX,
                    "bulk_all_or_nothing": True,
                    "production_connected": False,
                    "sellable": 0, "charging": False, **extra}
        if not ids:
            return reject("observation_bulk_empty")
        if len(ids) > OBSERVATION_BULK_RETRACT_MAX:
            return reject("observation_bulk_too_many")
        if len(set(ids)) != len(ids):
            return reject("observation_bulk_duplicate_id")
        if not reason or len(reason) > 200:
            return reject("observation_retract_reason_required")
        with self._lock:
            by_id = {r["id"]: r for r in self._rows}
            invalid = [{"observation_id": i, "error": (
                "observation_not_found" if i not in by_id
                else "observation_already_retracted")}
                for i in ids
                if i not in by_id or by_id[i].get("retracted_at")]
            if invalid:
                return reject("observation_bulk_invalid_ids",
                              invalid=invalid)
            for i in ids:
                by_id[i]["retracted_at"] = now
                by_id[i]["retract_reason"] = reason
            try:
                self._save_locked()
            except Exception:
                for i in ids:
                    by_id[i]["retracted_at"] = None
                    by_id[i]["retract_reason"] = None
                return reject("observation_ledger_write_failed")
            kinds = {}
            for i in ids:
                kinds[by_id[i]["kind"]] = \
                    kinds.get(by_id[i]["kind"], 0) + 1
            return {"ok": True, "retracted": True,
                    "applied_total": len(ids),
                    "changed_total": len(ids),
                    "kind_totals": kinds,
                    "retracted_at": now,
                    "bulk_max": OBSERVATION_BULK_RETRACT_MAX,
                    "bulk_all_or_nothing": True,
                    "production_connected": False,
                    "sellable": 0, "charging": False}

    def history(self, kind=None, state=None, q=None, limit=None,
                offset=None, now=None):
        """Admin audit history (gap 3): status only shows the
        latest slot per kind, so a wrong observation could not
        be found by id to retract it. Newest first, closed
        kind/state filters, keyword over id/source/value,
        opt-in pagination. Idempotency keys and digests never
        leave the ledger; production stays unconnected."""
        now = int(_time.time()) if now is None else int(now)
        kind = (kind or "").strip() or None
        state = (state or "").strip() or None
        q = (q or "").strip() or None
        def reject(error):
            return {"ok": False, "error": error, "rows": [],
                    "filtered_total": None,
                    "production_connected": False,
                    "sellable": 0, "charging": False}
        if kind is not None and kind not in OBSERVATION_KINDS:
            return reject("invalid_observation_history_kind")
        if state is not None and state not in (
                "fresh", "stale", "retracted"):
            return reject("invalid_observation_history_state")
        if q is not None and len(q) > 100:
            return reject("invalid_observation_history_query")
        try:
            limit = None if limit in (None, "") else int(limit)
            offset = 0 if offset in (None, "") else int(offset)
        except (TypeError, ValueError):
            return reject("invalid_observation_history_pagination")
        if (limit is not None and not 1 <= limit <= 200) \
                or offset < 0:
            return reject("invalid_observation_history_pagination")
        def row_state(row):
            if row.get("retracted_at"):
                return "retracted"
            return "fresh" if now - row["observed_at"] \
                <= row["ttl_seconds"] else "stale"
        with self._lock:
            rows = list(enumerate(self._rows))
        picked = []
        for idx, row in rows:
            st = row_state(row)
            if kind is not None and row["kind"] != kind:
                continue
            if state is not None and st != state:
                continue
            if q is not None and q.lower() not in " ".join(
                    str(row[k]) for k in (
                        "id", "kind", "source_name", "source_ref",
                        "value")).lower():
                continue
            picked.append((idx, row, st))
        picked.sort(key=lambda t: (t[1]["observed_at"], t[0]),
                    reverse=True)
        total = len(picked)
        page = picked[offset:] if limit is None \
            else picked[offset:offset + limit]
        out = []
        for _idx, row, st in page:
            out.append({
                "observation_id": row["id"], "kind": row["kind"],
                "state": st, "source_name": row["source_name"],
                "source_ref": row["source_ref"],
                "value": row["value"],
                "observed_at": row["observed_at"],
                "age_seconds": max(0, now - row["observed_at"]),
                "ttl_seconds": row["ttl_seconds"],
                "retracted_at": row.get("retracted_at"),
                "retract_reason": row.get("retract_reason")})
        # Source summary (gap 3): history rows alone do not show
        # which source keeps going stale or getting retracted.
        # Group the whole filtered set (all pages) by source+kind;
        # counts close to filtered_total, no refs/keys/digests.
        _groups = {}
        for _idx, row, st in picked:
            g = _groups.setdefault(
                (row["source_name"], row["kind"]), {
                    "source_name": row["source_name"],
                    "kind": row["kind"], "total": 0,
                    "fresh_total": 0, "stale_total": 0,
                    "retracted_total": 0,
                    "latest_observed_at": None})
            g["total"] += 1
            g[st + "_total"] += 1
            if g["latest_observed_at"] is None or \
                    row["observed_at"] > g["latest_observed_at"]:
                g["latest_observed_at"] = row["observed_at"]
        _summary = sorted(
            _groups.values(),
            key=lambda g: (-g["retracted_total"], -g["stale_total"],
                           -g["latest_observed_at"],
                           g["source_name"], g["kind"]))
        with self._lock:
            _quarantines = [self._quarantine_view(q, now)
                            for q in self._quarantines]
        _q_active = [q for q in _quarantines
                     if q["state"] != "expired"]
        _q_pairs = {(q["source_name"], q["kind"])
                    for q in _q_active}
        for g in _summary:
            g["latest_age_seconds"] = max(
                0, now - g["latest_observed_at"])
            g["retracted_percent"] = round(
                100.0 * g["retracted_total"] / g["total"], 1)
            g["quarantined"] = (g["source_name"], g["kind"]) \
                in _q_pairs
        return {"ok": True, "rows": out,
                "source_summary": _summary,
                "source_summary_scope":
                    "filtered_rows_all_pages",
                "source_summary_named_empty": (
                    "named_empty_no_observation_source_summary"
                    if total == 0 else None),
                "filtered_total": total,
                "returned_total": len(out),
                "named_empty": ("named_empty_no_observation_history"
                                if total == 0 else None),
                "filters": {"kind": kind, "state": state, "q": q},
                "kinds": list(OBSERVATION_KINDS),
                "states": ["fresh", "stale", "retracted"],
                "pagination": {
                    "limit": limit, "offset": offset,
                    "has_more": offset + len(out) < total,
                    "next_offset": (offset + len(out)
                                    if offset + len(out) < total
                                    else None),
                    "prev_offset": (max(0, offset - limit)
                                    if limit and offset > 0
                                    else None)},
                "bulk_retract_max": OBSERVATION_BULK_RETRACT_MAX,
                "bulk_retract_all_or_nothing": True,
                "quarantines": _quarantines,
                "quarantine_total": len(_q_active),
                "quarantine_expired_total":
                    len(_quarantines) - len(_q_active),
                "quarantine_legacy_no_expiry_total": sum(
                    1 for q in _q_active
                    if q["state"] == "legacy_no_expiry"),
                "quarantine_expiring_within_86400_total": sum(
                    1 for q in _q_active
                    if q["expiring_within_86400"]),
                "quarantine_soonest_expires_at": (
                    min(q["expires_at"] for q in _q_active
                        if q["expires_at"])
                    if any(q["expires_at"] for q in _q_active)
                    else None),
                "quarantine_durations_days":
                    list(OBSERVATION_QUARANTINE_DURATIONS_DAYS),
                "quarantine_default_days":
                    OBSERVATION_QUARANTINE_DEFAULT_DAYS,
                "quarantine_max": OBSERVATION_QUARANTINE_MAX,
                "quarantine_named_empty": (
                    "named_empty_no_observation_quarantine"
                    if not _q_active else None),
                "quarantine_is_production": False,
                "history_scope": "local_ledger_only_not_production",
                "production_connected": False,
                "sellable": 0, "charging": False}

    def status(self, now=None):
        now = int(_time.time()) if now is None else int(now)
        slots = {}
        for kind in OBSERVATION_KINDS:
            rows = [r for r in self._rows if r["kind"] == kind
                    and not r.get("retracted_at")]
            if not rows:
                slots[kind] = {
                    "state": "named_empty_no_verified_source",
                    "value": None, "fresh": False,
                    "source_quarantined": False,
                    "ttl_seconds": None, "expires_at": None,
                    "seconds_left": None, "stale_seconds": None,
                    "expiring_within_3600": False}
                continue
            latest = max(rows, key=lambda r: r["observed_at"])
            age = max(0, now - latest["observed_at"])
            fresh = age <= latest["ttl_seconds"]
            # Freshness expiry visible (gap 3): a fresh slot used
            # to flip stale silently; only age was shown, never
            # when it expires or how long it has been stale.
            expires_at = latest["observed_at"] \
                + latest["ttl_seconds"]
            seconds_left = expires_at - now if fresh else 0
            slots[kind] = {
                "observation_id": latest["id"],
                "state": "fresh_verified" if fresh
                else "stale_labelled_with_age_never_fresh",
                "value": latest["value"],
                "source_name": latest["source_name"],
                "source_quarantined": self._quarantine_for(
                    latest["source_name"], kind, now) is not None,
                "observed_at": latest["observed_at"],
                "age_seconds": age, "fresh": fresh,
                "ttl_seconds": latest["ttl_seconds"],
                "expires_at": expires_at,
                "seconds_left": seconds_left,
                "stale_seconds": (0 if fresh
                                  else now - expires_at),
                "expiring_within_3600": bool(
                    fresh and seconds_left <= 3600)}
        _fresh_slots = [s for s in slots.values() if s["fresh"]]
        slot_health = {
            "slot_total": len(OBSERVATION_KINDS),
            "fresh_total": len(_fresh_slots),
            "stale_total": sum(
                1 for s in slots.values()
                if s["state"]
                == "stale_labelled_with_age_never_fresh"),
            "empty_total": sum(
                1 for s in slots.values()
                if s["state"]
                == "named_empty_no_verified_source"),
            "expiring_within_3600_total": sum(
                1 for s in _fresh_slots
                if s["expiring_within_3600"]),
            "soonest_fresh_expires_at": (
                min(s["expires_at"] for s in _fresh_slots)
                if _fresh_slots else None),
            "named_empty": (
                None if _fresh_slots
                else "named_empty_no_fresh_observation_slot"),
            "health_is_production": False}
        return {"kinds": list(OBSERVATION_KINDS), "slots": slots,
                "slot_health": slot_health,
                "record_total": len(self._rows),
                "max_rows": OBSERVATION_MAX_ROWS,
                "evict_stale_when_full":
                    OBSERVATION_EVICT_STALE_WHEN_FULL,
                "stale_total": sum(
                    1 for r in self._rows
                    if not r.get("retracted_at")
                    and now - r["observed_at"] > r["ttl_seconds"]),
                "retracted_total": sum(
                    1 for r in self._rows if r.get("retracted_at")),
                "active_total": sum(
                    1 for r in self._rows
                    if not r.get("retracted_at")),
                "quarantine_total": sum(
                    1 for q in self._quarantines
                    if self._quarantine_state(q, now)
                    != "expired"),
                "quarantine_expired_total": sum(
                    1 for q in self._quarantines
                    if self._quarantine_state(q, now)
                    == "expired"),
                "quarantine_legacy_no_expiry_total": sum(
                    1 for q in self._quarantines
                    if self._quarantine_state(q, now)
                    == "legacy_no_expiry"),
                "quarantine_expiring_within_86400_total": sum(
                    1 for q in self._quarantines
                    if self._quarantine_state(q, now) == "active"
                    and q["expires_at"] - now <= 86400),
                "quarantine_soonest_expires_at": (
                    min(q["expires_at"]
                        for q in self._quarantines
                        if self._quarantine_state(q, now)
                        == "active")
                    if any(self._quarantine_state(q, now)
                           == "active"
                           for q in self._quarantines)
                    else None),
                "quarantine_durations_days":
                    list(OBSERVATION_QUARANTINE_DURATIONS_DAYS),
                "quarantine_default_days":
                    OBSERVATION_QUARANTINE_DEFAULT_DAYS,
                "quarantine_is_production": False,
                "durable": self._path is not None,
                "production_connected": False,
                "blocker": "production_data_sources_not_connected",
                "sellable": 0, "charging": False}
