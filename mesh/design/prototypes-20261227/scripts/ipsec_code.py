#!/usr/bin/env python3
"""IPsec hardening gate: IKEv2/ESP proposal, SA, selector, replay checks.

Local preparation only: sellable=0, charging=false, not deployed, no live
tunnel and no key material accepted/stored/echoed. Callers pass parsed
policy/SA dictionaries; this module only validates them fail-closed.
"""
import ipaddress
import re

SELLABLE = 0
CHARGING = False

# IKEv2 encryption transforms (RFC 7296 / IANA): AEAD only by default.
STRONG_ENCR = {
    "aes-gcm-16-256", "aes-gcm-16-128", "chacha20-poly1305",
    "aes-gcm-12-256", "aes-gcm-12-128",
}
WEAK_ENCR = {
    "des", "3des", "des-ede3-cbc", "aes-cbc-128", "aes-cbc-192",
    "aes-cbc-256", "camellia-cbc-128", "camellia-cbc-256", "rc5", "idea",
    "cast", "blowfish", "null", "none", "aes-ctr-128", "aes-ctr-256",
}
STRONG_PRF = {"prf-hmac-sha256", "prf-hmac-sha384", "prf-hmac-sha512",
              "prf-aes128-xcbc", "prf-aes128-cmac"}
WEAK_PRF = {"prf-hmac-md5", "prf-hmac-sha1", "prf-des-cbc", "none"}
STRONG_INTEG = {"hmac-sha256-128", "hmac-sha384-192", "hmac-sha512-256",
                "aes-xcbc-96", "aes-cmac-96"}
WEAK_INTEG = {"hmac-md5-96", "hmac-sha1-96", "des-mac", "kpdK", "none", "null"}
# KE groups: MODP-2048+ (14,15,16,17,18), ECP 256/384/521 (19,20,21),
# curve25519/448 (31,32), brainpool (27,28,29,30).
STRONG_KE = {14, 15, 16, 17, 18, 19, 20, 21, 27, 28, 29, 30, 31, 32}
WEAK_KE = {0, 1, 2, 5, 22, 23, 24}  # none, modp768/1024/1536, ecp224/192/160
STRONG_AUTH = {"cert", "eap-tls", "eap-aka-prime", "digital-signature"}
WEAK_AUTH = {"psk", "pre-shared-key", "eap-md5", "eap-mschapv2", "password",
             "xauth", "none"}
SECRET_FIELDS = {"psk", "presharedkey", "pre_shared_key", "password",
                 "private_key", "privatekey", "secret", "key_material",
                 "shared_secret", "eap_password"}
HOST_RE = re.compile(r"^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$")
METADATA_IPS = {"169.254.169.254", "fd00:ec2::254"}
RESERVED_SPI_MAX = 255  # SPI 0..255 reserved (0 = none)


def _cfg(config):
    return config if isinstance(config, dict) else {}


def _enabled(config):
    return _cfg(config).get("enabled") is True


def _bad(reason):
    return {"ok": False, "reason": reason, "sellable": SELLABLE,
            "charging": CHARGING, "true_number_flipped": False}


def _good(**extra):
    out = {"ok": True, "sellable": SELLABLE, "charging": CHARGING,
           "true_number_flipped": False}
    out.update(extra)
    return out


def _int(v):
    return isinstance(v, int) and not isinstance(v, bool)


def _has_secret(obj):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if str(k).lower().replace("-", "_") in SECRET_FIELDS:
                return True
            if _has_secret(v):
                return True
    elif isinstance(obj, (list, tuple)):
        return any(_has_secret(x) for x in obj)
    return False


