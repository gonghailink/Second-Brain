#!/usr/bin/env python3
"""DANE / TLSA hardening (local preparation, fail-closed).

Seals RFC 6698 TLSA + RFC 7671 (generic DANE) + RFC 7672 (DANE for
SMTP): TLSA owner-name construction, usage/selector/matching-type
allowlists, association-data shape, DNSSEC validation requirement
(bogus = hard fail, insecure never silently trusted), certificate
association matching (constant-time), TA-usage chain verification via
injected hook (no hook = fail-closed, never claim verified), hostname
SAN binding, downgrade protection (TLSA present => TLS mandatory, no
plaintext / unauthenticated fallback), MX-host rules, and rollover
pre-publication. No real DNS lookup. sellable=0, charging=false.
"""
import hashlib, hmac, re

DEFAULTS = {"enabled": False,
            "allowed_usages": (0, 1, 2, 3),        # PKIX-TA/EE, DANE-TA/EE
            "smtp_usages": (2, 3),                 # RFC 7672: DANE-TA/EE only
            "allowed_selectors": (0, 1),           # cert, SPKI
            "allowed_matching": (0, 1, 2),         # full, SHA-256, SHA-512
            "allowed_protos": ("tcp", "udp", "sctp"),
            "dnssec_algs": (8, 13, 14, 15, 16),    # RSA/SHA256, ECDSA, EdDSA
            "ds_digest_types": (2, 4),             # SHA-256, SHA-384 (not SHA-1)
            "require_dnssec": True,
            "require_san_match": True,
            "max_records": 16, "min_ttl_s": 60, "max_ttl_s": 86400,
            "max_association_bytes": 8192,
            "rollover_min_prepublish_s": None}     # None => >= old TTL
_LABEL = re.compile(r"^(?!-)[a-z0-9-]{1,63}(?<!-)$")
_HEX = re.compile(r"^[0-9a-fA-F]+$")

def _cfg(cfg):
    c = dict(DEFAULTS); c.update(cfg or {})
    if c["enabled"] is not True:
        raise ValueError("switch_off_fail_closed")
    if not c["allowed_usages"] or any(u not in (0, 1, 2, 3)
                                      for u in c["allowed_usages"]):
        raise ValueError("bad_config_usage")
    if any(u not in (2, 3) for u in c["smtp_usages"]):
        raise ValueError("bad_config_smtp_usage")   # PKIX usages dead in SMTP
    if any(a in (1, 3, 5, 6, 7, 10, 12) for a in c["dnssec_algs"]):
        raise ValueError("bad_config_dnssec_alg")   # SHA-1/GOST/weak dead
    if 1 in c["ds_digest_types"]:
        raise ValueError("bad_config_ds_digest")    # DS SHA-1 dead
    for k in ("max_records", "min_ttl_s", "max_ttl_s",
              "max_association_bytes"):
        if not isinstance(c[k], int) or isinstance(c[k], bool) or c[k] <= 0:
            raise ValueError("bad_config")
    if c["min_ttl_s"] > c["max_ttl_s"]:
        raise ValueError("bad_config_ttl")
    return c

def _fail(reason):
    return {"ok": False, "reason": reason}

def valid_host(host):
    if not isinstance(host, str) or not host or len(host) > 253:
        return False
    h = host.lower().rstrip(".")
    if h != host.lower() or ".." in h or "_" in h or " " in h or "*" in h:
        return False
    labels = h.split(".")
    if len(labels) < 2 or labels[-1].isdigit():
        return False                      # bare TLD / IP literal dead
    if h == "localhost" or h.endswith((".local", ".internal", ".corp",
                                       ".home", ".lan", ".invalid",
                                       ".test", ".example")):
        return False
    return all(_LABEL.match(x) for x in labels)

def _san_match(host, sans):
    h = host.lower()
    for san in sans or ():
        if not isinstance(san, str):
            continue
        s = san.lower()
        if s == h:
            return True
        if s.startswith("*.") and h.count(".") == s.count(".") \
                and h.split(".", 1)[1] == s[2:] and valid_host(s[2:]):
            return True                   # single-label wildcard only
    return False

