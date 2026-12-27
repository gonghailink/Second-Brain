#!/usr/bin/env python3
"""SAML response hardening (local preparation, fail-closed, synthetic only).

Distinct from sso_code.py (federation trust/session) and oauth2_code.py:
this seals the SAML message itself -- XML parser attacks (DOCTYPE/ENTITY/
XXE/billion-laughs/XInclude/processing-instruction), XML Signature
Wrapping (exactly one Response, one Assertion, one Signature, signed ID
must be the consumed assertion, duplicate IDs rejected), pinned IdP
entityID + cert fingerprint, exact ACS recipient / Destination binding,
bearer SubjectConfirmation (Recipient + InResponseTo + expiry), Conditions
window + AudienceRestriction, assertion replay cache, RelayState
open-redirect dead, NameID format allowlist, privileged attributes never
trusted unless explicitly mapped, and redirect-binding signature required.
Thresholds via config injection, never hard-coded.
sellable=0, charging=false, not deployed, no real IdP contacted.
"""
import hashlib, hmac, json, re

DEFAULTS = {"enabled": False, "clock_skew_s": 60, "max_response_bytes": 262144,
            "max_assertion_age_s": 300, "allow_idp_initiated": False,
            "allowed_algs": ("http://www.w3.org/2001/04/xmldsig-more#rsa-sha256",
                             "http://www.w3.org/2001/04/xmldsig-more#ecdsa-sha256"),
            "allowed_nameid_formats": (
                "urn:oasis:names:tc:SAML:2.0:nameid-format:persistent",
                "urn:oasis:names:tc:SAML:2.0:nameid-format:transient"),
            "privileged_attrs": ("role", "admin", "tier", "groups", "is_admin")}

def _cfg(cfg):
    c = dict(DEFAULTS); c.update(cfg or {})
    if c["enabled"] is not True: raise ValueError("switch_off_fail_closed")
    for k in ("clock_skew_s", "max_response_bytes", "max_assertion_age_s"):
        if not isinstance(c[k], (int, float)) or isinstance(c[k], bool) or c[k] < 0:
            raise ValueError("bad_config")
    return c

# --- XML surface: reject parser-attack shapes before any parsing -----------
_FORBIDDEN_XML = ("<!DOCTYPE", "<!ENTITY", "<!ATTLIST", "<!ELEMENT",
                  "<xi:include", "SYSTEM ", "PUBLIC ", "<?xml-stylesheet",
                  "<![" )  # CDATA sections have no place in a SAML response

def xml_surface_ok(raw, cfg=None):
    c = _cfg(cfg)
    if not isinstance(raw, (bytes, str)): return {"ok": False, "reason": "bad_type"}
    b = raw.encode() if isinstance(raw, str) else raw
    if len(b) > c["max_response_bytes"]:
        return {"ok": False, "reason": "response_too_large"}
    if b"\x00" in b: return {"ok": False, "reason": "nul_byte"}
    s = b.decode("utf-8", "replace")
    up = s.upper()
    for bad in _FORBIDDEN_XML:
        if bad.upper() in up: return {"ok": False, "reason": "xml_parser_attack:" + bad}
    # entity references other than the five predefined XML ones are dead
    for m in re.finditer(r"&([A-Za-z_][\w.-]*);", s):
        if m.group(1) not in ("amp", "lt", "gt", "quot", "apos"):
            return {"ok": False, "reason": "custom_entity_ref"}
    # exactly one Response / Assertion / Signature: wrapping needs extras
    for tag in ("Response", "Assertion", "Signature"):
        opens = len(re.findall(r"<(?:\w+:)?" + tag + r"[\s>/]", s))
        if opens != 1:
            return {"ok": False, "reason": f"count_{tag}={opens}"}
    ids = re.findall(r'\bID="([^"]+)"', s)
    if len(ids) != len(set(ids)):
        return {"ok": False, "reason": "duplicate_xml_id"}
    return {"ok": True}

def _canon(a):
    return json.dumps({k: a[k] for k in sorted(a) if k != "signature"},
                      sort_keys=True, separators=(",", ":"), default=str).encode()

def sign(assertion, key):
    """Synthetic IdP signature for tests (HMAC over canonical assertion)."""
    return hmac.new(key.encode(), _canon(assertion), hashlib.sha256).hexdigest()

