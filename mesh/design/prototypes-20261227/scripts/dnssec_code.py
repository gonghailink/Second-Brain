#!/usr/bin/env python3
"""DNSSEC validation hardening: chain of trust, downgrade, denial proofs.

Local prep only. sellable=0, charging=false. Not plugged into production,
no live resolution: callers pass DS/DNSKEY/RRSIG/NSEC records in; signature
verification goes through an injected hook (no hook = fail-closed, never
pretend verified). DS digests and key tags are computed for real.
"""
import base64
import hashlib

SELLABLE = 0
CHARGING = False

# DNSSEC algorithm numbers (IANA). Only modern strong algorithms pass.
ALLOWED_ALGS = {8: "RSASHA256", 13: "ECDSAP256SHA256", 14: "ECDSAP384SHA384",
                15: "ED25519", 16: "ED448"}
WEAK_ALGS = {1: "RSAMD5", 3: "DSA", 5: "RSASHA1", 6: "DSANSEC3SHA1",
             7: "RSASHA1NSEC3SHA1", 12: "ECCGOST", 252: "INDIRECT",
             253: "PRIVATEDNS", 254: "PRIVATEOID"}
# DS digest types: SHA-256 / SHA-384 only. SHA-1 (1) and GOST (3) rejected.
ALLOWED_DIGESTS = {2: "sha256", 4: "sha384"}
DNSKEY_ZONE_FLAG = 256
DNSKEY_SEP_FLAG = 1
DNSKEY_REVOKE_FLAG = 128


def _cfg(config):
    return config if isinstance(config, dict) else {}


def _enabled(config):
    return _cfg(config).get("enabled") is True


def _b64(value):
    """Strict base64 to bytes, or None."""
    if isinstance(value, (bytes, bytearray)):
        return bytes(value)
    if not isinstance(value, str) or not value:
        return None
    try:
        return base64.b64decode(value, validate=True)
    except Exception:
        return None


def canonical_name_wire(name):
    """Canonical DNS wire form: lowercased length-prefixed labels + root."""
    if not isinstance(name, str) or not name or "\x00" in name:
        return None
    try:
        name.encode("ascii")
    except UnicodeEncodeError:
        return None
    host = name[:-1] if name.endswith(".") else name
    host = host.lower()
    if not host:
        return b"\x00"
    out = b""
    for label in host.split("."):
        if not (1 <= len(label) <= 63):
            return None
        out += bytes([len(label)]) + label.encode("ascii")
    return out + b"\x00"


def _is_ancestor_or_equal(ancestor, name):
    a = (ancestor or "").rstrip(".").lower()
    n = (name or "").rstrip(".").lower()
    return bool(a) and (n == a or n.endswith("." + a))


def dnskey_rdata(key):
    """flags|protocol|algorithm|public key, or None if malformed."""
    if not isinstance(key, dict):
        return None
    flags, proto, alg = key.get("flags"), key.get("protocol"), key.get("algorithm")
    pub = _b64(key.get("public_key"))
    if not all(isinstance(x, int) and not isinstance(x, bool) for x in (flags, proto, alg)):
        return None
    if not (0 <= flags <= 0xFFFF and 0 <= proto <= 255 and 0 <= alg <= 255) or not pub:
        return None
    return flags.to_bytes(2, "big") + bytes([proto, alg]) + pub


def key_tag(rdata):
    """RFC 4034 Appendix B key tag."""
    acc = 0
    for i, byte in enumerate(rdata):
        acc += byte << 8 if i % 2 == 0 else byte
    acc += (acc >> 16) & 0xFFFF
    return acc & 0xFFFF