class DANEGate:
    """chain_hook(usage, cert, anchor_der)->bool injected for TA usages
    (0 PKIX-TA, 2 DANE-TA); EE usages (1, 3) match the end-entity cert
    or its SPKI directly. Cert dict: {der, spki_der, san, not_before,
    not_after, chain: [{der, spki_der}, ...]} (chain[0] = issuing CA)."""
    def __init__(self, cfg=None, chain_hook=None):
        self.c = _cfg(cfg)
        self.chain_hook = chain_hook

    # --- owner name -------------------------------------------------
    def tlsa_owner(self, host, port, proto="tcp"):
        if not valid_host(host):
            return _fail("bad_host")
        if not isinstance(port, int) or isinstance(port, bool) \
                or not 1 <= port <= 65535:
            return _fail("bad_port")
        if proto not in self.c["allowed_protos"]:
            return _fail("bad_proto")
        return {"ok": True, "owner": f"_{port}._{proto}.{host.lower()}"}

    # --- record shape -----------------------------------------------
    def validate_record(self, rec, smtp=False):
        if not isinstance(rec, dict):
            return _fail("bad_record")
        usage, selector, matching = (rec.get("usage"), rec.get("selector"),
                                     rec.get("matching_type"))
        for v in (usage, selector, matching):
            if not isinstance(v, int) or isinstance(v, bool):
                return _fail("bad_record_field")
        allowed = self.c["smtp_usages"] if smtp else self.c["allowed_usages"]
        if usage not in allowed:
            return _fail("usage_not_allowed")
        if selector not in self.c["allowed_selectors"]:
            return _fail("selector_not_allowed")
        if matching not in self.c["allowed_matching"]:
            return _fail("matching_not_allowed")
        data = rec.get("association")
        if isinstance(data, str):
            if not data or len(data) % 2 or not _HEX.match(data):
                return _fail("bad_association_hex")
            try:
                data = bytes.fromhex(data)
            except ValueError:
                return _fail("bad_association_hex")
        if not isinstance(data, (bytes, bytearray)) or not data:
            return _fail("bad_association")
        data = bytes(data)
        if len(data) > self.c["max_association_bytes"]:
            return _fail("association_too_large")
        if matching == 1 and len(data) != 32:
            return _fail("sha256_length")
        if matching == 2 and len(data) != 64:
            return _fail("sha512_length")
        ttl = rec.get("ttl")
        if ttl is not None and (not isinstance(ttl, int)
                                or isinstance(ttl, bool)
                                or not self.c["min_ttl_s"] <= ttl
                                <= self.c["max_ttl_s"]):
            return _fail("bad_ttl")
        return {"ok": True, "association": data}

    def validate_rrset(self, records, smtp=False):
        if not isinstance(records, (list, tuple)) or not records:
            return _fail("empty_rrset")
        if len(records) > self.c["max_records"]:
            return _fail("too_many_records")
        seen = set()
        for rec in records:
            r = self.validate_record(rec, smtp=smtp)
            if not r["ok"]:
                return r
            key = (rec["usage"], rec["selector"], rec["matching_type"],
                   r["association"])
            if key in seen:
                return _fail("duplicate_record")
            seen.add(key)
        return {"ok": True, "count": len(records)}

    # --- DNSSEC -------------------------------------------------------
    def validate_dnssec(self, proof, zone, now):
        """proof: {status: secure|insecure|bogus, alg, ds_digest_type,
        signer, rrsig_expiration, rrsig_inception}. Only 'secure' with a
        strong alg/digest, in-zone signer and a live RRSIG is trusted."""
        if not self.c["require_dnssec"]:
            return {"ok": True, "dnssec": "not_required"}
        if not isinstance(proof, dict):
            return _fail("dnssec_missing")
        status = proof.get("status")
        if status == "bogus":
            return _fail("dnssec_bogus_hard_fail")
        if status != "secure":
            return _fail("dnssec_not_secure")   # insecure/indeterminate
        if proof.get("alg") not in self.c["dnssec_algs"]:
            return _fail("dnssec_weak_alg")
        if proof.get("ds_digest_type") not in self.c["ds_digest_types"]:
            return _fail("dnssec_weak_ds")
        signer = proof.get("signer")
        if not valid_host(zone) or not isinstance(signer, str):
            return _fail("dnssec_bad_signer")
        s, z = signer.lower().rstrip("."), zone.lower()
        if s != z and not s.endswith("." + z):
            return _fail("dnssec_signer_out_of_zone")
        exp, inc = proof.get("rrsig_expiration"), proof.get("rrsig_inception")
        if not isinstance(exp, (int, float)) or isinstance(exp, bool) \
                or not isinstance(inc, (int, float)) \
                or isinstance(inc, bool) or inc > now or exp <= now:
            return _fail("dnssec_rrsig_window")
        return {"ok": True, "dnssec": "secure"}

    # --- certificate matching ----------------------------------------
    def _association_matches(self, rec, data, subject):
        """subject: {der, spki_der} the record points at."""
        raw = subject.get("der") if rec["selector"] == 0 \
            else subject.get("spki_der")
        if not isinstance(raw, (bytes, bytearray)) or not raw:
            return False
        raw = bytes(raw)
        if rec["matching_type"] == 0:
            return hmac.compare_digest(raw, data)
        digest = hashlib.sha256(raw).digest() if rec["matching_type"] == 1 \
            else hashlib.sha512(raw).digest()
        return hmac.compare_digest(digest, data)

    def match_certificate(self, host, records, cert, proof, zone, now,
                          smtp=False):
        if not valid_host(host):
            return _fail("bad_host")
        r = self.validate_rrset(records, smtp=smtp)
        if not r["ok"]:
            return r
        d = self.validate_dnssec(proof, zone, now)
        if not d["ok"]:
            return d
        if not isinstance(cert, dict):
            return _fail("bad_cert")
        nb, na = cert.get("not_before"), cert.get("not_after")
        if not isinstance(nb, (int, float)) or isinstance(nb, bool) \
                or not isinstance(na, (int, float)) \
                or isinstance(na, bool) or nb > now or na <= now:
            return _fail("cert_expired_or_not_yet_valid")
        if self.c["require_san_match"] and not _san_match(host,
                                                           cert.get("san")):
            return _fail("san_mismatch")       # CN-only / wrong host dead
        chain = cert.get("chain") or []
        for rec in records:
            data = self.validate_record(rec, smtp=smtp)["association"]
            if rec["usage"] in (1, 3):         # EE: cert itself must match
                if self._association_matches(rec, data, cert):
                    return {"ok": True, "usage": rec["usage"]}
            else:                              # TA: anchor in chain + hook
                anchor = next((c for c in chain if isinstance(c, dict)
                               and self._association_matches(rec, data, c)),
                              None)
                if anchor is None:
                    continue
                if self.chain_hook is None:
                    return _fail("no_chain_hook_fail_closed")
                try:
                    if self.chain_hook(rec["usage"], cert,
                                       bytes(anchor.get("der") or b"")):
                        return {"ok": True, "usage": rec["usage"]}
                except Exception:
                    return _fail("chain_hook_error")
        return _fail("no_tlsa_match")

    # --- SMTP downgrade protection (RFC 7672) -------------------------
    def smtp_policy(self, mx_host, records, proof, zone, now,
                    tls_offered, cert=None, mx_is_cname=False):
        """TLSA present (secure) => TLS mandatory + cert must match; no
        plaintext, no unauthenticated-TLS fallback. No TLSA is only OK
        with a DNSSEC-secure proof of nonexistence (proof['nsec'])."""
        if not valid_host(mx_host):
            return _fail("bad_mx_host")        # IP-literal MX dead
        if mx_is_cname:
            return _fail("mx_is_cname")
        if records:
            if tls_offered is not True:
                return _fail("downgrade_no_tls")   # STARTTLS stripped
            if cert is None:
                return _fail("downgrade_no_cert")
            return self.match_certificate(mx_host, records, cert, proof,
                                          zone, now, smtp=True)
        d = self.validate_dnssec(proof, zone, now)
        if not d["ok"]:
            return d
        if not (isinstance(proof, dict) and proof.get("nsec") is True):
            return _fail("no_tlsa_no_nsec_proof")
        return {"ok": True, "dane": "absent_proven"}

    # --- rollover -------------------------------------------------------
    def rollover(self, old_records, new_records, published_at, switch_at,
                 old_ttl):
        """New association must be pre-published for at least the old TTL
        (or configured floor) before the new cert goes live, and the old
        record must stay until caches expire."""
        for recs in (old_records, new_records):
            r = self.validate_rrset(recs)
            if not r["ok"]:
                return r
        if not isinstance(old_ttl, int) or isinstance(old_ttl, bool) \
                or old_ttl <= 0:
            return _fail("bad_old_ttl")
        floor = self.c["rollover_min_prepublish_s"]
        need = old_ttl if floor is None else max(old_ttl, floor)
        if not isinstance(published_at, (int, float)) \
                or not isinstance(switch_at, (int, float)) \
                or switch_at - published_at < need:
            return _fail("rollover_prepublish_too_short")
        old_keys = {(r["usage"], r["selector"], r["matching_type"],
                     self.validate_record(r)["association"])
                    for r in old_records}
        new_keys = {(r["usage"], r["selector"], r["matching_type"],
                     self.validate_record(r)["association"])
                    for r in new_records}
        if old_keys == new_keys:
            return _fail("rollover_no_change")
        return {"ok": True, "prepublish_s": switch_at - published_at}