def validate_proposal(proposal, config=None):
    """One IKE/ESP proposal. AEAD => no separate integrity transform;
    non-AEAD CBC/CTR is rejected outright (no downgrade path)."""
    cfg = _cfg(config)
    if not _enabled(cfg):
        return _bad("switch_off_fail_closed")
    if not isinstance(proposal, dict) or _has_secret(proposal):
        return _bad("bad_proposal_or_secret_material")
    proto = str(proposal.get("protocol", "")).lower()
    if proto in ("ah", "ikev1", "ike", "isakmp"):
        return _bad("ah_or_ikev1_blocked_no_confidentiality_or_legacy")
    if proto not in ("ikev2", "esp"):
        return _bad("protocol_not_allowlisted")
    encr = str(proposal.get("encr", "")).lower()
    if encr in WEAK_ENCR or encr not in STRONG_ENCR:
        return _bad("weak_or_unknown_encryption")
    integ = proposal.get("integ")
    if integ is not None:
        integ = str(integ).lower()
        # AEAD already authenticates; a weak/none integ transform alongside
        # is a downgrade/confusion signal, and any integ must be strong.
        if integ in WEAK_INTEG or integ not in STRONG_INTEG:
            return _bad("weak_or_unknown_integrity")
        if cfg.get("allow_integ_with_aead") is not True:
            return _bad("integ_with_aead_not_explicit")
    prf = proposal.get("prf")
    if proto == "ikev2":
        prf = str(prf or "").lower()
        if prf in WEAK_PRF or prf not in STRONG_PRF:
            return _bad("weak_or_unknown_prf")
    elif prf is not None:
        return _bad("prf_not_in_esp_proposal")
    ke = proposal.get("ke_group")
    # IKE SA always needs KE; ESP CHILD SA without KE = no PFS, allowed
    # only if config explicitly says so for rekey, never silently.
    if ke is None:
        if proto == "ikev2" or cfg.get("allow_child_without_pfs") is not True:
            return _bad("pfs_ke_required")
    elif not _int(ke) or ke in WEAK_KE or ke not in STRONG_KE:
        return _bad("weak_or_unknown_ke_group")
    if proposal.get("esn") is not True and cfg.get("require_esn") is True:
        return _bad("extended_sequence_numbers_required")
    return _good(protocol=proto, encr=encr)


def validate_proposal_list(proposals, config=None):
    """Negotiation list: every offered proposal must be strong, so a peer
    cannot downgrade by picking the weakest entry. Order preserved."""
    cfg = _cfg(config)
    if not _enabled(cfg):
        return _bad("switch_off_fail_closed")
    if not isinstance(proposals, (list, tuple)) or not proposals:
        return _bad("empty_proposal_list")
    if len(proposals) > cfg.get("max_proposals", 8):
        return _bad("too_many_proposals")
    seen = set()
    for p in proposals:
        r = validate_proposal(p, cfg)
        if not r["ok"]:
            return r
        key = (r["protocol"], r["encr"],
               str(p.get("prf", "")).lower(), p.get("ke_group"))
        if key in seen:
            return _bad("duplicate_proposal")
        seen.add(key)
    return _good(proposals=len(proposals))


def validate_peer(peer, config=None):
    cfg = _cfg(config)
    if not _enabled(cfg):
        return _bad("switch_off_fail_closed")
    if not isinstance(peer, dict) or _has_secret(peer):
        return _bad("bad_peer_or_secret_material")
    host = str(peer.get("host", "")).lower()
    port = peer.get("port", 500)
    if not _int(port) or port not in cfg.get("allowed_ports", [500, 4500]):
        return _bad("ike_port_not_allowlisted")
    try:
        ip = ipaddress.ip_address(host)
    except ValueError:
        ip = None
    if ip is not None:
        if str(ip) in METADATA_IPS or ip.is_loopback or ip.is_multicast \
                or ip.is_unspecified or ip.is_reserved:
            return _bad("peer_ip_blocked")
        if (ip.is_private or ip.is_link_local) \
                and cfg.get("allow_private_peer") is not True:
            return _bad("private_peer_not_allowed")
    else:
        if not HOST_RE.match(host) or ".." in host \
                or host.endswith((".local", ".internal")):
            return _bad("bad_peer_host")
        allowed = cfg.get("allowed_peers")
        if not allowed:
            return _bad("peer_allowlist_required_fail_closed")
        if host not in [str(h).lower() for h in allowed]:
            return _bad("peer_not_allowlisted")
    # Identity must be pinned, not merely "any cert for any name".
    ident = str(peer.get("identity", "")).lower()
    if not ident:
        return _bad("peer_identity_required")
    allowed_ids = cfg.get("allowed_identities")
    if allowed_ids is not None and ident not in [str(i).lower() for i in allowed_ids]:
        return _bad("peer_identity_not_allowlisted")
    if peer.get("cert_verified") is not True:
        return _bad("peer_cert_not_verified")
    if peer.get("cert_revocation_checked") is not True \
            and cfg.get("require_revocation_check", True) is True:
        return _bad("cert_revocation_not_checked")
    return _good(host=host, port=port, identity=ident)