def validate_dnskey(key, config=None):
    cfg = _cfg(config)
    if not _enabled(cfg):
        return False, "switch_off_fail_closed"
    rdata = dnskey_rdata(key)
    if rdata is None:
        return False, "malformed_dnskey"
    if key.get("protocol") != 3:
        return False, "dnskey_protocol_must_be_3"
    alg = key.get("algorithm")
    if alg in WEAK_ALGS:
        return False, "weak_algorithm_%s" % WEAK_ALGS[alg]
    if alg not in ALLOWED_ALGS:
        return False, "algorithm_not_allowlisted"
    flags = key.get("flags")
    if flags & DNSKEY_REVOKE_FLAG:
        return False, "revoked_key_rejected"
    if not flags & DNSKEY_ZONE_FLAG:
        return False, "not_a_zone_key"
    unknown = flags & ~(DNSKEY_ZONE_FLAG | DNSKEY_SEP_FLAG)
    if unknown:
        return False, "unknown_dnskey_flags"
    min_key_bytes = cfg.get("min_public_key_bytes", 32)
    if len(_b64(key.get("public_key"))) < min_key_bytes:
        return False, "public_key_too_short"
    return True, "ok"


def ds_digest(owner, key, digest_type):
    """DS digest = hash(canonical owner wire | DNSKEY RDATA)."""
    wire = canonical_name_wire(owner)
    rdata = dnskey_rdata(key)
    name = ALLOWED_DIGESTS.get(digest_type)
    if wire is None or rdata is None or name is None:
        return None
    return hashlib.new(name, wire + rdata).hexdigest()


def validate_ds(ds, key, owner, config=None):
    """Parent DS must pin the child DNSKEY exactly: tag, alg, digest."""
    cfg = _cfg(config)
    if not _enabled(cfg):
        return False, "switch_off_fail_closed"
    if not isinstance(ds, dict):
        return False, "malformed_ds"
    ok, why = validate_dnskey(key, cfg)
    if not ok:
        return False, "child_key_" + why
    if ds.get("digest_type") not in ALLOWED_DIGESTS:
        return False, "weak_or_unknown_ds_digest_type"
    if ds.get("algorithm") != key.get("algorithm"):
        return False, "ds_algorithm_mismatch"
    rdata = dnskey_rdata(key)
    if ds.get("key_tag") != key_tag(rdata):
        return False, "ds_key_tag_mismatch"
    want = ds_digest(owner, key, ds.get("digest_type"))
    got = ds.get("digest")
    if not isinstance(got, str) or want is None:
        return False, "malformed_ds_digest"
    import hmac
    if not hmac.compare_digest(want, got.strip().lower()):
        return False, "ds_digest_mismatch"
    return True, "ok"


def validate_rrsig(rrsig, rrset, key, config=None, verify_hook=None, now=None):
    """RRSIG shape + validity window + injected signature verification.

    No verify_hook = fail-closed: this module never claims a signature
    checked that was not checked.
    """
    cfg = _cfg(config)
    if not _enabled(cfg):
        return False, "switch_off_fail_closed"
    if not isinstance(rrsig, dict) or not isinstance(rrset, dict):
        return False, "malformed_rrsig_or_rrset"
    ok, why = validate_dnskey(key, cfg)
    if not ok:
        return False, "signing_key_" + why
    if rrsig.get("algorithm") != key.get("algorithm"):
        return False, "rrsig_algorithm_mismatch"
    if rrsig.get("algorithm") in WEAK_ALGS:
        return False, "weak_algorithm"
    if rrsig.get("key_tag") != key_tag(dnskey_rdata(key)):
        return False, "rrsig_key_tag_mismatch"
    if rrsig.get("type_covered") != rrset.get("type"):
        return False, "type_covered_mismatch"
    owner = rrset.get("owner") or ""
    signer = rrsig.get("signer_name") or ""
    if not _is_ancestor_or_equal(signer, owner):
        return False, "signer_not_zone_ancestor"
    labels = rrsig.get("labels")
    owner_labels = len([x for x in owner.rstrip(".").split(".") if x])
    if not isinstance(labels, int) or isinstance(labels, bool) or labels < 0:
        return False, "bad_rrsig_labels"
    if labels > owner_labels:
        return False, "rrsig_labels_exceed_owner"
    wildcard = labels < owner_labels
    if wildcard and not cfg.get("allow_wildcard", True):
        return False, "wildcard_rrsig_rejected_by_config"
    inception, expiration = rrsig.get("inception"), rrsig.get("expiration")
    if not all(isinstance(x, int) and not isinstance(x, bool)
               for x in (inception, expiration)):
        return False, "bad_rrsig_validity_window"
    if expiration <= inception:
        return False, "rrsig_window_inverted"
    max_lifetime = cfg.get("max_signature_lifetime_s", 30 * 86400)
    if expiration - inception > max_lifetime:
        return False, "rrsig_lifetime_too_long"
    if now is None:
        return False, "clock_required_fail_closed"
    skew = cfg.get("clock_skew_s", 300)
    if now < inception - skew:
        return False, "rrsig_not_yet_valid"
    if now > expiration + skew:
        return False, "rrsig_expired"
    if rrsig.get("original_ttl") != rrset.get("ttl"):
        return False, "original_ttl_mismatch"
    sig = _b64(rrsig.get("signature"))
    if not sig:
        return False, "malformed_signature"
    if verify_hook is None:
        return False, "no_verify_hook_fail_closed"
    try:
        verified = verify_hook(key, rrsig, rrset, sig)
    except Exception:
        return False, "verify_hook_error_fail_closed"
    if verified is not True:
        return False, "signature_invalid"
    return True, "ok_wildcard" if wildcard else "ok"


