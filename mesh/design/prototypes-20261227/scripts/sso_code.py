#!/usr/bin/env python3
"""SSO federation hardening (local preparation, fail-closed, synthetic only).

Distinct from oauth2_code.py (authorization flow) and oauth_code.py (scope):
this seals the federation trust itself -- pinned IdP issuer/audience/cert
fingerprint, signed assertions only (alg confusion dead), XML-signature-
wrapping shape rejected, assertion replay cache, InResponseTo binding
(unsolicited IdP-initiated responses rejected by default), exact ACS
recipient, RelayState open-redirect dead, privileged IdP attributes never
trusted unless explicitly mapped, JIT provisioning by immutable subject
(not email), and single-logout session revocation. Thresholds via config
injection, never hard-coded. sellable=0, charging=false, not deployed.
"""
import hashlib, hmac, json

DEFAULTS = {"enabled": False, "clock_skew_s": 60, "max_assertion_age_s": 300,
            "allow_idp_initiated": False, "require_email_verified": True,
            "allowed_algs": ("RS256", "ES256"),
            "privileged_attrs": ("role", "admin", "tier", "groups", "is_admin")}

def _cfg(cfg):
    c = dict(DEFAULTS); c.update(cfg or {})
    if c["enabled"] is not True: raise ValueError("switch_off_fail_closed")
    for k in ("clock_skew_s", "max_assertion_age_s"):
        if not isinstance(c[k], (int, float)) or isinstance(c[k], bool) or c[k] < 0:
            raise ValueError("bad_config")
    return c

def _canon(a):
    return json.dumps({k: a[k] for k in sorted(a) if k != "signature"},
                      sort_keys=True, separators=(",", ":"), default=str).encode()

def sign(assertion, key):
    """Synthetic IdP signature for tests (HMAC over canonical assertion)."""
    return hmac.new(key.encode(), _canon(assertion), hashlib.sha256).hexdigest()