def validate_traffic_selectors(selectors, config=None):
    """TS: no silent 0.0.0.0/0 grab, no metadata, bounded count/ports."""
    cfg = _cfg(config)
    if not _enabled(cfg):
        return _bad("switch_off_fail_closed")
    if not isinstance(selectors, (list, tuple)) or not selectors:
        return _bad("empty_traffic_selectors")
    if len(selectors) > cfg.get("max_selectors", 32):
        return _bad("too_many_selectors")
    nets = []
    for s in selectors:
        if not isinstance(s, dict):
            return _bad("bad_selector")
        try:
            net = ipaddress.ip_network(str(s.get("cidr", "")), strict=True)
        except ValueError:
            return _bad("bad_selector_cidr")
        if net.prefixlen == 0 and cfg.get("allow_full_tunnel") is not True:
            return _bad("full_tunnel_selector_not_explicit")
        if net.prefixlen:
            for meta in METADATA_IPS:
                if ipaddress.ip_address(meta) in net \
                        and cfg.get("allow_metadata_selector") is not True:
                    return _bad("metadata_selector_blocked")
        proto = s.get("protocol", 0)
        if not _int(proto) or not (0 <= proto <= 255):
            return _bad("bad_selector_protocol")
        lo, hi = s.get("port_lo", 0), s.get("port_hi", 65535)
        if not _int(lo) or not _int(hi) or not (0 <= lo <= hi <= 65535):
            return _bad("bad_selector_ports")
        if proto == 0 and (lo, hi) != (0, 65535):
            return _bad("any_protocol_must_have_any_ports")
        nets.append(net)
    return _good(selectors=len(nets))


def validate_sa(sa, config=None):
    """Installed CHILD SA: SPI, mode, lifetimes, replay window, NAT-T."""
    cfg = _cfg(config)
    if not _enabled(cfg):
        return _bad("switch_off_fail_closed")
    if not isinstance(sa, dict) or _has_secret(sa):
        return _bad("bad_sa_or_secret_material")
    spi = sa.get("spi")
    if not _int(spi) or not (RESERVED_SPI_MAX < spi <= 0xFFFFFFFF):
        return _bad("bad_or_reserved_spi")
    if sa.get("mode") not in ("tunnel", "transport"):
        return _bad("bad_sa_mode")
    if sa.get("mode") == "transport" and cfg.get("allow_transport_mode") is not True:
        return _bad("transport_mode_not_explicit")
    prop = validate_proposal(sa.get("proposal") or {}, cfg)
    if not prop["ok"] or prop["protocol"] != "esp":
        return prop if not prop["ok"] else _bad("child_sa_must_be_esp")
    ts = validate_traffic_selectors(sa.get("traffic_selectors"), cfg)
    if not ts["ok"]:
        return ts
    life = sa.get("lifetime_seconds")
    max_life = cfg.get("max_child_lifetime_seconds", 3600)
    if not _int(life) or not (60 <= life <= max_life):
        return _bad("child_lifetime_out_of_range")
    life_bytes = sa.get("lifetime_bytes")
    if life_bytes is not None:
        max_bytes = cfg.get("max_child_lifetime_bytes", 1 << 32)
        if not _int(life_bytes) or not (0 < life_bytes <= max_bytes):
            return _bad("child_byte_lifetime_out_of_range")
    replay = sa.get("replay_window")
    min_replay = cfg.get("min_replay_window", 64)
    if not _int(replay) or replay < min_replay:
        return _bad("replay_window_too_small_or_off")
    if sa.get("anti_replay") is not True:
        return _bad("anti_replay_required")
    # NAT-T: UDP encapsulation only when NAT actually detected, keepalives
    # bounded so they cannot become a flood/amplification channel.
    if sa.get("nat_t") is True:
        if sa.get("nat_detected") is not True:
            return _bad("nat_t_without_nat_detection")
        ka = sa.get("nat_keepalive_seconds", 20)
        if not _int(ka) or not (cfg.get("nat_keepalive_min", 10) <= ka
                                  <= cfg.get("nat_keepalive_max", 60)):
            return _bad("nat_keepalive_out_of_range")
    if sa.get("dpd_seconds") is not None:
        dpd = sa["dpd_seconds"]
        if not _int(dpd) or not (cfg.get("dpd_min", 10) <= dpd
                                  <= cfg.get("dpd_max", 300)):
            return _bad("dpd_out_of_range")
    return _good(spi=spi, mode=sa["mode"])


