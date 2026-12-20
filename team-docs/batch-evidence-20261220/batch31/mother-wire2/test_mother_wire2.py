import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from mother_wire2 import MotherWire2, WireError

n = 0
def check(name, cond):
    global n; n += 1
    print(("PASS" if cond else "FAIL"), name); assert cond, name
def raises(f):
    try: f(); return False
    except WireError: return True

w = MotherWire2()
h = w.health()
check("10 organs wired, none missing", len(h["wired"]) == 10 and h["missing"] == [])
check("cockpit_pref real get", isinstance(w.call("cockpit_pref", "get", actor="u1"), dict))
check("switch_family real table", len(w.call("switch_family", "table", actor="u1")) >= 12)
check("consent flow real", w.call("consent_gate", "register", actor="u1") is True
      and w.call("consent_gate", "accept", actor="u1") is True
      and w.call("consent_gate", "can_use", actor="u1") is True)
check("consent not production_ready (legal unreviewed)",
      w.call("consent_gate", "production_ready", actor="u1") is False)
check("user_data_save list real", w.call("user_data_save", "list", actor="u1") == [])
check("matrix default off blocked", raises(lambda: w.call("matrix_social", "can_use", actor="u1")))
check("admin superset same handler", w.call("matrix_social", "can_use", actor="boss", role="admin") is False)
check("user cannot flip switch", raises(lambda: w.set_switch("matrix_social", True, "user")))
w.set_switch("matrix_social", True, "platform")
check("after platform on", w.call("matrix_social", "can_use", actor="u1") is False)
check("nested secret rejected", raises(lambda: w.call(
    "cockpit_pref", "get", {"a": [{"api_key": "sk-x"}]}, actor="u1")))
check("unknown organ/action rejected",
      raises(lambda: w.call("nope", "x")) and raises(lambda: w.call("kb_node", "nope")))
# compute: switch on by platform, open+topup+meter, idempotent replay no double charge
w.set_switch("compute", True, "platform")
check("compute open", w.call("compute_meter", "open", {"key_fingerprint":"fp-u2"}, actor="u2") == "u2")
check("platform meter blocked: C unquoted", raises(lambda: w.call("compute_meter","meter",{"track":"platform","tokens":1000,"usage_id":"px"},actor="u2")))
w.call("compute_meter", "top_up", {"amount": 10}, actor="u2")
r1 = w.call("compute_meter", "meter",
            {"track": "byo", "tokens": 1000, "usage_id": "x1"},
            actor="u2", idempotency_key="k1")
r2 = w.call("compute_meter", "meter",
            {"track": "byo", "tokens": 1000, "usage_id": "x1"},
            actor="u2", idempotency_key="k1")
bal = w.call("compute_meter", "summary", actor="u2")
check("idempotent replay same result, charged once",
      r1 == r2 and bal["balance_yuan"] == 10 and bal["byo_tokens"] == 1000)
# error isolation: bad vendor apply raises WireError, bus still serves
w.set_switch("vendor", True, "platform")
check("organ error isolated as WireError", raises(lambda: w.call(
    "vendor_onboard", "apply", {"name": "", "protocols": [], "contact": ""}, actor="v1")))
check("bus survives organ error", isinstance(w.call("cockpit_pref", "get", actor="u1"), dict))
check("vendor apply real", w.call("vendor_onboard", "apply",
      {"name": "V", "protocols": ["mcp"], "contact": "c@x"}, actor="v2") == "v2")
check("ban register+patrol real",
      w.call("ban_appeal", "register", {"email": "a@b.c"}, actor="u3") is True)
check("aggregate consent default off then grant",
      raises(lambda: w.call("industry_aggregate", "allowed", {"category": "cat01"}, actor="u1")))
w.set_switch("industry_aggregate", True, "platform")
check("aggregate grant+allowed",
      w.call("industry_aggregate", "grant", {"category": "cat01"}, actor="u1") is True
      and w.call("industry_aggregate", "allowed", {"category": "cat01"}, actor="u1") is True)
check("kb can_use unwired node false after switch on",
      (w.set_switch("kb_node", True, "platform"),
       w.call("kb_node", "can_use", {"node_id": "n1"}, actor="u1"))[1] is False)
check("audit hash chain verifies", w.verify_audit() and w.health()["audit_ok"])
w.audit[0]["meta"] = {"tampered": 1}
check("audit tamper detected", not w.verify_audit())
w2 = MotherWire2(rate_limit=2)
w2.call("cockpit_pref", "get", actor="spam"); w2.call("cockpit_pref", "get", actor="spam")
check("rate limit trips", raises(lambda: w2.call("cockpit_pref", "get", actor="spam")))
print(f"{n}/{n} passed")
