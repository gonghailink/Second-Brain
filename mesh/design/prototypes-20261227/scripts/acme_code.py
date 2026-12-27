#!/usr/bin/env python3
"""ACME certificate issuance hardening (local preparation, fail-closed).

Seals RFC 8555 issuance: directory pinning, JWS account authentication
(kid XOR jwk, alg allowlist, nonce single-use, url binding), order and
identifier validation (wildcard only via dns-01), challenge key
authorization digests, CAA authorization hook, CSR-to-order binding,
key strength, finalization/revocation gates, rate limits via config.
Signature verification is an injected hook; no hook = fail-closed, never
claim verified. No real CA contact. sellable=0, charging=false.
"""
import base64, hashlib, hmac, ipaddress, re

DEFAULTS = {"enabled": False,
            "allowed_algs": ("RS256", "ES256", "EdDSA"),
            "allowed_challenges": ("http-01", "dns-01", "tls-alpn-01"),
            "max_identifiers": 100, "max_orders_per_account_day": 300,
            "max_failed_validations_hour": 5, "nonce_ttl_s": 3600,
            "order_ttl_s": 604800, "min_rsa_bits": 2048,
            "allowed_ec_curves": ("P-256", "P-384"),
            "require_caa": True, "require_terms_agreed": True,
            "allow_ip_identifiers": False,
            "allowed_revocation_reasons": (0, 1, 3, 4, 5, 9, 10)}
_LABEL = re.compile(r"^(?!-)[a-z0-9-]{1,63}(?<!-)$")
_TOKEN = re.compile(r"^[A-Za-z0-9_-]{1,255}$")

def _cfg(cfg):
    c = dict(DEFAULTS); c.update(cfg or {})
    if c["enabled"] is not True:
        raise ValueError("switch_off_fail_closed")
    if not c["allowed_algs"] or "none" in c["allowed_algs"] or \
       any(a.startswith("HS") for a in c["allowed_algs"]):
        raise ValueError("bad_config_alg")  # none/symmetric confusion dead
    for k in ("max_identifiers", "max_orders_per_account_day",
              "max_failed_validations_hour", "nonce_ttl_s", "order_ttl_s",
              "min_rsa_bits"):
        if not isinstance(c[k], int) or isinstance(c[k], bool) or c[k] <= 0:
            raise ValueError("bad_config")
    return c

def _b64url(raw):
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()

def _thumbprint(jwk):
    # RFC 7638 required members, lexicographic, no whitespace.
    req = {"RSA": ("e", "kty", "n"), "EC": ("crv", "kty", "x", "y"),
           "OKP": ("crv", "kty", "x")}.get((jwk or {}).get("kty"))
    if not req or any(not jwk.get(k) for k in req):
        return None
    import json
    canon = json.dumps({k: jwk[k] for k in req}, sort_keys=True,
                       separators=(",", ":")).encode()
    return _b64url(hashlib.sha256(canon).digest())

def valid_dns_name(name, allow_wildcard=False):
    if not isinstance(name, str) or not name or len(name) > 253:
        return False
    n = name.lower()
    if n.endswith(".") or ".." in n or "_" in n or " " in n:
        return False
    if n.startswith("*."):
        if not allow_wildcard:
            return False
        n = n[2:]
    elif "*" in n:
        return False
    labels = n.split(".")
    if len(labels) < 2 or labels[-1].isdigit():
        return False  # need registrable shape; bare TLD / IP-like dead
    if n in ("localhost",) or n.endswith((".local", ".internal", ".corp",
                                          ".home", ".lan", ".invalid",
                                          ".test", ".example")):
        return False  # internal names never publicly issuable
    return all(_LABEL.match(x) for x in labels)

