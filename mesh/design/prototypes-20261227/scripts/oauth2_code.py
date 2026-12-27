#!/usr/bin/env python3
"""OAuth2 flow hardening (local preparation, fail-closed, no real credentials).

Distinct from oauth_code.py (scope whitelist): this seals the authorization
flow itself -- auth-code + PKCE S256 only, exact redirect_uri, state/nonce,
single-use short-lived codes, scope ceiling, refresh rotation with reuse
detection, token iss/aud/exp checks. Implicit/password grants rejected.
Thresholds via config injection, never hard-coded. sellable=0, charging=false.
"""
import base64, hashlib, hmac, secrets
from urllib.parse import urlparse

DEFAULTS = {"enabled": False, "code_ttl_s": 300, "access_ttl_s": 900,
            "refresh_ttl_s": 2592000, "clock_skew_s": 60, "min_state_len": 16,
            "min_verifier_len": 43, "max_verifier_len": 128}

def _cfg(cfg):
    c = dict(DEFAULTS); c.update(cfg or {})
    if c["enabled"] is not True: raise ValueError("switch_off_fail_closed")
    for k in ("code_ttl_s", "access_ttl_s", "refresh_ttl_s", "min_state_len"):
        if not isinstance(c[k], (int, float)) or isinstance(c[k], bool) or c[k] <= 0:
            raise ValueError("bad_config")
    return c

def _b64url(raw): return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()

def pkce_challenge(verifier):
    return _b64url(hashlib.sha256(verifier.encode()).digest())

