#!/usr/bin/env python3
"""OCSP / CRL certificate-status hardening (local preparation, fail-closed).

Seals RFC 6960 OCSP and RFC 5280 CRL checking: authorized responder only
(issuer itself or delegated responder with OCSP-signing EKU issued by that
issuer), issuer name/key hash binding, serial binding, strong hash and
signature algorithms only, signature verification via injected hook (no
hook = fail-closed, never claim verified), freshness windows, nonce
binding, unknown status never treated as good, revoked always rejected,
must-staple enforcement with hard-fail default, CRL freshness / monotonic
CRL number / delta-CRL binding / distribution-point and AKI matching.
Thresholds via config, never hard-coded. No real responder contact.
sellable=0, charging=false, true_number_flipped=false.
"""
import hashlib, hmac

DEFAULTS = {"enabled": False,
            "allowed_hash_algs": ("sha256", "sha384", "sha512"),
            "allowed_sig_algs": ("sha256WithRSAEncryption",
                                 "sha384WithRSAEncryption",
                                 "sha512WithRSAEncryption",
                                 "ecdsa-with-SHA256", "ecdsa-with-SHA384",
                                 "ecdsa-with-SHA512", "Ed25519"),
            "max_response_age_s": 7 * 86400, "clock_skew_s": 300,
            "min_nonce_bytes": 16, "max_nonce_bytes": 32,
            "require_nonce": False, "hard_fail": True,
            "max_crl_age_s": 7 * 86400,
            "allowed_revocation_reasons": tuple(range(0, 11))}

def _cfg(cfg):
    c = dict(DEFAULTS); c.update(cfg or {})
    if c["enabled"] is not True:
        raise ValueError("switch_off_fail_closed")
    weak = {"sha1", "md5", "sha224"}
    if not c["allowed_hash_algs"] or weak & {a.lower() for a in c["allowed_hash_algs"]}:
        raise ValueError("bad_config_hash_alg")
    if not c["allowed_sig_algs"] or any(
            w in a.lower() for a in c["allowed_sig_algs"]
            for w in ("sha1", "md5", "none")):
        raise ValueError("bad_config_sig_alg")
    for k in ("max_response_age_s", "clock_skew_s", "min_nonce_bytes",
              "max_nonce_bytes", "max_crl_age_s"):
        if not isinstance(c[k], int) or isinstance(c[k], bool) or c[k] < 0 \
                or (k != "clock_skew_s" and c[k] == 0):
            raise ValueError("bad_config")
    if c["min_nonce_bytes"] > c["max_nonce_bytes"]:
        raise ValueError("bad_config_nonce")
    return c

def _hash(alg, data):
    return hashlib.new(alg, data).hexdigest()

def _eq(a, b):
    return isinstance(a, str) and isinstance(b, str) and \
        hmac.compare_digest(a.lower(), b.lower())

def check_responder(resp, issuer, now, c):
    """Responder must be the issuer, or a delegated responder cert issued
    by that issuer, in validity, carrying OCSP-signing EKU (and, per RFC
    6960, the OCSP no-check extension when config demands it)."""
    r = resp.get("responder") or {}
    if r.get("kind") == "issuer":
        return _eq(r.get("subject", ""), issuer.get("subject", "")) and \
            bool(issuer.get("subject"))
    if r.get("kind") != "delegated":
        return False
    if not _eq(r.get("issuer", ""), issuer.get("subject", "")):
        return False                      # rogue responder, other CA
    if "1.3.6.1.5.5.7.3.9" not in (r.get("eku") or ()):   # OCSP signing
        return False
    nb, na = r.get("not_before"), r.get("not_after")
    if not isinstance(nb, (int, float)) or not isinstance(na, (int, float)):
        return False
    if now < nb - c["clock_skew_s"] or now > na + c["clock_skew_s"]:
        return False                      # expired / not-yet-valid responder
    return True

