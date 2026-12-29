"""Local password-reset request intake (enumeration-safe, fail-closed).

A request only registers a pending reset for a known canonical email.
Known and unknown well-formed emails receive the identical public result,
so the endpoint cannot be used to enumerate accounts.  No mail is sent,
no password is changed, and the reset token is retained only as a hash
that is never returned by any public payload helper.

Skeleton gap 6 (local sample data): pending resets used to live only
in memory, so a restart silently lost every pending reset while
registration/dialogue/observation already persisted.  With a path
configured the hash-only records now persist atomically at 0600 and
reload on restart; without a path the store stays a labelled memory
sample.  Persistence failure rolls back and returns the identical
named error for known and unknown emails, so the write path cannot
become an enumeration side channel.
"""

import hashlib
import json
import os
import pathlib
import secrets
import tempfile
import threading
import time

import registration


GENERIC_STATE = "pending_email_delivery"
BLOCKERS = ["email_delivery_not_connected",
            "production_auth_not_switched",
            "cockpit_not_deployed"]
_RECORD_KEYS = {"email", "canonical_email", "state", "created_at",
                "expires_at", "token_hash"}


class PasswordResetStoreError(ValueError):
    """Named, fail-closed password-reset persistence error."""


def _is_hex(value, length):
    return (isinstance(value, str) and len(value) == length
            and all(c in "0123456789abcdef" for c in value))