class ACMEGate:
    """directory_url pinned https; accounts={kid:{jwk,status,contact}};
    verify_hook(header, payload, signature, jwk)->bool injected;
    caa_hook(domain, issuer_domain)->bool injected."""
    def __init__(self, directory_url, issuer_domain, accounts=None,
                 verify_hook=None, caa_hook=None, cfg=None):
        self.c = _cfg(cfg)
        if not isinstance(directory_url, str) or \
           not directory_url.startswith("https://") or \
           "#" in directory_url or "?" in directory_url:
            raise ValueError("directory_must_be_pinned_https")
        if not valid_dns_name(issuer_domain or ""):
            raise ValueError("issuer_domain_required")
        self.directory, self.issuer = directory_url, issuer_domain.lower()
        self.accounts = dict(accounts or {})
        self.verify, self.caa = verify_hook, caa_hook
        self.nonces = {}          # nonce -> issued_at
        self.orders = {}          # order_id -> order dict
        self.order_count = {}     # (kid, day) -> n
        self.failed = {}          # (kid, hour) -> n
        self.revoked = set()

    # --- directory pinning ---
    def validate_directory(self, doc):
        if not isinstance(doc, dict):
            return {"ok": False, "reason": "bad_doc"}
        base = self.directory.rsplit("/", 1)[0]
        for k in ("newNonce", "newAccount", "newOrder", "revokeCert",
                  "keyChange"):
            v = doc.get(k)
            if not isinstance(v, str) or not v.startswith(base + "/"):
                return {"ok": False, "reason": f"endpoint_off_directory:{k}"}
        meta = doc.get("meta") or {}
        if meta.get("caaIdentities") is not None and \
           self.issuer not in meta["caaIdentities"]:
            return {"ok": False, "reason": "caa_identity_mismatch"}
        return {"ok": True}

    # --- nonce lifecycle: single use, TTL, unknown dead ---
    def issue_nonce(self, nonce, now):
        if not isinstance(nonce, str) or len(nonce) < 16:
            return {"ok": False, "reason": "weak_nonce"}
        self.nonces[nonce] = now
        return {"ok": True}

    def _spend_nonce(self, nonce, now):
        issued = self.nonces.pop(nonce, None)  # spent even on failure
        if issued is None:
            return "nonce_unknown_or_replayed"
        if now - issued > self.c["nonce_ttl_s"] or now < issued:
            return "nonce_expired"
        return None

    # --- JWS request authentication ---
    def authenticate(self, header, payload, signature, request_url, now,
                     new_account=False):
        if not isinstance(header, dict) or not isinstance(payload, dict):
            return {"ok": False, "reason": "bad_jws"}
        if header.get("alg") not in self.c["allowed_algs"]:
            return {"ok": False, "reason": "alg_not_allowed"}
        kid, jwk = header.get("kid"), header.get("jwk")
        if bool(kid) == bool(jwk):
            return {"ok": False, "reason": "kid_xor_jwk_required"}
        if new_account and kid:
            return {"ok": False, "reason": "new_account_must_carry_jwk"}
        if not new_account and jwk:
            return {"ok": False, "reason": "existing_account_must_use_kid"}
        if header.get("url") != request_url or \
           not str(request_url).startswith("https://"):
            return {"ok": False, "reason": "url_binding_mismatch"}
        err = self._spend_nonce(header.get("nonce"), now)
        if err:
            return {"ok": False, "reason": err}
        if kid:
            acct = self.accounts.get(kid)
            if not acct:
                return {"ok": False, "reason": "unknown_account"}
            if acct.get("status") != "valid":
                return {"ok": False, "reason": "account_not_valid"}
            jwk = acct.get("jwk")
        if _thumbprint(jwk) is None:
            return {"ok": False, "reason": "bad_account_key"}
        if self.verify is None:
            return {"ok": False, "reason": "no_verify_hook_fail_closed"}
        if not self.verify(header, payload, signature, jwk):
            return {"ok": False, "reason": "bad_signature"}
        return {"ok": True, "kid": kid, "thumbprint": _thumbprint(jwk)}

    # --- account creation ---
    def validate_new_account(self, payload, eab_verify_hook=None):
        if not isinstance(payload, dict):
            return {"ok": False, "reason": "bad_payload"}
        if self.c["require_terms_agreed"] and \
           payload.get("termsOfServiceAgreed") is not True:
            return {"ok": False, "reason": "terms_not_agreed"}
        for contact in payload.get("contact") or []:
            if not isinstance(contact, str) or \
               not contact.startswith("mailto:") or \
               "@" not in contact[7:] or " " in contact:
                return {"ok": False, "reason": "bad_contact"}
        if "externalAccountBinding" in payload:
            if eab_verify_hook is None or \
               not eab_verify_hook(payload["externalAccountBinding"]):
                return {"ok": False, "reason": "eab_unverified"}
        if payload.get("onlyReturnExisting") is True:
            return {"ok": False, "reason": "only_return_existing_not_create"}
        return {"ok": True}

    # --- orders ---
    def create_order(self, kid, identifiers, now, day=0):
        acct = self.accounts.get(kid) or {}
        if acct.get("status") != "valid":
            return {"ok": False, "reason": "account_not_valid"}
        if not isinstance(identifiers, list) or not identifiers or \
           len(identifiers) > self.c["max_identifiers"]:
            return {"ok": False, "reason": "identifier_count"}
        seen, norm = set(), []
        for ident in identifiers:
            if not isinstance(ident, dict):
                return {"ok": False, "reason": "bad_identifier"}
            typ, val = ident.get("type"), ident.get("value")
            if typ == "dns":
                if not valid_dns_name(val, allow_wildcard=True):
                    return {"ok": False, "reason": f"bad_dns:{val}"}
                v = val.lower()
            elif typ == "ip":
                if not self.c["allow_ip_identifiers"]:
                    return {"ok": False, "reason": "ip_identifiers_off"}
                try:
                    ip = ipaddress.ip_address(val)
                except Exception:
                    return {"ok": False, "reason": "bad_ip"}
                if not ip.is_global:
                    return {"ok": False, "reason": "non_global_ip"}
                v = str(ip)
            else:
                return {"ok": False, "reason": f"identifier_type:{typ}"}
            if v in seen:
                return {"ok": False, "reason": "duplicate_identifier"}
            seen.add(v); norm.append({"type": typ, "value": v})
        key = (kid, day)
        if self.order_count.get(key, 0) >= \
           self.c["max_orders_per_account_day"]:
            return {"ok": False, "reason": "order_rate_limit"}
        self.order_count[key] = self.order_count.get(key, 0) + 1
        oid = f"ord-{len(self.orders) + 1}"
        self.orders[oid] = {"kid": kid, "identifiers": norm,
                            "status": "pending", "created": now,
                            "expires": now + self.c["order_ttl_s"]}
        return {"ok": True, "order_id": oid, "identifiers": norm}

    # --- challenges ---
    def key_authorization(self, token, thumbprint):
        if not _TOKEN.match(token or "") or not thumbprint:
            return None
        return f"{token}.{thumbprint}"

    def dns01_txt(self, token, thumbprint):
        ka = self.key_authorization(token, thumbprint)
        if ka is None:
            return None
        return _b64url(hashlib.sha256(ka.encode()).digest())

    def validate_challenge(self, ident, challenge_type, token, thumbprint,
                           presented, kid=None, hour=0):
        """presented: http-01 body / dns-01 TXT value / tls-alpn-01 SAN."""
        if challenge_type not in self.c["allowed_challenges"]:
            return {"ok": False, "reason": "challenge_not_allowed"}
        name = (ident or {}).get("value", "")
        wildcard = name.startswith("*.")
        if wildcard and challenge_type != "dns-01":
            return {"ok": False, "reason": "wildcard_requires_dns01"}
        ka = self.key_authorization(token, thumbprint)
        if ka is None:
            return {"ok": False, "reason": "bad_token"}
        if challenge_type == "http-01":
            ok = isinstance(presented, str) and \
                hmac.compare_digest(presented.strip(), ka)
        elif challenge_type == "dns-01":
            ok = isinstance(presented, str) and \
                hmac.compare_digest(presented.strip(),
                                    self.dns01_txt(token, thumbprint))
        else:  # tls-alpn-01: presented SAN must be the exact name
            ok = presented == name and not wildcard
        if not ok:
            if kid is not None:
                k = (kid, hour)
                self.failed[k] = self.failed.get(k, 0) + 1
                if self.failed[k] > self.c["max_failed_validations_hour"]:
                    return {"ok": False, "reason": "failed_validation_limit"}
            return {"ok": False, "reason": "challenge_mismatch"}
        return {"ok": True}

    def check_caa(self, domain):
        if not self.c["require_caa"]:
            return {"ok": True, "skipped": True}
        if self.caa is None:
            return {"ok": False, "reason": "no_caa_hook_fail_closed"}
        bare = domain[2:] if domain.startswith("*.") else domain
        if not self.caa(bare, self.issuer):
            return {"ok": False, "reason": "caa_forbids_issuer"}
        return {"ok": True}

    # --- finalization: CSR must match order exactly ---
    def finalize(self, order_id, csr_sans, csr_key, now):
        order = self.orders.get(order_id)
        if not order:
            return {"ok": False, "reason": "unknown_order"}
        if order["status"] != "ready":
            return {"ok": False, "reason": f"order_not_ready:{order['status']}"}
        if now > order["expires"]:
            order["status"] = "invalid"
            return {"ok": False, "reason": "order_expired"}
        want = sorted(i["value"] for i in order["identifiers"])
        got = sorted(str(s).lower() for s in (csr_sans or []))
        if got != want:
            return {"ok": False, "reason": "csr_san_mismatch_order"}
        key = csr_key or {}
        if key.get("kty") == "RSA":
            if not isinstance(key.get("bits"), int) or \
               key["bits"] < self.c["min_rsa_bits"]:
                return {"ok": False, "reason": "rsa_key_too_small"}
        elif key.get("kty") == "EC":
            if key.get("crv") not in self.c["allowed_ec_curves"]:
                return {"ok": False, "reason": "ec_curve_not_allowed"}
        elif key.get("kty") == "OKP":
            if key.get("crv") != "Ed25519":
                return {"ok": False, "reason": "okp_curve_not_allowed"}
        else:
            return {"ok": False, "reason": "csr_key_type"}
        for ident in order["identifiers"]:
            if ident["type"] == "dns":
                r = self.check_caa(ident["value"])
                if not r["ok"]:
                    return r
        order["status"] = "valid"
        return {"ok": True, "sans": want}

    def mark_ready(self, order_id):
        order = self.orders.get(order_id)
        if not order or order["status"] != "pending":
            return {"ok": False, "reason": "order_not_pending"}
        order["status"] = "ready"
        return {"ok": True}

    # --- revocation / key rollover / deactivation ---
    def revoke(self, cert_id, reason, by_account_kid=None, cert_kid=None,
               cert_key_proof=False):
        if reason not in self.c["allowed_revocation_reasons"]:
            return {"ok": False, "reason": "revocation_reason_not_allowed"}
        if cert_id in self.revoked:
            return {"ok": False, "reason": "already_revoked"}
        if not cert_key_proof and by_account_kid != cert_kid:
            return {"ok": False, "reason": "revoker_not_authorized"}
        self.revoked.add(cert_id)
        return {"ok": True}

    def key_rollover(self, kid, old_jwk, new_jwk):
        acct = self.accounts.get(kid) or {}
        if acct.get("status") != "valid":
            return {"ok": False, "reason": "account_not_valid"}
        if _thumbprint(old_jwk) != _thumbprint(acct.get("jwk")):
            return {"ok": False, "reason": "old_key_mismatch"}
        if _thumbprint(new_jwk) is None or \
           _thumbprint(new_jwk) == _thumbprint(old_jwk):
            return {"ok": False, "reason": "new_key_bad_or_same"}
        acct["jwk"] = new_jwk
        return {"ok": True}

    def deactivate(self, kid):
        acct = self.accounts.get(kid)
        if not acct or acct.get("status") != "valid":
            return {"ok": False, "reason": "account_not_valid"}
        acct["status"] = "deactivated"
        return {"ok": True}

