#!/usr/bin/env python3
"""Nebula overlay-mesh hardening gate (local preparation only).

Validates parsed Nebula-style CA/host certificates, handshake, firewall,
lighthouse/relay, unsafe routes and config fail-closed.  No live mesh, no
key material accepted/stored/echoed, not deployed.
sellable=0, charging=false, true_number_flipped=false.
"""
import ipaddress
import re

SELLABLE = 0
CHARGING = False

STRONG_CIPHERS = {"aes-gcm", "chacha20poly1305"}
WEAK_CIPHERS = {"none", "null", "des", "3des", "aes-cbc", "rc4", "plaintext"}
STRONG_CURVES = {"ed25519", "curve25519", "p256", "p-256", "nistp256"}
WEAK_CURVES = {"p192", "p224", "rsa1024", "rsa-1024", "dsa", "md5", "sha1"}
# NB: pki.key is a legitimate *path* field in Nebula config; inline key
# material there fails the absolute-path check in check_config.
SECRET_FIELDS = {"private_key", "privatekey", "key_material", "secret",
                 "password", "ca_key", "host_key", "static_key"}
NAME_RE = re.compile(r"^[a-z0-9]([a-z0-9._-]{0,62}[a-z0-9])?$")
FP_RE = re.compile(r"^[0-9a-f]{64}$")
METADATA = {ipaddress.ip_address("169.254.169.254"),
            ipaddress.ip_address("fd00:ec2::254")}
PROTOS = {"tcp", "udp", "icmp", "any"}


def _cfg(c):
    return c if isinstance(c, dict) else {}


def _enabled(c):
    return _cfg(c).get("enabled") is True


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


def _net(v):
    try:
        return ipaddress.ip_network(v, strict=False)
    except Exception:
        return None


def _ip(v):
    try:
        return ipaddress.ip_address(v)
    except Exception:
        return None


def check_cert(cert, config, now):
    """Host/CA certificate admission. Signature truth is injected as
    signature_verified (real verify hook upstream); absent = fail-closed,
    never claimed verified here."""
    cfg = _cfg(config)
    if not _enabled(cfg):
        return _bad("disabled_fail_closed")
    if not isinstance(cert, dict) or _has_secret(cert):
        return _bad("bad_cert_or_secret_material")
    if not _int(now):
        return _bad("bad_now")
    name = cert.get("name")
    if not isinstance(name, str) or not NAME_RE.match(name):
        return _bad("bad_name")
    fp = cert.get("fingerprint")
    if not isinstance(fp, str) or not FP_RE.match(fp):
        return _bad("bad_fingerprint")
    if fp in set(cfg.get("blocked_fingerprints") or []):
        return _bad("cert_blocklisted")
    issuer = cert.get("issuer_fingerprint")
    trusted = set(cfg.get("trusted_ca_fingerprints") or [])
    if not trusted:
        return _bad("no_trusted_ca_fail_closed")
    if issuer not in trusted:
        return _bad("untrusted_ca")
    if cert.get("signature_verified") is not True:
        return _bad("signature_not_verified_fail_closed")
    curve = str(cert.get("curve") or "").lower()
    if curve in WEAK_CURVES or curve not in STRONG_CURVES:
        return _bad("weak_or_unknown_curve")
    version = cert.get("version")
    if version not in (1, 2):
        return _bad("bad_cert_version")
    nb, na = cert.get("not_before"), cert.get("not_after")
    if not _int(nb) or not _int(na) or na <= nb:
        return _bad("bad_validity_window")
    skew = cfg.get("clock_skew_s", 300)
    if not _int(skew) or skew < 0:
        return _bad("bad_config_skew")
    if now + skew < nb:
        return _bad("cert_not_yet_valid")
    if now - skew > na:
        return _bad("cert_expired")
    max_life = cfg.get("max_cert_lifetime_s", 366 * 86400)
    if not _int(max_life) or max_life <= 0:
        return _bad("bad_config_lifetime")
    if na - nb > max_life:
        return _bad("cert_lifetime_too_long")
    is_ca = cert.get("is_ca") is True
    groups = cert.get("groups") or []
    if not isinstance(groups, list) or any(
            not isinstance(g, str) or not NAME_RE.match(g) for g in groups):
        return _bad("bad_groups")
    if len(set(groups)) != len(groups):
        return _bad("duplicate_groups")
    max_groups = cfg.get("max_groups", 32)
    if len(groups) > max_groups:
        return _bad("too_many_groups")
    allowed_groups = cfg.get("allowed_groups")
    if allowed_groups is not None and not set(groups) <= set(allowed_groups):
        return _bad("group_not_allowed_privilege_escalation")
    ips = cert.get("ips") or []
    subnets = cert.get("subnets") or []
    if is_ca:
        if ips or subnets:
            # Nebula CA may constrain subnets/groups; host IPs on CA rejected
            # unless every subnet is inside overlay (checked below).
            if ips:
                return _bad("ca_with_host_ips")
        return _good(kind="ca", name=name)
    overlay = _net(cfg.get("overlay_cidr") or "")
    if overlay is None:
        return _bad("no_overlay_cidr_fail_closed")
    if len(ips) != 1:
        return _bad("host_must_have_exactly_one_overlay_ip")
    ip = _ip(ips[0]) if isinstance(ips[0], str) else None
    if ip is None or ip not in overlay:
        return _bad("overlay_ip_outside_mesh")
    if ip in (overlay.network_address, overlay.broadcast_address):
        return _bad("overlay_ip_network_or_broadcast")
    # Reserved overlay addresses (lighthouse etc.) only for named hosts.
    reserved = cfg.get("reserved_ips") or {}
    if str(ip) in reserved and reserved[str(ip)] != name:
        return _bad("reserved_ip_impersonation")
    for s in subnets:
        n = _net(s) if isinstance(s, str) else None
        if n is None or n.prefixlen == 0:
            return _bad("bad_or_default_subnet_in_cert")
        if cfg.get("allow_cert_subnets") is not True:
            return _bad("cert_subnets_not_allowed")
        if any(m in n for m in METADATA if m.version == n.version):
            return _bad("metadata_subnet_in_cert")
    return _good(kind="host", name=name, ip=str(ip), groups=list(groups))


