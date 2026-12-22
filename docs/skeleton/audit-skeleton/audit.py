"""审计栏目骨架: append-only hash-chained audit log. UI last, only calls interface.

Cross-cutting column (not one of SOCK-01..20): every column skeleton's
audit_log() lands here. Sentinel pre-review / dual-ledger evidence reads here.
Borrowed organ (agentgateway, Apache-2.0, idea only): Allow/Require/Deny
decision vocabulary logged with the acting identity != upstream key.
"""
import hashlib
import json

DECISIONS = ("allow", "require", "deny")
# Consequential actions must carry evidence, else the record is refused:
# no evidence, no claim it happened (anti fake-delivery).
EVIDENCE_REQUIRED = ("deploy", "payment", "delete", "credential", "external_send", "close_out")
READ_ALL_ROLES = ("admin", "team", "sentinel")
GENESIS = "0" * 64


class AuditError(Exception):
    pass


def _entry_hash(entry):
    payload = {k: entry[k] for k in sorted(entry) if k != "hash"}
    return hashlib.sha256(json.dumps(payload, ensure_ascii=False, sort_keys=True).encode()).hexdigest()


class AuditLog:
    def __init__(self):
        self._entries = []

    def record(self, actor, action, target, decision="allow", evidence_ref=None, detail="", ts=None):
        if not actor or not action or not target:
            raise AuditError("ACTOR_ACTION_TARGET_REQUIRED")
        if decision not in DECISIONS:
            raise AuditError("BAD_DECISION")
        if action in EVIDENCE_REQUIRED and not evidence_ref:
            raise AuditError("EVIDENCE_REQUIRED")
        prev = self._entries[-1]["hash"] if self._entries else GENESIS
        entry = {
            "seq": len(self._entries) + 1,
            "ts": ts,
            "actor": actor,
            "action": action,
            "target": target,
            "decision": decision,
            "evidence_ref": evidence_ref,
            "detail": detail,
            "prev_hash": prev,
        }
        entry["hash"] = _entry_hash(entry)
        self._entries.append(entry)
        return dict(entry)

    def verify_chain(self):
        prev = GENESIS
        for i, e in enumerate(self._entries, 1):
            if e["seq"] != i or e["prev_hash"] != prev or e["hash"] != _entry_hash(e):
                return {"ok": False, "broken_at_seq": e.get("seq", i)}
            prev = e["hash"]
        return {"ok": True, "entries": len(self._entries), "head": prev}

    def query(self, actor_role, actor=None, action=None, decision=None):
        # Permission: admin/team/sentinel read all; member reads own only;
        # public and third-party AI never read the audit trail.
        if actor_role in READ_ALL_ROLES:
            rows = self._entries
        elif actor_role == "member" and actor:
            rows = [e for e in self._entries if e["actor"] == actor]
        else:
            raise AuditError("PERMISSION_DENIED")
        if action:
            rows = [e for e in rows if e["action"] == action]
        if decision:
            rows = [e for e in rows if e["decision"] == decision]
        return [dict(e) for e in rows]

    def export(self, actor_role):
        if actor_role not in READ_ALL_ROLES:
            raise AuditError("PERMISSION_DENIED")
        return json.dumps(self._entries, ensure_ascii=False, sort_keys=True)

    # Append-only: no update/delete path exists. Retention deletion is a
    # reserved-domain act (helmsman approval), never a skeleton function.
    def delete(self, *a, **k):
        raise AuditError("APPEND_ONLY_DELETE_RESERVED")

    def update(self, *a, **k):
        raise AuditError("APPEND_ONLY")

    def audit_log(self):
        return self.verify_chain()
