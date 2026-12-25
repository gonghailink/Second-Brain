"""freefall gw bus adapter (local true sample).

gw side only: registry, dispatch, status回收, stop.
freefall runs on the user's own machine; screen frames never enter the bus.
Transport is injected (contract face); production wiring is a later gate.
"""
import hashlib
import json
import re
import time

MODES = ["guide", "dry-run", "background", "drive"]
MODE_RANK = {m: i for i, m in enumerate(MODES)}

# membership switch: tier -> mode ceiling (configurable, not hard-coded prices)
DEFAULT_TIER_CEILING = {
    "free": "dry-run",
    "entry": "background",
    "medium": "drive",
    "advanced": "drive",
}

TOOLS = {
    "freefall__observe": {"upstream": "freefall_observe", "risk": "read", "min_mode": "guide"},
    "freefall__run_task": {"upstream": "freefall_run_task", "risk": "act", "min_mode": "guide"},
    "freefall__task_status": {"upstream": "freefall_task_status", "risk": "read", "min_mode": "guide"},
    "freefall__tasks": {"upstream": "freefall_tasks", "risk": "read", "min_mode": "guide"},
    "freefall__act": {"upstream": "freefall_act", "risk": "act", "min_mode": "dry-run"},
    "freefall__decide": {"upstream": "freefall_decide", "risk": "read", "min_mode": "guide"},
    "freefall__point": {"upstream": "freefall_point", "risk": "act", "min_mode": "background"},
    "freefall__stop": {"upstream": "freefall_stop", "risk": "stop", "min_mode": "guide"},
    "freefall__set_mode": {"upstream": "freefall_set_mode", "risk": "mode", "min_mode": "guide"},
}

CREDENTIAL_KEYS = {"password", "passwd", "token", "api_key", "apikey", "secret",
                   "credential", "credentials", "private_key", "authorization", "cookie"}
FRAME_KEYS = {"frame", "frame_data", "screenshot", "image", "image_data", "screen", "pixels"}
ALWAYS_ASK = ["login", "sign in", "signature", "sign ", "payment", "pay ", "purchase",
              "登录", "签名", "支付", "付款", "购买"]
IRREVERSIBLE = ["send", "delete", "remove", "close window", "close tab", "quit",
                "发送", "删除", "关闭窗口", "关闭标签", "退出应用"]


class Reject(Exception):
    def __init__(self, reason):
        super().__init__(reason)
        self.reason = reason


def _scan_keys(obj, bad):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if str(k).lower() in bad:
                return str(k)
            hit = _scan_keys(v, bad)
            if hit:
                return hit
    elif isinstance(obj, list):
        for v in obj:
            hit = _scan_keys(v, bad)
            if hit:
                return hit
    return None


def _strip_frames(obj):
    """Status回收: strip frame bytes, keep only frame_present marker."""
    if isinstance(obj, dict):
        out = {}
        for k, v in obj.items():
            if str(k).lower() in FRAME_KEYS:
                out["frame_present"] = True
                out["frame_bytes_redacted"] = len(str(v))
            else:
                out[k] = _strip_frames(v)
        return out
    if isinstance(obj, list):
        return [_strip_frames(v) for v in obj]
    return obj


def _classify_text(text):
    t = (text or "").lower()
    if any(w in t for w in ALWAYS_ASK):
        return "always_ask"
    if any(w in t for w in IRREVERSIBLE):
        return "irreversible"
    return "reversible"


