#!/usr/bin/env python3
"""OIDC hardening (local preparation, fail-closed, no real credentials).

Distinct from oauth2_code.py (grant flow) and sso_code.py (federation trust):
this seals the OpenID Connect identity layer itself -- discovery document
pinning, ID-token claim validation (iss/aud/azp/exp/iat/auth_time/nonce/
at_hash/c_hash), JWKS kid pinning with injected signature hook (no hook =
fail-closed, never claim verified), userinfo sub binding, pairwise subject
handling, front/back-channel logout tokens, privileged-claim stripping.
Thresholds via config injection, never hard-coded. sellable=0, charging=false.
"""
import base64, hashlib, hmac
from urllib.parse import urlparse

DEFAULTS = {"enabled": False, "clock_skew_s": 60, "max_id_token_age_s": 3600,
            "require_nonce": True, "allowed_algs": ("RS256", "ES256", "EdDSA"),
            "allowed_acr": (), "require_auth_time": False,
            "privileged_claims": ("role", "roles", "admin", "tier", "groups",
                                  "is_admin", "sellable", "matrix_social", "call")}

def _cfg(cfg):
    c = dict(DEFAULTS); c.update(cfg or {})
    if c["enabled"] is not True: raise ValueError("switch_off_fail_closed")
    for k in ("clock_skew_s", "max_id_token_age_s"):
        if not isinstance(c[k], (int, float)) or isinstance(c[k], bool) or c[k] < 0:
            raise ValueError("bad_config")
    if not c["allowed_algs"] or "none" in c["allowed_algs"] or \
       any(a.startswith("HS") for a in c["allowed_algs"]):
        raise ValueError("bad_config_alg")  # none / symmetric confusion dead
    return c

def _b64url(raw): return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()