def validate_chain(parent_ds_list, child_keys, child_zone, config=None):
    """Delegation: DS present => at least one DS must pin a child KSK.

    DS present but nothing matches = bogus (downgrade/stripping), never
    silently insecure. No DS at all = insecure only if config allows and
    the caller separately proved DS absence with NSEC/NSEC3.
    """
    cfg = _cfg(config)
    if not _enabled(cfg):
        return False, "switch_off_fail_closed"
    if not isinstance(parent_ds_list, list) or not isinstance(child_keys, list):
        return False, "malformed_chain_input"
    if not parent_ds_list:
        if cfg.get("allow_insecure_delegation") is True and \
                cfg.get("ds_absence_proved") is True:
            return True, "insecure_proved_no_ds"
        return False, "no_ds_and_absence_not_proved_fail_closed"
    if not child_keys:
        return False, "ds_present_but_no_dnskey_bogus"
    for ds in parent_ds_list:
        for key in child_keys:
            if isinstance(key, dict) and key.get("flags", 0) & DNSKEY_SEP_FLAG:
                ok, _ = validate_ds(ds, key, child_zone, cfg)
                if ok:
                    return True, "chain_ok"
    return False, "no_ds_matches_child_ksk_bogus"


def _canonical_order_key(name):
    wire = canonical_name_wire(name)
    if wire is None:
        return None
    labels = []
    i = 0
    while i < len(wire) and wire[i]:
        labels.append(wire[i + 1:i + 1 + wire[i]])
        i += 1 + wire[i]
    return list(reversed(labels))


def validate_nsec(nsec, qname, qtype, config=None):
    """NSEC denial: qname strictly between owner and next, type absent."""
    cfg = _cfg(config)
    if not _enabled(cfg):
        return False, "switch_off_fail_closed"
    if not isinstance(nsec, dict):
        return False, "malformed_nsec"
    owner, nxt = nsec.get("owner"), nsec.get("next_domain")
    bitmap = nsec.get("type_bitmap")
    if not isinstance(bitmap, list) or not bitmap:
        return False, "malformed_nsec_bitmap"
    types = {str(t).upper() for t in bitmap}
    if "RRSIG" not in types or "NSEC" not in types:
        return False, "nsec_bitmap_missing_self_types"
    if str(qtype).upper() in types or "CNAME" in types:
        return False, "nsec_bitmap_proves_existence_not_denial"
    ko, kq, kn = (_canonical_order_key(x) for x in (owner, qname, nxt))
    if None in (ko, kq, kn):
        return False, "bad_name_in_nsec_proof"
    if ko == kq:
        # Exact owner match proves NODATA only (type check above).
        return True, "nodata_proved"
    # Wrap-around at zone end: next <= owner means interval wraps.
    if kn > ko:
        inside = ko < kq < kn
    else:
        inside = kq > ko or kq < kn
    if not inside:
        return False, "qname_outside_nsec_interval"
    return True, "nxdomain_proved"


