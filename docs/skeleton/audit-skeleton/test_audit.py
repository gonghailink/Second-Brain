import json
from audit import AuditLog, AuditError

passed = failed = 0


def check(name, cond):
    global passed, failed
    if cond:
        passed += 1
    else:
        failed += 1
        print("FAIL", name)


def raises(fn, code):
    try:
        fn()
        return False
    except AuditError as e:
        return str(e) == code


log = AuditLog()
e1 = log.record("commander", "dispatch", "S1", ts="2026-12-22T15:04:00+08:00")
e2 = log.record("liudi", "deliver", "S1", evidence_ref="commit:abc", ts="2026-12-22T15:05:00+08:00")
check("seq increments", (e1["seq"], e2["seq"]) == (1, 2))
check("hash chain links", e2["prev_hash"] == e1["hash"])
check("verify ok", log.verify_chain()["ok"] and log.verify_chain()["entries"] == 2)
check("evidence required for deploy", raises(lambda: log.record("commander", "deploy", "gw"), "EVIDENCE_REQUIRED"))
check("evidence accepted", log.record("commander", "deploy", "gw", evidence_ref="readback:ok")["seq"] == 3)
check("bad decision refused", raises(lambda: log.record("a", "x", "y", decision="maybe"), "BAD_DECISION"))
check("deny decision logged", log.record("sentinel", "close_out", "pkg", decision="deny", evidence_ref="review:1")["decision"] == "deny")
check("admin reads all", len(log.query("admin")) == 4)
check("sentinel reads all", len(log.query("sentinel", decision="deny")) == 1)
check("member reads own only", [e["actor"] for e in log.query("member", actor="liudi")] == ["liudi"])
check("public denied", raises(lambda: log.query("public"), "PERMISSION_DENIED"))
check("third-party AI denied", raises(lambda: log.query("third_party_ai", actor="liudi"), "PERMISSION_DENIED"))
check("export admin only", len(json.loads(log.export("team"))) == 4 and raises(lambda: log.export("member"), "PERMISSION_DENIED"))
check("delete reserved", raises(lambda: log.delete(1), "APPEND_ONLY_DELETE_RESERVED"))
check("update refused", raises(lambda: log.update(1, detail="x"), "APPEND_ONLY"))
log._entries[1]["detail"] = "tampered"
v = log.verify_chain()
check("tamper detected", not v["ok"] and v["broken_at_seq"] == 2)

print(f"{passed}/{passed + failed} passed")
assert failed == 0