class PasswordResetStore:
    """Thread-safe pending-reset intake with bounded attempts."""

    def __init__(self, existing_emails=(), max_attempts=10,
                 window_seconds=3600, token_ttl_seconds=1800,
                 path=None):
        self._lock = threading.Lock()
        self._pending = {}
        self._attempts = {}
        self.persistence_error = None
        self.max_attempts = max_attempts
        self.window_seconds = window_seconds
        self.token_ttl_seconds = token_ttl_seconds
        self.path = pathlib.Path(path).expanduser() if path else None
        self._existing = set()
        for email in existing_emails:
            display, canonical = registration.normalize_email(email)
            if display:
                self._existing.add(canonical)
        if self.path is not None and self.path.exists():
            self._pending, self._attempts = self._load()

    @property
    def durable(self):
        return self.path is not None

    @property
    def persistence_mode(self):
        return "local_json_hash_only" if self.durable else "memory_sample"

    def _load(self):
        if self.path.is_symlink():
            raise PasswordResetStoreError(
                "password_reset_path_symlink_forbidden")
        try:
            payload = json.loads(self.path.read_text(encoding="utf-8"))
        except (OSError, UnicodeDecodeError, json.JSONDecodeError) as exc:
            raise PasswordResetStoreError(
                "password_reset_file_unreadable_or_corrupt") from exc
        if (not isinstance(payload, dict)
                or set(payload) not in ({"version", "records"},
                                        {"version", "records", "attempts"})
                or payload["version"] != 1
                or not isinstance(payload["records"], list)
                or not isinstance(payload.get("attempts", []), list)
                or len(payload.get("attempts", [])) > 10000
                or len(payload["records"]) > 100000):
            raise PasswordResetStoreError(
                "password_reset_file_schema_invalid")
        records = {}
        now = int(time.time())
        for record in payload["records"]:
            if not isinstance(record, dict) \
                    or set(record) != _RECORD_KEYS:
                raise PasswordResetStoreError(
                    "password_reset_record_schema_invalid")
            display, canonical = registration.normalize_email(
                record["email"])
            created = record["created_at"]
            expires = record["expires_at"]
            if (display is None or display != record["email"]
                    or canonical != record["canonical_email"]
                    or canonical in records
                    or canonical not in self._existing
                    or record["state"] != GENERIC_STATE
                    or not isinstance(created, int)
                    or isinstance(created, bool) or created < 0
                    or not isinstance(expires, int)
                    or isinstance(expires, bool)
                    or expires <= created
                    or expires - created > 86400
                    or not _is_hex(record["token_hash"], 64)):
                raise PasswordResetStoreError(
                    "password_reset_record_schema_invalid")
            if expires > now:
                records[canonical] = dict(record)

        attempts = {}
        _now = time.time()
        for entry in payload.get("attempts", []):
            if (not isinstance(entry, dict)
                    or set(entry) != {"source_hash", "attempts"}
                    or not _is_hex(entry["source_hash"], 64)
                    or entry["source_hash"] in attempts
                    or not isinstance(entry["attempts"], list)
                    or len(entry["attempts"]) > 1000
                    or any(not isinstance(x, (int, float))
                           or isinstance(x, bool) or x < 0
                           for x in entry["attempts"])):
                raise PasswordResetStoreError(
                    "password_reset_attempts_record_schema_invalid")
            kept = [x for x in entry["attempts"]
                    if x > _now - self.window_seconds]
            if kept:
                attempts[entry["source_hash"]] = kept
        return records, attempts

    def _save_locked(self):
        """Atomically persist hash-only records; caller holds the lock."""
        if self.path is None:
            return
        payload = {"version": 1, "records": [
            dict(r) for r in sorted(
                self._pending.values(), key=lambda x: x["created_at"])],
            "attempts": [{"source_hash": k, "attempts": list(v)}
                         for k, v in sorted(self._attempts.items())
                         if v]}
        text = json.dumps(payload, ensure_ascii=False, sort_keys=True,
                          indent=2) + "\n"
        self.path.parent.mkdir(parents=True, exist_ok=True)
        fd, tmp_name = tempfile.mkstemp(
            prefix=self.path.name + ".", suffix=".tmp",
            dir=str(self.path.parent))
        try:
            os.fchmod(fd, 0o600)
            with os.fdopen(fd, "w", encoding="utf-8") as handle:
                handle.write(text)
                handle.flush()
                os.fsync(handle.fileno())
            os.replace(tmp_name, self.path)
            os.chmod(self.path, 0o600)
            self.persistence_error = None
        except BaseException:
            try:
                os.unlink(tmp_name)
            except OSError:
                pass
            raise

    def _rate_limited(self, source, now):
        # Skeleton gap 6: attempt timestamps persist (sha256(source)
        # keyed, same 0600 file) so a restart cannot reset the
        # anti-abuse limit; a write failure keeps the in-memory
        # limit and is named, never silently lifting it.  No
        # source/email/password/token is stored in attempts.
        key = hashlib.sha256(str(source).encode()).hexdigest()
        attempts = [t for t in self._attempts.get(key, [])
                    if t > now - self.window_seconds]
        if len(attempts) >= self.max_attempts:
            self._attempts[key] = attempts
            self._save_attempts_locked()
            return True
        if key not in self._attempts and len(self._attempts) >= 10000:
            return True
        attempts.append(now)
        self._attempts[key] = attempts
        self._save_attempts_locked()
        return False

    def _save_attempts_locked(self):
        if self.path is None:
            return
        try:
            self._save_locked()
            self.persistence_error = None
        except OSError:
            self.persistence_error = (
                "password_reset_attempts_write_failed_memory_held")

    def _prune_expired(self, now):
        expired = [k for k, r in self._pending.items()
                   if r["expires_at"] <= now]
        for key in expired:
            del self._pending[key]

    def request(self, email, source="local", now=None):
        now = time.time() if now is None else now
        source = (source or "local")[:128]
        with self._lock:
            if self._rate_limited(source, now):
                return {"ok": False, "error": "password_reset_rate_limited",
                        "applied": False, "email_sent": False,
                        "password_changed": False}
            display, canonical_or_error = registration.normalize_email(email)
            if display is None:
                return {"ok": False, "error": canonical_or_error,
                        "applied": False, "email_sent": False,
                        "password_changed": False}
            canonical = canonical_or_error
            before = {k: dict(v) for k, v in self._pending.items()}
            self._prune_expired(now)
            if canonical in self._existing:
                token = secrets.token_urlsafe(32)
                # A fresh request replaces any earlier pending reset, so
                # only the newest token hash can ever be honoured.
                self._pending[canonical] = {
                    "email": display,
                    "canonical_email": canonical,
                    "state": GENERIC_STATE,
                    "created_at": int(now),
                    "expires_at": int(now) + self.token_ttl_seconds,
                    "token_hash": hashlib.sha256(
                        token.encode()).hexdigest(),
                }
            try:
                # Save even for unknown emails: a write failure must
                # return the identical result either way, never leak
                # whether the account exists.
                self._save_locked()
            except OSError:
                self._pending = before
                return {"ok": False,
                        "error": "password_reset_persistence_failed",
                        "applied": False, "email_sent": False,
                        "password_changed": False,
                        "enumeration_safe": True,
                        "blockers": list(BLOCKERS)}
            # Identical public result whether or not the account exists.
            return {"ok": True, "applied": False,
                    "state": GENERIC_STATE,
                    "email_sent": False, "password_changed": False,
                    "enumeration_safe": True,
                    "blockers": list(BLOCKERS)}

    def purge_email(self, email):
        """Privacy local-delete: drop this email's pending reset.

        Removes the token hash with the record, persists 0600; a
        write failure rolls the record back and is named.  Other
        emails are untouched.
        """
        display, canonical = registration.normalize_email(email)
        if display is None:
            return {"ok": False, "error": "invalid_email", "removed": 0}
        with self._lock:
            record = self._pending.pop(canonical, None)
            if record is None:
                return {"ok": True, "removed": 0}
            try:
                self._save_locked()
            except OSError:
                self._pending[canonical] = record
                self.persistence_error = (
                    "password_reset_purge_write_failed_record_held")
                return {"ok": False, "removed": 0,
                        "error": "password_reset_purge_write_failed"}
            return {"ok": True, "removed": 1}

    def cancel_pending(self, email, now=None):
        """Admin cleanup: cancel one pending reset, killing its token.

        Skeleton gap 6 asymmetry: a pending registration could be
        admin-rejected, but a pending reset (e.g. attacker-triggered)
        could only sit until TTL with its token hash live.  Admin-only
        callers may learn not-found; the public request path stays
        enumeration-safe and unchanged.  The token hash goes with the
        record, persistence is 0600 and a write failure rolls back.
        No mail is sent and no password is changed.
        """
        display, canonical = registration.normalize_email(email)
        if display is None:
            return {"ok": False, "error": "invalid_email", "removed": 0}
        now = time.time() if now is None else now
        with self._lock:
            self._prune_expired(now)
            record = self._pending.pop(canonical, None)
            if record is None:
                return {"ok": False, "removed": 0,
                        "error": "password_reset_not_found"}
            try:
                self._save_locked()
            except OSError:
                self._pending[canonical] = record
                self.persistence_error = (
                    "password_reset_cancel_write_failed_record_held")
                return {"ok": False, "removed": 0,
                        "error": "password_reset_cancel_write_failed"}
            return {"ok": True, "removed": 1,
                    "state": "cancelled_pending_password_reset",
                    "token_invalidated": True,
                    "email_sent": False, "password_changed": False}

    def pending_public(self, now=None):
        now = time.time() if now is None else now
        with self._lock:
            self._prune_expired(now)
            return [{
                "email": r["email"],
                "canonical_email": r["canonical_email"],
                "state": r["state"],
                "created_at": r["created_at"],
                "expires_at": r["expires_at"],
                "email_sent": False,
                "password_changed": False,
            } for r in sorted(self._pending.values(),
                              key=lambda x: x["created_at"])]

    def status(self, now=None):
        pending = self.pending_public(now=now)
        return {"durable": self.durable,
                "persistence_mode": self.persistence_mode,
                "attempts_durable": self.durable,
                "attempts_persistence_error": self.persistence_error,
                "pending_total": len(pending),
                "email_sent": False, "password_changed": False,
                "enumeration_safe": True,
                "blockers": list(BLOCKERS),
                "sellable": 0, "charging": False, "deployed": False}