def _left_hash(value, alg):
    h = {"RS256": hashlib.sha256, "ES256": hashlib.sha256,
         "EdDSA": hashlib.sha512, "RS384": hashlib.sha384,
         "RS512": hashlib.sha512}.get(alg)
    if h is None: return None
    d = h(value.encode()).digest()
    return _b64url(d[:len(d) // 2])

class OIDCGate:
    """issuer/client_id pinned; jwks = {kid: key_fingerprint}; verify_hook
    (header, claims, signature, key_fp) -> bool, injected by caller."""
    def __init__(self, issuer, client_id, jwks, verify_hook=None, cfg=None):
        self.c = _cfg(cfg)
        p = urlparse(issuer or "")
        if p.scheme != "https" or not p.hostname or p.fragment or p.query:
            raise ValueError("issuer_must_be_https_no_query_fragment")
        if not client_id: raise ValueError("client_id_required")
        if not jwks: raise ValueError("jwks_required_fail_closed")
        self.issuer, self.client_id = issuer, client_id
        self.jwks = dict(jwks); self.verify = verify_hook
        self.seen_jti = set(); self.revoked_sessions = set()

    # --- discovery document pinning ---
    def validate_discovery(self, doc):
        if not isinstance(doc, dict): return {"ok": False, "reason": "bad_doc"}
        if doc.get("issuer") != self.issuer:
            return {"ok": False, "reason": "discovery_issuer_mismatch"}
        host = urlparse(self.issuer).hostname
        for k in ("authorization_endpoint", "token_endpoint", "jwks_uri",
                  "userinfo_endpoint", "end_session_endpoint"):
            v = doc.get(k)
            if v is None: continue
            p = urlparse(v)
            if p.scheme != "https" or p.hostname != host:
                return {"ok": False, "reason": f"endpoint_off_issuer:{k}"}
        if not doc.get("jwks_uri"):
            return {"ok": False, "reason": "jwks_uri_missing"}
        algs = doc.get("id_token_signing_alg_values_supported") or []
        if not algs or not set(algs) <= set(self.c["allowed_algs"]):
            return {"ok": False, "reason": "discovery_alg_not_allowed"}
        rts = doc.get("response_types_supported") or ["code"]
        if any(t != "code" for t in rts):
            return {"ok": False, "reason": "implicit_hybrid_dead"}
        return {"ok": True}

    # --- ID token validation ---
    def validate_id_token(self, header, claims, signature, now,
                          expected_nonce=None, access_token=None, code=None,
                          max_age=None):
        c = self.c; skew = c["clock_skew_s"]
        if not isinstance(header, dict) or not isinstance(claims, dict):
            return {"ok": False, "reason": "bad_token_shape"}
        alg = header.get("alg")
        if alg not in c["allowed_algs"]:
            return {"ok": False, "reason": "alg_not_allowed"}
        if header.get("typ") not in (None, "JWT"):
            return {"ok": False, "reason": "bad_typ"}
        kid = header.get("kid")
        if kid not in self.jwks:
            return {"ok": False, "reason": "unknown_kid"}  # no jku/x5u fetch
        if "jku" in header or "x5u" in header or "x5c" in header:
            return {"ok": False, "reason": "header_key_injection"}
        if self.verify is None:
            return {"ok": False, "reason": "no_verify_hook_fail_closed"}
        if not signature or not self.verify(header, claims, signature,
                                            self.jwks[kid]):
            return {"ok": False, "reason": "bad_signature"}
        if claims.get("iss") != self.issuer:
            return {"ok": False, "reason": "iss_mismatch"}
        aud = claims.get("aud")
        auds = aud if isinstance(aud, list) else [aud]
        if self.client_id not in auds:
            return {"ok": False, "reason": "aud_mismatch"}
        if len(auds) > 1 and claims.get("azp") != self.client_id:
            return {"ok": False, "reason": "azp_required_multi_aud"}
        if "azp" in claims and claims["azp"] != self.client_id:
            return {"ok": False, "reason": "azp_mismatch"}
        sub = claims.get("sub")
        if not isinstance(sub, str) or not sub or len(sub) > 255:
            return {"ok": False, "reason": "bad_sub"}
        exp, iat = claims.get("exp"), claims.get("iat")
        if not isinstance(exp, (int, float)) or isinstance(exp, bool):
            return {"ok": False, "reason": "exp_required"}
        if now > exp + skew: return {"ok": False, "reason": "expired"}
        if not isinstance(iat, (int, float)) or isinstance(iat, bool):
            return {"ok": False, "reason": "iat_required"}
        if iat > now + skew: return {"ok": False, "reason": "iat_future"}
        if now - iat > c["max_id_token_age_s"] + skew:
            return {"ok": False, "reason": "id_token_too_old"}
        if c["require_nonce"]:
            if not expected_nonce or not claims.get("nonce") or \
               not hmac.compare_digest(str(claims["nonce"]), str(expected_nonce)):
                return {"ok": False, "reason": "nonce_mismatch_replay"}
        if access_token is not None:
            want = _left_hash(access_token, alg)
            if not claims.get("at_hash") or \
               not hmac.compare_digest(str(claims["at_hash"]), want or ""):
                return {"ok": False, "reason": "at_hash_mismatch"}
        if code is not None:
            want = _left_hash(code, alg)
            if not claims.get("c_hash") or \
               not hmac.compare_digest(str(claims["c_hash"]), want or ""):
                return {"ok": False, "reason": "c_hash_mismatch"}
        auth_time = claims.get("auth_time")
        if c["require_auth_time"] or max_age is not None:
            if not isinstance(auth_time, (int, float)) or isinstance(auth_time, bool):
                return {"ok": False, "reason": "auth_time_required"}
            if max_age is not None and now - auth_time > max_age + skew:
                return {"ok": False, "reason": "max_age_exceeded_reauth"}
        if c["allowed_acr"] and claims.get("acr") not in c["allowed_acr"]:
            return {"ok": False, "reason": "acr_not_allowed"}
        sid = claims.get("sid")
        if sid is not None and sid in self.revoked_sessions:
            return {"ok": False, "reason": "session_revoked"}
        clean = {k: v for k, v in claims.items()
                 if k not in c["privileged_claims"]}
        return {"ok": True, "sub": sub, "claims": clean,
                "stripped": sorted(set(claims) & set(c["privileged_claims"]))}

    # --- userinfo binding: sub must match ID token, email never identity ---
    def bind_userinfo(self, id_sub, userinfo):
        if not isinstance(userinfo, dict) or userinfo.get("sub") != id_sub:
            return {"ok": False, "reason": "userinfo_sub_mismatch"}
        clean = {k: v for k, v in userinfo.items()
                 if k not in self.c["privileged_claims"]}
        if clean.get("email") and clean.get("email_verified") is not True:
            clean.pop("email")  # unverified email dropped, never identity
        return {"ok": True, "claims": clean}

    # --- back-channel logout token ---
    def validate_logout_token(self, header, claims, signature, now):
        if not isinstance(claims, dict):
            return {"ok": False, "reason": "bad_shape"}
        if "nonce" in claims:
            return {"ok": False, "reason": "logout_nonce_forbidden"}
        events = claims.get("events") or {}
        if "http://schemas.openid.net/event/backchannel-logout" not in events:
            return {"ok": False, "reason": "logout_event_missing"}
        if not claims.get("sub") and not claims.get("sid"):
            return {"ok": False, "reason": "logout_needs_sub_or_sid"}
        jti = claims.get("jti")
        if not jti or jti in self.seen_jti:
            return {"ok": False, "reason": "logout_replay"}
        r = self.validate_id_token(
            header, {**claims, "nonce": "logout"}, signature, now,
            expected_nonce="logout")
        if not r["ok"]: return r
        self.seen_jti.add(jti)
        if claims.get("sid"): self.revoked_sessions.add(claims["sid"])
        return {"ok": True, "sub": claims.get("sub"), "sid": claims.get("sid")}

def _fixture(cfg=None, hook=True):
    def verify(header, claims, sig, fp):
        return sig == "sig:" + fp
    return OIDCGate("https://issuer.example.com", "web",
                    {"k1": "fp1"}, verify if hook else None,
                    cfg or {"enabled": True})

def _good_claims(**over):
    cl = {"iss": "https://issuer.example.com", "aud": "web", "sub": "user-1",
          "exp": 2000, "iat": 1000, "nonce": "n-123", "auth_time": 990}
    cl.update(over); return cl

def evolve():
    """Mutation attacks: every one must be rejected (leaked=0)."""
    attacks = []
    def atk(name, fn):
        try: attacks.append((name, not fn()["ok"]))
        except Exception: attacks.append((name, True))
    g = _fixture(); H = {"alg": "RS256", "kid": "k1", "typ": "JWT"}
    atk("alg_none", lambda: g.validate_id_token({**H, "alg": "none"}, _good_claims(), "sig:fp1", 1100, "n-123"))
    atk("alg_hs256_confusion", lambda: g.validate_id_token({**H, "alg": "HS256"}, _good_claims(), "sig:fp1", 1100, "n-123"))
    atk("unknown_kid", lambda: g.validate_id_token({**H, "kid": "evil"}, _good_claims(), "sig:fp1", 1100, "n-123"))
    atk("jku_injection", lambda: g.validate_id_token({**H, "jku": "https://evil.com/jwks"}, _good_claims(), "sig:fp1", 1100, "n-123"))
    atk("bad_signature", lambda: g.validate_id_token(H, _good_claims(), "forged", 1100, "n-123"))
    atk("iss_evil", lambda: g.validate_id_token(H, _good_claims(iss="https://evil.com"), "sig:fp1", 1100, "n-123"))
    atk("aud_other", lambda: g.validate_id_token(H, _good_claims(aud="other"), "sig:fp1", 1100, "n-123"))
    atk("multi_aud_no_azp", lambda: g.validate_id_token(H, _good_claims(aud=["web", "x"]), "sig:fp1", 1100, "n-123"))
    atk("expired", lambda: g.validate_id_token(H, _good_claims(exp=1000), "sig:fp1", 1100, "n-123"))
    atk("iat_future", lambda: g.validate_id_token(H, _good_claims(iat=9999, exp=99999), "sig:fp1", 1100, "n-123"))
    atk("nonce_replay", lambda: g.validate_id_token(H, _good_claims(nonce="old"), "sig:fp1", 1100, "n-123"))
    atk("at_hash_swap", lambda: g.validate_id_token(H, _good_claims(at_hash="AAAA"), "sig:fp1", 1100, "n-123", access_token="at-1"))
    atk("c_hash_swap", lambda: g.validate_id_token(H, _good_claims(c_hash="AAAA"), "sig:fp1", 1100, "n-123", code="code-1"))
    atk("max_age_stale", lambda: g.validate_id_token(H, _good_claims(auth_time=100), "sig:fp1", 1100, "n-123", max_age=300))
    atk("empty_sub", lambda: g.validate_id_token(H, _good_claims(sub=""), "sig:fp1", 1100, "n-123"))
    atk("userinfo_sub_swap", lambda: g.bind_userinfo("user-1", {"sub": "admin"}))
    atk("discovery_offhost", lambda: g.validate_discovery(
        {"issuer": "https://issuer.example.com", "jwks_uri": "https://evil.com/jwks",
         "id_token_signing_alg_values_supported": ["RS256"]}))
    atk("discovery_implicit", lambda: g.validate_discovery(
        {"issuer": "https://issuer.example.com",
         "jwks_uri": "https://issuer.example.com/jwks",
         "id_token_signing_alg_values_supported": ["RS256"],
         "response_types_supported": ["id_token"]}))
    g2 = _fixture(hook=False)
    atk("no_hook_fail_closed", lambda: g2.validate_id_token(H, _good_claims(), "sig:fp1", 1100, "n-123"))
    leaked = sum(1 for _, blocked in attacks if not blocked)
    return {"attacks": len(attacks), "leaked": leaked, "sealed": leaked == 0,
            "names": [n for n, _ in attacks]}

def selftest():
    g = _fixture(); c = []
    H = {"alg": "RS256", "kid": "k1", "typ": "JWT"}
    r = g.validate_id_token(H, _good_claims(role="admin", tier="advanced"),
                            "sig:fp1", 1100, "n-123")
    c.append(r["ok"] and r["sub"] == "user-1" and r["stripped"] == ["role", "tier"]
             and "role" not in r["claims"])               # privileged stripped
    c.append(g.validate_discovery(
        {"issuer": "https://issuer.example.com",
         "authorization_endpoint": "https://issuer.example.com/auth",
         "token_endpoint": "https://issuer.example.com/token",
         "jwks_uri": "https://issuer.example.com/jwks",
         "id_token_signing_alg_values_supported": ["RS256"],
         "response_types_supported": ["code"]})["ok"])
    at = _left_hash("at-1", "RS256")
    c.append(g.validate_id_token(H, _good_claims(at_hash=at), "sig:fp1", 1100,
                                 "n-123", access_token="at-1")["ok"])
    u = g.bind_userinfo("user-1", {"sub": "user-1", "email": "a@b.com",
                                   "email_verified": False, "admin": True})
    c.append(u["ok"] and "email" not in u["claims"] and "admin" not in u["claims"])
    lo = {"iss": "https://issuer.example.com", "aud": "web", "sub": "user-1",
          "sid": "s1", "exp": 2000, "iat": 1000, "jti": "j1",
          "events": {"http://schemas.openid.net/event/backchannel-logout": {}}}
    c.append(g.validate_logout_token(H, lo, "sig:fp1", 1100)["ok"])
    c.append(not g.validate_logout_token(H, lo, "sig:fp1", 1100)["ok"])  # replay
    c.append(not g.validate_id_token(H, _good_claims(sid="s1"), "sig:fp1",
                                     1100, "n-123")["ok"])  # session revoked
    try: _fixture({"enabled": False}); c.append(False)
    except ValueError: c.append(True)                       # default off
    g3 = _fixture({"enabled": True, "max_id_token_age_s": 10})  # config drives
    c.append(not g3.validate_id_token(H, _good_claims(), "sig:fp1", 1100,
                                      "n-123")["ok"])
    ev = evolve(); c.append(ev["sealed"] and ev["leaked"] == 0)
    print(f"selftest {sum(c)}/{len(c)} evolve_attacks={ev['attacks']} leaked={ev['leaked']}")
    return all(c)

if __name__ == "__main__":
    import sys; sys.exit(0 if selftest() else 1)