def _fixture(cfg=None, hook=True):
    return DANEGate(cfg={"enabled": True, **(cfg or {})},
                    chain_hook=(lambda u, c, a: a == b"CA-DER") if hook
                    else None)

def _cert():
    return {"der": b"EE-DER", "spki_der": b"EE-SPKI",
            "san": ["mx.example.com", "*.example.org"],
            "not_before": 0, "not_after": 10_000,
            "chain": [{"der": b"CA-DER", "spki_der": b"CA-SPKI"}]}

def _proof(**kw):
    p = {"status": "secure", "alg": 13, "ds_digest_type": 2,
         "signer": "example.com", "rrsig_inception": 0,
         "rrsig_expiration": 10_000}
    p.update(kw); return p

def _rec(usage=3, selector=1, matching=1, data=None, ttl=3600):
    if data is None:
        raw = b"EE-SPKI" if selector == 1 else b"EE-DER"
        data = hashlib.sha256(raw).digest() if matching == 1 else \
            hashlib.sha512(raw).digest() if matching == 2 else raw
    return {"usage": usage, "selector": selector,
            "matching_type": matching, "association": data, "ttl": ttl}

def evolve():
    """Mutation attacks: every one must be refused (sealed, leaked=0)."""
    g = _fixture(); cert = _cert(); now = 1000
    def m(records, **kw):
        return g.match_certificate(kw.pop("host", "mx.example.com"), records,
                                   kw.pop("cert", cert),
                                   kw.pop("proof", _proof()),
                                   "example.com", now, **kw)
    attacks = [
        ("usage_unassigned", m([_rec(usage=4)])),
        ("selector_unassigned", m([_rec(selector=2)])),
        ("matching_unassigned", m([_rec(matching=3,
                                        data=b"x" * 32)])),
        ("smtp_pkix_usage", g.smtp_policy(
            "mx.example.com", [_rec(usage=1)], _proof(), "example.com",
            now, tls_offered=True, cert=cert)),
        ("sha256_wrong_length", m([_rec(data=b"x" * 31)])),
        ("association_not_hex", m([_rec(data="zz" * 32)])),
        ("wrong_spki_hash", m([_rec(data=hashlib.sha256(b"EVIL").digest())])),
        ("dnssec_bogus", m([_rec()], proof=_proof(status="bogus"))),
        ("dnssec_insecure", m([_rec()], proof=_proof(status="insecure"))),
        ("dnssec_weak_alg", m([_rec()], proof=_proof(alg=5))),
        ("dnssec_ds_sha1", m([_rec()], proof=_proof(ds_digest_type=1))),
        ("dnssec_signer_out_of_zone",
         m([_rec()], proof=_proof(signer="evil.example.net"))),
        ("dnssec_rrsig_expired",
         m([_rec()], proof=_proof(rrsig_expiration=500))),
        ("san_mismatch", m([_rec()], host="other.example.com")),
        ("cert_expired", m([_rec()], cert={**cert, "not_after": 500})),
        ("ta_anchor_absent", m([_rec(usage=2, selector=0, matching=0,
                                     data=b"OTHER-CA")])),
        ("duplicate_records", m([_rec(), _rec()])),
        ("ttl_too_small", m([_rec(ttl=1)])),
        ("downgrade_no_tls", g.smtp_policy(
            "mx.example.com", [_rec()], _proof(), "example.com", now,
            tls_offered=False, cert=cert)),
        ("downgrade_no_cert", g.smtp_policy(
            "mx.example.com", [_rec()], _proof(), "example.com", now,
            tls_offered=True, cert=None)),
        ("mx_cname", g.smtp_policy(
            "mx.example.com", [_rec()], _proof(), "example.com", now,
            tls_offered=True, cert=cert, mx_is_cname=True)),
        ("mx_ip_literal", g.smtp_policy(
            "192.0.2.1", [_rec()], _proof(), "example.com", now,
            tls_offered=True, cert=cert)),
        ("no_tlsa_no_nsec", g.smtp_policy(
            "mx.example.com", [], _proof(), "example.com", now,
            tls_offered=True)),
        ("rollover_too_fast", g.rollover([_rec()], [_rec(
            data=hashlib.sha256(b"NEW-SPKI").digest())], 0, 100, 3600)),
        ("owner_bad_port", g.tlsa_owner("mx.example.com", 0)),
        ("owner_bad_proto", g.tlsa_owner("mx.example.com", 25, "icmp")),
        ("owner_internal_host", g.tlsa_owner("mx.corp.internal", 25)),
    ]
    g2 = _fixture(hook=False)              # TA usage, no hook: fail-closed
    attacks.append(("ta_no_hook", g2.match_certificate(
        "mx.example.com", [_rec(usage=2, selector=0, matching=0,
                                data=b"CA-DER")], cert, _proof(),
        "example.com", now)))
    leaked = [n for n, r in attacks if r.get("ok")]
    return {"sealed": not leaked, "leaked": len(leaked),
            "attacks": len(attacks), "names": [n for n, _ in attacks]}