def validate_nsec3(params, config=None):
    """NSEC3 parameter hardening: RFC 9276 shape (0 iterations, no salt)."""
    cfg = _cfg(config)
    if not _enabled(cfg):
        return False, "switch_off_fail_closed"
    if not isinstance(params, dict):
        return False, "malformed_nsec3"
    if params.get("hash_algorithm") != 1:
        return False, "nsec3_hash_algorithm_must_be_sha1_id_1"
    iterations = params.get("iterations")
    max_iter = cfg.get("max_nsec3_iterations", 0)
    if not isinstance(iterations, int) or isinstance(iterations, bool) \
            or iterations < 0 or iterations > max_iter:
        return False, "nsec3_iterations_exceed_cap"
    salt = params.get("salt") or ""
    max_salt = cfg.get("max_nsec3_salt_bytes", 0)
    if not isinstance(salt, str) or len(salt) % 2 or len(salt) // 2 > max_salt:
        return False, "nsec3_salt_exceeds_cap"
    flags = params.get("flags", 0)
    if flags not in (0, 1):
        return False, "nsec3_unknown_flags"
    if flags == 1 and cfg.get("allow_nsec3_optout") is not True:
        return False, "nsec3_optout_not_allowed_by_config"
    return True, "ok"


def validate_response(resp, config=None):
    """Stub-side trust: AD bit from upstream is never proof by itself."""
    cfg = _cfg(config)
    if not _enabled(cfg):
        return False, "switch_off_fail_closed"
    if not isinstance(resp, dict):
        return False, "malformed_response"
    if resp.get("do_bit") is not True:
        return False, "do_bit_required_to_receive_dnssec_records"
    if resp.get("cd_bit") is True and cfg.get("allow_cd_bit") is not True:
        return False, "cd_bit_disables_checking_rejected"
    if resp.get("ad_bit") is True and resp.get("locally_validated") is not True:
        return False, "ad_bit_untrusted_without_local_validation"
    if resp.get("signed_zone") is True and resp.get("rrsig_present") is not True:
        return False, "signatures_stripped_from_signed_zone_bogus"
    if resp.get("servfail_on_bogus") is not True and \
            resp.get("validation_state") == "bogus":
        return False, "bogus_must_servfail_not_fallback"
    return True, "ok"


def validate_trust_anchor(anchor, key, owner, config=None, now=None):
    """Pinned trust anchor (e.g. root KSK): DS-form pin + RFC5011 hold-down."""
    cfg = _cfg(config)
    if not _enabled(cfg):
        return False, "switch_off_fail_closed"
    if not isinstance(anchor, dict):
        return False, "malformed_trust_anchor"
    ok, why = validate_ds(anchor, key, owner, cfg)
    if not ok:
        return False, "anchor_" + why
    if anchor.get("state") == "pending":
        first_seen = anchor.get("first_seen")
        hold_down = cfg.get("anchor_hold_down_s", 30 * 86400)
        if now is None or not isinstance(first_seen, int) \
                or now - first_seen < hold_down:
            return False, "anchor_hold_down_not_elapsed"
    elif anchor.get("state") not in ("valid", None):
        return False, "anchor_state_not_valid"
    return True, "ok"


def _sample_key(flags=257, alg=13):
    return {"flags": flags, "protocol": 3, "algorithm": alg,
            "public_key": base64.b64encode(bytes(range(64))).decode()}


def _sample_ds(owner="example.com", key=None, digest_type=2):
    key = key or _sample_key()
    return {"key_tag": key_tag(dnskey_rdata(key)), "algorithm": key["algorithm"],
            "digest_type": digest_type,
            "digest": ds_digest(owner, key, digest_type)}


