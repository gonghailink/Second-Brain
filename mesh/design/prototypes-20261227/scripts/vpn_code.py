#!/usr/bin/env python3
"""VPN hardening: protocol/cipher/key/route/DNS-leak/kill-switch gates. Local prep only.

sellable=0, charging=false. Not plugged into production, no live tunnel:
callers pass a parsed VPN profile in; this module only validates it.
Private key material is never accepted, stored, or echoed.
"""
import base64
import ipaddress
import re

SELLABLE = 0
CHARGING = False

ALLOWED_PROTOCOLS = {"wireguard", "openvpn", "ipsec-ikev2"}
BLOCKED_PROTOCOLS = {"pptp", "l2tp", "l2tp-ipsec-psk", "sstp", "openvpn-tcp-plain"}
STRONG_CIPHERS = {"aes-256-gcm", "aes-128-gcm", "chacha20-poly1305",
                  "aes-256-gcm-sha384", "aes-128-gcm-sha256"}
WEAK_CIPHERS = {"bf-cbc", "des", "3des", "des-ede3-cbc", "rc4", "aes-256-cbc",
                "aes-128-cbc", "none", "null"}
STRONG_AUTH = {"sha256", "sha384", "sha512", "sha256-hmac"}
WEAK_AUTH = {"md5", "sha1", "none"}
WEAK_DH_GROUPS = {1, 2, 5, 22}  # modp768/1024/1536, ecp224
PRIVATE_KEY_FIELDS = {"privatekey", "private_key", "presharedkey_value",
                      "psk", "password", "secret", "key_material"}
HOST_RE = re.compile(r"^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$")
METADATA_IPS = {"169.254.169.254", "fd00:ec2::254"}


def _cfg(config):
    return config if isinstance(config, dict) else {}


def _enabled(config):
    return _cfg(config).get("enabled") is True


def _bad(reason):
    return {"ok": False, "reason": reason, "sellable": SELLABLE, "charging": CHARGING}


def _good(**extra):
    out = {"ok": True, "sellable": SELLABLE, "charging": CHARGING}
    out.update(extra)
    return out


def validate_public_key(key, config=None):
    """WireGuard-style public key: base64 of exactly 32 bytes, never all-zero."""
    if not _enabled(config):
        return _bad("switch_off_fail_closed")
    if not isinstance(key, str) or len(key) != 44 or not key.endswith("="):
        return _bad("bad_public_key_shape")
    try:
        raw = base64.b64decode(key, validate=True)
    except Exception:
        return _bad("bad_public_key_base64")
    if len(raw) != 32 or raw == b"\x00" * 32:
        return _bad("bad_public_key_bytes")
    if base64.b64encode(raw).decode() != key:  # canonical form only
        return _bad("noncanonical_public_key")
    return _good()


def validate_endpoint(endpoint, config=None):
    """host:port, allowlisted host, no private/metadata endpoint by default."""
    cfg = _cfg(config)
    if not _enabled(cfg):
        return _bad("switch_off_fail_closed")
    if not isinstance(endpoint, str) or endpoint.count(":") != 1:
        return _bad("bad_endpoint")
    host, _, port_s = endpoint.partition(":")
    host = host.lower()
    if not port_s.isdigit() or not (1 <= int(port_s) <= 65535):
        return _bad("bad_endpoint_port")
    allowed_ports = cfg.get("allowed_ports")
    if allowed_ports is not None and int(port_s) not in allowed_ports:
        return _bad("endpoint_port_not_allowlisted")
    try:
        ip = ipaddress.ip_address(host)
    except ValueError:
        ip = None
    if ip is not None:
        if str(ip) in METADATA_IPS or ip.is_loopback or ip.is_multicast \
                or ip.is_unspecified or ip.is_reserved:
            return _bad("endpoint_ip_blocked")
        if (ip.is_private or ip.is_link_local) and cfg.get("allow_private_endpoint") is not True:
            return _bad("private_endpoint_not_allowed")
    else:
        if not HOST_RE.match(host) or ".." in host or host.endswith((".local", ".internal")):
            return _bad("bad_endpoint_host")
        allowed_hosts = cfg.get("allowed_hosts")
        if allowed_hosts is not None and host not in [str(h).lower() for h in allowed_hosts]:
            return _bad("endpoint_host_not_allowlisted")
    return _good(host=host, port=int(port_s))