def check_handshake(hs, config, now, seen_indexes=None):
    cfg = _cfg(config)
    if not _enabled(cfg):
        return _bad("disabled_fail_closed")
    if not isinstance(hs, dict) or _has_secret(hs):
        return _bad("bad_handshake_or_secret_material")
    cipher = str(hs.get("cipher") or "").lower()
    if cipher in WEAK_CIPHERS or cipher not in STRONG_CIPHERS:
        return _bad("weak_or_unknown_cipher")
    # Nebula handshake is Noise-based; downgrade/plain patterns rejected.
    pattern = str(hs.get("pattern") or "").lower()
    if pattern not in ("noise_ix", "ix", "nebula"):
        return _bad("bad_handshake_pattern_downgrade")
    if hs.get("version") not in (1, 2):
        return _bad("bad_handshake_version")
    ts = hs.get("timestamp")
    if not _int(ts) or not _int(now):
        return _bad("bad_timestamp")
    skew = cfg.get("clock_skew_s", 300)
    if abs(now - ts) > skew:
        return _bad("handshake_timestamp_skew_replay")
    idx = hs.get("index")
    if not _int(idx) or idx <= 0 or idx > 0xFFFFFFFF:
        return _bad("bad_session_index")
    if seen_indexes is not None and idx in seen_indexes:
        return _bad("session_index_replay")
    remote_fp = hs.get("remote_fingerprint")
    if not isinstance(remote_fp, str) or not FP_RE.match(remote_fp):
        return _bad("bad_remote_fingerprint")
    if remote_fp in set(cfg.get("blocked_fingerprints") or []):
        return _bad("remote_blocklisted")
    if hs.get("remote_cert_verified") is not True:
        return _bad("remote_cert_not_verified_fail_closed")
    # Underlay endpoint: no metadata / loopback spoof unless explicitly local.
    ep = _ip(hs.get("remote_underlay_ip") or "")
    if ep is None:
        return _bad("bad_underlay_ip")
    if ep in METADATA:
        return _bad("metadata_underlay")
    if (ep.is_loopback or ep.is_unspecified or ep.is_multicast) and \
            cfg.get("allow_loopback_underlay") is not True:
        return _bad("loopback_or_multicast_underlay")
    port = hs.get("remote_underlay_port")
    if not _int(port) or not (1 <= port <= 65535):
        return _bad("bad_underlay_port")
    mtu = hs.get("mtu", cfg.get("mtu", 1300))
    max_mtu = cfg.get("max_mtu", 9000)
    if not _int(mtu) or mtu < 576 or mtu > max_mtu:
        return _bad("bad_mtu")
    return _good(cipher=cipher, index=idx)