def check_replay(highest_seq, seq, config=None):
    """ESP anti-replay sliding window (RFC 4303): seq 0 invalid, duplicates
    and too-old packets rejected. Caller persists highest_seq."""
    cfg = _cfg(config)
    if not _enabled(cfg):
        return _bad("switch_off_fail_closed")
    window = cfg.get("replay_window", 64)
    if not _int(highest_seq) or not _int(seq) or seq <= 0 or highest_seq < 0:
        return _bad("bad_sequence_number")
    if seq == highest_seq and highest_seq != 0:
        return _bad("replay_duplicate")
    if seq < highest_seq - window + 1:
        return _bad("replay_too_old_outside_window")
    if seq <= highest_seq and cfg.get("seen_seqs") and seq in cfg["seen_seqs"]:
        return _bad("replay_duplicate")
    return _good(new_highest=max(highest_seq, seq))


def validate_ike_init(msg, config=None):
    """IKE_SA_INIT / responder DoS surface: cookie, fragmentation, sizes."""
    cfg = _cfg(config)
    if not _enabled(cfg):
        return _bad("switch_off_fail_closed")
    if not isinstance(msg, dict) or _has_secret(msg):
        return _bad("bad_ike_init_or_secret_material")
    if msg.get("version") not in ("2.0", 2, "ikev2"):
        return _bad("ike_version_not_v2")
    spi_i, spi_r = msg.get("spi_i"), msg.get("spi_r", 0)
    if not _int(spi_i) or spi_i == 0 or not _int(spi_r):
        return _bad("bad_ike_spi")
    nonce_len = msg.get("nonce_len")
    if not _int(nonce_len) or not (cfg.get("nonce_min", 16) <= nonce_len
                                    <= cfg.get("nonce_max", 256)):
        return _bad("nonce_length_out_of_range")
    # Under load the responder must demand a cookie before state allocation.
    if msg.get("responder_under_load") is True and msg.get("cookie_verified") is not True:
        return _bad("cookie_required_under_load")
    if msg.get("cookie_verified") is True and not msg.get("cookie_bound_to_source"):
        return _bad("cookie_not_bound_to_source")
    frag = msg.get("fragment_count", 1)
    if not _int(frag) or not (1 <= frag <= cfg.get("max_ike_fragments", 32)):
        return _bad("ike_fragment_count_out_of_range")
    size = msg.get("message_bytes")
    if size is not None and (not _int(size)
                             or size > cfg.get("max_ike_message_bytes", 65536)):
        return _bad("ike_message_too_large")
    props = validate_proposal_list(msg.get("proposals"), cfg)
    if not props["ok"]:
        return props
    return _good()


def validate_profile(profile, config=None):
    """Whole IPsec profile: peer + IKE proposals + CHILD SA + auth/leak."""
    cfg = _cfg(config)
    if not _enabled(cfg):
        return _bad("switch_off_fail_closed")
    if not isinstance(profile, dict) or _has_secret(profile):
        return _bad("bad_profile_or_secret_material")
    auth = str(profile.get("auth_method", "")).lower()
    if auth in WEAK_AUTH or auth not in STRONG_AUTH:
        return _bad("weak_or_unknown_auth_method")
    if profile.get("aggressive_mode") is True:
        return _bad("ikev1_aggressive_mode_blocked")
    if profile.get("kill_switch") is not True:
        return _bad("kill_switch_required_no_plaintext_fallback")
    if profile.get("dns_fallback_plaintext") is True:
        return _bad("dns_plaintext_fallback_blocked")
    if profile.get("ipv6_mode") not in ("tunneled", "blocked"):
        return _bad("ipv6_leak_unhandled")
    ike_life = profile.get("ike_lifetime_seconds")
    if ike_life is not None and (not _int(ike_life) or not (
            300 <= ike_life <= cfg.get("max_ike_lifetime_seconds", 86400))):
        return _bad("ike_lifetime_out_of_range")
    if profile.get("rekey_before_expiry") is not True:
        return _bad("rekey_before_expiry_required")
    if profile.get("mobike") is True and cfg.get("allow_mobike") is not True:
        return _bad("mobike_not_explicit")
    peer = validate_peer(profile.get("peer") or {}, cfg)
    if not peer["ok"]:
        return peer
    props = validate_proposal_list(profile.get("ike_proposals"), cfg)
    if not props["ok"]:
        return props
    for p in profile["ike_proposals"]:
        if str(p.get("protocol", "")).lower() != "ikev2":
            return _bad("ike_proposals_must_be_ikev2")
    sa = validate_sa(profile.get("child_sa") or {}, cfg)
    if not sa["ok"]:
        return sa
    return _good(peer=peer["host"], spi=sa["spi"])