class SAMLGate:
    """idps: {entity_id: {audience, acs_urls:set, cert_sha256, key(synthetic),
    attr_map:{attr:set(allowed values)}}}"""
    def __init__(self, idps, cfg=None):
        self.c = _cfg(cfg); self.idps = idps or {}
        self.seen_assertions = set()   # replay cache (assertion ID)
        self.pending = {}              # request_id -> entity_id

    def begin_request(self, request_id, entity_id):
        if entity_id not in self.idps: return {"ok": False, "reason": "unknown_idp"}
        if not request_id or request_id in self.pending:
            return {"ok": False, "reason": "bad_request_id"}
        self.pending[request_id] = entity_id
        return {"ok": True}

    def _relay_ok(self, relay):
        if relay is None: return True
        return (isinstance(relay, str) and relay.startswith("/")
                and not relay.startswith("//") and "\\" not in relay
                and "://" not in relay and "\r" not in relay and "\n" not in relay
                and not relay.lower().startswith(("/%2f", "/%5c")))

    def consume(self, a, now):
        """a: parsed assertion dict (parser upstream must pass xml_surface_ok)."""
        if not isinstance(a, dict): return {"ok": False, "reason": "bad_type"}
        idp = self.idps.get(a.get("issuer"))
        if not idp: return {"ok": False, "reason": "unknown_idp_issuer"}
        # Destination (Response) and Recipient (SubjectConfirmationData) must
        # both be the exact ACS URL: no suffix/subdomain/extra-path tricks.
        if a.get("destination") not in idp["acs_urls"]:
            return {"ok": False, "reason": "destination_not_exact_acs"}
        if a.get("recipient") not in idp["acs_urls"]:
            return {"ok": False, "reason": "recipient_not_exact_acs"}
        if a.get("audience") != idp["audience"]:
            return {"ok": False, "reason": "audience_mismatch"}
        if not hmac.compare_digest(str(a.get("cert_sha256") or ""), idp["cert_sha256"]):
            return {"ok": False, "reason": "cert_pin_mismatch"}
        if a.get("alg") not in self.c["allowed_algs"]:
            return {"ok": False, "reason": "alg_not_allowed"}  # sha1/none dead
        # Signature wrapping: one signature, over exactly this assertion,
        # and the signed element is the one being consumed.
        if a.get("signature_count") != 1 or a.get("signed_id") != a.get("assertion_id"):
            return {"ok": False, "reason": "signature_wrapping_shape"}
        if a.get("assertion_count") != 1 or a.get("response_count") != 1:
            return {"ok": False, "reason": "wrapping_extra_elements"}
        sig = a.get("signature") or ""
        if not hmac.compare_digest(sig, sign(a, idp["key"])):
            return {"ok": False, "reason": "bad_signature"}
        # Bearer confirmation: method pinned, InResponseTo bound to a request
        # we issued (unsolicited IdP-initiated dead unless config opens it).
        if a.get("confirmation_method") != "urn:oasis:names:tc:SAML:2.0:cm:bearer":
            return {"ok": False, "reason": "confirmation_method"}
        irt = a.get("in_response_to")
        if irt is None:
            if not self.c["allow_idp_initiated"]:
                return {"ok": False, "reason": "unsolicited_idp_initiated"}
        elif self.pending.get(irt) != a.get("issuer"):
            return {"ok": False, "reason": "in_response_to_unbound"}
        # Conditions window + confirmation expiry, skew from config.
        skew = self.c["clock_skew_s"]
        nb, na, exp = a.get("not_before"), a.get("not_on_or_after"), a.get("confirm_expires")
        if not all(isinstance(x, (int, float)) and not isinstance(x, bool)
                   for x in (nb, na, exp)):
            return {"ok": False, "reason": "bad_conditions"}
        if now + skew < nb: return {"ok": False, "reason": "not_yet_valid"}
        if now - skew >= na: return {"ok": False, "reason": "assertion_expired"}
        if now - skew >= exp: return {"ok": False, "reason": "confirmation_expired"}
        if na - nb > self.c["max_assertion_age_s"] + 2 * skew:
            return {"ok": False, "reason": "assertion_window_too_wide"}
        # NameID: format allowlisted, value present; email-format NameID is
        # not an identity anchor here (mutable / reassigned).
        if a.get("nameid_format") not in self.c["allowed_nameid_formats"]:
            return {"ok": False, "reason": "nameid_format"}
        if not a.get("name_id"): return {"ok": False, "reason": "no_name_id"}
        if not self._relay_ok(a.get("relay_state")):
            return {"ok": False, "reason": "relay_state_open_redirect"}
        # Replay: assertion ID single-use, checked after signature so an
        # attacker cannot burn a victim's ID with a forged copy.
        aid = a.get("assertion_id")
        if not aid or aid in self.seen_assertions:
            return {"ok": False, "reason": "assertion_replay"}
        # Privileged attributes only via explicit value mapping.
        trusted = {}
        for k, v in (a.get("attributes") or {}).items():
            if k in self.c["privileged_attrs"]:
                allowed = (idp.get("attr_map") or {}).get(k, set())
                if v not in allowed:
                    return {"ok": False, "reason": "privileged_attr_unmapped:" + k}
            trusted[k] = v
        self.seen_assertions.add(aid)
        if irt is not None: self.pending.pop(irt, None)
        return {"ok": True, "name_id": a["name_id"], "attributes": trusted,
                "sellable": 0, "charging": False}