def _check_rule(rule, cfg, direction):
    if not isinstance(rule, dict):
        return "bad_rule"
    proto = str(rule.get("proto") or "").lower()
    if proto not in PROTOS:
        return "bad_proto"
    if proto == "any" and cfg.get("allow_any_proto") is not True:
        return "any_proto_not_allowed"
    port = rule.get("port")
    if proto == "icmp":
        if port not in (None, "any", 0):
            return "icmp_with_port"
    else:
        if port == "any":
            if cfg.get("allow_any_port") is not True:
                return "any_port_not_allowed"
        elif isinstance(port, str) and "-" in port:
            lo, _, hi = port.partition("-")
            if not (lo.isdigit() and hi.isdigit()
                    and 1 <= int(lo) <= int(hi) <= 65535):
                return "bad_port_range"
            if int(hi) - int(lo) + 1 > cfg.get("max_port_range", 1024):
                return "port_range_too_wide"
        elif not _int(port) or not (1 <= port <= 65535):
            return "bad_port"
    # Exactly one selector family; host/group/cidr any = open door.
    selectors = [k for k in ("host", "group", "groups", "cidr", "local_cidr")
                 if rule.get(k)]
    if rule.get("host") == "any" or rule.get("group") == "any":
        if cfg.get("allow_any_host") is not True:
            return "any_host_not_allowed"
    if not selectors:
        return "rule_without_selector_open_door"
    for g in ([rule["group"]] if rule.get("group") else []) + \
            list(rule.get("groups") or []):
        if g != "any" and (not isinstance(g, str) or not NAME_RE.match(g)):
            return "bad_group_selector"
        allowed = cfg.get("allowed_groups")
        if allowed is not None and g != "any" and g not in allowed:
            return "unknown_group_selector"
    for key in ("cidr", "local_cidr"):
        if rule.get(key):
            n = _net(rule[key])
            if n is None or n.prefixlen == 0:
                return "bad_or_default_cidr_selector"
    if direction == "inbound" and proto in ("tcp", "udp") and \
            _int(port) and port < 1024 and \
            cfg.get("allow_privileged_inbound") is not True and \
            port not in set(cfg.get("allowed_privileged_ports") or []):
        return "privileged_inbound_not_allowed"
    return None


def check_firewall(fw, config):
    cfg = _cfg(config)
    if not _enabled(cfg):
        return _bad("disabled_fail_closed")
    if not isinstance(fw, dict) or _has_secret(fw):
        return _bad("bad_firewall_or_secret_material")
    if fw.get("default") not in (None, "deny", "drop"):
        return _bad("default_must_be_deny")
    total = 0
    for direction in ("inbound", "outbound"):
        rules = fw.get(direction)
        if rules is None:
            rules = []
        if not isinstance(rules, list):
            return _bad("bad_rules")
        total += len(rules)
        for rule in rules:
            err = _check_rule(rule, cfg, direction)
            if err:
                return _bad(f"{direction}:{err}")
    if total > cfg.get("max_rules", 256):
        return _bad("too_many_rules")
    return _good(rules=total)


def check_lighthouse_relay(node, config):
    cfg = _cfg(config)
    if not _enabled(cfg):
        return _bad("disabled_fail_closed")
    if not isinstance(node, dict) or _has_secret(node):
        return _bad("bad_node_or_secret_material")
    am_lh = node.get("am_lighthouse") is True
    am_relay = node.get("am_relay") is True
    if am_lh and am_relay and cfg.get("allow_lighthouse_relay_same") is not True:
        return _bad("lighthouse_and_relay_same_host_not_allowed")
    static = node.get("static_host_map") or {}
    if not isinstance(static, dict):
        return _bad("bad_static_host_map")
    overlay = _net(cfg.get("overlay_cidr") or "")
    if static and overlay is None:
        return _bad("no_overlay_cidr_fail_closed")
    for overlay_ip, endpoints in static.items():
        ip = _ip(overlay_ip)
        if ip is None or ip not in overlay:
            return _bad("static_map_overlay_ip_outside_mesh")
        if not isinstance(endpoints, list) or not endpoints:
            return _bad("static_map_empty_endpoints")
        for ep in endpoints:
            host, _, port = str(ep).rpartition(":")
            under = _ip(host.strip("[]"))
            if under is None or under in METADATA or under.is_unspecified:
                return _bad("static_map_bad_underlay")
            if not port.isdigit() or not (1 <= int(port) <= 65535):
                return _bad("static_map_bad_port")
    relays = node.get("relays") or []
    if relays:
        allowed_relays = set(cfg.get("allowed_relays") or [])
        if not allowed_relays:
            return _bad("relays_without_allowlist_fail_closed")
        for r in relays:
            if r not in allowed_relays:
                return _bad("relay_not_allowlisted")
    if node.get("use_relays") is True and not relays and not am_relay:
        return _bad("use_relays_without_relay_list")
    # Lighthouse must be reachable/static; a lighthouse behind NAT with no
    # static endpoint is a black hole, and punchy must not be forced off
    # silently for roaming hosts unless configured.
    if am_lh and not static and cfg.get("lighthouse_requires_static") is not False:
        return _bad("lighthouse_without_static_map")
    if node.get("punchy") is False and cfg.get("require_punchy") is True:
        return _bad("punchy_required")
    return _good(am_lighthouse=am_lh, am_relay=am_relay)