def _ike_prop(**over):
    p = {"protocol": "ikev2", "encr": "aes-gcm-16-256",
         "prf": "prf-hmac-sha384", "ke_group": 20, "esn": True}
    p.update(over)
    return p


def _esp_prop(**over):
    p = {"protocol": "esp", "encr": "aes-gcm-16-256", "ke_group": 20,
         "esn": True}
    p.update(over)
    return p


def _profile(**over):
    p = {
        "auth_method": "cert", "kill_switch": True, "ipv6_mode": "blocked",
        "ike_lifetime_seconds": 28800, "rekey_before_expiry": True,
        "peer": {"host": "gw.example.com", "port": 500,
                 "identity": "gw.example.com", "cert_verified": True,
                 "cert_revocation_checked": True},
        "ike_proposals": [_ike_prop()],
        "child_sa": {
            "spi": 0x12345678, "mode": "tunnel", "proposal": _esp_prop(),
            "traffic_selectors": [{"cidr": "10.9.0.0/24", "protocol": 0}],
            "lifetime_seconds": 3600, "anti_replay": True,
            "replay_window": 64, "dpd_seconds": 30,
        },
    }
    p.update(over)
    return p


_CFG = {"enabled": True, "allowed_peers": ["gw.example.com"],
        "allowed_identities": ["gw.example.com"]}


def evolve():
    """Mutation attacks; every one must stay sealed (leaked=0)."""
    import copy
    attacks = {}

    def add(name, mutate):
        p = copy.deepcopy(_profile())
        mutate(p)
        attacks[name] = p

    add("ikev1", lambda p: p.update(ike_proposals=[_ike_prop(protocol="ikev1")]))
    add("ah_no_encryption", lambda p: p["child_sa"].update(
        proposal=_esp_prop(protocol="ah")))
    add("des", lambda p: p.update(ike_proposals=[_ike_prop(encr="des")]))
    add("3des_child", lambda p: p["child_sa"].update(
        proposal=_esp_prop(encr="3des")))
    add("aes_cbc_downgrade", lambda p: p.update(
        ike_proposals=[_ike_prop(encr="aes-cbc-256")]))
    add("null_encr", lambda p: p["child_sa"].update(
        proposal=_esp_prop(encr="null")))
    add("weak_prf_sha1", lambda p: p.update(
        ike_proposals=[_ike_prop(prf="prf-hmac-sha1")]))
    add("weak_ke_modp1024", lambda p: p.update(
        ike_proposals=[_ike_prop(ke_group=2)]))
    add("ke_none", lambda p: p.update(ike_proposals=[_ike_prop(ke_group=0)]))
    add("no_pfs_child", lambda p: p["child_sa"].update(
        proposal={"protocol": "esp", "encr": "aes-gcm-16-256"}))
    add("weak_integ_md5", lambda p: p.update(
        ike_proposals=[_ike_prop(integ="hmac-md5-96")]))
    add("psk_auth", lambda p: p.update(auth_method="psk"))
    add("psk_material", lambda p: p.update(psk="hunter2"))
    add("aggressive_mode", lambda p: p.update(aggressive_mode=True))
    add("no_kill_switch", lambda p: p.update(kill_switch=False))
    add("dns_fallback", lambda p: p.update(dns_fallback_plaintext=True))
    add("ipv6_leak", lambda p: p.update(ipv6_mode="native"))
    add("evil_peer", lambda p: p["peer"].update(host="evil.example.com"))
    add("metadata_peer", lambda p: p["peer"].update(host="169.254.169.254"))
    add("private_peer", lambda p: p["peer"].update(host="192.168.1.1"))
    add("identity_swap", lambda p: p["peer"].update(identity="other.example.com"))
    add("cert_unverified", lambda p: p["peer"].update(cert_verified=False))
    add("revocation_skipped", lambda p: p["peer"].update(
        cert_revocation_checked=False))
    add("bad_port", lambda p: p["peer"].update(port=53))
    add("reserved_spi", lambda p: p["child_sa"].update(spi=7))
    add("zero_spi", lambda p: p["child_sa"].update(spi=0))
    add("transport_silent", lambda p: p["child_sa"].update(mode="transport"))
    add("full_tunnel_selector", lambda p: p["child_sa"].update(
        traffic_selectors=[{"cidr": "0.0.0.0/0", "protocol": 0}]))
    add("metadata_selector", lambda p: p["child_sa"].update(
        traffic_selectors=[{"cidr": "169.254.0.0/16", "protocol": 0}]))
    add("lifetime_forever", lambda p: p["child_sa"].update(
        lifetime_seconds=10 ** 9))
    add("replay_off", lambda p: p["child_sa"].update(anti_replay=False))
    add("replay_window_tiny", lambda p: p["child_sa"].update(replay_window=1))
    add("nat_t_no_nat", lambda p: p["child_sa"].update(nat_t=True))
    add("no_rekey", lambda p: p.update(rekey_before_expiry=False))
    add("mobike_silent", lambda p: p.update(mobike=True))
    add("downgrade_in_list", lambda p: p.update(
        ike_proposals=[_ike_prop(), _ike_prop(encr="3des", ke_group=2)]))
    leaked = [n for n, p in attacks.items() if validate_profile(p, _CFG)["ok"]]
    # Replay + IKE_INIT surfaces.
    if check_replay(1000, 1000, _CFG)["ok"]:
        leaked.append("replay_duplicate")
    if check_replay(1000, 100, _CFG)["ok"]:
        leaked.append("replay_too_old")
    if check_replay(1000, 0, _CFG)["ok"]:
        leaked.append("replay_seq_zero")
    init = {"version": "2.0", "spi_i": 12345, "nonce_len": 32,
            "proposals": [_ike_prop()], "responder_under_load": True,
            "cookie_verified": False}
    if validate_ike_init(init, _CFG)["ok"]:
        leaked.append("cookie_bypass_under_load")
    total = len(attacks) + 4
    return {"attacks": total, "leaked": leaked, "sealed": not leaked}


