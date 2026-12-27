#!/usr/bin/env python3
"""WebAuthn / passkey hardening (local preparation, fail-closed).

Seals the relying-party verification surface: single-use short-lived
challenges bound to ceremony+user, exact RP ID and origin, clientData
type/challenge/crossOrigin checks, authenticatorData RP-hash + UP/UV
flags, backup-eligibility policy, sign-count clone detection, credential
uniqueness/user-handle binding, COSE algorithm and attestation-format
whitelists. Signature/attestation cryptography is delegated to injected
verifier callables -- no verifier configured means reject, never accept
unverified. Thresholds via config injection. sellable=0, charging=false.
"""
import base64, hashlib, hmac, json, secrets

DEFAULTS = {"enabled": False, "challenge_ttl_s": 120, "challenge_bytes": 32,
            "require_uv": True, "allow_backup_eligible": True,
            "require_backup_state_if_eligible": False,
            "allowed_algs": (-7, -8, -257),          # ES256, EdDSA, RS256
            "allowed_attestation": ("none", "packed", "fido-u2f", "tpm",
                                    "android-key", "apple"),
            "max_credential_id_len": 1023, "max_user_handle_len": 64}

def _cfg(cfg):
    c = dict(DEFAULTS); c.update(cfg or {})
    if c["enabled"] is not True: raise ValueError("switch_off_fail_closed")
    for k in ("challenge_ttl_s", "challenge_bytes",
              "max_credential_id_len", "max_user_handle_len"):
        if not isinstance(c[k], (int, float)) or isinstance(c[k], bool) or c[k] <= 0:
            raise ValueError("bad_config")
    if c["challenge_bytes"] < 16: raise ValueError("challenge_too_short")
    return c

def _b64url(raw): return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()
def _unb64url(s):
    if not isinstance(s, str) or not s: return None
    try: return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))
    except Exception: return None