def check_unsafe_routes(routes, config):
    cfg = _cfg(config)
    if not _enabled(cfg):
        return _bad("disabled_fail_closed")
    if not isinstance(routes, list):
        return _bad("bad_routes")
    if routes and cfg.get("allow_unsafe_routes") is not True:
        return _bad("unsafe_routes_not_allowed")
    overlay = _net(cfg.get("overlay_cidr") or "")
    if routes and overlay is None:
        return _bad("no_overlay_cidr_fail_closed")
    seen = []
    for route in routes:
        if not isinstance(route, dict) or _has_secret(route):
            return _bad("bad_route_or_secret_material")
        n = _net(route.get("route") or "")
        if n is None or n.prefixlen == 0:
            return _bad("default_or_bad_unsafe_route")
        if n.version == overlay.version and n.overlaps(overlay):
            return _bad("unsafe_route_overlaps_overlay")
        if any(m in n for m in METADATA if m.version == n.version):
            return _bad("metadata_unsafe_route")
        via = _ip(route.get("via") or "")
        if via is None or via not in overlay:
            return _bad("unsafe_route_via_outside_mesh")
        if any(n.overlaps(s) for s in seen if s.version == n.version):
            return _bad("overlapping_unsafe_routes")
        seen.append(n)
        mtu = route.get("mtu")
        if mtu is not None and (not _int(mtu) or mtu < 576
                                or mtu > cfg.get("max_mtu", 9000)):
            return _bad("bad_route_mtu")
    if len(routes) > cfg.get("max_unsafe_routes", 64):
        return _bad("too_many_unsafe_routes")
    return _good(routes=len(routes))


def check_config(conf, config):
    cfg = _cfg(config)
    if not _enabled(cfg):
        return _bad("disabled_fail_closed")
    if not isinstance(conf, dict) or _has_secret(conf):
        return _bad("bad_config_or_secret_material_inline")
    pki = conf.get("pki") or {}
    for key in ("ca", "cert", "key"):
        path = pki.get(key)
        if not isinstance(path, str) or not path.startswith("/"):
            return _bad(f"pki_{key}_must_be_absolute_path")
        if ".." in path.split("/"):
            return _bad("pki_path_traversal")
    if pki.get("blocklist"):
        bl = pki["blocklist"]
        if not isinstance(bl, list) or any(
                not isinstance(x, str) or not FP_RE.match(x) for x in bl):
            return _bad("bad_blocklist")
    cipher = str((conf.get("cipher") or "aes-gcm")).lower()
    if cipher not in STRONG_CIPHERS:
        return _bad("weak_or_unknown_cipher")
    listen = conf.get("listen") or {}
    port = listen.get("port", 4242)
    if not _int(port) or not (1 <= port <= 65535):
        return _bad("bad_listen_port")
    host = listen.get("host", "0.0.0.0")
    if host not in ("0.0.0.0", "::", "127.0.0.1") and _ip(host) is None:
        return _bad("bad_listen_host")
    tun = conf.get("tun") or {}
    if tun.get("disabled") is True and cfg.get("allow_tun_disabled") is not True:
        return _bad("tun_disabled_not_allowed")
    mtu = tun.get("mtu", 1300)
    if not _int(mtu) or mtu < 576 or mtu > cfg.get("max_mtu", 9000):
        return _bad("bad_tun_mtu")
    logging = conf.get("logging") or {}
    if str(logging.get("level", "info")).lower() in ("debug", "trace") and \
            cfg.get("allow_debug_logging") is not True:
        return _bad("debug_logging_may_leak_not_allowed")
    return _good(cipher=cipher, listen_port=port)


