"""Local membership registration intake.

One email, one account: plus-tag aliases normalize for every domain and
Gmail/googlemail dot aliases normalize to gmail.com.  A submission only
creates a pending email-verification record (memory by default, or an
opt-in local hash-only JSON file); it never creates an
active account, sends mail, charges, or deploys anything.  Passwords and
verification tokens are retained only as salted/unsalted hashes respectively
and are never returned by the public payload helpers.
"""

import copy
import hashlib
import hmac
import json
import os
import pathlib
import re
import secrets
import tempfile
import threading
import time

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
_COMMON_PASSWORDS = {
    "password1234", "123456789012", "qwerty123456", "letmein12345",
}
_RECORD_KEYS = {
    "email", "canonical_email", "role", "tier", "state", "created_at",
    "password_salt", "password_hash", "verification_token_hash",
}
_STATES = {"pending_email_verification", "email_verified_pending_release"}
# Skeleton gap 6: an unverified pending record must not squat the
# email (one-email-one-account) or retain its password hash forever.
# Seven days after creation (resend rotates created_at) it expires
# and is deleted; verified-pending-release records are kept.
PENDING_TTL_SECONDS = 7 * 86400
# Verified-pending-release rows are kept past the TTL, so without an
# explicit admin disposition they would squat the email forever.
# Rejecting one needs a named reason from this closed set; it is
# never a silent drop and never creates an account or sends mail.
VERIFIED_REJECT_REASONS = {
    "duplicate_account", "mistaken_registration",
    "abuse_suspected", "no_longer_needed",
}


class RegistrationStoreError(ValueError):
    """Named, fail-closed registration persistence error."""


def _is_hex(value, length):
    return (isinstance(value, str) and len(value) == length
            and all(c in "0123456789abcdef" for c in value))


def normalize_email(email):
    """Return (display_email, canonical_email) or (None, error_code)."""
    display = (email or "").strip().lower()
    if len(display) > 254 or not _EMAIL_RE.match(display):
        return None, "invalid_email"
    local, domain = display.rsplit("@", 1)
    if (not local or len(local) > 64 or local.startswith(".")
            or local.endswith(".") or ".." in local
            or domain.startswith("-") or domain.endswith("-")
            or ".." in domain):
        return None, "invalid_email"
    try:
        domain = domain.encode("idna").decode("ascii")
    except UnicodeError:
        return None, "invalid_email"
    canonical_local = local.split("+", 1)[0]
    if not canonical_local:
        return None, "invalid_email"
    if domain in ("gmail.com", "googlemail.com"):
        canonical_local = canonical_local.replace(".", "")
        domain = "gmail.com"
        if not canonical_local:
            return None, "invalid_email"
    return display, f"{canonical_local}@{domain}"