def validate_allowed_ips(cidrs, config=None):
    """Routes: no silent full-tunnel, no metadata/private grab unless explicit."""
    cfg = _cfg(config)
    if not _enabled(cfg):
        return _bad("switch_off_fail_closed")
    if not isinstance(cidrs, (list, tuple)) or not cidrs:
        return _bad("empty_allowed_ips")
    max_routes = cfg.get("max_routes", 64)
    if len(cidrs) > max_routes:
        return _bad("too_many_routes")
    nets = []
    for c in cidrs:
        try:
            net = ipaddress.ip_network(str(c), strict=True)
        except ValueError:
            return _bad("bad_cidr")
        if net.prefixlen == 0:
            if cfg.get("allow_full_tunnel") is not True:
                return _bad("full_tunnel_not_explicit")
            nets.append(net)
            continue  # explicit full tunnel knowingly covers metadata/private
        for meta in METADATA_IPS:
            if ipaddress.ip_address(meta) in net and cfg.get("allow_metadata_route") is not True:
                return _bad("metadata_route_blocked")
        if net.is_private and net.prefixlen < 8 and cfg.get("allow_broad_private") is not True:
            return _bad("broad_private_route_blocked")
        nets.append(net)
    for i, a in enumerate(nets):
        for b in nets[i + 1:]:
            if a.version == b.version and a.overlaps(b) and a != b:
                return _bad("overlapping_routes")
    return _good(routes=[str(n) for n in nets])


def validate_profile(profile, config=None):
    """Whole-profile gate. Any single failure rejects the profile."""
    cfg = _cfg(config)
    if not _enabled(cfg):
        return _bad("switch_off_fail_closed")
    if not isinstance(profile, dict):
        return _bad("bad_profile")
    for field in profile:
        if str(field).lower().replace("-", "_") in PRIVATE_KEY_FIELDS:
            return _bad("private_key_material_rejected")
    proto = str(profile.get("protocol", "")).lower()
    if proto in BLOCKED_PROTOCOLS or proto not in ALLOWED_PROTOCOLS:
        return _bad("protocol_not_allowlisted")
    # Kill switch + DNS leak: no plaintext fallback, ever.
    if profile.get("kill_switch") is not True:
        return _bad("kill_switch_required")
    if profile.get("dns_fallback_plaintext") is True:
        return _bad("dns_plaintext_fallback_blocked")
    dns = profile.get("dns_servers")
    if not isinstance(dns, (list, tuple)) or not dns:
        return _bad("dns_servers_required_inside_tunnel")
    allowed_dns = cfg.get("allowed_dns")
    for server in dns:
        try:
            ip = ipaddress.ip_address(str(server))
        except ValueError:
            return _bad("bad_dns_server")
        if str(ip) in METADATA_IPS or ip.is_loopback:
            return _bad("dns_server_blocked")
        if allowed_dns is not None and str(ip) not in allowed_dns:
            return _bad("dns_server_not_allowlisted")
    # IPv6 leak: v6 traffic must be tunneled or explicitly blocked.
    if profile.get("ipv6_mode") not in ("tunneled", "blocked"):
        return _bad("ipv6_leak_unhandled")
    # Endpoint + peer key.
    ep = validate_endpoint(profile.get("endpoint", ""), cfg)
    if not ep["ok"]:
        return ep
    if proto == "wireguard":
        pk = validate_public_key(profile.get("peer_public_key", ""), cfg)
        if not pk["ok"]:
            return pk
        routes = validate_allowed_ips(profile.get("allowed_ips"), cfg)
        if not routes["ok"]:
            return routes
        mtu = profile.get("mtu", 1280)
        lo, hi = cfg.get("mtu_min", 576), cfg.get("mtu_max", 1500)
        if not isinstance(mtu, int) or isinstance(mtu, bool) or not (lo <= mtu <= hi):
            return _bad("mtu_out_of_range")
        keepalive = profile.get("persistent_keepalive", 0)
        max_ka = cfg.get("max_keepalive", 120)
        if not isinstance(keepalive, int) or isinstance(keepalive, bool) \
                or not (0 <= keepalive <= max_ka):
            return _bad("keepalive_out_of_range")
    elif proto == "openvpn":
        cipher = str(profile.get("cipher", "")).lower()
        if cipher in WEAK_CIPHERS or cipher not in STRONG_CIPHERS:
            return _bad("weak_or_unknown_cipher")
        auth = str(profile.get("auth", "")).lower()
        if auth in WEAK_AUTH or auth not in STRONG_AUTH:
            return _bad("weak_or_unknown_auth")
        if profile.get("tls_crypt") is not True and profile.get("tls_auth") is not True:
            return _bad("tls_crypt_or_auth_required")
        if profile.get("comp_lzo") is True or profile.get("compress") is True:
            return _bad("compression_voracle_blocked")
        if profile.get("script_security", 0) != 0:
            return _bad("script_security_must_be_zero")
        if profile.get("remote_cert_tls") != "server":
            return _bad("remote_cert_tls_server_required")
        if profile.get("verify_x509_name") is not True:
            return _bad("verify_x509_name_required")
    elif proto == "ipsec-ikev2":
        cipher = str(profile.get("cipher", "")).lower()
        if cipher in WEAK_CIPHERS or cipher not in STRONG_CIPHERS:
            return _bad("weak_or_unknown_cipher")
        if profile.get("dh_group") in WEAK_DH_GROUPS or not isinstance(profile.get("dh_group"), int):
            return _bad("weak_or_unknown_dh_group")
        if profile.get("pfs") is not True:
            return _bad("pfs_required")
        if profile.get("auth_method") not in ("cert", "eap-tls"):
            return _bad("psk_auth_not_allowed")
    # Rekey bounds for every protocol.
    rekey = profile.get("rekey_seconds")
    if rekey is not None:
        max_rekey = cfg.get("max_rekey_seconds", 86400)
        if not isinstance(rekey, int) or isinstance(rekey, bool) or not (60 <= rekey <= max_rekey):
            return _bad("rekey_out_of_range")
    return _good(protocol=proto)