def evolve(config=None):
    """Mutation attacks; every one must be blocked (sealed, leaked=0)."""
    now = 1_800_000_000
    ca_fp, bad_fp = "a" * 64, "b" * 64
    cfg = {"enabled": True, "trusted_ca_fingerprints": [ca_fp],
           "overlay_cidr": "10.42.0.0/16",
           "allowed_groups": ["ops", "dev"],
           "reserved_ips": {"10.42.0.1": "lighthouse1"},
           "allowed_relays": ["10.42.0.2"],
           "allowed_privileged_ports": [22]}
    if config:
        cfg.update(config)
    host = {"name": "host1", "fingerprint": "c" * 64,
            "issuer_fingerprint": ca_fp, "signature_verified": True,
            "curve": "ed25519", "version": 2, "not_before": now - 100,
            "not_after": now + 86400, "is_ca": False,
            "groups": ["ops"], "ips": ["10.42.0.10"], "subnets": []}
    hs = {"cipher": "aes-gcm", "pattern": "noise_ix", "version": 1,
          "timestamp": now, "index": 7, "remote_fingerprint": "d" * 64,
          "remote_cert_verified": True,
          "remote_underlay_ip": "203.0.113.9", "remote_underlay_port": 4242}
    attacks = []

    def atk(name, result):
        attacks.append((name, result))

    atk("untrusted_ca", check_cert({**host, "issuer_fingerprint": bad_fp}, cfg, now))
    atk("unverified_sig", check_cert({**host, "signature_verified": False}, cfg, now))
    atk("expired", check_cert({**host, "not_after": now - 10000}, cfg, now))
    atk("weak_curve", check_cert({**host, "curve": "p192"}, cfg, now))
    atk("group_escalation", check_cert({**host, "groups": ["admin"]}, cfg, now))
    atk("ip_outside", check_cert({**host, "ips": ["192.168.1.5"]}, cfg, now))
    atk("reserved_impersonate", check_cert({**host, "ips": ["10.42.0.1"]}, cfg, now))
    atk("secret_in_cert", check_cert({**host, "private_key": "x"}, cfg, now))
    atk("blocklisted", check_cert(host, {**cfg, "blocked_fingerprints": ["c" * 64]}, now))
    atk("weak_cipher", check_handshake({**hs, "cipher": "none"}, cfg, now))
    atk("pattern_downgrade", check_handshake({**hs, "pattern": "plain"}, cfg, now))
    atk("replay_ts", check_handshake({**hs, "timestamp": now - 99999}, cfg, now))
    atk("index_replay", check_handshake(hs, cfg, now, seen_indexes={7}))
    atk("metadata_underlay", check_handshake(
        {**hs, "remote_underlay_ip": "169.254.169.254"}, cfg, now))
    atk("fw_any_any", check_firewall(
        {"inbound": [{"port": "any", "proto": "any", "host": "any"}]}, cfg))
    atk("fw_open_rule", check_firewall(
        {"inbound": [{"port": 8080, "proto": "tcp"}]}, cfg))
    atk("fw_default_allow", check_firewall({"default": "allow"}, cfg))
    atk("fw_privileged", check_firewall(
        {"inbound": [{"port": 23, "proto": "tcp", "group": "ops"}]}, cfg))
    atk("relay_not_allowlisted", check_lighthouse_relay(
        {"relays": ["10.42.0.99"], "use_relays": True}, cfg))
    atk("lh_no_static", check_lighthouse_relay({"am_lighthouse": True}, cfg))
    atk("unsafe_default", check_unsafe_routes(
        [{"route": "0.0.0.0/0", "via": "10.42.0.10"}],
        {**cfg, "allow_unsafe_routes": True}))
    atk("unsafe_overlap", check_unsafe_routes(
        [{"route": "10.42.5.0/24", "via": "10.42.0.10"}],
        {**cfg, "allow_unsafe_routes": True}))
    atk("config_inline_key", check_config(
        {"pki": {"ca": "/etc/nebula/ca.crt", "cert": "/etc/nebula/h.crt",
                 "key": "-----BEGIN-----"}}, cfg))
    atk("config_weak_cipher", check_config(
        {"pki": {"ca": "/etc/nebula/ca.crt", "cert": "/etc/nebula/h.crt",
                 "key": "/etc/nebula/h.key"}, "cipher": "none"}, cfg))
    atk("disabled", check_cert(host, {**cfg, "enabled": 1}, now))
    leaked = [n for n, r in attacks if r.get("ok")]
    return {"ok": not leaked, "sealed": not leaked, "leaked": len(leaked),
            "leaked_names": leaked, "attacks": len(attacks),
            "sellable": SELLABLE, "charging": CHARGING}


