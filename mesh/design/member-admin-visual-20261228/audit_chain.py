"""Append-only hash-chained audit log for the local member-admin shell.

Optional durability: without a path records stay in memory (sample mode).
With MEMBER_ADMIN_AUDIT_PATH set, each record is appended as one JSON line,
fsynced, and chained to the previous record hash. Startup verifies the
whole chain and fails closed on any tampering or corruption. Audit records
carry event/detail/actor only -- never passwords, keys, or session tokens.
"""
import hashlib
import json
import os
import pathlib
import re
import threading
import time

GENESIS_HASH = "0" * 64
EVENT_RE = re.compile(r"^[a-z0-9_]{1,80}$")
RECORD_KEYS = {"seq", "ts", "event", "detail", "actor", "prev_hash", "hash"}
MAX_DETAIL_CHARS = 500
MAX_ACTOR_CHARS = 200


class AuditChainError(ValueError):
    pass


def _record_hash(record):
    body = {k: record[k] for k in
            ("seq", "ts", "event", "detail", "actor", "prev_hash")}
    canonical = json.dumps(body, ensure_ascii=False, sort_keys=True,
                           separators=(",", ":")).encode("utf-8")
    return hashlib.sha256(canonical).hexdigest()


def _validate_fields(event, detail, actor):
    if not isinstance(event, str) or not EVENT_RE.match(event):
        raise AuditChainError("audit_event_invalid")
    if not isinstance(detail, str) or len(detail) > MAX_DETAIL_CHARS:
        raise AuditChainError("audit_detail_invalid")
    if not isinstance(actor, str) or not actor or len(actor) > MAX_ACTOR_CHARS:
        raise AuditChainError("audit_actor_invalid")


class AuditChainStore:
    def __init__(self, path=None):
        self.path = pathlib.Path(path) if path else None
        self.records = []
        self._lock = threading.Lock()
        if self.path and self.path.exists():
            self.records = self._load()

    @property
    def durable(self):
        return self.path is not None

    def _load(self):
        try:
            lines = self.path.read_text(encoding="utf-8").splitlines()
        except OSError as exc:
            raise AuditChainError("audit_file_unreadable") from exc
        records = []
        prev_hash = GENESIS_HASH
        prev_ts = 0
        for index, line in enumerate(lines, start=1):
            if not line.strip():
                raise AuditChainError("audit_chain_corrupt_blank_line")
            try:
                record = json.loads(line)
            except ValueError as exc:
                raise AuditChainError("audit_chain_corrupt_json") from exc
            if not isinstance(record, dict) or set(record) != RECORD_KEYS:
                raise AuditChainError("audit_chain_corrupt_shape")
            _validate_fields(record["event"], record["detail"],
                             record["actor"])
            if record["seq"] != index or record["prev_hash"] != prev_hash:
                raise AuditChainError("audit_chain_broken_link")
            if not isinstance(record["ts"], int) or record["ts"] < prev_ts:
                raise AuditChainError("audit_chain_corrupt_timestamp")
            if record["hash"] != _record_hash(record):
                raise AuditChainError("audit_chain_hash_mismatch")
            records.append(record)
            prev_hash = record["hash"]
            prev_ts = record["ts"]
        return records

    def append(self, event, detail, actor):
        _validate_fields(event, detail, actor)
        with self._lock:
            record = {
                "seq": len(self.records) + 1,
                "ts": int(time.time()),
                "event": event,
                "detail": detail,
                "actor": actor,
                "prev_hash": (self.records[-1]["hash"] if self.records
                              else GENESIS_HASH),
            }
            if self.records and record["ts"] < self.records[-1]["ts"]:
                record["ts"] = self.records[-1]["ts"]
            record["hash"] = _record_hash(record)
            if self.path:
                self.path.parent.mkdir(parents=True, exist_ok=True)
                line = json.dumps(record, ensure_ascii=False,
                                  sort_keys=True) + "\n"
                fd = os.open(self.path,
                             os.O_WRONLY | os.O_CREAT | os.O_APPEND, 0o600)
                try:
                    os.write(fd, line.encode("utf-8"))
                    os.fsync(fd)
                finally:
                    os.close(fd)
                try:
                    os.chmod(self.path, 0o600)
                except OSError:
                    pass
            self.records.append(record)
            return record

    def verify_now(self):
        """Re-verify the whole chain on demand (skeleton gap 6).

        Load-time verification alone cannot catch tampering or
        corruption after startup. Recompute every link/hash in
        memory; when durable, also re-read the file and require it
        to match memory record-for-record. Never raises: returns a
        named error so the admin face can show it, not hide it.
        """
        with self._lock:
            records = [dict(r) for r in self.records]
            path = self.path
        result = {"verified": False, "error": None,
                  "checked_records": len(records),
                  "file_matches_memory": None,
                  "head_hash": (records[-1]["hash"] if records
                                else GENESIS_HASH)}
        prev_hash, prev_ts = GENESIS_HASH, 0
        try:
            for index, record in enumerate(records, start=1):
                if not isinstance(record, dict) or set(record) != RECORD_KEYS:
                    raise AuditChainError("audit_chain_corrupt_shape")
                _validate_fields(record["event"], record["detail"],
                                 record["actor"])
                if record["seq"] != index or record["prev_hash"] != prev_hash:
                    raise AuditChainError("audit_chain_broken_link")
                if not isinstance(record["ts"], int) or record["ts"] < prev_ts:
                    raise AuditChainError("audit_chain_corrupt_timestamp")
                if record["hash"] != _record_hash(record):
                    raise AuditChainError("audit_chain_hash_mismatch")
                prev_hash, prev_ts = record["hash"], record["ts"]
        except AuditChainError as exc:
            result["error"] = str(exc)
            return result
        if path is not None:
            try:
                on_disk = AuditChainStore.__new__(AuditChainStore)
                on_disk.path = path
                disk_records = on_disk._load()
            except AuditChainError as exc:
                result["error"] = str(exc)
                result["file_matches_memory"] = False
                return result
            result["file_matches_memory"] = disk_records == records
            if not result["file_matches_memory"]:
                result["error"] = "audit_chain_file_memory_mismatch"
                return result
        result["verified"] = True
        return result

    def status(self):
        return {
            "durable": self.durable,
            "records": len(self.records),
            "head_hash": (self.records[-1]["hash"] if self.records
                          else GENESIS_HASH),
            "chain_verified_on_load": True,
        }