class SSOGate:
    """idps: {issuer: {audience, acs_urls:set, cert_sha256, key(synthetic),
    attr_map:{attr:set(allowed values)}, email_domains:set}}"""
    def __init__(self, idps, cfg=None):
        self.c = _cfg(cfg); self.idps = idps or {}
        self.seen_assertions = set()      # replay cache
        self.pending_requests = {}        # request_id -> issuer
        self.sessions = {}                # session_index -> subject
        self.subjects = {}                # (issuer, subject) -> account_id
        self.seen_logout = set()

    def begin_request(self, request_id, issuer):
        if issuer not in self.idps: return {"ok": False, "reason": "unknown_idp"}
        if not request_id or request_id in self.pending_requests:
            return {"ok": False, "reason": "bad_request_id"}
        self.pending_requests[request_id] = issuer
        return {"ok": True}

    def _relay_ok(self, relay):
        if relay is None: return True
        # relative allowlisted path only: no scheme, no //host, no backslash
        return (isinstance(relay, str) and relay.startswith("/")
                and not relay.startswith("//") and "\\" not in relay
                and "://" not in relay and "\r" not in relay and "\n" not in relay)

    def consume(self, a, now):
        """a: assertion dict. Returns ok + account + trusted attrs, or reason."""
        idp = self.idps.get(a.get("issuer"))
        if not idp: return {"ok": False, "reason": "unknown_idp_issuer"}
        if a.get("audience") != idp["audience"]:
            return {"ok": False, "reason": "audience_mismatch"}
        if a.get("recipient") not in idp["acs_urls"]:
            return {"ok": False, "reason": "acs_recipient_not_exact"}
        # cert pinning: substituted IdP cert (even validly signed) rejected
        if not hmac.compare_digest(str(a.get("cert_sha256") or ""), idp["cert_sha256"]):
            return {"ok": False, "reason": "cert_pin_mismatch"}
        # alg confusion dead: none / HS256-with-public-key never accepted
        if a.get("alg") not in self.c["allowed_algs"]:
            return {"ok": False, "reason": "alg_not_allowed"}
        # XML signature wrapping shape: exactly one signature, over this assertion
        if a.get("signature_count") != 1 or a.get("signed_id") != a.get("assertion_id"):
            return {"ok": False, "reason": "signature_wrapping_shape"}
        sig = a.get("signature") or ""
        if not hmac.compare_digest(sig, sign(a, idp["key"])):
            return {"ok": False, "reason": "bad_signature"}
        # time window with config skew; stale assertions dead
        skew = self.c["clock_skew_s"]
        if not (a.get("nbf", 0) - skew <= now <= a.get("exp", 0) + skew):
            return {"ok": False, "reason": "assertion_time_window"}
        if now - a.get("iat", 0) > self.c["max_assertion_age_s"] + skew:
            return {"ok": False, "reason": "assertion_too_old"}
        # replay: assertion id single-use, checked after signature verified
        aid = a.get("assertion_id")
        if not aid or aid in self.seen_assertions:
            return {"ok": False, "reason": "assertion_replay"}
        # InResponseTo binding: unsolicited IdP-initiated rejected by default
        irt = a.get("in_response_to")
        if irt is None:
            if self.c["allow_idp_initiated"] is not True:
                return {"ok": False, "reason": "unsolicited_idp_initiated"}
        elif self.pending_requests.get(irt) != a["issuer"]:
            return {"ok": False, "reason": "in_response_to_unknown"}
        if not self._relay_ok(a.get("relay_state")):
            return {"ok": False, "reason": "relay_state_open_redirect"}
        subject = a.get("subject")
        if not subject: return {"ok": False, "reason": "no_subject"}
        attrs = a.get("attributes") or {}
        # privileged attributes: only explicitly mapped values trusted
        trusted = {}
        for k, v in attrs.items():
            if k in self.c["privileged_attrs"]:
                allowed = (idp.get("attr_map") or {}).get(k)
                if not allowed or v not in allowed:
                    return {"ok": False, "reason": "privileged_attr_untrusted"}
                trusted[k] = v
            else:
                trusted[k] = v
        # JIT provisioning keyed by immutable subject, never by email alone
        key = (a["issuer"], subject)
        account = self.subjects.get(key)
        if account is None:
            email = attrs.get("email") or ""
            domain = email.rsplit("@", 1)[-1].lower() if "@" in email else ""
            if domain not in (idp.get("email_domains") or set()):
                return {"ok": False, "reason": "email_domain_not_allowed"}
            if self.c["require_email_verified"] and attrs.get("email_verified") is not True:
                return {"ok": False, "reason": "email_unverified"}
            account = "acct:" + hashlib.sha256(
                (a["issuer"] + "|" + subject).encode()).hexdigest()[:16]
            self.subjects[key] = account
        # commit single-use markers only on full success
        self.seen_assertions.add(aid)
        if irt is not None: self.pending_requests.pop(irt, None)
        sidx = a.get("session_index")
        if sidx: self.sessions[sidx] = account
        return {"ok": True, "account": account, "attrs": trusted,
                "relay_state": a.get("relay_state")}

    def logout(self, msg, now):
        """Back-channel SLO: signed, pinned IdP, session must exist, no replay."""
        idp = self.idps.get(msg.get("issuer"))
        if not idp: return {"ok": False, "reason": "unknown_idp_issuer"}
        if not hmac.compare_digest(str(msg.get("cert_sha256") or ""), idp["cert_sha256"]):
            return {"ok": False, "reason": "cert_pin_mismatch"}
        if msg.get("alg") not in self.c["allowed_algs"]:
            return {"ok": False, "reason": "alg_not_allowed"}
        if not hmac.compare_digest(msg.get("signature") or "", sign(msg, idp["key"])):
            return {"ok": False, "reason": "bad_signature"}
        lid = msg.get("logout_id")
        if not lid or lid in self.seen_logout:
            return {"ok": False, "reason": "logout_replay"}
        sidx = msg.get("session_index")
        if sidx not in self.sessions:
            return {"ok": False, "reason": "unknown_session"}
        self.seen_logout.add(lid)
        account = self.sessions.pop(sidx)
        return {"ok": True, "revoked_account": account}

# ---------------- self-test / evolution ----------------
ISSUER = "https://idp.example.com"
KEY = "synthetic-idp-key"
CERT = hashlib.sha256(b"synthetic-cert").hexdigest()
NOW = 1_800_000_000

def _gate(cfg=None):
    c = {"enabled": True}; c.update(cfg or {})
    return SSOGate({ISSUER: {
        "audience": "nexus-cockpit",
        "acs_urls": {"https://cockpit.example.com/sso/acs"},
        "cert_sha256": CERT, "key": KEY,
        "attr_map": {"role": {"member"}},
        "email_domains": {"example.com"}}}, c)

def _assertion(g, **over):
    a = {"issuer": ISSUER, "audience": "nexus-cockpit",
         "recipient": "https://cockpit.example.com/sso/acs",
         "cert_sha256": CERT, "alg": "RS256", "assertion_id": "a1",
         "signed_id": "a1", "signature_count": 1,
         "iat": NOW, "nbf": NOW - 10, "exp": NOW + 240,
         "in_response_to": "req1", "subject": "user-123",
         "session_index": "sess1", "relay_state": "/home",
         "attributes": {"email": "u@example.com", "email_verified": True}}
    a.update(over)
    a["signature"] = sign(a, KEY)
    return a