class OAuth2Gate:
    """clients: {client_id: {redirect_uris:set, scopes:set, confidential:bool,
    secret_sha256:str|None}}  issuer/audience pinned at construction."""
    def __init__(self, clients, issuer, audience, cfg=None):
        self.c = _cfg(cfg); self.clients = clients
        if not issuer or not audience: raise ValueError("iss_aud_required")
        self.issuer, self.audience = issuer, audience
        self.codes = {}; self.refresh = {}; self.revoked_families = set()

    # --- authorization request ---
    def authorize(self, req, now):
        """req keys: response_type, client_id, redirect_uri, scope(list),
        state, nonce, code_challenge, code_challenge_method, user_id"""
        if req.get("response_type") != "code":
            return {"ok": False, "reason": "only_auth_code_grant"}  # implicit/hybrid dead
        cl = self.clients.get(req.get("client_id"))
        if not cl: return {"ok": False, "reason": "unknown_client"}
        uri = req.get("redirect_uri")
        # exact string match only: no prefix/subdomain/trailing-slash games
        if uri not in cl["redirect_uris"]:
            return {"ok": False, "reason": "redirect_uri_not_exact"}
        p = urlparse(uri)
        if p.scheme != "https" and p.hostname not in ("localhost", "127.0.0.1"):
            return {"ok": False, "reason": "redirect_not_https"}
        if p.fragment: return {"ok": False, "reason": "redirect_fragment"}
        scope = req.get("scope") or []
        if not scope or not set(scope) <= cl["scopes"]:
            return {"ok": False, "reason": "scope_escalation"}
        if len(req.get("state") or "") < self.c["min_state_len"]:
            return {"ok": False, "reason": "state_too_short_csrf"}
        if not req.get("nonce"): return {"ok": False, "reason": "nonce_required"}
        if req.get("code_challenge_method") != "S256" or not req.get("code_challenge"):
            return {"ok": False, "reason": "pkce_s256_required"}  # plain dead
        if not req.get("user_id"): return {"ok": False, "reason": "no_user"}
        code = secrets.token_urlsafe(32)
        self.codes[hashlib.sha256(code.encode()).hexdigest()] = {
            "client_id": req["client_id"], "redirect_uri": uri, "scope": list(scope),
            "challenge": req["code_challenge"], "nonce": req["nonce"],
            "user_id": req["user_id"], "exp": now + self.c["code_ttl_s"], "used": False}
        return {"ok": True, "code": code, "state": req["state"]}

    # --- token endpoint ---
    def _client_auth(self, cl, secret):
        if not cl.get("confidential"): return True  # public client: PKCE is the proof
        if not secret or not cl.get("secret_sha256"): return False
        return hmac.compare_digest(hashlib.sha256(secret.encode()).hexdigest(),
                                   cl["secret_sha256"])
    def exchange(self, grant, now):
        if grant.get("grant_type") != "authorization_code":
            return {"ok": False, "reason": "grant_not_allowed"}  # password/client-cred dead here
        h = hashlib.sha256((grant.get("code") or "").encode()).hexdigest()
        rec = self.codes.get(h)
        if not rec: return {"ok": False, "reason": "code_unknown"}
        if rec["used"]:  # replay: kill whole family, classic code-reuse response
            self.revoked_families.add(rec["user_id"] + ":" + rec["client_id"])
            return {"ok": False, "reason": "code_replay_family_revoked"}
        if now > rec["exp"]: return {"ok": False, "reason": "code_expired"}
        if grant.get("client_id") != rec["client_id"]:
            return {"ok": False, "reason": "client_mismatch_mixup"}
        if grant.get("redirect_uri") != rec["redirect_uri"]:
            return {"ok": False, "reason": "redirect_uri_mismatch"}
        cl = self.clients[rec["client_id"]]
        if not self._client_auth(cl, grant.get("client_secret")):
            return {"ok": False, "reason": "client_auth_failed"}
        v = grant.get("code_verifier") or ""
        if not (self.c["min_verifier_len"] <= len(v) <= self.c["max_verifier_len"]):
            return {"ok": False, "reason": "verifier_length"}
        if not hmac.compare_digest(pkce_challenge(v), rec["challenge"]):
            return {"ok": False, "reason": "pkce_mismatch"}
        rec["used"] = True
        return {"ok": True, **self._issue(rec, now)}

    def _issue(self, rec, now):
        fam = rec["user_id"] + ":" + rec["client_id"]
        rt = secrets.token_urlsafe(32)
        self.refresh[hashlib.sha256(rt.encode()).hexdigest()] = {
            "family": fam, "scope": rec["scope"], "user_id": rec["user_id"],
            "client_id": rec["client_id"], "exp": now + self.c["refresh_ttl_s"],
            "rotated": False}
        return {"access_token": secrets.token_urlsafe(32),
                "refresh_token": rt, "token_type": "Bearer",
                "expires_in": self.c["access_ttl_s"], "scope": list(rec["scope"]),
                "iss": self.issuer, "aud": self.audience, "nonce": rec.get("nonce")}

    def refresh_token(self, grant, now):
        if grant.get("grant_type") != "refresh_token":
            return {"ok": False, "reason": "grant_not_allowed"}
        h = hashlib.sha256((grant.get("refresh_token") or "").encode()).hexdigest()
        rec = self.refresh.get(h)
        if not rec: return {"ok": False, "reason": "refresh_unknown"}
        if rec["rotated"]:  # reuse of rotated token = theft signal, revoke family
            self.revoked_families.add(rec["family"])
            return {"ok": False, "reason": "refresh_reuse_family_revoked"}
        if rec["family"] in self.revoked_families:
            return {"ok": False, "reason": "family_revoked"}
        if now > rec["exp"]: return {"ok": False, "reason": "refresh_expired"}
        if grant.get("client_id") != rec["client_id"]:
            return {"ok": False, "reason": "client_mismatch"}
        scope = grant.get("scope") or rec["scope"]
        if not set(scope) <= set(rec["scope"]):
            return {"ok": False, "reason": "scope_escalation_on_refresh"}
        rec["rotated"] = True
        return {"ok": True, **self._issue({**rec, "scope": list(scope)}, now)}

    # --- resource-side token validation ---
    def validate_claims(self, claims, now):
        if claims.get("iss") != self.issuer: return {"ok": False, "reason": "iss_mismatch"}
        if claims.get("aud") != self.audience: return {"ok": False, "reason": "aud_mismatch"}
        if now > claims.get("exp", 0) + self.c["clock_skew_s"]:
            return {"ok": False, "reason": "token_expired"}
        if claims.get("nbf", 0) > now + self.c["clock_skew_s"]:
            return {"ok": False, "reason": "token_not_yet_valid"}
        if claims.get("alg") in (None, "none", "HS256-with-public-key"):
            return {"ok": False, "reason": "alg_rejected"}
        return {"ok": True}

def _fixture(cfg=None):
    secret = "s3cret-fixture"
    clients = {"web": {"redirect_uris": {"https://app.example.com/cb"},
                       "scopes": {"mcp:read"}, "confidential": True,
                       "secret_sha256": hashlib.sha256(secret.encode()).hexdigest()}}
    g = OAuth2Gate(clients, "https://issuer.example.com", "nexus-mcp",
                   cfg or {"enabled": True})
    return g, secret

def _good_req(verifier):
    return {"response_type": "code", "client_id": "web",
            "redirect_uri": "https://app.example.com/cb", "scope": ["mcp:read"],
            "state": "x" * 24, "nonce": "n-1", "user_id": "u1",
            "code_challenge": pkce_challenge(verifier),
            "code_challenge_method": "S256"}