class WebAuthnGate:
    """rp_id exact (e.g. app.example.com); origins exact https set.
    verify_signature(credential, auth_data, client_data_hash, signature)->bool
    verify_attestation(fmt, att_stmt, auth_data, client_data_hash)->bool
    Both injected; missing verifier = fail-closed reject."""
    def __init__(self, rp_id, origins, cfg=None, verify_signature=None,
                 verify_attestation=None):
        self.c = _cfg(cfg)
        if not rp_id or "/" in rp_id or ":" in rp_id or rp_id != rp_id.lower():
            raise ValueError("bad_rp_id")
        if not origins or any(not o.startswith("https://") for o in origins):
            raise ValueError("origins_must_be_https")
        self.rp_id, self.origins = rp_id, set(origins)
        self.verify_signature = verify_signature
        self.verify_attestation = verify_attestation
        self.challenges = {}    # sha256(challenge) -> record
        self.credentials = {}   # credential_id(bytes) -> record

    # --- challenge issuance: bound to ceremony and user, single-use ---
    def issue_challenge(self, ceremony, user_id, now):
        if ceremony not in ("create", "get") or not user_id:
            return {"ok": False, "reason": "bad_ceremony_or_user"}
        raw = secrets.token_bytes(int(self.c["challenge_bytes"]))
        self.challenges[hashlib.sha256(raw).hexdigest()] = {
            "ceremony": ceremony, "user_id": user_id,
            "exp": now + self.c["challenge_ttl_s"], "used": False}
        return {"ok": True, "challenge": _b64url(raw),
                "rp_id": self.rp_id, "timeout_ms": int(self.c["challenge_ttl_s"] * 1000)}

    def _take_challenge(self, ceremony, user_id, challenge_b64, now):
        raw = _unb64url(challenge_b64)
        if raw is None or len(raw) < 16: return "challenge_malformed"
        rec = self.challenges.get(hashlib.sha256(raw).hexdigest())
        if not rec: return "challenge_unknown"
        if rec["used"]: return "challenge_replay"
        rec["used"] = True                      # burn on first presentation
        if now > rec["exp"]: return "challenge_expired"
        if rec["ceremony"] != ceremony: return "challenge_ceremony_mismatch"
        if user_id is not None and rec["user_id"] != user_id:
            return "challenge_user_mismatch"
        return None

    def _client_data(self, client_data_json, ceremony, user_id, now):
        try: cd = json.loads(client_data_json)
        except Exception: return None, "client_data_not_json"
        if not isinstance(cd, dict): return None, "client_data_not_object"
        if cd.get("type") != "webauthn." + ceremony:
            return None, "client_data_type_mismatch"
        if cd.get("origin") not in self.origins:
            return None, "origin_not_exact"      # subdomain/suffix games dead
        if cd.get("crossOrigin") is not False:
            return None, "cross_origin_rejected"
        err = self._take_challenge(ceremony, user_id, cd.get("challenge"), now)
        if err: return None, err
        return cd, None

    def _auth_data(self, auth_data):
        """Parse rpIdHash(32)+flags(1)+signCount(4); attested data optional."""
        if not isinstance(auth_data, (bytes, bytearray)) or len(auth_data) < 37:
            return None, "auth_data_too_short"
        if not hmac.compare_digest(bytes(auth_data[:32]),
                                   hashlib.sha256(self.rp_id.encode()).digest()):
            return None, "rp_id_hash_mismatch"   # credential for another RP dead
        flags = auth_data[32]
        up, uv = bool(flags & 0x01), bool(flags & 0x04)
        be, bs = bool(flags & 0x08), bool(flags & 0x10)
        at, ed = bool(flags & 0x40), bool(flags & 0x80)
        if not up: return None, "user_presence_required"
        if self.c["require_uv"] and not uv:
            return None, "user_verification_required"
        if be and not self.c["allow_backup_eligible"]:
            return None, "backup_eligible_not_allowed"
        if bs and not be: return None, "backup_state_without_eligible"
        if be and self.c["require_backup_state_if_eligible"] and not bs:
            return None, "backup_state_required"
        sign_count = int.from_bytes(auth_data[33:37], "big")
        return {"flags": flags, "uv": uv, "be": be, "bs": bs, "at": at,
                "ed": ed, "sign_count": sign_count}, None

    # --- registration ---
    def register(self, resp, user_id, now):
        """resp: credential_id(b64url), client_data_json(bytes), auth_data(bytes),
        attestation_format, attestation_statement, public_key_alg,
        user_handle(b64url|None)"""
        cred_id = _unb64url(resp.get("credential_id"))
        if cred_id is None or not (1 <= len(cred_id) <= self.c["max_credential_id_len"]):
            return {"ok": False, "reason": "credential_id_bad"}
        if cred_id in self.credentials:
            return {"ok": False, "reason": "credential_already_registered"}
        if resp.get("public_key_alg") not in self.c["allowed_algs"]:
            return {"ok": False, "reason": "cose_alg_not_allowed"}
        fmt = resp.get("attestation_format")
        if fmt not in self.c["allowed_attestation"]:
            return {"ok": False, "reason": "attestation_format_not_allowed"}
        uh = resp.get("user_handle")
        if uh is not None:
            raw_uh = _unb64url(uh)
            if raw_uh is None or len(raw_uh) > self.c["max_user_handle_len"]:
                return {"ok": False, "reason": "user_handle_bad"}
        cd, err = self._client_data(resp.get("client_data_json"), "create", user_id, now)
        if err: return {"ok": False, "reason": err}
        ad, err = self._auth_data(resp.get("auth_data"))
        if err: return {"ok": False, "reason": err}
        if not ad["at"]:
            return {"ok": False, "reason": "attested_credential_data_missing"}
        if fmt != "none":
            if self.verify_attestation is None:
                return {"ok": False, "reason": "no_attestation_verifier_fail_closed"}
            cdh = hashlib.sha256(resp["client_data_json"]).digest()
            if not self.verify_attestation(fmt, resp.get("attestation_statement"),
                                           bytes(resp["auth_data"]), cdh):
                return {"ok": False, "reason": "attestation_invalid"}
        self.credentials[cred_id] = {"user_id": user_id, "user_handle": uh,
                                     "alg": resp["public_key_alg"],
                                     "sign_count": ad["sign_count"],
                                     "be": ad["be"], "revoked": False}
        return {"ok": True, "credential_id": resp["credential_id"]}

    # --- authentication ---
    def authenticate(self, resp, now, expected_user_id=None):
        """resp: credential_id, client_data_json, auth_data, signature(bytes),
        user_handle(b64url|None)"""
        cred_id = _unb64url(resp.get("credential_id"))
        cred = self.credentials.get(cred_id) if cred_id else None
        if not cred or cred["revoked"]:
            return {"ok": False, "reason": "unknown_or_revoked_credential"}
        if expected_user_id is not None and cred["user_id"] != expected_user_id:
            return {"ok": False, "reason": "credential_user_mismatch"}
        uh = resp.get("user_handle")
        if uh is not None and cred["user_handle"] is not None and \
                not hmac.compare_digest(uh, cred["user_handle"]):
            return {"ok": False, "reason": "user_handle_mismatch"}
        cd, err = self._client_data(resp.get("client_data_json"), "get",
                                    expected_user_id, now)
        if err: return {"ok": False, "reason": err}
        ad, err = self._auth_data(resp.get("auth_data"))
        if err: return {"ok": False, "reason": err}
        if ad["at"]:
            return {"ok": False, "reason": "attested_data_in_assertion"}
        # clone detection: counter must advance (both-zero = no counter, allowed)
        if not (ad["sign_count"] == 0 and cred["sign_count"] == 0) and \
                ad["sign_count"] <= cred["sign_count"]:
            cred["revoked"] = True               # cloned authenticator: kill it
            return {"ok": False, "reason": "sign_count_clone_detected_revoked"}
        if self.verify_signature is None:
            return {"ok": False, "reason": "no_signature_verifier_fail_closed"}
        cdh = hashlib.sha256(resp["client_data_json"]).digest()
        if not self.verify_signature(cred, bytes(resp["auth_data"]), cdh,
                                     resp.get("signature")):
            return {"ok": False, "reason": "signature_invalid"}
        cred["sign_count"] = ad["sign_count"]
        return {"ok": True, "user_id": cred["user_id"], "uv": ad["uv"]}

    def revoke(self, credential_id_b64):
        cred_id = _unb64url(credential_id_b64)
        if cred_id in self.credentials:
            self.credentials[cred_id]["revoked"] = True; return True
        return False

