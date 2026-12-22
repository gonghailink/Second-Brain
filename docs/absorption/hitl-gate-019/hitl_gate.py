"""HITL gate organ (absorption F-20261208-019): human-in-the-loop for device/agent actions.
Deterministic, offline. Classify action -> allow / confirm / deny.
Confirm tokens: single-use, expiring, bound to action hash. Audit: hash-chained log.
Never executes the action itself; caller must honour decision.
"""
import hashlib, json, secrets, time

DENY_WORDS = ("credential_export", "password_read", "token_exfiltrate", "disable_safety")
CONFIRM_WORDS = ("payment", "purchase", "delete", "send_message", "post_public",
                 "transfer", "irreversible", "install", "grant_permission", "deploy")
ALLOW_WORDS = ("read", "search", "screenshot", "list", "open_app", "scroll")

def action_hash(action):
    return hashlib.sha256(json.dumps(action, sort_keys=True, ensure_ascii=False).encode()).hexdigest()

def classify(action):
    kind = str(action.get("kind", "")).lower()
    if any(w in kind for w in DENY_WORDS):
        return "deny", "credential/safety class never delegated"
    if action.get("irreversible") or any(w in kind for w in CONFIRM_WORDS):
        return "confirm", "irreversible or external-effect class needs human"
    if any(w in kind for w in ALLOW_WORDS):
        return "allow", "read-only class"
    return "confirm", "unknown class defaults to human (fail-closed)"

class HitlGate:
    def __init__(self, ttl_seconds=300):
        self.ttl = ttl_seconds
        self.pending = {}   # token -> (action_hash, expiry)
        self.audit = []     # hash-chained entries
        self._prev = "0" * 64

    def _log(self, event, ah, decision):
        entry = {"event": event, "action_hash": ah, "decision": decision, "prev": self._prev}
        entry["hash"] = hashlib.sha256(json.dumps(entry, sort_keys=True).encode()).hexdigest()
        self._prev = entry["hash"]
        self.audit.append(entry)
        return entry

    def request(self, action, now=None):
        now = time.time() if now is None else now
        ah = action_hash(action)
        decision, reason = classify(action)
        token = None
        if decision == "confirm":
            token = secrets.token_hex(16)
            self.pending[token] = (ah, now + self.ttl)
        self._log("request", ah, decision)
        return {"decision": decision, "reason": reason, "action_hash": ah, "confirm_token": token}

    def confirm(self, action, token, now=None):
        now = time.time() if now is None else now
        ah = action_hash(action)
        rec = self.pending.pop(token, None)  # single-use even on failure
        if rec is None:
            self._log("confirm_reject", ah, "unknown_or_used_token")
            return {"decision": "deny", "reason": "unknown or already-used token"}
        if rec[0] != ah:
            self._log("confirm_reject", ah, "action_mismatch")
            return {"decision": "deny", "reason": "token bound to different action"}
        if now > rec[1]:
            self._log("confirm_reject", ah, "expired")
            return {"decision": "deny", "reason": "confirm token expired"}
        self._log("confirm_ok", ah, "allow")
        return {"decision": "allow", "reason": "human confirmed", "action_hash": ah}

    def verify_audit(self):
        prev = "0" * 64
        for e in self.audit:
            if e["prev"] != prev:
                return False
            body = {k: e[k] for k in ("event", "action_hash", "decision", "prev")}
            if hashlib.sha256(json.dumps(body, sort_keys=True).encode()).hexdigest() != e["hash"]:
                return False
            prev = e["hash"]
        return True