class RegistrationStore:
    """Thread-safe pending-registration intake with bounded attempts."""

    def __init__(self, existing_emails=(), max_attempts=10,
                 window_seconds=3600, path=None,
                 pending_ttl_seconds=PENDING_TTL_SECONDS):
        self._lock = threading.Lock()
        self._pending = {}
        self._attempts = {}
        self.persistence_error = None
        self.max_attempts = max_attempts
        self.window_seconds = window_seconds
        self.pending_ttl_seconds = pending_ttl_seconds
        self.expired_total = 0
        self.path = pathlib.Path(path).expanduser() if path else None
        self._existing = set()
        for email in existing_emails:
            _display, canonical = normalize_email(email)
            if _display:
                self._existing.add(canonical)
        if self.path is not None and self.path.exists():
            self._pending, self._attempts = self._load()
            with self._lock:
                self._prune_expired_locked(time.time())

    @property
    def durable(self):
        return self.path is not None

    @property
    def persistence_mode(self):
        return "local_json_hash_only" if self.durable else "memory_sample"

    def _prune_expired_locked(self, now):
        """Delete unverified records past TTL; caller holds the lock.

        Frees the email and drops the password/token hashes.  A
        write failure rolls the records back and is named, never
        silently dropping or silently keeping them.  Returns True
        when the sweep is durably applied (or nothing expired).
        """
        expired = [k for k, r in self._pending.items()
                   if r["state"] == "pending_email_verification"
                   and r["created_at"] + self.pending_ttl_seconds <= now]
        if not expired:
            return True
        removed = {k: self._pending.pop(k) for k in expired}
        try:
            self._save_locked()
        except OSError:
            self._pending.update(removed)
            self.persistence_error = (
                "registration_expiry_write_failed_records_held")
            return False
        self.expired_total += len(expired)
        return True

    def status(self):
        with self._lock:
            self._prune_expired_locked(time.time())
            return {"pending_total": len(self._pending),
                    "pending_ttl_seconds": self.pending_ttl_seconds,
                    "expired_total": self.expired_total,
                    "durable": self.durable,
                    "persistence_mode": self.persistence_mode,
                    "persistence_error": self.persistence_error,
                    "account_created": False, "email_sent": False,
                    "sellable": 0}

    def _load(self):
        if self.path.is_symlink():
            raise RegistrationStoreError(
                "registration_path_symlink_forbidden")
        try:
            payload = json.loads(self.path.read_text(encoding="utf-8"))
        except (OSError, UnicodeDecodeError, json.JSONDecodeError) as exc:
            raise RegistrationStoreError(
                "registration_file_unreadable_or_corrupt") from exc
        if (not isinstance(payload, dict)
                or set(payload) not in ({"version", "records"},
                                        {"version", "records", "attempts"})
                or payload["version"] != 1
                or not isinstance(payload["records"], list)
                or not isinstance(payload.get("attempts", []), list)
                or len(payload.get("attempts", [])) > 10000
                or len(payload["records"]) > 100000):
            raise RegistrationStoreError("registration_file_schema_invalid")
        records = {}
        for record in payload["records"]:
            if not isinstance(record, dict):
                raise RegistrationStoreError(
                    "registration_record_schema_invalid")
            keys = set(record)
            if keys not in (_RECORD_KEYS, _RECORD_KEYS | {"verified_at"}):
                raise RegistrationStoreError(
                    "registration_record_schema_invalid")
            display, canonical = normalize_email(record["email"])
            created = record["created_at"]
            verified = record.get("verified_at")
            if (display is None or display != record["email"]
                    or canonical != record["canonical_email"]
                    or canonical in records or canonical in self._existing
                    or record["role"] != "user" or record["tier"] != "free"
                    or record["state"] not in _STATES
                    or not isinstance(created, int)
                    or isinstance(created, bool) or created < 0
                    or not _is_hex(record["password_salt"], 32)
                    or not _is_hex(record["password_hash"], 64)):
                raise RegistrationStoreError(
                    "registration_record_schema_invalid")
            token_hash = record["verification_token_hash"]
            if record["state"] == "pending_email_verification":
                if not _is_hex(token_hash, 64) or verified is not None:
                    raise RegistrationStoreError(
                        "registration_record_schema_invalid")
            elif (token_hash != "" or not isinstance(verified, int)
                    or isinstance(verified, bool) or verified < created):
                raise RegistrationStoreError(
                    "registration_record_schema_invalid")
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
                raise RegistrationStoreError(
                    "registration_attempts_record_schema_invalid")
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
                "registration_attempts_write_failed_memory_held")

    def submit(self, email, password, confirm, source="local", now=None,
               _verification_token=None):
        now = time.time() if now is None else now
        source = (source or "local")[:128]
        password = password or ""
        with self._lock:
            if not self._prune_expired_locked(now):
                return {"ok": False,
                        "error": "registration_persistence_failed",
                        "applied": False, "account_created": False}
            if self._rate_limited(source, now):
                return {"ok": False, "error": "registration_rate_limited",
                        "applied": False, "account_created": False}
            display, canonical_or_error = normalize_email(email)
            if display is None:
                return {"ok": False, "error": canonical_or_error,
                        "applied": False, "account_created": False}
            canonical = canonical_or_error
            if password != (confirm or ""):
                return {"ok": False, "error": "password_confirm_mismatch",
                        "applied": False, "account_created": False}
            local = display.rsplit("@", 1)[0].split("+", 1)[0]
            if (len(password) < 12 or len(password) > 256
                    or password.lower() in _COMMON_PASSWORDS
                    or password.lower() == local.lower()):
                return {"ok": False, "error": "weak_password",
                        "applied": False, "account_created": False}
            if canonical in self._existing or canonical in self._pending:
                return {"ok": False, "error": "email_already_registered",
                        "applied": False, "account_created": False}
            salt = secrets.token_bytes(16)
            password_hash = hashlib.pbkdf2_hmac(
                "sha256", password.encode(), salt, 210000)
            # Test-only injection; HTTP handlers never pass a token.
            token = _verification_token or secrets.token_urlsafe(32)
            record = {
                "email": display,
                "canonical_email": canonical,
                "role": "user",
                "tier": "free",
                "state": "pending_email_verification",
                "created_at": int(now),
                "password_salt": salt.hex(),
                "password_hash": password_hash.hex(),
                "verification_token_hash": hashlib.sha256(
                    token.encode()).hexdigest(),
            }
            self._pending[canonical] = record
            try:
                self._save_locked()
            except OSError:
                del self._pending[canonical]
                return {"ok": False,
                        "error": "registration_persistence_failed",
                        "applied": False, "account_created": False}
            return {
                "ok": True,
                "applied": False,
                "account_created": False,
                "email": display,
                "canonical_email": canonical,
                "role": "user",
                "tier": "free",
                "state": record["state"],
                "durable": self.durable,
                "persistence_mode": self.persistence_mode,
                "email_sent": False,
                "blockers": ["email_verification_not_sent",
                             "production_auth_not_switched",
                             "cockpit_not_deployed"],
            }

    def purge_email(self, email):
        """Privacy local-delete: drop this email's pending record.

        Removes the password/token hashes with the record, frees the
        email, persists 0600; a write failure rolls the record back
        and is named.  Other emails are untouched.  Source-keyed
        attempt counters are not personal records and stay.
        """
        display, canonical = normalize_email(email)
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
                    "registration_purge_write_failed_record_held")
                return {"ok": False, "removed": 0,
                        "error": "registration_purge_write_failed"}
            return {"ok": True, "removed": 1}

    def reject_pending(self, email):
        """Admin cleanup: reject one unverified pending registration.

        Only pending_email_verification rows are rejectable; a
        verified row awaiting release is named-refused, never
        silently dropped.  Hashes go with the record, the email is
        freed, persistence is 0600 and a write failure rolls back.
        No account is created and no mail is sent.
        """
        display, canonical = normalize_email(email)
        if display is None:
            return {"ok": False, "error": "invalid_email", "removed": 0}
        with self._lock:
            record = self._pending.get(canonical)
            if record is None:
                return {"ok": False, "removed": 0,
                        "error": "registration_not_found"}
            if record["state"] != "pending_email_verification":
                return {"ok": False, "removed": 0,
                        "error": "registration_not_rejectable_state",
                        "state": record["state"]}
            del self._pending[canonical]
            try:
                self._save_locked()
            except OSError:
                self._pending[canonical] = record
                self.persistence_error = (
                    "registration_reject_write_failed_record_held")
                return {"ok": False, "removed": 0,
                        "error": "registration_reject_write_failed"}
            return {"ok": True, "removed": 1,
                    "state": "rejected_pending_registration",
                    "account_created": False, "email_sent": False}

    def reject_verified_pending(self, email, reason):
        """Admin disposition: reject one verified-pending-release row.

        Only email_verified_pending_release rows, only with a reason
        from VERIFIED_REJECT_REASONS.  An unverified row is named-
        refused here (use reject_pending), an unknown email is
        named, hashes go with the record, the email is freed,
        persistence is 0600 and a write failure rolls back.
        """
        if reason not in VERIFIED_REJECT_REASONS:
            return {"ok": False, "removed": 0,
                    "error": "unknown_verified_reject_reason"}
        display, canonical = normalize_email(email)
        if display is None:
            return {"ok": False, "error": "invalid_email", "removed": 0}
        with self._lock:
            record = self._pending.get(canonical)
            if record is None:
                return {"ok": False, "removed": 0,
                        "error": "registration_not_found"}
            if record["state"] != "email_verified_pending_release":
                return {"ok": False, "removed": 0,
                        "error": "registration_not_verified_state",
                        "state": record["state"]}
            del self._pending[canonical]
            try:
                self._save_locked()
            except OSError:
                self._pending[canonical] = record
                self.persistence_error = (
                    "registration_verified_reject_write_failed_held")
                return {"ok": False, "removed": 0,
                        "error": "registration_verified_reject_write_failed"}
            return {"ok": True, "removed": 1, "reason": reason,
                    "state": "rejected_verified_pending_registration",
                    "account_created": False, "email_sent": False}

    def pending_public(self, now=None):
        with self._lock:
            self._prune_expired_locked(
                time.time() if now is None else now)
            return [{
                "email": r["email"],
                "canonical_email": r["canonical_email"],
                "role": r["role"],
                "tier": r["tier"],
                "state": r["state"],
                "created_at": r["created_at"],
                "account_created": False,
                "email_sent": False,
            } for r in sorted(self._pending.values(),
                              key=lambda x: x["created_at"])]

    def verify_password_for_test(self, email, password):
        """Internal check proving only a salted hash was retained."""
        _display, canonical = normalize_email(email)
        if _display is None:
            return False
        with self._lock:
            record = self._pending.get(canonical)
            if not record:
                return False
            candidate = hashlib.pbkdf2_hmac(
                "sha256", (password or "").encode(),
                bytes.fromhex(record["password_salt"]), 210000)
            return hmac.compare_digest(
                candidate.hex(), record["password_hash"])


    def consume_verification(self, canonical, token_hash, now, ttl_seconds):
        """Single-use token consumption; returns True only on a match.

        A match moves the record to email_verified_pending_release and
        clears the token hash.  Expired, unknown, already-verified, or
        mismatched tokens change nothing.  No account is created here.
        """
        with self._lock:
            self._prune_expired_locked(now)
            record = self._pending.get(canonical)
            if not record or record["state"] != "pending_email_verification":
                return False
            if now > record["created_at"] + ttl_seconds:
                return False
            if not hmac.compare_digest(
                    record["verification_token_hash"], token_hash or ""):
                return False
            before = copy.deepcopy(record)
            record["state"] = "email_verified_pending_release"
            record["verified_at"] = int(now)
            record["verification_token_hash"] = ""
            try:
                self._save_locked()
            except OSError:
                self._pending[canonical] = before
                return False
            return True

    def rotate_verification(self, canonical, new_token_hash, now):
        """Replace the token hash for a still-pending record (resend).

        An expired record is pruned first, so a late resend cannot
        resurrect a squatted email past the pending TTL.
        """
        with self._lock:
            self._prune_expired_locked(now)
            record = self._pending.get(canonical)
            if not record or record["state"] != "pending_email_verification":
                return False
            before = copy.deepcopy(record)
            record["verification_token_hash"] = new_token_hash
            record["created_at"] = int(now)
            try:
                self._save_locked()
            except OSError:
                self._pending[canonical] = before
                return False
            return True