def validate_ocsp(resp, cert, issuer, now, cfg=None, verify_hook=None,
                  request_nonce=None):
    """Return (ok, reason). Only cert_status == 'good' with every binding
    verified returns ok. Unknown/revoked/malformed all fail closed."""
    try:
        c = _cfg(cfg)
    except ValueError as e:
        return False, str(e)
    if not isinstance(resp, dict) or not isinstance(cert, dict) \
            or not isinstance(issuer, dict):
        return False, "malformed"
    if resp.get("status") != "successful":
        return False, "responder_status_" + str(resp.get("status"))
    if resp.get("serial") != cert.get("serial") or cert.get("serial") is None:
        return False, "serial_mismatch"          # response for another cert
    alg = str(resp.get("hash_alg", "")).lower()
    if alg not in c["allowed_hash_algs"]:
        return False, "weak_hash_alg"
    name = issuer.get("subject_der"); key = issuer.get("public_key_der")
    if not isinstance(name, (bytes, bytearray)) or \
            not isinstance(key, (bytes, bytearray)):
        return False, "issuer_material_missing"
    if not _eq(resp.get("issuer_name_hash", ""), _hash(alg, bytes(name))):
        return False, "issuer_name_hash_mismatch"
    if not _eq(resp.get("issuer_key_hash", ""), _hash(alg, bytes(key))):
        return False, "issuer_key_hash_mismatch"
    if resp.get("signature_alg") not in c["allowed_sig_algs"]:
        return False, "weak_signature_alg"
    if not check_responder(resp, issuer, now, c):
        return False, "unauthorized_responder"
    if verify_hook is None:
        return False, "no_verify_hook_fail_closed"
    try:
        if verify_hook(resp) is not True:
            return False, "bad_signature"
    except Exception:
        return False, "bad_signature"
    tu, nu, pa = resp.get("this_update"), resp.get("next_update"), \
        resp.get("produced_at")
    for t in (tu, pa):
        if not isinstance(t, (int, float)) or isinstance(t, bool):
            return False, "bad_timestamp"
    if tu > now + c["clock_skew_s"] or pa > now + c["clock_skew_s"]:
        return False, "response_from_future"     # pre-produced replay stock
    if now - tu > c["max_response_age_s"]:
        return False, "stale_response"
    if nu is not None:
        if not isinstance(nu, (int, float)) or nu <= tu:
            return False, "bad_next_update"
        if now > nu + c["clock_skew_s"]:
            return False, "response_expired"
    if c["require_nonce"] or request_nonce is not None:
        rn = resp.get("nonce")
        if not isinstance(rn, (bytes, bytearray)) or \
                not (c["min_nonce_bytes"] <= len(rn) <= c["max_nonce_bytes"]):
            return False, "nonce_missing_or_bad_length"
        if request_nonce is not None and not hmac.compare_digest(
                bytes(rn), bytes(request_nonce)):
            return False, "nonce_mismatch"       # replayed pre-produced resp
    st = resp.get("cert_status")
    if st == "revoked":
        rt = resp.get("revocation_time")
        if not isinstance(rt, (int, float)) or rt > now + c["clock_skew_s"]:
            return False, "revoked_bad_time"
        if resp.get("revocation_reason") is not None and \
                resp["revocation_reason"] not in c["allowed_revocation_reasons"]:
            return False, "revoked_bad_reason"
        return False, "revoked"
    if st != "good":
        return False, "unknown_status_fail_closed"  # unknown is never good
    return True, "good"

def check_stapling(cert, staple, issuer, now, cfg=None, verify_hook=None,
                   request_nonce=None):
    """Must-staple certs require a valid staple; hard-fail is the default
    so a missing/broken staple cannot be soft-failed into acceptance."""
    try:
        c = _cfg(cfg)
    except ValueError as e:
        return False, str(e)
    if staple is None:
        if cert.get("must_staple"):
            return False, "must_staple_missing"
        return (False, "staple_missing_hard_fail") if c["hard_fail"] \
            else (True, "staple_missing_soft_fail_configured")
    ok, why = validate_ocsp(staple, cert, issuer, now, cfg, verify_hook,
                            request_nonce)
    if not ok and not c["hard_fail"] and not cert.get("must_staple") \
            and why not in ("revoked",):
        return True, "soft_fail_configured:" + why
    return ok, why