def evolve(config=None):
    """Mutation attacks; every one must be blocked (sealed, leaked=0)."""
    cfg = dict(_cfg(config)); cfg["enabled"] = True
    key = _sample_key()
    ds = _sample_ds(key=key)
    now = 1_800_000_000
    rrset = {"owner": "www.example.com", "type": "A", "ttl": 300}
    sig = {"algorithm": 13, "key_tag": key_tag(dnskey_rdata(key)),
           "type_covered": "A", "signer_name": "example.com", "labels": 3,
           "inception": now - 3600, "expiration": now + 86400,
           "original_ttl": 300,
           "signature": base64.b64encode(b"s" * 64).decode()}
    good_hook = lambda k, r, s, b: True
    attacks = []

    def atk(name, result):
        attacks.append((name, result[0] is False))

    atk("weak_alg_rsasha1", validate_dnskey(_sample_key(alg=5), cfg))
    atk("revoked_key", validate_dnskey(_sample_key(flags=257 | 128), cfg))
    atk("non_zone_key", validate_dnskey(_sample_key(flags=0), cfg))
    atk("protocol_not_3", validate_dnskey(dict(key, protocol=0), cfg))
    atk("ds_sha1_digest", validate_ds(dict(ds, digest_type=1), key, "example.com", cfg))
    atk("ds_digest_tampered", validate_ds(dict(ds, digest="00" * 32), key, "example.com", cfg))
    atk("ds_wrong_owner", validate_ds(ds, key, "evil.com", cfg))
    atk("expired_rrsig", validate_rrsig(dict(sig, expiration=now - 7200,
        inception=now - 90000), rrset, key, cfg, good_hook, now))
    atk("future_rrsig", validate_rrsig(dict(sig, inception=now + 7200,
        expiration=now + 90000), rrset, key, cfg, good_hook, now))
    atk("signer_not_ancestor", validate_rrsig(dict(sig, signer_name="evil.com"),
        rrset, key, cfg, good_hook, now))
    atk("type_covered_swap", validate_rrsig(dict(sig, type_covered="AAAA"),
        rrset, key, cfg, good_hook, now))
    atk("labels_overflow", validate_rrsig(dict(sig, labels=9), rrset, key, cfg, good_hook, now))
    atk("no_verify_hook", validate_rrsig(sig, rrset, key, cfg, None, now))
    atk("bad_signature", validate_rrsig(sig, rrset, key, cfg, lambda *a: False, now))
    atk("ds_present_key_stripped", validate_chain([ds], [], "example.com", cfg))
    atk("ds_no_match_downgrade", validate_chain([dict(ds, digest="11" * 32)],
        [key], "example.com", cfg))
    atk("no_ds_unproved", validate_chain([], [key], "example.com", cfg))
    atk("nsec_type_exists", validate_nsec(
        {"owner": "a.example.com", "next_domain": "c.example.com",
         "type_bitmap": ["A", "RRSIG", "NSEC"]}, "b.example.com", "A", cfg))
    atk("nsec_qname_outside", validate_nsec(
        {"owner": "a.example.com", "next_domain": "c.example.com",
         "type_bitmap": ["RRSIG", "NSEC"]}, "z.example.com", "A", cfg))
    atk("nsec3_iterations_dos", validate_nsec3(
        {"hash_algorithm": 1, "iterations": 150, "salt": "", "flags": 0}, cfg))
    atk("nsec3_optout_unallowed", validate_nsec3(
        {"hash_algorithm": 1, "iterations": 0, "salt": "", "flags": 1}, cfg))
    atk("ad_bit_trusted", validate_response(
        {"do_bit": True, "ad_bit": True, "locally_validated": False}, cfg))
    atk("cd_bit_bypass", validate_response({"do_bit": True, "cd_bit": True}, cfg))
    atk("stripped_signatures", validate_response(
        {"do_bit": True, "signed_zone": True, "rrsig_present": False}, cfg))
    atk("anchor_hold_down", validate_trust_anchor(
        dict(ds, state="pending", first_seen=now), key, "example.com", cfg, now))
    atk("switch_off", validate_dnskey(key, {"enabled": False}))
    leaked = [n for n, blocked in attacks if not blocked]
    return {"attacks": len(attacks), "leaked": len(leaked),
            "leaked_names": leaked, "sealed": not leaked}