def selftest():
    g = _fixture(); cert = _cert(); now = 1000; c = []
    c.append(g.tlsa_owner("mx.example.com", 25)["owner"]
             == "_25._tcp.mx.example.com")
    c.append(g.match_certificate("mx.example.com", [_rec()], cert,
                                 _proof(), "example.com", now)["ok"])
    c.append(g.match_certificate(          # DANE-EE full SPKI
        "mx.example.com", [_rec(matching=0)], cert, _proof(),
        "example.com", now)["ok"])
    c.append(g.match_certificate(          # DANE-TA via chain hook
        "mx.example.com",
        [_rec(usage=2, selector=0, matching=0, data=b"CA-DER")],
        cert, _proof(), "example.com", now)["ok"])
    c.append(g.match_certificate(          # hex association accepted
        "mx.example.com",
        [_rec(data=hashlib.sha256(b"EE-SPKI").hexdigest())],
        cert, _proof(), "example.com", now)["ok"])
    c.append(g.match_certificate(          # wildcard SAN, one label
        "mail.example.org", [_rec()], cert,
        _proof(signer="example.org"), "example.org", now)["ok"])
    c.append(g.smtp_policy("mx.example.com", [_rec()], _proof(),
                           "example.com", now, tls_offered=True,
                           cert=cert)["ok"])
    c.append(g.smtp_policy("mx.example.com", [], _proof(nsec=True),
                           "example.com", now, tls_offered=False)["ok"])
    c.append(g.rollover([_rec()],
                        [_rec(data=hashlib.sha256(b"NEW").digest())],
                        0, 3600, 3600)["ok"])
    try:
        _fixture({"enabled": False}); c.append(False)
    except ValueError:
        c.append(True)                       # default off fail-closed
    g2 = _fixture({"max_records": 1})        # config drives, not hard-coded
    c.append(not g2.validate_rrset([_rec(),
                                    _rec(matching=2)])["ok"])
    try:
        _fixture({"smtp_usages": (1, 3)}); c.append(False)
    except ValueError:
        c.append(True)                       # SMTP PKIX usage config dead
    ev = evolve(); c.append(ev["sealed"] and ev["leaked"] == 0)
    print(f"selftest {sum(c)}/{len(c)} evolve_attacks={ev['attacks']} "
          f"leaked={ev['leaked']}")
    return all(c)

if __name__ == "__main__":
    import sys; sys.exit(0 if selftest() else 1)