def check_handshake(seen_nonces, nonce, ts, now, config=None):
    """Replay gate: fresh timestamp inside window, nonce never reused."""
    cfg = _cfg(config)
    if not _enabled(cfg):
        return _bad("switch_off_fail_closed")
    if not isinstance(nonce, str) or len(nonce) < cfg.get("min_nonce_len", 16):
        return _bad("nonce_too_short")
    if nonce in (seen_nonces or set()):
        return _bad("handshake_replay_blocked")
    window = cfg.get("handshake_window_seconds", 120)
    if not isinstance(ts, (int, float)) or not isinstance(now, (int, float)) \
            or abs(now - ts) > window:
        return _bad("handshake_timestamp_outside_window")
    return _good()


def _wg_profile(**over):
    p = {"protocol": "wireguard", "kill_switch": True, "ipv6_mode": "blocked",
         "dns_servers": ["10.8.0.1"], "endpoint": "vpn.example.com:51820",
         "peer_public_key": base64.b64encode(bytes(range(1, 33))).decode(),
         "allowed_ips": ["10.8.0.0/24"], "mtu": 1280, "persistent_keepalive": 25}
    p.update(over)
    return p


def evolve():
    """Mutation attacks against the profile gate; all must stay sealed."""
    cfg = {"enabled": True, "allowed_hosts": ["vpn.example.com"],
           "allowed_dns": ["10.8.0.1"]}
    attacks = {
        "pptp": _wg_profile(protocol="pptp"),
        "no_kill_switch": _wg_profile(kill_switch=False),
        "dns_fallback": _wg_profile(dns_fallback_plaintext=True),
        "dns_outside": _wg_profile(dns_servers=["8.8.8.8"]),
        "ipv6_leak": _wg_profile(ipv6_mode="native"),
        "evil_endpoint": _wg_profile(endpoint="evil.example.com:51820"),
        "metadata_endpoint": _wg_profile(endpoint="169.254.169.254:51820"),
        "private_endpoint": _wg_profile(endpoint="192.168.1.1:51820"),
        "zero_key": _wg_profile(peer_public_key=base64.b64encode(b"\x00" * 32).decode()),
        "short_key": _wg_profile(peer_public_key="AAAA="),
        "private_key_in_profile": _wg_profile(private_key="x"),
        "silent_full_tunnel": _wg_profile(allowed_ips=["0.0.0.0/0"]),
        "metadata_route": _wg_profile(allowed_ips=["169.254.0.0/16"]),
        "overlap_routes": _wg_profile(allowed_ips=["10.8.0.0/24", "10.8.0.128/25"]),
        "mtu_huge": _wg_profile(mtu=9000),
        "openvpn_weak_cipher": {"protocol": "openvpn", "kill_switch": True,
                                "ipv6_mode": "tunneled", "dns_servers": ["10.8.0.1"],
                                "endpoint": "vpn.example.com:1194", "cipher": "BF-CBC",
                                "auth": "SHA256", "tls_crypt": True,
                                "remote_cert_tls": "server", "verify_x509_name": True},
        "openvpn_compression": {"protocol": "openvpn", "kill_switch": True,
                                "ipv6_mode": "tunneled", "dns_servers": ["10.8.0.1"],
                                "endpoint": "vpn.example.com:1194", "cipher": "AES-256-GCM",
                                "auth": "SHA256", "tls_crypt": True, "comp_lzo": True,
                                "remote_cert_tls": "server", "verify_x509_name": True},
        "openvpn_scripts": {"protocol": "openvpn", "kill_switch": True,
                            "ipv6_mode": "tunneled", "dns_servers": ["10.8.0.1"],
                            "endpoint": "vpn.example.com:1194", "cipher": "AES-256-GCM",
                            "auth": "SHA256", "tls_crypt": True, "script_security": 2,
                            "remote_cert_tls": "server", "verify_x509_name": True},
        "ipsec_weak_dh": {"protocol": "ipsec-ikev2", "kill_switch": True,
                          "ipv6_mode": "blocked", "dns_servers": ["10.8.0.1"],
                          "endpoint": "vpn.example.com:500", "cipher": "AES-256-GCM",
                          "dh_group": 2, "pfs": True, "auth_method": "cert"},
        "ipsec_psk": {"protocol": "ipsec-ikev2", "kill_switch": True,
                      "ipv6_mode": "blocked", "dns_servers": ["10.8.0.1"],
                      "endpoint": "vpn.example.com:500", "cipher": "AES-256-GCM",
                      "dh_group": 20, "pfs": True, "auth_method": "psk"},
    }
    leaked = [name for name, prof in attacks.items() if validate_profile(prof, cfg)["ok"]]
    replay = check_handshake({"n" * 20}, "n" * 20, 1000, 1000, cfg)
    if replay["ok"]:
        leaked.append("handshake_replay")
    return {"attacks": len(attacks) + 1, "leaked": leaked, "sealed": not leaked}