# --- fixtures: HMAC stands in for ES256 verify in selftest only ---
_KEY = b"selftest-authenticator-key"
def _sign(auth_data, cdh): return hmac.new(_KEY, auth_data + cdh, hashlib.sha256).digest()
def _verifier(cred, auth_data, cdh, sig):
    return isinstance(sig, (bytes, bytearray)) and \
        hmac.compare_digest(bytes(sig), _sign(auth_data, cdh))

def _auth_data(rp_id="app.example.com", flags=0x01 | 0x04 | 0x40, count=1):
    return hashlib.sha256(rp_id.encode()).digest() + bytes([flags]) + \
        count.to_bytes(4, "big") + b"\x00" * 16

def _client_data(ceremony, challenge, origin="https://app.example.com", cross=False):
    return json.dumps({"type": "webauthn." + ceremony, "challenge": challenge,
                       "origin": origin, "crossOrigin": cross}).encode()

def _fixture(cfg=None):
    return WebAuthnGate("app.example.com", {"https://app.example.com"},
                        cfg or {"enabled": True}, verify_signature=_verifier)

def _registered(cfg=None):
    g = _fixture(cfg)
    ch = g.issue_challenge("create", "user1", 1000)["challenge"]
    cred_id = _b64url(b"cred-1")
    r = g.register({"credential_id": cred_id,
                    "client_data_json": _client_data("create", ch),
                    "auth_data": _auth_data(count=1),
                    "attestation_format": "none", "attestation_statement": {},
                    "public_key_alg": -7, "user_handle": _b64url(b"uh1")},
                   "user1", 1001)
    assert r["ok"], r
    return g, cred_id

def _assertion(g, cred_id, count=2, now=1002, **over):
    ch = g.issue_challenge("get", "user1", now)["challenge"]
    cd = _client_data("get", over.pop("challenge", ch),
                      origin=over.pop("origin", "https://app.example.com"),
                      cross=over.pop("cross", False))
    ad = over.pop("auth_data", _auth_data(flags=0x01 | 0x04, count=count))
    resp = {"credential_id": cred_id, "client_data_json": cd, "auth_data": ad,
            "signature": _sign(ad, hashlib.sha256(cd).digest()),
            "user_handle": _b64url(b"uh1")}
    resp.update(over); return resp

