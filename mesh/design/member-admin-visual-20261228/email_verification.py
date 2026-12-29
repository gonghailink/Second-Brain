"""Local email-verification intake for pending registrations.

Verifying a token only moves a pending registration to
``email_verified_pending_release``.  It never creates an active account,
sends mail, charges, or deploys anything: formal activation still waits
for production auth, cockpit completion seen by the helmsman, and the
helmsman's release.  Tokens are single-use, expire after 24 hours, are
retained only as hashes in the registration store, and every public
result is generic so the face cannot be used to enumerate accounts.
"""

import hashlib
import hmac
import json
import os
import pathlib
import secrets
import tempfile
import threading
import time

import registration

TOKEN_TTL_SECONDS = 86400
_GENERIC = {
    "ok": True,
    "state": "verification_recorded_pending_release",
    "applied": False,
    "account_created": False,
    "email_sent": False,
    "enumeration_safe": True,
}


class EmailVerificationError(ValueError):
    """Named, fail-closed attempt-limiter persistence error."""


class EmailVerificationService:
    """Thread-safe, rate-limited verification over a RegistrationStore.

    Attempt limiter persistence (skeleton gap 6): the per-source
    attempt timestamps used to live only in memory, so a restart
    reset the anti-abuse limit.  With ``path`` they persist as
    sha256(source)-keyed records in a 0600 atomic JSON file and
    survive restart; without it the memory sample is named as
    such.  Corrupt/symlink files refuse startup by name; a write
    failure keeps the in-memory limit and is named, never
    silently lifting the limit.  No email/token is ever stored.
    """

    def __init__(self, store, max_attempts=10, window_seconds=3600,
                 token_ttl_seconds=TOKEN_TTL_SECONDS, path=None):
        self._store = store
        self._lock = threading.Lock()
        self._attempts = {}
        self.max_attempts = max_attempts
        self.window_seconds = window_seconds
        self.token_ttl_seconds = token_ttl_seconds
        self.path = pathlib.Path(path).expanduser() if path else None
        self.persistence_error = None
        if self.path is not None and self.path.exists():
            self._attempts = self._load()

    @property
    def durable(self):
        return self.path is not None

    @property
    def persistence_mode(self):
        return "file_0600" if self.durable else "memory_sample"

    @staticmethod
    def _source_hash(source):
        return hashlib.sha256(str(source).encode()).hexdigest()

    def _load(self):
        if self.path.is_symlink():
            raise EmailVerificationError(
                "email_verification_attempts_path_symlink_forbidden")
        try:
            payload = json.loads(self.path.read_text(encoding="utf-8"))
        except (OSError, UnicodeDecodeError, json.JSONDecodeError) as exc:
            raise EmailVerificationError(
                "email_verification_attempts_file_unreadable_or_corrupt"
            ) from exc
        if (not isinstance(payload, dict)
                or set(payload) != {"version", "records"}
                or payload["version"] != 1
                or not isinstance(payload["records"], list)
                or len(payload["records"]) > 10000):
            raise EmailVerificationError(
                "email_verification_attempts_file_schema_invalid")
        records = {}
        now = time.time()
        for record in payload["records"]:
            if (not isinstance(record, dict)
                    or set(record) != {"source_hash", "attempts"}):
                raise EmailVerificationError(
                    "email_verification_attempts_record_schema_invalid")
            source_hash = record["source_hash"]
            attempts = record["attempts"]
            if (not isinstance(source_hash, str) or len(source_hash) != 64
                    or any(c not in "0123456789abcdef"
                           for c in source_hash)
                    or source_hash in records
                    or not isinstance(attempts, list)
                    or len(attempts) > 1000
                    or any(not isinstance(x, (int, float))
                           or isinstance(x, bool) or x < 0
                           for x in attempts)):
                raise EmailVerificationError(
                    "email_verification_attempts_record_schema_invalid")
            attempts = [x for x in attempts
                        if x > now - self.window_seconds]
            if attempts:
                records[source_hash] = attempts
        return records

    def _save_locked(self):
        if self.path is None:
            return
        payload = {"version": 1, "records": [
            {"source_hash": k, "attempts": list(v)}
            for k, v in sorted(self._attempts.items()) if v]}
        text = json.dumps(payload, ensure_ascii=False, sort_keys=True,
                          indent=2) + "\n"
        try:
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
            except BaseException:
                try:
                    os.unlink(tmp_name)
                except OSError:
                    pass
                raise
            self.persistence_error = None
        except OSError:
            self.persistence_error = (
                "email_verification_attempts_write_failed_memory_held")

    def _rate_limited(self, source, now):
        key = self._source_hash(source)
        attempts = [t for t in self._attempts.get(key, [])
                    if t > now - self.window_seconds]
        if len(attempts) >= self.max_attempts:
            self._attempts[key] = attempts
            self._save_locked()
            return True
        if key not in self._attempts and len(self._attempts) >= 10000:
            return True
        attempts.append(now)
        self._attempts[key] = attempts
        self._save_locked()
        return False

    def verify(self, email, token, source="local", now=None):
        """Consume a token if it matches; public result stays generic."""
        now = time.time() if now is None else now
        source = (source or "local")[:128]
        with self._lock:
            if self._rate_limited(source, now):
                return {"ok": False,
                        "error": "email_verification_rate_limited",
                        "applied": False, "account_created": False,
                        "email_sent": False}
            display, canonical = registration.normalize_email(email)
            token = (token or "").strip()
            if display is None or not token or len(token) > 256:
                return dict(_GENERIC)
            token_hash = hashlib.sha256(token.encode()).hexdigest()
            self._store.consume_verification(
                canonical, token_hash, now, self.token_ttl_seconds)
            return dict(_GENERIC)

    def resend(self, email, source="local", now=None):
        """Rotate the token for a pending record; mail is never sent."""
        now = time.time() if now is None else now
        source = (source or "local")[:128]
        with self._lock:
            if self._rate_limited(source, now):
                return {"ok": False,
                        "error": "email_verification_rate_limited",
                        "applied": False, "account_created": False,
                        "email_sent": False}
            display, canonical = registration.normalize_email(email)
            if display is not None:
                new_hash = hashlib.sha256(
                    secrets.token_urlsafe(32).encode()).hexdigest()
                self._store.rotate_verification(canonical, new_hash, now)
            return dict(_GENERIC)

    def payload(self):
        rows = self._store.pending_public()
        pending = [r for r in rows
                   if r["state"] == "pending_email_verification"]
        verified = [r for r in rows
                    if r["state"] == "email_verified_pending_release"]
        return {
            "pending": pending,
            "pending_total": len(pending),
            "verified_pending_release": verified,
            "verified_total": len(verified),
            "token_ttl_seconds": self.token_ttl_seconds,
            "token_single_use": True,
            "enumeration_safe": True,
            "email_sent": False,
            "account_created": False,
            "attempts_durable": self.durable,
            "attempts_persistence_mode": self.persistence_mode,
            "attempts_persistence_error": self.persistence_error,
        }