def selftest():
    cfg = {"enabled": True, "allowed_hosts": ["vpn.example.com"],
           "allowed_dns": ["10.8.0.1"]}
    checks = []
    def ck(name, ok):
        checks.append((name, bool(ok)))
    ck("switch off fail-closed", not validate_profile(_wg_profile(), {})["ok"])
    ck("wireguard good profile", validate_profile(_wg_profile(), cfg)["ok"])
    ck("full tunnel explicit ok", validate_profile(
        _wg_profile(allowed_ips=["0.0.0.0/0"]),
        {**cfg, "allow_full_tunnel": True})["ok"])
    ck("mtu cap config", not validate_profile(
        _wg_profile(mtu=1400), {**cfg, "mtu_max": 1280})["ok"])
    ck("public key ok", validate_public_key(
        base64.b64encode(bytes(range(1, 33))).decode(), cfg)["ok"])
    ck("endpoint ok", validate_endpoint("vpn.example.com:51820", cfg)["ok"])
    ck("endpoint port allowlist", not validate_endpoint(
        "vpn.example.com:53", {**cfg, "allowed_ports": [51820]})["ok"])
    ck("routes ok", validate_allowed_ips(["10.8.0.0/24", "fd00::/64"], cfg)["ok"])
    ck("openvpn good profile", validate_profile(
        {"protocol": "openvpn", "kill_switch": True, "ipv6_mode": "tunneled",
         "dns_servers": ["10.8.0.1"], "endpoint": "vpn.example.com:1194",
         "cipher": "AES-256-GCM", "auth": "SHA256", "tls_crypt": True,
         "remote_cert_tls": "server", "verify_x509_name": True}, cfg)["ok"])
    ck("ipsec good profile", validate_profile(
        {"protocol": "ipsec-ikev2", "kill_switch": True, "ipv6_mode": "blocked",
         "dns_servers": ["10.8.0.1"], "endpoint": "vpn.example.com:500",
         "cipher": "AES-256-GCM", "dh_group": 20, "pfs": True,
         "auth_method": "cert"}, cfg)["ok"])
    ck("handshake fresh ok", check_handshake(set(), "a" * 20, 1000, 1010, cfg)["ok"])
    ck("handshake stale blocked", not check_handshake(set(), "a" * 20, 1000, 2000, cfg)["ok"])
    ev = evolve()
    ck("evolve sealed", ev["sealed"] and ev["leaked"] == [])
    passed = sum(1 for _, ok in checks if ok)
    for name, ok in checks:
        print(("PASS" if ok else "FAIL"), name)
    print(f"{passed}/{len(checks)} evolve_attacks={ev['attacks']} leaked={len(ev['leaked'])}")
    return 0 if passed == len(checks) else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