class BusAdapter:
    def __init__(self, transport, tier_ceiling=None, now=None):
        self.transport = transport  # callable(device_id, upstream_tool, payload) -> dict
        self.tier_ceiling = dict(tier_ceiling or DEFAULT_TIER_CEILING)
        self.now = now or time.time
        self.devices = {}   # device_id -> {owner_id, mode_ceiling, drive_opt_in, revoked}
        self.grants = []    # {device_id, grantee, scopes:set, expires_at, revoked}
        self.active_tasks = {}  # device_id -> set(task_id)
        self.idem = {}      # key -> (payload_sha, result)
        self.audit = []     # hash-chained entries, typed text never stored raw

    # --- registry / pairing (owner side) ---
    def register_device(self, device_id, owner_id, mode_ceiling="dry-run", drive_opt_in=False):
        if mode_ceiling not in MODE_RANK:
            raise Reject("bad_mode")
        self.devices[device_id] = {"owner_id": owner_id, "mode_ceiling": mode_ceiling,
                                   "drive_opt_in": bool(drive_opt_in), "revoked": False}
        self.active_tasks.setdefault(device_id, set())
        return {"device_id": device_id, "registered": True}

    def grant(self, device_id, grantee, scopes, ttl_seconds):
        self.grants.append({"device_id": device_id, "grantee": grantee,
                            "scopes": set(scopes), "expires_at": self.now() + ttl_seconds,
                            "revoked": False})
        return {"granted": True}

    def revoke_device(self, device_id):
        if device_id in self.devices:
            self.devices[device_id]["revoked"] = True

    # --- gates ---
    def _authorize(self, caller, device_id, tool):
        dev = self.devices.get(device_id)
        if dev is None:
            raise Reject("unknown_device")
        if dev["revoked"]:
            raise Reject("device_revoked")
        if caller.get("id") == dev["owner_id"]:
            return dev
        # non-owner (team AI / other user AI): needs live owner grant with scope
        for g in self.grants:
            if (g["device_id"] == device_id and g["grantee"] == caller.get("id")
                    and not g["revoked"] and g["expires_at"] > self.now()
                    and (tool in g["scopes"] or "*" in g["scopes"])):
                return dev
        raise Reject("no_owner_grant")

    def _mode_gate(self, dev, tier, mode):
        if mode not in MODE_RANK:
            raise Reject("bad_mode")
        ceiling = self.tier_ceiling.get(tier)
        if ceiling is None:
            raise Reject("unknown_tier")
        if MODE_RANK[mode] > MODE_RANK[ceiling]:
            raise Reject("mode_above_tier_ceiling")
        if MODE_RANK[mode] > MODE_RANK[dev["mode_ceiling"]]:
            raise Reject("mode_above_device_ceiling")
        if mode == "drive" and not dev["drive_opt_in"]:
            raise Reject("drive_not_opted_in")

    def _audit(self, caller, device_id, tool, outcome, detail):
        prev = self.audit[-1]["hash"] if self.audit else "0" * 64
        entry = {"at": self.now(), "caller": caller.get("id"), "device_id": device_id,
                 "tool": tool, "outcome": outcome, "detail": detail, "prev": prev}
        entry["hash"] = hashlib.sha256(
            json.dumps(entry, sort_keys=True, ensure_ascii=False).encode()).hexdigest()
        self.audit.append(entry)
        return entry

    def verify_audit_chain(self):
        prev = "0" * 64
        for e in self.audit:
            if e["prev"] != prev:
                return False
            body = {k: v for k, v in e.items() if k != "hash"}
            if hashlib.sha256(json.dumps(body, sort_keys=True, ensure_ascii=False).encode()).hexdigest() != e["hash"]:
                return False
            prev = e["hash"]
        return True

    # --- dispatch ---
    def call(self, caller, device_id, tool, payload=None, tier="free",
             mode="guide", confirmation=None, idempotency_key=None,
             confirmations_off=False):
        payload = payload or {}
        try:
            result = self._call(caller, device_id, tool, payload, tier, mode,
                                confirmation, idempotency_key, confirmations_off)
            self._audit(caller, device_id, tool, "ok", _typed_note(payload))
            return result
        except Reject as r:
            self._audit(caller, device_id, tool, "rejected", r.reason)
            raise

    def _call(self, caller, device_id, tool, payload, tier, mode,
              confirmation, idempotency_key, confirmations_off):
        if tool not in TOOLS:
            raise Reject("unknown_tool")
        bad = _scan_keys(payload, CREDENTIAL_KEYS)
        if bad:
            raise Reject("credential_field:" + bad)
        bad = _scan_keys(payload, FRAME_KEYS)
        if bad:
            raise Reject("frame_field_not_on_bus:" + bad)

        dev = self._authorize(caller, device_id, tool)

        if tool == "freefall__stop":
            # stop always reachable: no tier/mode/confirmation gate
            res = self.transport(device_id, TOOLS[tool]["upstream"], payload)
            self.active_tasks[device_id] = set()
            return _strip_frames(res)

        self._mode_gate(dev, tier, mode)
        if MODE_RANK[mode] < MODE_RANK[TOOLS[tool]["min_mode"]]:
            raise Reject("mode_below_tool_minimum")

        if tool == "freefall__set_mode" and self.active_tasks[device_id]:
            raise Reject("set_mode_only_idle")

        # safety gate on task/command text
        text = " ".join(str(payload.get(k, "")) for k in ("text", "command", "commands"))
        cls = _classify_text(text)
        if cls == "always_ask" and not _owner_confirmation(confirmation, dev):
            raise Reject("always_ask_needs_owner_confirmation")
        if cls == "irreversible" and not confirmations_off \
                and not _owner_confirmation(confirmation, dev):
            raise Reject("irreversible_needs_owner_confirmation")

        # idempotency
        if idempotency_key:
            sha = hashlib.sha256(json.dumps(
                [device_id, tool, payload, mode], sort_keys=True, ensure_ascii=False).encode()).hexdigest()
            if idempotency_key in self.idem:
                old_sha, old_res = self.idem[idempotency_key]
                if old_sha != sha:
                    raise Reject("idempotency_conflict")
                return old_res
        else:
            sha = None

        res = self.transport(device_id, TOOLS[tool]["upstream"],
                             {**payload, "mode": mode})
        res = _strip_frames(res)
        if tool == "freefall__run_task" and isinstance(res, dict) and res.get("task_id"):
            self.active_tasks[device_id].add(res["task_id"])
        if idempotency_key:
            self.idem[idempotency_key] = (sha, res)
        return res

    def task_finished(self, device_id, task_id):
        self.active_tasks.get(device_id, set()).discard(task_id)


def _owner_confirmation(confirmation, dev):
    return bool(confirmation) and confirmation.get("confirmed_by") == dev["owner_id"] \
        and bool(confirmation.get("confirmation_id"))


def _typed_note(payload):
    text = str(payload.get("text", ""))
    if not text:
        return ""
    return "[typed %d chars: task]" % len(text)