def redirect_binding_ok(params, cfg=None):
    """HTTP-Redirect binding: SigAlg+Signature mandatory, sha1 dead."""
    c = _cfg(cfg)
    if not params.get("Signature"): return {"ok": False, "reason": "unsigned_redirect"}
    if params.get("SigAlg") not in c["allowed_algs"]:
        return {"ok": False, "reason": "redirect_alg_not_allowed"}
    return {"ok": True}

def evolve():
    """Mutation attacks against every seal; all must stay sealed."""
    cfg = {"enabled": True}
    idp = {"audience": "sp.example", "acs_urls": {"https://sp.example/acs"},
           "cert_sha256": "ab" * 32, "key": "synthetic-idp-key",
           "attr_map": {"role": {"viewer"}}}
    now = 1_800_000_000
    def good(**over):
        a = {"issuer": "https://idp.example", "destination": "https://sp.example/acs",
             "recipient": "https://sp.example/acs", "audience": "sp.example",
             "cert_sha256": "ab" * 32,
             "alg": "http://www.w3.org/2001/04/xmldsig-more#rsa-sha256",
             "signature_count": 1, "assertion_count": 1, "response_count": 1,
             "assertion_id": "_a1", "signed_id": "_a1",
             "confirmation_method": "urn:oasis:names:tc:SAML:2.0:cm:bearer",
             "in_response_to": "_req1", "not_before": now - 60,
             "not_on_or_after": now + 240, "confirm_expires": now + 240,
             "nameid_format": "urn:oasis:names:tc:SAML:2.0:nameid-format:persistent",
             "name_id": "user-42", "relay_state": "/home",
             "attributes": {"displayName": "Synthetic"}}
        a.update(over); a["signature"] = sign(a, idp["key"]); return a
    def gate():
        g = SAMLGate({"https://idp.example": idp}, cfg)
        g.begin_request("_req1", "https://idp.example"); return g
    attacks = [
        ("xxe_doctype", lambda: xml_surface_ok(
            '<!DOCTYPE r [<!ENTITY x SYSTEM "file:///etc/passwd">]><Response/>', cfg)),
        ("billion_laughs_entity", lambda: xml_surface_ok(
            "<Response>&lol9;</Response>", cfg)),
        ("xinclude", lambda: xml_surface_ok(
            '<Response><xi:include href="file:///etc/passwd"/></Response>', cfg)),
        ("two_assertions_wrapping", lambda: xml_surface_ok(
            "<Response><Assertion ID=\"_a\"/><Assertion ID=\"_b\"/>"
            "<Signature/></Response>", cfg)),
        ("dup_xml_id", lambda: xml_surface_ok(
            '<Response ID="_x"><Assertion ID="_x"/><Signature/></Response>', cfg)),
        ("oversize", lambda: xml_surface_ok("x" * 300000, cfg)),
        ("signed_other_element", lambda: gate().consume(good(signed_id="_evil"), now)),
        ("extra_assertion_count", lambda: gate().consume(good(assertion_count=2), now)),
        ("sha1_alg", lambda: gate().consume(good(
            alg="http://www.w3.org/2000/09/xmldsig#rsa-sha1"), now)),
        ("cert_substituted", lambda: gate().consume(good(cert_sha256="cd" * 32), now)),
        ("acs_suffix_trick", lambda: gate().consume(good(
            recipient="https://sp.example.evil.example/acs"), now)),
        ("destination_other_sp", lambda: gate().consume(good(
            destination="https://other.example/acs"), now)),
        ("audience_other", lambda: gate().consume(good(audience="other-sp"), now)),
        ("unsolicited", lambda: gate().consume(good(in_response_to=None), now)),
        ("in_response_to_forged", lambda: gate().consume(
            good(in_response_to="_never_issued"), now)),
        ("expired", lambda: gate().consume(good(
            not_before=now - 1000, not_on_or_after=now - 700,
            confirm_expires=now - 700), now)),
        ("wide_window", lambda: gate().consume(good(
            not_before=now - 86400, not_on_or_after=now + 86400,
            confirm_expires=now + 240), now)),
        ("email_nameid", lambda: gate().consume(good(
            nameid_format="urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress"), now)),
        ("relay_open_redirect", lambda: gate().consume(
            good(relay_state="//evil.example"), now)),
        ("privileged_attr_admin", lambda: gate().consume(
            good(attributes={"role": "admin"}), now)),
        ("unsigned_redirect", lambda: redirect_binding_ok(
            {"SigAlg": DEFAULTS["allowed_algs"][0]}, cfg)),
    ]
    leaked = [name for name, fn in attacks if fn().get("ok")]
    g = gate(); first = g.consume(good(), now)
    replay = g.consume(good(), now)  # same assertion ID again
    if replay.get("ok"): leaked.append("assertion_replay")
    return {"sealed": not leaked and first.get("ok") is True,
            "leaked": leaked, "attacks": len(attacks) + 1,
            "legit_ok": first.get("ok") is True}