def selftest():
    cfg = {"enabled": True}
    key = _sample_key()
    ds = _sample_ds(key=key)
    now = 1_800_000_000
    rrset = {"owner": "www.example.com", "type": "A", "ttl": 300}
    sig = {"algorithm": 13, "key_tag": key_tag(dnskey_rdata(key)),
           "type_covered": "A", "signer_name": "example.com", "labels": 3,
           "inception": now - 3600, "expiration": now + 86400,
           "original_ttl": 300,
           "signature": base64.b64encode(b"s" * 64).decode()}
    checks = []

    def chk(name, cond):
        checks.append((name, bool(cond)))

    chk("ksk_ok", validate_dnskey(key, cfg)[0])
    chk("zsk_ok", validate_dnskey(_sample_key(flags=256), cfg)[0])
    chk("ed25519_ok", validate_dnskey(_sample_key(alg=15), cfg)[0])
    chk("switch_off_closed", not validate_dnskey(key, {})[0])
    chk("ds_sha256_ok", validate_ds(ds, key, "example.com", cfg)[0])
    chk("ds_sha384_ok", validate_ds(_sample_ds(key=key, digest_type=4),
                                    key, "example.com", cfg)[0])
    chk("key_tag_stable", key_tag(dnskey_rdata(key)) == ds["key_tag"])
    chk("rrsig_ok", validate_rrsig(sig, rrset, key, cfg, lambda *a: True, now)[0])
    chk("rrsig_wildcard_ok", validate_rrsig(dict(sig, labels=2), rrset, key,
                                            cfg, lambda *a: True, now)[0])
    chk("chain_ok", validate_chain([ds], [key], "example.com", cfg)[0])
    chk("insecure_proved_ok", validate_chain([], [key], "example.com",
        dict(cfg, allow_insecure_delegation=True, ds_absence_proved=True))[0])
    chk("nsec_nxdomain_ok", validate_nsec(
        {"owner": "a.example.com", "next_domain": "c.example.com",
         "type_bitmap": ["RRSIG", "NSEC"]}, "b.example.com", "A", cfg)[0])
    chk("nsec_nodata_ok", validate_nsec(
        {"owner": "a.example.com", "next_domain": "c.example.com",
         "type_bitmap": ["A", "RRSIG", "NSEC"]}, "a.example.com", "AAAA", cfg)[0])
    chk("nsec3_rfc9276_ok", validate_nsec3(
        {"hash_algorithm": 1, "iterations": 0, "salt": "", "flags": 0}, cfg)[0])
    chk("nsec3_iter_config", validate_nsec3(
        {"hash_algorithm": 1, "iterations": 10, "salt": "", "flags": 0},
        dict(cfg, max_nsec3_iterations=10))[0])
    chk("response_ok", validate_response(
        {"do_bit": True, "ad_bit": True, "locally_validated": True,
         "signed_zone": True, "rrsig_present": True}, cfg)[0])
    chk("anchor_valid_ok", validate_trust_anchor(
        dict(ds, state="valid"), key, "example.com", cfg, now)[0])
    ev = evolve(cfg)
    chk("evolve_sealed", ev["sealed"] and ev["leaked"] == 0)
    passed = sum(1 for _, ok in checks if ok)
    for name, ok in checks:
        print(("PASS " if ok else "FAIL ") + name)
    print("evolve attacks=%d leaked=%d sealed=%s" % (ev["attacks"], ev["leaked"], ev["sealed"]))
    print("%d/%d" % (passed, len(checks)))
    return 0 if passed == len(checks) else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