def selftest():
    checks = []

    def ck(name, ok):
        checks.append((name, bool(ok)))

    ck("switch off fail-closed", not validate_profile(_profile(), {})["ok"])
    ck("switch non-True fail-closed",
       not validate_profile(_profile(), {"enabled": 1})["ok"])
    ck("good profile", validate_profile(_profile(), _CFG)["ok"])
    ck("chacha+curve25519 ok", validate_proposal(
        _ike_prop(encr="chacha20-poly1305", prf="prf-hmac-sha256",
                  ke_group=31), _CFG)["ok"])
    ck("esp aead ok", validate_proposal(_esp_prop(), _CFG)["ok"])
    ck("full tunnel explicit ok", validate_traffic_selectors(
        [{"cidr": "0.0.0.0/0", "protocol": 0}],
        {**_CFG, "allow_full_tunnel": True})["ok"])
    ck("child lifetime cap config", not validate_sa(
        {**_profile()["child_sa"], "lifetime_seconds": 7200}, _CFG)["ok"]
       and validate_sa({**_profile()["child_sa"], "lifetime_seconds": 7200},
                       {**_CFG, "max_child_lifetime_seconds": 7200})["ok"])
    ck("replay fresh ok", check_replay(1000, 1001, _CFG)["ok"])
    ck("replay in-window unseen ok",
       check_replay(1000, 999, {**_CFG, "seen_seqs": {998}})["ok"])
    ck("ike init ok", validate_ike_init(
        {"version": "2.0", "spi_i": 999, "nonce_len": 32,
         "proposals": [_ike_prop()]}, _CFG)["ok"])
    ck("ike init cookie ok", validate_ike_init(
        {"version": "2.0", "spi_i": 999, "nonce_len": 32,
         "proposals": [_ike_prop()], "responder_under_load": True,
         "cookie_verified": True, "cookie_bound_to_source": True}, _CFG)["ok"])
    ck("nat-t detected ok", validate_sa(
        {**_profile()["child_sa"], "nat_t": True, "nat_detected": True,
         "nat_keepalive_seconds": 20}, _CFG)["ok"])
    ck("peer allowlist fail-closed", not validate_peer(
        _profile()["peer"], {"enabled": True})["ok"])
    ev = evolve()
    ck("evolve sealed", ev["sealed"] and ev["leaked"] == [])
    passed = sum(1 for _, ok in checks if ok)
    for name, ok in checks:
        print(("PASS" if ok else "FAIL"), name)
    print(f"{passed}/{len(checks)} evolve_attacks={ev['attacks']} "
          f"leaked={len(ev['leaked'])} sellable={SELLABLE} charging={CHARGING}")
    return 0 if passed == len(checks) else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