def _selftest():
    cfg = {"enabled": True}
    n = 0
    def ck(cond, label):
        nonlocal n; assert cond, label; n += 1
    try:
        SAMLGate({}, {}); ck(False, "switch_off")
    except ValueError: ck(True, "switch_off")
    try:
        SAMLGate({}, {"enabled": True, "clock_skew_s": -1}); ck(False, "bad_cfg")
    except ValueError: ck(True, "bad_cfg")
    ck(xml_surface_ok('<samlp:Response ID="_r"><saml:Assertion ID="_a"/>'
                      '<ds:Signature/></samlp:Response>', cfg)["ok"], "xml_legit")
    ck(not xml_surface_ok("<Response>&xxe;</Response>", cfg)["ok"], "xml_entity")
    ev = evolve()
    ck(ev["sealed"] and ev["leaked"] == [], "evolve_sealed")
    ck(ev["legit_ok"], "legit_passes")
    # config injection: wider skew rescues a just-expired assertion
    idp = {"audience": "sp", "acs_urls": {"https://sp/acs"},
           "cert_sha256": "ab" * 32, "key": "k", "attr_map": {}}
    now = 1_800_000_000
    a = {"issuer": "idp", "destination": "https://sp/acs",
         "recipient": "https://sp/acs", "audience": "sp",
         "cert_sha256": "ab" * 32, "alg": DEFAULTS["allowed_algs"][0],
         "signature_count": 1, "assertion_count": 1, "response_count": 1,
         "assertion_id": "_1", "signed_id": "_1",
         "confirmation_method": "urn:oasis:names:tc:SAML:2.0:cm:bearer",
         "in_response_to": "_r", "not_before": now - 400,
         "not_on_or_after": now - 100, "confirm_expires": now - 100,
         "nameid_format": DEFAULTS["allowed_nameid_formats"][0],
         "name_id": "u1", "relay_state": None, "attributes": {}}
    a["signature"] = sign(a, "k")
    g = SAMLGate({"idp": idp}, {"enabled": True, "clock_skew_s": 0,
                                "max_assertion_age_s": 600})
    g.begin_request("_r", "idp")
    ck(not g.consume(dict(a), now)["ok"], "expired_no_skew")
    g2 = SAMLGate({"idp": idp}, {"enabled": True, "clock_skew_s": 120,
                                 "max_assertion_age_s": 600})
    g2.begin_request("_r", "idp")
    ck(g2.consume(dict(a), now)["ok"], "skew_config_injected")
    print(f"saml_code selftest {n}/{n} evolve_attacks={ev['attacks']} "
          f"sealed={ev['sealed']} sellable=0 charging=false")
    return n

if __name__ == "__main__":
    _selftest()