def evolve():
    attacks = []
    g, cid = _registered()
    attacks.append(g.authenticate(_assertion(g, cid), 1003)["ok"])   # legit passes
    g, cid = _registered()                                            # replay challenge
    resp = _assertion(g, cid); g.authenticate(resp, 1003)
    attacks.append(not g.authenticate(resp, 1004)["ok"])
    g, cid = _registered()                                            # evil origin
    attacks.append(not g.authenticate(
        _assertion(g, cid, origin="https://app.example.com.evil.com"), 1003)["ok"])
    g, cid = _registered()                                            # crossOrigin
    attacks.append(not g.authenticate(_assertion(g, cid, cross=True), 1003)["ok"])
    g, cid = _registered()                                            # wrong RP hash
    attacks.append(not g.authenticate(_assertion(g, cid, auth_data=_auth_data(
        rp_id="evil.com", flags=0x01 | 0x04, count=2)), 1003)["ok"])
    g, cid = _registered()                                            # no UV
    attacks.append(not g.authenticate(_assertion(g, cid, auth_data=_auth_data(
        flags=0x01, count=2)), 1003)["ok"])
    g, cid = _registered()                                            # no UP
    attacks.append(not g.authenticate(_assertion(g, cid, auth_data=_auth_data(
        flags=0x04, count=2)), 1003)["ok"])
    g, cid = _registered()                                            # clone counter
    attacks.append(not g.authenticate(_assertion(g, cid, count=1), 1003)["ok"])
    attacks.append(not g.authenticate(_assertion(g, cid, count=9), 1004)["ok"])  # revoked
    g, cid = _registered()                                            # bad signature
    attacks.append(not g.authenticate(
        _assertion(g, cid, signature=b"\x00" * 32), 1003)["ok"])
    g, cid = _registered()                                            # unknown cred
    attacks.append(not g.authenticate(_assertion(g, _b64url(b"nope")), 1003)["ok"])
    g, cid = _registered()                                            # user mismatch
    attacks.append(not g.authenticate(_assertion(g, cid), 1003,
                                      expected_user_id="user2")["ok"])
    g, cid = _registered()                                            # expired challenge
    resp = _assertion(g, cid, now=1002)
    attacks.append(not g.authenticate(resp, 1002 + 121)["ok"])
    g = _fixture()                                                    # weak alg register
    ch = g.issue_challenge("create", "user1", 1000)["challenge"]
    attacks.append(not g.register(
        {"credential_id": _b64url(b"c2"), "client_data_json": _client_data("create", ch),
         "auth_data": _auth_data(), "attestation_format": "none",
         "attestation_statement": {}, "public_key_alg": -65535,
         "user_handle": None}, "user1", 1001)["ok"])
    g = _fixture()                                                    # packed w/o verifier
    ch = g.issue_challenge("create", "user1", 1000)["challenge"]
    attacks.append(not g.register(
        {"credential_id": _b64url(b"c3"), "client_data_json": _client_data("create", ch),
         "auth_data": _auth_data(), "attestation_format": "packed",
         "attestation_statement": {}, "public_key_alg": -7,
         "user_handle": None}, "user1", 1001)["ok"])
    return {"sealed": all(attacks), "leaked": attacks.count(False),
            "attacks": len(attacks)}

def selftest():
    c = []
    g, cid = _registered(); c.append(g.authenticate(_assertion(g, cid), 1003)["ok"])
    g, cid = _registered()                                            # counter advances
    c.append(g.authenticate(_assertion(g, cid, count=5), 1003)["ok"])
    c.append(g.authenticate(_assertion(g, cid, count=6, now=1004), 1005)["ok"])
    try: _fixture({"enabled": False}); c.append(False)
    except ValueError: c.append(True)                                 # default off
    g, cid = _registered({"enabled": True, "challenge_ttl_s": 10})    # config drives TTL
    resp = _assertion(g, cid, now=1002)
    c.append(not g.authenticate(resp, 1013)["ok"])
    g, cid = _registered({"enabled": True, "require_uv": False})     # config relaxes UV
    c.append(g.authenticate(_assertion(g, cid, auth_data=_auth_data(
        flags=0x01, count=2)), 1003)["ok"])
    g, cid = _registered(); g.revoke(cid)                             # revoked dead
    c.append(not g.authenticate(_assertion(g, cid), 1003)["ok"])
    g = WebAuthnGate("app.example.com", {"https://app.example.com"},
                     {"enabled": True})                               # no verifier
    ch = g.issue_challenge("create", "user1", 1000)["challenge"]
    g.register({"credential_id": cid, "client_data_json": _client_data("create", ch),
                "auth_data": _auth_data(), "attestation_format": "none",
                "attestation_statement": {}, "public_key_alg": -8,
                "user_handle": None}, "user1", 1001)
    ch = g.issue_challenge("get", "user1", 1002)["challenge"]
    cd = _client_data("get", ch); ad = _auth_data(flags=0x01 | 0x04, count=2)
    c.append(not g.authenticate({"credential_id": cid, "client_data_json": cd,
                                 "auth_data": ad, "signature": b"x",
                                 "user_handle": None}, 1003)["ok"])
    ev = evolve(); c.append(ev["sealed"] and ev["leaked"] == 0)
    print(f"selftest {sum(c)}/{len(c)} evolve_attacks={ev['attacks']} leaked={ev['leaked']}")
    return all(c)

if __name__ == "__main__":
    import sys; sys.exit(0 if selftest() else 1)