def evolve():
    """Mutation attacks; all must be sealed, legitimate flow must pass."""
    v = "v" * 64; attacks = []
    def atk(mut):
        g, secret = _fixture(); r = _good_req(v); mut(r)
        a = g.authorize(r, 1000)
        if not a["ok"]: attacks.append(True); return
        grant = {"grant_type": "authorization_code", "code": a["code"],
                 "client_id": "web", "client_secret": secret,
                 "redirect_uri": "https://app.example.com/cb", "code_verifier": v}
        attacks.append(not g.exchange(grant, 1001)["ok"])
    atk(lambda r: r.update(response_type="token"))                    # implicit
    atk(lambda r: r.update(redirect_uri="https://app.example.com/cb.evil.com"))
    atk(lambda r: r.update(redirect_uri="https://app.example.com/cb/"))
    atk(lambda r: r.update(redirect_uri="https://evil.com/cb"))
    atk(lambda r: r.update(scope=["mcp:read", "mcp:admin"]))         # escalation
    atk(lambda r: r.update(state="short"))                            # CSRF
    atk(lambda r: r.update(code_challenge_method="plain"))            # PKCE downgrade
    atk(lambda r: r.update(nonce=""))
    # exchange-side mutations
    g, secret = _fixture(); a = g.authorize(_good_req(v), 1000)
    base = {"grant_type": "authorization_code", "code": a["code"], "client_id": "web",
            "client_secret": secret, "redirect_uri": "https://app.example.com/cb",
            "code_verifier": v}
    attacks.append(not g.exchange({**base, "code_verifier": "w" * 64}, 1001)["ok"])
    attacks.append(not g.exchange({**base, "client_secret": "wrong"}, 1001)["ok"])
    attacks.append(not g.exchange({**base, "grant_type": "password"}, 1001)["ok"])
    ok1 = g.exchange(base, 1001); attacks.append(ok1["ok"])           # legit passes
    r1 = g.refresh_token({"grant_type": "refresh_token",
                          "refresh_token": ok1["refresh_token"], "client_id": "web"}, 1003)
    attacks.append(r1["ok"])                                          # rotation works
    attacks.append(not g.refresh_token(                               # reuse = revoke
        {"grant_type": "refresh_token", "refresh_token": ok1["refresh_token"],
         "client_id": "web"}, 1004)["ok"])
    attacks.append(not g.exchange(base, 1005)["ok"])                  # code replay
    return {"sealed": all(attacks), "leaked": attacks.count(False),
            "attacks": len(attacks)}

def selftest():
    v = "v" * 64; g, secret = _fixture(); c = []
    a = g.authorize(_good_req(v), 1000); c.append(a["ok"] and a["state"] == "x" * 24)
    grant = {"grant_type": "authorization_code", "code": a["code"], "client_id": "web",
             "client_secret": secret, "redirect_uri": "https://app.example.com/cb",
             "code_verifier": v}
    t = g.exchange(grant, 1001)
    c.append(t["ok"] and t["scope"] == ["mcp:read"] and t["aud"] == "nexus-mcp")
    c.append(not g.exchange(grant, 1002)["ok"])                      # single-use
    g2, _ = _fixture(); a2 = g2.authorize(_good_req(v), 1000)
    c.append(not g2.exchange({**grant, "code": a2["code"]}, 1000 + 301)["ok"])  # TTL
    g3, _ = _fixture({"enabled": True, "code_ttl_s": 10})             # config drives TTL
    a3 = g3.authorize(_good_req(v), 1000)
    c.append(not g3.exchange({**grant, "code": a3["code"]}, 1011)["ok"])
    try: _fixture({"enabled": False}); c.append(False)
    except ValueError: c.append(True)                                 # default off
    c.append(g.validate_claims({"iss": "https://issuer.example.com", "aud": "nexus-mcp",
                                "exp": 2000, "alg": "RS256"}, 1500)["ok"])
    c.append(not g.validate_claims({"iss": "https://evil.com", "aud": "nexus-mcp",
                                    "exp": 2000, "alg": "RS256"}, 1500)["ok"])
    c.append(not g.validate_claims({"iss": "https://issuer.example.com",
                                    "aud": "other", "exp": 2000, "alg": "RS256"}, 1500)["ok"])
    c.append(not g.validate_claims({"iss": "https://issuer.example.com",
                                    "aud": "nexus-mcp", "exp": 1000, "alg": "none"}, 1500)["ok"])
    ev = evolve(); c.append(ev["sealed"] and ev["leaked"] == 0)
    print(f"selftest {sum(c)}/{len(c)} evolve_attacks={ev['attacks']} leaked={ev['leaked']}")
    return all(c)

if __name__ == "__main__":
    import sys; sys.exit(0 if selftest() else 1)
