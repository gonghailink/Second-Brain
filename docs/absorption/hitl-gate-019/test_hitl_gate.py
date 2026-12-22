import sys, os
sys.path.insert(0, os.path.dirname(__file__))
from hitl_gate import HitlGate, classify

def run():
    n = 0
    def check(cond, name):
        nonlocal n
        assert cond, name
        n += 1
    check(classify({"kind": "read_calendar"})[0] == "allow", "read allow")
    check(classify({"kind": "payment"})[0] == "confirm", "payment confirm")
    check(classify({"kind": "credential_export"})[0] == "deny", "cred deny")
    check(classify({"kind": "frobnicate"})[0] == "confirm", "unknown fail-closed")
    check(classify({"kind": "read_x", "irreversible": True})[0] == "confirm", "irreversible overrides")
    g = HitlGate(ttl_seconds=300)
    a = {"kind": "send_message", "to": "x", "body": "hi"}
    r = g.request(a, now=1000)
    check(r["decision"] == "confirm" and r["confirm_token"], "token issued")
    check(g.confirm(a, r["confirm_token"], now=1100)["decision"] == "allow", "confirm ok")
    check(g.confirm(a, r["confirm_token"], now=1100)["decision"] == "deny", "single-use")
    r2 = g.request(a, now=1000)
    check(g.confirm({"kind": "send_message", "to": "y"}, r2["confirm_token"], now=1100)["decision"] == "deny", "action binding")
    r3 = g.request(a, now=1000)
    check(g.confirm(a, r3["confirm_token"], now=2000)["decision"] == "deny", "expiry")
    check(g.request({"kind": "read_screen"}, now=1000)["confirm_token"] is None, "allow no token")
    check(g.verify_audit(), "audit chain")
    g.audit[0]["decision"] = "tampered"
    check(not g.verify_audit(), "tamper detected")
    print(f"{n}/{n} passed")
    return n

if __name__ == "__main__":
    run()