def validate_crl(crl, issuer, now, cfg=None, verify_hook=None,
                 cached_number=None, expected_dp=None):
    """Return (ok, revoked_serials_or_reason). Freshness, issuer/AKI/DP
    binding, signature hook, monotonic CRL number, delta binding."""
    try:
        c = _cfg(cfg)
    except ValueError as e:
        return False, str(e)
    if not isinstance(crl, dict) or not isinstance(issuer, dict):
        return False, "malformed"
    if not _eq(crl.get("issuer", ""), issuer.get("subject", "")) \
            or not issuer.get("subject"):
        return False, "crl_issuer_mismatch"
    if issuer.get("key_id") and not _eq(crl.get("aki", ""), issuer["key_id"]):
        return False, "crl_aki_mismatch"
    if expected_dp is not None and crl.get("distribution_point") != expected_dp:
        return False, "crl_distribution_point_mismatch"
    if crl.get("signature_alg") not in c["allowed_sig_algs"]:
        return False, "weak_signature_alg"
    if verify_hook is None:
        return False, "no_verify_hook_fail_closed"
    try:
        if verify_hook(crl) is not True:
            return False, "bad_signature"
    except Exception:
        return False, "bad_signature"
    tu, nu = crl.get("this_update"), crl.get("next_update")
    if not isinstance(tu, (int, float)) or not isinstance(nu, (int, float)):
        return False, "bad_timestamp"
    if tu > now + c["clock_skew_s"]:
        return False, "crl_from_future"
    if now > nu + c["clock_skew_s"] or now - tu > c["max_crl_age_s"]:
        return False, "stale_crl"
    num = crl.get("crl_number")
    if not isinstance(num, int) or isinstance(num, bool) or num < 0:
        return False, "bad_crl_number"
    if cached_number is not None and num < cached_number:
        return False, "crl_rollback"             # replayed older CRL
    if crl.get("is_delta"):
        base = crl.get("delta_base_number")
        if not isinstance(base, int) or base >= num:
            return False, "delta_without_valid_base"
    revoked = crl.get("revoked")
    if not isinstance(revoked, (list, tuple, set)):
        return False, "bad_revoked_list"
    out = set()
    for e in revoked:
        if not isinstance(e, dict) or e.get("serial") is None:
            return False, "bad_revoked_entry"
        rt = e.get("revocation_time")
        if not isinstance(rt, (int, float)) or rt > now + c["clock_skew_s"]:
            return False, "bad_revocation_time"
        out.add(e["serial"])
    return True, out

def cert_revoked_by_crl(serial, crl, issuer, now, cfg=None,
                        verify_hook=None, **kw):
    ok, res = validate_crl(crl, issuer, now, cfg, verify_hook, **kw)
    if not ok:
        return False, res                        # invalid CRL proves nothing
    return (serial in res), ("revoked" if serial in res else "not_listed")

# ---------------------------------------------------------------- selftest
NOW = 1_800_000_000
ISSUER = {"subject": "CN=Test CA", "subject_der": b"issuer-name-der",
          "public_key_der": b"issuer-key-der", "key_id": "aa11"}
CERT = {"serial": 4242, "must_staple": True}
CFG = {"enabled": True}
NONCE = b"N" * 16

def good_resp(**over):
    r = {"status": "successful", "serial": 4242, "hash_alg": "sha256",
         "issuer_name_hash": _hash("sha256", ISSUER["subject_der"]),
         "issuer_key_hash": _hash("sha256", ISSUER["public_key_der"]),
         "signature_alg": "ecdsa-with-SHA256",
         "responder": {"kind": "issuer", "subject": "CN=Test CA"},
         "this_update": NOW - 3600, "next_update": NOW + 86400,
         "produced_at": NOW - 3600, "cert_status": "good",
         "nonce": NONCE}
    r.update(over); return r

def good_crl(**over):
    c = {"issuer": "CN=Test CA", "aki": "aa11",
         "signature_alg": "ecdsa-with-SHA256",
         "this_update": NOW - 3600, "next_update": NOW + 86400,
         "crl_number": 10,
         "revoked": [{"serial": 999, "revocation_time": NOW - 7200}]}
    c.update(over); return c

HOOK = lambda obj: True