def _fixture(cfg=None):
    jwk = {"kty": "EC", "crv": "P-256", "x": "x1", "y": "y1"}
    return ACMEGate(
        "https://ca.example.com/acme/directory", "ca.example.com",
        accounts={"acct-1": {"jwk": jwk, "status": "valid"}},
        verify_hook=lambda h, p, s, j: s == "sig-ok",
        caa_hook=lambda d, i: d != "blocked.example.org",
        cfg={"enabled": True, **(cfg or {})})

def evolve():
    """Mutation attacks: every one must be refused (sealed, leaked=0)."""
    g = _fixture(); jwk = g.accounts["acct-1"]["jwk"]
    tp = _thumbprint(jwk); attacks = []
    def auth(hdr, url="https://ca.example.com/acme/new-order", sig="sig-ok",
             nonce="nonce-0123456789abcdef", new=False):
        g.issue_nonce(nonce, 1000)
        return g.authenticate(hdr, {}, sig, url, 1100, new_account=new)
    base = {"alg": "ES256", "kid": "acct-1",
            "url": "https://ca.example.com/acme/new-order",
            "nonce": "nonce-0123456789abcdef"}
    attacks.append(("alg_none", auth({**base, "alg": "none"})))
    attacks.append(("alg_hs_confusion", auth({**base, "alg": "HS256"})))
    attacks.append(("kid_and_jwk", auth({**base, "jwk": jwk})))
    attacks.append(("neither_kid_jwk",
                    auth({k: v for k, v in base.items() if k != "kid"})))
    attacks.append(("url_mismatch",
                    auth(base, url="https://ca.example.com/acme/other")))
    attacks.append(("bad_signature", auth(base, sig="sig-bad")))
    attacks.append(("unknown_account", auth({**base, "kid": "acct-x"})))
    g.issue_nonce("nonce-replay-0123456789", 1000)
    hdr = {**base, "nonce": "nonce-replay-0123456789"}
    g.authenticate(hdr, {}, "sig-ok", base["url"], 1100)
    attacks.append(("nonce_replay",
                    g.authenticate(hdr, {}, "sig-ok", base["url"], 1100)))
    attacks.append(("nonce_unknown",
                    g.authenticate({**base, "nonce": "nonce-never-issued-00"},
                                   {}, "sig-ok", base["url"], 1100)))
    attacks.append(("wildcard_http01", g.validate_challenge(
        {"type": "dns", "value": "*.example.com"}, "http-01",
        "tok_abc-123", tp, g.key_authorization("tok_abc-123", tp))))
    attacks.append(("internal_name_order", g.create_order(
        "acct-1", [{"type": "dns", "value": "db.corp.internal"}], 1000)))
    attacks.append(("ip_identifier_off", g.create_order(
        "acct-1", [{"type": "ip", "value": "8.8.8.8"}], 1000)))
    attacks.append(("duplicate_identifier", g.create_order(
        "acct-1", [{"type": "dns", "value": "a.example.com"},
                   {"type": "dns", "value": "A.example.com"}], 1000)))
    attacks.append(("caa_blocked", g.check_caa("blocked.example.org")))
    r = g.create_order("acct-1", [{"type": "dns",
                                   "value": "www.example.com"}], 1000)
    g.mark_ready(r["order_id"])
    attacks.append(("csr_extra_san", g.finalize(
        r["order_id"], ["www.example.com", "evil.example.com"],
        {"kty": "EC", "crv": "P-256"}, 1100)))
    attacks.append(("csr_weak_rsa", g.finalize(
        r["order_id"], ["www.example.com"], {"kty": "RSA", "bits": 1024},
        1100)))
    attacks.append(("revoke_unauthorized",
                    g.revoke("cert-1", 1, by_account_kid="acct-x",
                             cert_kid="acct-1")))
    attacks.append(("terms_not_agreed",
                    g.validate_new_account({"contact": []})))
    leaked = [n for n, r in attacks if r.get("ok")]
    return {"sealed": not leaked, "leaked": len(leaked),
            "attacks": len(attacks), "names": [n for n, _ in attacks]}