def evolve():
    """Mutation attacks against the gate; all must be sealed."""
    attacks = []
    def atk(name, mutate, cfg=None, resign=True):
        g = _gate(cfg); g.begin_request("req1", ISSUER)
        a = _assertion(g); mutate(a)
        if resign: a["signature"] = sign(a, KEY)
        attacks.append((name, g.consume(a, NOW)["ok"]))
    atk("rogue_idp", lambda a: a.update(issuer="https://evil.example.com"))
    atk("wrong_audience", lambda a: a.update(audience="other-app"))
    atk("acs_subdomain", lambda a: a.update(
        recipient="https://cockpit.example.com.evil.com/sso/acs"))
    atk("cert_substituted", lambda a: a.update(
        cert_sha256=hashlib.sha256(b"attacker-cert").hexdigest()))
    atk("alg_none", lambda a: a.update(alg="none"))
    atk("alg_hs256_confusion", lambda a: a.update(alg="HS256"))
    atk("sig_wrapping_two_sigs", lambda a: a.update(signature_count=2))
    atk("sig_wrapping_other_id", lambda a: a.update(signed_id="a-attacker"))
    atk("expired", lambda a: a.update(exp=NOW - 3600, iat=NOW - 3900, nbf=NOW - 3900))
    atk("unsolicited", lambda a: a.update(in_response_to=None))
    atk("unknown_request", lambda a: a.update(in_response_to="req-forged"))
    atk("relay_open_redirect", lambda a: a.update(relay_state="https://evil.com"))
    atk("relay_protocol_relative", lambda a: a.update(relay_state="//evil.com"))
    atk("privileged_role_admin", lambda a: a["attributes"].update(role="admin"))
    atk("privileged_tier", lambda a: a["attributes"].update(tier="advanced"))
    atk("email_other_domain", lambda a: a["attributes"].update(email="u@evil.com"))
    atk("email_unverified", lambda a: a["attributes"].update(email_verified=False))
    atk("tampered_subject", lambda a: a.update(subject="victim-1"), resign=False)
    leaked = [n for n, ok in attacks if ok]
    return {"attacks": len(attacks), "leaked": leaked, "sealed": not leaked}

def selftest():
    n = 0
    def check(cond):
        nonlocal n; assert cond; n += 1
    # switch off fail-closed
    try:
        SSOGate({}, {}); check(False)
    except ValueError: check(True)
    g = _gate(); check(g.begin_request("req1", ISSUER)["ok"])
    r = g.consume(_assertion(g), NOW)
    check(r["ok"] and r["account"].startswith("acct:"))
    # replay of same assertion dead
    check(g.consume(_assertion(g), NOW)["reason"] == "assertion_replay")
    # mapped privileged value trusted, unmapped rejected (evolve covers admin)
    g2 = _gate(); g2.begin_request("req1", ISSUER)
    a = _assertion(g2); a["attributes"]["role"] = "member"
    a["signature"] = sign(a, KEY)
    check(g2.consume(a, NOW)["attrs"]["role"] == "member")
    # same subject returns same account (immutable-subject linking)
    g2.begin_request("req2", ISSUER)
    a2 = _assertion(g2, assertion_id="a2", signed_id="a2",
                    in_response_to="req2", session_index="sess2")
    a2["attributes"]["email"] = "renamed@example.com"
    a2["signature"] = sign(a2, KEY)
    check(g2.consume(a2, NOW)["account"] == r["account"])
    # SLO: signed logout revokes session, replay dead
    msg = {"issuer": ISSUER, "cert_sha256": CERT, "alg": "RS256",
           "logout_id": "lo1", "session_index": "sess2"}
    msg["signature"] = sign(msg, KEY)
    check(g2.logout(msg, NOW)["ok"])
    check(g2.logout(msg, NOW)["reason"] == "logout_replay")
    bad = dict(msg, logout_id="lo2", session_index="sess2")
    bad["signature"] = sign(bad, KEY)
    check(g2.logout(bad, NOW)["reason"] == "unknown_session")
    # config injection: skew widened accepts slightly-expired assertion
    g3 = _gate({"clock_skew_s": 600}); g3.begin_request("req1", ISSUER)
    check(g3.consume(_assertion(g3, exp=NOW - 300), NOW)["ok"])
    ev = evolve(); check(ev["sealed"] and ev["attacks"] >= 15)
    print(f"sso_code selftest {n}/{n} exit0 evolve {ev['attacks']} attacks leaked=0 sealed")
    return 0

if __name__ == "__main__":
    raise SystemExit(selftest())
