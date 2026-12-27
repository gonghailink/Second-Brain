#!/usr/bin/env python3
"""模型登记代码 (图纸行: 模型登记) — local prototype, not deployed.
Registry is the single source for model metadata; membership owns tier/switch,
bus only verifies. Switch default off, fail-closed. No keys stored, no hard-coded price.
sellable=0 charging=false.
"""
import sys

TIERS = {"free": 0, "entry": 1, "medium": 2, "advanced": 3}
CAPS = {"chat", "vision", "embedding", "rerank", "code", "reasoning"}

class ModelRegistry:
    def __init__(self, config=None):
        self.config = config or {}
        self.models = {}  # id -> dict
        self.sellable = 0
        self.charging = False

    def register(self, model_id, provider, capabilities, min_tier="free",
                 context_tokens=None, price_cents=None, reserved=False):
        if not model_id or not provider:
            return {"ok": False, "reason": "empty_id_or_provider"}
        if model_id in self.models:
            return {"ok": False, "reason": "duplicate"}
        caps = set(capabilities or [])
        if not caps or not caps <= CAPS:
            return {"ok": False, "reason": "bad_capabilities"}
        if min_tier not in TIERS:
            return {"ok": False, "reason": "bad_tier"}
        if context_tokens is not None and (not isinstance(context_tokens, int) or context_tokens <= 0):
            return {"ok": False, "reason": "bad_context"}
        # price from config/catalog only; never hard-code a sell price here
        self.models[model_id] = {
            "id": model_id, "provider": provider, "capabilities": sorted(caps),
            "min_tier": min_tier, "context_tokens": context_tokens,
            "price_cents": price_cents, "reserved": bool(reserved), "enabled": True,
        }
        return {"ok": True, "id": model_id}

    def disable(self, model_id):
        if model_id not in self.models:
            return {"ok": False, "reason": "unknown_model"}
        self.models[model_id]["enabled"] = False
        return {"ok": True}

    def list_models(self, capability=None, tier=None):
        out = []
        for m in self.models.values():
            if capability and capability not in m["capabilities"]:
                continue
            if tier and TIERS.get(tier, -1) < TIERS[m["min_tier"]]:
                continue
            out.append(dict(m))
        return sorted(out, key=lambda x: x["id"])

    def can_use(self, model_id, user_tier="free", switch_on=False, is_admin=False):
        """Fail-closed verdict; membership switch + tier decide, reserved always off."""
        if not switch_on:
            return {"allowed": False, "reason": "switch_off"}
        m = self.models.get(model_id)
        if m is None:
            return {"allowed": False, "reason": "unknown_model"}
        if m["reserved"]:
            return {"allowed": False, "reason": "off_reserved"}  # incl. admin
        if not m["enabled"]:
            return {"allowed": False, "reason": "disabled"}
        if user_tier not in TIERS:
            return {"allowed": False, "reason": "bad_tier"}
        if not is_admin and TIERS[user_tier] < TIERS[m["min_tier"]]:
            return {"allowed": False, "reason": "tier_insufficient"}
        return {"allowed": True, "reason": "ok", "sellable": self.sellable, "charging": self.charging}

def selftest():
    r = ModelRegistry(); n = 0; ok = 0
    def check(cond):
        nonlocal n, ok; n += 1; ok += bool(cond)
    check(r.register("m-chat", "vendor-a", ["chat", "reasoning"], "free", 128000)["ok"])
    check(r.register("m-embed", "vendor-b", ["embedding"], "entry", 8192)["ok"])
    check(not r.register("m-chat", "x", ["chat"])["ok"])                 # duplicate
    check(not r.register("", "x", ["chat"])["ok"])                        # empty
    check(not r.register("m-bad", "x", ["telepathy"])["ok"])              # bad cap
    check(not r.register("m-bad2", "x", ["chat"], "platinum")["ok"])      # bad tier
    check(r.register("m-call", "vendor-c", ["chat"], "advanced", reserved=True)["ok"])
    check([m["id"] for m in r.list_models(capability="embedding")] == ["m-embed"])
    check([m["id"] for m in r.list_models(tier="free")] == ["m-chat"])
    check(not r.can_use("m-chat", "free", switch_on=False)["allowed"])   # default off
    check(r.can_use("m-chat", "free", switch_on=True)["allowed"])
    check(not r.can_use("m-embed", "free", switch_on=True)["allowed"])   # tier gate
    check(r.can_use("m-embed", "entry", switch_on=True)["allowed"])
    check(not r.can_use("m-call", "advanced", switch_on=True, is_admin=True)["allowed"])  # reserved incl admin
    check(not r.can_use("nope", "advanced", switch_on=True)["allowed"])  # unknown fail-closed
    r.disable("m-chat")
    check(not r.can_use("m-chat", "advanced", switch_on=True)["allowed"])  # disabled
    check(r.sellable == 0 and r.charging is False)
    print(f"selftest {ok}/{n}")
    return 0 if ok == n else 1

if __name__ == "__main__":
    sys.exit(selftest() if "--selftest" in sys.argv else selftest())