def selftest():
    g = _fixture(); c = []
    jwk = g.accounts["acct-1"]["jwk"]; tp = _thumbprint(jwk)
    c.append(g.validate_directory(
        {"newNonce": "https://ca.example.com/acme/new-nonce",
         "newAccount": "https://ca.example.com/acme/new-account",
         "newOrder": "https://ca.example.com/acme/new-order",
         "revokeCert": "https://ca.example.com/acme/revoke-cert",
         "keyChange": "https://ca.example.com/acme/key-change",
         "meta": {"caaIdentities": ["ca.example.com"]}})["ok"])
    g.issue_nonce("nonce-0123456789abcdef", 1000)
    c.append(g.authenticate(
        {"alg": "ES256", "kid": "acct-1",
         "url": "https://ca.example.com/acme/new-order",
         "nonce": "nonce-0123456789abcdef"}, {}, "sig-ok",
        "https://ca.example.com/acme/new-order", 1100)["ok"])
    c.append(g.validate_new_account(
        {"termsOfServiceAgreed": True,
         "contact": ["mailto:ops@example.com"]})["ok"])
    r = g.create_order("acct-1",
                       [{"type": "dns", "value": "*.example.com"},
                        {"type": "dns", "value": "example.com"}], 1000)
    c.append(r["ok"])
    txt = g.dns01_txt("tok_abc-123", tp)
    c.append(g.validate_challenge({"type": "dns", "value": "*.example.com"},
                                  "dns-01", "tok_abc-123", tp, txt)["ok"])
    c.append(g.validate_challenge(
        {"type": "dns", "value": "example.com"}, "http-01", "tok_abc-123",
        tp, g.key_authorization("tok_abc-123", tp))["ok"])
    c.append(g.mark_ready(r["order_id"])["ok"])
    c.append(g.finalize(r["order_id"], ["example.com", "*.example.com"],
                        {"kty": "EC", "crv": "P-384"}, 1100)["ok"])
    c.append(g.revoke("cert-9", 1, by_account_kid="acct-1",
                      cert_kid="acct-1")["ok"])
    c.append(g.key_rollover("acct-1", jwk,
                            {"kty": "EC", "crv": "P-256",
                             "x": "x2", "y": "y2"})["ok"])
    try:
        _fixture({"enabled": False}); c.append(False)
    except ValueError:
        c.append(True)                       # default off fail-closed
    g2 = _fixture({"max_identifiers": 1})    # config drives, not hard-coded
    c.append(not g2.create_order(
        "acct-1", [{"type": "dns", "value": "a.example.com"},
                   {"type": "dns", "value": "b.example.com"}], 1000)["ok"])
    ev = evolve(); c.append(ev["sealed"] and ev["leaked"] == 0)
    print(f"selftest {sum(c)}/{len(c)} evolve_attacks={ev['attacks']} "
          f"leaked={ev['leaked']}")
    return all(c)

if __name__ == "__main__":
    import sys; sys.exit(0 if selftest() else 1)