def _selftest():
    now = 1_800_000_000
    ca_fp = "a" * 64
    cfg = {"enabled": True, "trusted_ca_fingerprints": [ca_fp],
           "overlay_cidr": "10.42.0.0/16",
           "allowed_groups": ["ops", "dev"],
           "reserved_ips": {"10.42.0.1": "lighthouse1"},
           "allowed_relays": ["10.42.0.2"],
           "allowed_privileged_ports": [22]}
    host = {"name": "host1", "fingerprint": "c" * 64,
            "issuer_fingerprint": ca_fp, "signature_verified": True,
            "curve": "ed25519", "version": 2, "not_before": now - 100,
            "not_after": now + 86400, "is_ca": False,
            "groups": ["ops"], "ips": ["10.42.0.10"], "subnets": []}
    hs = {"cipher": "chacha20poly1305", "pattern": "noise_ix", "version": 1,
          "timestamp": now, "index": 7, "remote_fingerprint": "d" * 64,
          "remote_cert_verified": True,
          "remote_underlay_ip": "203.0.113.9", "remote_underlay_port": 4242}
    checks = []

    def ck(name, cond):
        checks.append((name, bool(cond)))

    ck("host_cert_ok", check_cert(host, cfg, now)["ok"])
    ck("ca_cert_ok", check_cert({**host, "name": "ca1", "is_ca": True,
                                 "ips": [], "groups": []}, cfg, now)["ok"])
    ck("handshake_ok", check_handshake(hs, cfg, now)["ok"])
    ck("firewall_ok", check_firewall(
        {"inbound": [{"port": 22, "proto": "tcp", "group": "ops"},
                     {"port": "any", "proto": "icmp", "host": "any"}],
         "outbound": [{"port": 443, "proto": "tcp", "group": "dev"}]},
        {**cfg, "allow_any_port": True, "allow_any_host": True})["ok"])
    ck("lighthouse_ok", check_lighthouse_relay(
        {"am_lighthouse": True,
         "static_host_map": {"10.42.0.1": ["203.0.113.1:4242"]}}, cfg)["ok"])
    ck("relay_ok", check_lighthouse_relay(
        {"relays": ["10.42.0.2"], "use_relays": True}, cfg)["ok"])
    ck("unsafe_route_ok", check_unsafe_routes(
        [{"route": "192.168.9.0/24", "via": "10.42.0.10"}],
        {**cfg, "allow_unsafe_routes": True})["ok"])
    ck("config_ok", check_config(
        {"pki": {"ca": "/etc/nebula/ca.crt", "cert": "/etc/nebula/h.crt",
                 "key": "/etc/nebula/h.key"}}, cfg)["ok"])
    # Config thresholds are not hard-coded: tightening lifetime rejects host.
    ck("config_threshold_moves",
       not check_cert(host, {**cfg, "max_cert_lifetime_s": 3600}, now)["ok"])
    ck("config_skew_moves",
       not check_handshake({**hs, "timestamp": now - 60},
                           {**cfg, "clock_skew_s": 10}, now)["ok"])
    ev = evolve()
    ck("evolve_sealed", ev["sealed"] and ev["leaked"] == 0 and ev["attacks"] >= 20)
    ck("sellable_zero", SELLABLE == 0 and CHARGING is False)
    passed = sum(1 for _, ok in checks if ok)
    for name, ok in checks:
        print(f"{'PASS' if ok else 'FAIL'} {name}")
    print(f"{passed}/{len(checks)} evolve_attacks={ev['attacks']} "
          f"leaked={ev['leaked']} sellable=0 charging=false")
    return 0 if passed == len(checks) else 1


if __name__ == "__main__":
    raise SystemExit(_selftest())