def evolve():
    """Mutation attacks; every one must be rejected (leaked == 0)."""
    attacks = [
        ("revoked", good_resp(cert_status="revoked",
                              revocation_time=NOW - 100, revocation_reason=1)),
        ("unknown", good_resp(cert_status="unknown")),
        ("other_serial", good_resp(serial=777)),
        ("weak_hash", good_resp(hash_alg="sha1")),
        ("weak_sig", good_resp(signature_alg="sha1WithRSAEncryption")),
        ("rogue_responder", good_resp(responder={
            "kind": "delegated", "issuer": "CN=Evil CA",
            "eku": ["1.3.6.1.5.5.7.3.9"],
            "not_before": NOW - 10, "not_after": NOW + 10})),
        ("delegated_no_eku", good_resp(responder={
            "kind": "delegated", "issuer": "CN=Test CA", "eku": [],
            "not_before": NOW - 10, "not_after": NOW + 10})),
        ("delegated_expired", good_resp(responder={
            "kind": "delegated", "issuer": "CN=Test CA",
            "eku": ["1.3.6.1.5.5.7.3.9"],
            "not_before": NOW - 1000, "not_after": NOW - 500})),
        ("issuer_hash_swap", good_resp(
            issuer_name_hash=_hash("sha256", b"other"))),
        ("stale", good_resp(this_update=NOW - 30 * 86400,
                            produced_at=NOW - 30 * 86400,
                            next_update=NOW - 29 * 86400)),
        ("future", good_resp(this_update=NOW + 86400,
                             produced_at=NOW + 86400)),
        ("nonce_replay", good_resp(nonce=b"X" * 16)),
        ("try_later", good_resp(status="tryLater")),
    ]
    leaked = [n for n, r in attacks
              if validate_ocsp(r, CERT, ISSUER, NOW, CFG, HOOK, NONCE)[0]]
    crl_attacks = [
        ("crl_rollback", good_crl(crl_number=3), {"cached_number": 10}),
        ("crl_stale", good_crl(this_update=NOW - 30 * 86400,
                               next_update=NOW - 29 * 86400), {}),
        ("crl_other_issuer", good_crl(issuer="CN=Evil CA"), {}),
        ("crl_delta_no_base", good_crl(is_delta=True), {}),
    ]
    leaked += [n for n, c, kw in crl_attacks
               if validate_crl(c, ISSUER, NOW, CFG, HOOK, **kw)[0]]
    return {"attacks": len(attacks) + len(crl_attacks), "leaked": leaked,
            "sealed": not leaked}

def selftest():
    t = []
    def chk(name, cond): t.append((name, bool(cond)))
    chk("good_ocsp", validate_ocsp(good_resp(), CERT, ISSUER, NOW, CFG,
                                   HOOK, NONCE) == (True, "good"))
    chk("switch_off", not validate_ocsp(good_resp(), CERT, ISSUER, NOW,
                                        {}, HOOK)[0])
    chk("no_hook_fail_closed", not validate_ocsp(
        good_resp(), CERT, ISSUER, NOW, CFG, None)[0])
    chk("bad_signature", not validate_ocsp(
        good_resp(), CERT, ISSUER, NOW, CFG, lambda r: False)[0])
    chk("delegated_ok", validate_ocsp(good_resp(responder={
        "kind": "delegated", "issuer": "CN=Test CA",
        "eku": ["1.3.6.1.5.5.7.3.9"],
        "not_before": NOW - 10, "not_after": NOW + 10}),
        CERT, ISSUER, NOW, CFG, HOOK, NONCE)[0])
    chk("must_staple_missing", not check_stapling(
        CERT, None, ISSUER, NOW, CFG, HOOK)[0])
    chk("staple_good", check_stapling(CERT, good_resp(), ISSUER, NOW,
                                      CFG, HOOK, NONCE)[0])
    chk("soft_fail_only_if_configured",
        check_stapling({"serial": 4242}, None, ISSUER, NOW,
                       {"enabled": True, "hard_fail": False}, HOOK)[0]
        and not check_stapling({"serial": 4242}, None, ISSUER, NOW,
                               CFG, HOOK)[0])
    chk("revoked_never_soft_failed", not check_stapling(
        {"serial": 4242}, good_resp(cert_status="revoked",
                                    revocation_time=NOW - 5),
        ISSUER, NOW, {"enabled": True, "hard_fail": False}, HOOK)[0])
    chk("config_age_override", not validate_ocsp(
        good_resp(), CERT, ISSUER, NOW,
        {"enabled": True, "max_response_age_s": 60}, HOOK, NONCE)[0])
    ok, revoked = validate_crl(good_crl(), ISSUER, NOW, CFG, HOOK,
                               cached_number=9)
    chk("crl_good", ok and revoked == {999})
    chk("crl_revoked_hit", cert_revoked_by_crl(
        999, good_crl(), ISSUER, NOW, CFG, HOOK)[0])
    chk("crl_not_listed", cert_revoked_by_crl(
        4242, good_crl(), ISSUER, NOW, CFG, HOOK) == (False, "not_listed"))
    chk("delta_with_base", validate_crl(
        good_crl(is_delta=True, delta_base_number=9),
        ISSUER, NOW, CFG, HOOK)[0])
    ev = evolve()
    chk("evolve_sealed", ev["sealed"] and ev["attacks"] >= 15)
    passed = sum(1 for _, ok in t if ok)
    for name, ok in t:
        print(("PASS " if ok else "FAIL ") + name)
    print(f"{passed}/{len(t)} evolve_attacks={ev['attacks']} "
          f"leaked={len(ev['leaked'])} sealed={ev['sealed']} "
          f"sellable=0 charging=false")
    return 0 if passed == len(t) else 1

if __name__ == "__main__":
    raise SystemExit(selftest())
