import sys, os
sys.path.insert(0, os.path.dirname(__file__))
from auth_skeleton import AuthSkeleton, AuthError, normalize_email

passed = failed = 0
def check(name, fn, expect_error=None):
    global passed, failed
    try:
        r = fn()
        if expect_error: failed += 1; print(f"FAIL {name}: expected {expect_error}, got {r}")
        else: passed += 1; print(f"PASS {name}")
    except AuthError as e:
        if expect_error and str(e) == expect_error: passed += 1; print(f"PASS {name}")
        else: failed += 1; print(f"FAIL {name}: {e}")

a = AuthSkeleton()
# alias normalisation: plus + gmail dots fold
assert normalize_email("A.B+x@googlemail.com") == "ab@gmail.com"
check("register", lambda: a.register("User+promo@Example.com", "password123"))
check("one-email-one-account alias", lambda: a.register("user@example.com", "password123"), "EMAIL_ALREADY_REGISTERED")
check("weak password", lambda: a.register("b@example.com", "short"), "WEAK_PASSWORD")
check("admin not self-serve", lambda: a.register("c@example.com", "password123", role="admin"), "ROLE_NOT_SELF_SERVE")
check("bad login", lambda: a.login("user@example.com", "wrong-password"), "BAD_CREDENTIALS")
s = a.login("user@example.com", "password123")
check("verify session", lambda: a.verify_session(s["session"]))
check("read via session", lambda: a.authorize(s["session"], "read"))
check("management denied user", lambda: a.authorize(s["session"], "manage"), "PERMISSION_DENIED")
t = a.issue_token(s["session"], scopes=("read",))
check("token read", lambda: a.authorize(t["token"], "read"))
check("token write_own not granted", lambda: a.authorize(t["token"], "write_own"), "PERMISSION_DENIED")
check("management token never public", lambda: a.issue_token(s["session"], scopes=("admin",)), "MANAGEMENT_SCOPE_NOT_PUBLIC")
check("gw scope never public", lambda: a.issue_token(s["session"], scopes=("gw",)), "MANAGEMENT_SCOPE_NOT_PUBLIC")
a.revoke_token(s["session"], t["token"])
check("revoked token denied", lambda: a.authorize(t["token"], "read"), "PERMISSION_DENIED")
# admin superset same path
a.register("boss@example.com", "password123")
a.users["boss@example.com"]["role"] = "admin"  # granted out-of-band in skeleton seed
bs = a.login("boss@example.com", "password123")
check("admin public superset read", lambda: a.authorize(bs["session"], "read"))
check("admin management", lambda: a.authorize(bs["session"], "manage"))
check("grant role by admin", lambda: a.grant_role("boss@example.com", "user@example.com", "developer"))
check("grant role by non-admin denied", lambda: a.grant_role("user@example.com", "boss@example.com", "user"), "PERMISSION_DENIED")
a.freeze("boss@example.com", "user@example.com")
check("frozen login denied", lambda: a.login("user@example.com", "password123"), "ACCOUNT_FROZEN")
check("frozen session denied", lambda: a.verify_session(s["session"]), "ACCOUNT_FROZEN")
a.logout(bs["session"])
check("logout kills session", lambda: a.verify_session(bs["session"]), "NO_SESSION")
assert len(a.audit_log()) >= 6
print(f"{passed}/{passed+failed} passed")
sys.exit(1 if failed else 0)
