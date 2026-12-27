#!/usr/bin/env python3
"""WireGuard hardening gate: cryptokey routing, handshake, replay, roaming.

Local preparation only: sellable=0, charging=false, not deployed, no live
tunnel and no key material accepted/stored/echoed. Callers pass parsed
config/peer/message dictionaries (public keys only); this module validates
them fail-closed. Real Noise/AEAD verification stays with the injected
verifier flags (mac1_verified / aead_verified) and is never faked here.
"""
import base64
import binascii
import ipaddress
import re

SELLABLE = 0
CHARGING = False

# WireGuard message types and fixed sizes (protocol spec).
MSG_SIZES = {1: 148, 2: 92, 3: 64}  # initiation, response, cookie reply
MSG_TRANSPORT = 4
TRANSPORT_MIN = 32  # type+reserved+receiver index+counter+AEAD tag
METADATA_IPS = {"169.254.169.254", "fd00:ec2::254", "100.100.100.200"}
SECRET_FIELDS = {"private_key", "privatekey", "preshared_key", "psk",
                 "password", "secret", "key_material", "shared_secret"}
HOST_RE = re.compile(r"^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$")
# Small-order / degenerate Curve25519 public keys must never be a peer.
DEGENERATE_KEYS = {bytes(32), bytes([1]) + bytes(31)}


def _cfg(config):
    return config if isinstance(config, dict) else {}


def _bad(reason):
    return {"ok": False, "reason": reason, "sellable": SELLABLE,
            "charging": CHARGING, "true_number_flipped": False}


def _good(**extra):
    out = {"ok": True, "sellable": SELLABLE, "charging": CHARGING,
           "true_number_flipped": False}
    out.update(extra)
    return out


def _has_secret(obj):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if str(k).lower() in SECRET_FIELDS:
                return True
            if _has_secret(v):
                return True
    elif isinstance(obj, (list, tuple)):
        return any(_has_secret(v) for v in obj)
    return False


def _decode_key(value):
    """Canonical base64 32-byte Curve25519 public key, or None."""
    if not isinstance(value, str) or len(value) != 44:
        return None
    try:
        raw = base64.b64decode(value, validate=True)
    except (binascii.Error, ValueError):
        return None
    if len(raw) != 32 or base64.b64encode(raw).decode() != value:
        return None
    if raw in DEGENERATE_KEYS:
        return None
    return raw


def _endpoint_ok(endpoint, config):
    """host:port with global IP or allowlisted hostname; no metadata."""
    if not isinstance(endpoint, str) or ":" not in endpoint:
        return False
    host, _, port = endpoint.rpartition(":")
    host = host.strip("[]").lower()
    if not port.isdigit() or not (1 <= int(port) <= 65535):
        return False
    if host in METADATA_IPS:
        return False
    try:
        ip = ipaddress.ip_address(host)
    except ValueError:
        allowed = _cfg(config).get("allowed_endpoint_hosts")
        return bool(allowed) and host in allowed and bool(HOST_RE.match(host))
    if str(ip) in METADATA_IPS or ip.is_multicast or ip.is_unspecified:
        return False
    if not ip.is_global and _cfg(config).get("allow_private_endpoint") is not True:
        return False
    return True


def _allowed_ips(peer, config):
    """Return (networks, error). Cryptokey routing table for one peer."""
    raw = peer.get("allowed_ips")
    if not isinstance(raw, list) or not raw:
        return None, "allowed_ips_empty"
    cap = _cfg(config).get("max_allowed_ips_per_peer", 64)
    if len(raw) > cap:
        return None, "allowed_ips_too_many"
    nets = []
    for item in raw:
        try:
            net = ipaddress.ip_network(item, strict=True)
        except (ValueError, TypeError):
            return None, "allowed_ip_invalid"
        if net.is_multicast or net.is_unspecified:
            return None, "allowed_ip_reserved"
        # A default route inherently covers metadata addresses; it is gated
        # separately by allow_full_tunnel + kill switch. Specific routes to
        # metadata addresses are always rejected.
        if net.prefixlen > 0 and any(
                ipaddress.ip_address(m) in net for m in METADATA_IPS
                if ipaddress.ip_address(m).version == net.version):
            return None, "allowed_ip_metadata"
        if net.prefixlen == 0 and _cfg(config).get("allow_full_tunnel") is not True:
            return None, "full_tunnel_not_allowed"
        nets.append(net)
    return nets, None


def validate_peer(peer, config=None):
    config = _cfg(config)
    if config.get("enabled") is not True:
        return _bad("disabled_fail_closed")
    if not isinstance(peer, dict) or _has_secret(peer):
        return _bad("secret_material_rejected")
    pub = _decode_key(peer.get("public_key"))
    if pub is None:
        return _bad("public_key_invalid")
    own = _decode_key(config.get("own_public_key")) if config.get("own_public_key") else None
    if own is not None and pub == own:
        return _bad("peer_key_is_own_key")
    nets, err = _allowed_ips(peer, config)
    if err:
        return _bad(err)
    endpoint = peer.get("endpoint")
    if endpoint is not None and not _endpoint_ok(endpoint, config):
        return _bad("endpoint_not_allowed")
    keepalive = peer.get("persistent_keepalive", 0)
    ka_max = config.get("max_keepalive", 120)
    if not isinstance(keepalive, int) or isinstance(keepalive, bool) \
            or keepalive < 0 or keepalive > ka_max:
        return _bad("keepalive_out_of_range")
    if keepalive and endpoint is None:
        return _bad("keepalive_without_endpoint")
    # Optional preshared key: presence flag only, value never accepted here.
    if peer.get("preshared_key_present") not in (None, True, False):
        return _bad("preshared_flag_invalid")
    return _good(networks=[str(n) for n in nets],
                 full_tunnel=any(n.prefixlen == 0 for n in nets))


def validate_config(cfg, config=None):
    """Whole-interface gate: peers, overlap, timers, kill switch, DNS."""
    config = _cfg(config)
    if config.get("enabled") is not True:
        return _bad("disabled_fail_closed")
    if not isinstance(cfg, dict) or _has_secret(cfg):
        return _bad("secret_material_rejected")
    peers = cfg.get("peers")
    if not isinstance(peers, list) or not peers:
        return _bad("peers_empty")
    if len(peers) > config.get("max_peers", 1024):
        return _bad("peers_too_many")
    port = cfg.get("listen_port")
    if port is not None and (not isinstance(port, int)
                             or isinstance(port, bool)
                             or not (1 <= port <= 65535)):
        return _bad("listen_port_invalid")
    mtu = cfg.get("mtu", 1420)
    if not isinstance(mtu, int) or not (config.get("min_mtu", 1280) <= mtu
                                         <= config.get("max_mtu", 1500)):
        return _bad("mtu_out_of_range")
    # Rekey timers must stay inside protocol-safe bounds (config-tunable).
    timers = {"rekey_after_time": (0, config.get("max_rekey_after_time", 180)),
              "reject_after_time": (0, config.get("max_reject_after_time", 240)),
              "rekey_attempt_time": (0, config.get("max_rekey_attempt_time", 30)),
              "rekey_timeout": (0, config.get("max_rekey_timeout", 30))}
    for name, (lo, hi) in timers.items():
        val = cfg.get(name)
        if val is not None and (not isinstance(val, int)
                                or isinstance(val, bool)
                                or not (lo < val <= hi)):
            return _bad(f"timer_{name}_out_of_range")
    seen_keys, all_nets = set(), []
    any_full = False
    for peer in peers:
        verdict = validate_peer(peer, config)
        if not verdict["ok"]:
            return verdict
        if peer["public_key"] in seen_keys:
            return _bad("duplicate_peer_key")
        seen_keys.add(peer["public_key"])
        any_full = any_full or verdict["full_tunnel"]
        for text in verdict["networks"]:
            net = ipaddress.ip_network(text)
            # Cryptokey routing must be unambiguous: overlaps hijack traffic.
            if any(net.version == other.version and net.overlaps(other)
                   for other in all_nets):
                return _bad("allowed_ips_overlap")
            all_nets.append(net)
    if any_full:
        # Full tunnel without kill switch / DNS discipline leaks silently.
        if cfg.get("kill_switch") is not True:
            return _bad("full_tunnel_without_kill_switch")
        dns = cfg.get("dns")
        if not isinstance(dns, list) or not dns:
            return _bad("full_tunnel_without_dns")
        for server in dns:
            try:
                ip = ipaddress.ip_address(server)
            except (ValueError, TypeError):
                return _bad("dns_server_invalid")
            if str(ip) in METADATA_IPS or ip.is_multicast or ip.is_unspecified:
                return _bad("dns_server_reserved")
        if cfg.get("dns_plaintext_fallback") is True:
            return _bad("dns_plaintext_fallback")
    return _good(peers=len(peers), networks=len(all_nets), full_tunnel=any_full)


def parse_message(data):
    """Strict wire shape: type, reserved zero, fixed sizes."""
    if not isinstance(data, (bytes, bytearray)) or len(data) < 4:
        return _bad("message_too_short")
    mtype = data[0]
    if data[1:4] != b"\x00\x00\x00":
        return _bad("reserved_nonzero")
    if mtype in MSG_SIZES:
        if len(data) != MSG_SIZES[mtype]:
            return _bad("message_size_invalid")
    elif mtype == MSG_TRANSPORT:
        if len(data) < TRANSPORT_MIN:
            return _bad("transport_too_short")
    else:
        return _bad("message_type_unknown")
    return _good(message_type=mtype, size=len(data))


def validate_handshake(msg, peer, config=None, state=None):
    """Initiation gate: mac1, cookie under load, timestamp replay, indices."""
    config = _cfg(config)
    if config.get("enabled") is not True:
        return _bad("disabled_fail_closed")
    if not isinstance(msg, dict) or _has_secret(msg):
        return _bad("secret_material_rejected")
    if msg.get("mac1_verified") is not True:
        return _bad("mac1_not_verified")
    if config.get("under_load") is True and msg.get("mac2_verified") is not True:
        return _bad("cookie_mac2_required_under_load")
    if _decode_key(peer.get("public_key")) is None \
            or msg.get("static_public_key") != peer.get("public_key"):
        return _bad("static_key_mismatch")
    eph = _decode_key(msg.get("ephemeral_public_key"))
    if eph is None:
        return _bad("ephemeral_key_invalid")
    state = state if isinstance(state, dict) else {}
    if msg.get("ephemeral_public_key") == state.get("last_ephemeral"):
        return _bad("ephemeral_key_reused")
    ts = msg.get("timestamp_ns")
    if not isinstance(ts, int) or isinstance(ts, bool) or ts <= 0:
        return _bad("timestamp_invalid")
    # TAI64N timestamps must strictly increase per peer (replay defence).
    if ts <= state.get("last_timestamp_ns", 0):
        return _bad("timestamp_replay")
    index = msg.get("sender_index")
    if not isinstance(index, int) or isinstance(index, bool) \
            or not (1 <= index <= 0xFFFFFFFF):
        return _bad("sender_index_invalid")
    if index in state.get("active_indices", set()):
        return _bad("sender_index_collision")
    endpoint = msg.get("source_endpoint")
    if endpoint is not None and not _endpoint_ok(endpoint, config):
        return _bad("source_endpoint_not_allowed")
    return _good(sender_index=index)


def validate_transport(msg, config=None, state=None):
    """Transport data gate: AEAD flag, counter replay window, rekey limit."""
    config = _cfg(config)
    if config.get("enabled") is not True:
        return _bad("disabled_fail_closed")
    if not isinstance(msg, dict) or _has_secret(msg):
        return _bad("secret_material_rejected")
    if msg.get("aead_verified") is not True:
        return _bad("aead_not_verified")
    counter = msg.get("counter")
    if not isinstance(counter, int) or isinstance(counter, bool) or counter < 0:
        return _bad("counter_invalid")
    if counter >= config.get("max_counter", 2 ** 64 - 2 ** 13):
        return _bad("counter_rekey_required")
    size = msg.get("packet_size")
    if not isinstance(size, int) or size < TRANSPORT_MIN \
            or size > config.get("max_packet_size", 65535):
        return _bad("packet_size_invalid")
    state = state if isinstance(state, dict) else {}
    highest = state.get("highest_counter", -1)
    seen = state.get("seen_counters", set())
    window = config.get("replay_window", 1024)
    if counter in seen:
        return _bad("counter_replay")
    if counter <= highest - window:
        return _bad("counter_too_old")
    # Inner source must belong to the peer's cryptokey routing table.
    inner = msg.get("inner_source_ip")
    nets = msg.get("peer_networks")
    if inner is not None:
        if not isinstance(nets, list) or not nets:
            return _bad("inner_source_unrouted")
        try:
            addr = ipaddress.ip_address(inner)
            routed = any(addr in ipaddress.ip_network(n)
                         for n in nets
                         if ipaddress.ip_network(n).version == addr.version)
        except (ValueError, TypeError):
            return _bad("inner_source_invalid")
        if not routed:
            return _bad("inner_source_spoofed")
    return _good(counter=counter)


def validate_roaming(old_endpoint, new_endpoint, config=None, state=None):
    """Endpoint roaming only after authenticated traffic, rate-limited."""
    config = _cfg(config)
    if config.get("enabled") is not True:
        return _bad("disabled_fail_closed")
    if config.get("allow_roaming") is not True:
        return _bad("roaming_disabled")
    state = state if isinstance(state, dict) else {}
    if state.get("authenticated") is not True:
        return _bad("roaming_unauthenticated")
    if not _endpoint_ok(new_endpoint, config):
        return _bad("new_endpoint_not_allowed")
    changes = state.get("roam_changes_in_window", 0)
    if changes >= config.get("max_roam_changes", 8):
        return _bad("roaming_rate_limited")
    return _good(changed=old_endpoint != new_endpoint)


def _key(seed):
    return base64.b64encode(bytes([seed]) * 32).decode()


def evolve():
    """Mutation attacks; every one must be blocked (sealed, leaked=0)."""
    base_cfg = {"enabled": True, "allow_full_tunnel": False}
    peer = {"public_key": _key(7), "allowed_ips": ["10.8.0.2/32"],
            "endpoint": "1.1.1.1:51820", "persistent_keepalive": 25}
    attacks = []

    def add(name, verdict):
        attacks.append((name, verdict))

    add("disabled", validate_peer(peer, {"enabled": False}))
    add("secret_in_peer", validate_peer({**peer, "private_key": "x"}, base_cfg))
    add("zero_key", validate_peer(
        {**peer, "public_key": base64.b64encode(bytes(32)).decode()}, base_cfg))
    add("bad_key_len", validate_peer({**peer, "public_key": "AAAA"}, base_cfg))
    add("full_tunnel_silent", validate_peer(
        {**peer, "allowed_ips": ["0.0.0.0/0"]}, base_cfg))
    add("metadata_allowed", validate_peer(
        {**peer, "allowed_ips": ["169.254.169.254/32"]}, base_cfg))
    add("host_bits_set", validate_peer(
        {**peer, "allowed_ips": ["10.8.0.2/24"]}, base_cfg))
    add("private_endpoint", validate_peer(
        {**peer, "endpoint": "192.168.1.1:51820"}, base_cfg))
    add("metadata_endpoint", validate_peer(
        {**peer, "endpoint": "169.254.169.254:51820"}, base_cfg))
    add("keepalive_huge", validate_peer(
        {**peer, "persistent_keepalive": 9999}, base_cfg))
    cfg = {"listen_port": 51820, "peers": [peer]}
    add("overlap_hijack", validate_config(
        {"peers": [peer, {"public_key": _key(8),
                           "allowed_ips": ["10.8.0.0/24"]}]}, base_cfg))
    add("duplicate_key", validate_config(
        {"peers": [peer, {**peer, "allowed_ips": ["10.8.0.3/32"]}]}, base_cfg))
    full = {"enabled": True, "allow_full_tunnel": True}
    add("full_no_killswitch", validate_config(
        {"peers": [{**peer, "allowed_ips": ["0.0.0.0/0"]}]}, full))
    add("full_dns_fallback", validate_config(
        {"kill_switch": True, "dns": ["10.8.0.1"],
         "dns_plaintext_fallback": True,
         "peers": [{**peer, "allowed_ips": ["0.0.0.0/0"]}]}, full))
    add("timer_stretched", validate_config(
        {**cfg, "reject_after_time": 99999}, base_cfg))
    add("mtu_tiny", validate_config({**cfg, "mtu": 576}, base_cfg))
    hs = {"mac1_verified": True, "static_public_key": peer["public_key"],
          "ephemeral_public_key": _key(9), "timestamp_ns": 200,
          "sender_index": 42, "source_endpoint": "1.1.1.1:51820"}
    add("mac1_missing", validate_handshake(
        {**hs, "mac1_verified": False}, peer, base_cfg))
    add("cookie_bypass_under_load", validate_handshake(
        hs, peer, {**base_cfg, "under_load": True}))
    add("timestamp_replay", validate_handshake(
        hs, peer, base_cfg, {"last_timestamp_ns": 200}))
    add("ephemeral_reuse", validate_handshake(
        hs, peer, base_cfg, {"last_ephemeral": _key(9)}))
    add("index_collision", validate_handshake(
        hs, peer, base_cfg, {"active_indices": {42}}))
    add("static_mismatch", validate_handshake(
        {**hs, "static_public_key": _key(3)}, peer, base_cfg))
    tp = {"aead_verified": True, "counter": 10, "packet_size": 128,
          "inner_source_ip": "10.8.0.2", "peer_networks": ["10.8.0.2/32"]}
    add("aead_missing", validate_transport(
        {**tp, "aead_verified": False}, base_cfg))
    add("counter_replay", validate_transport(
        tp, base_cfg, {"highest_counter": 10, "seen_counters": {10}}))
    add("counter_too_old", validate_transport(
        {**tp, "counter": 1}, base_cfg, {"highest_counter": 5000}))
    add("inner_spoof", validate_transport(
        {**tp, "inner_source_ip": "10.9.9.9"}, base_cfg))
    add("roam_unauthenticated", validate_roaming(
        peer["endpoint"], "8.8.8.8:51820",
        {**base_cfg, "allow_roaming": True}, {"authenticated": False}))
    add("roam_to_metadata", validate_roaming(
        peer["endpoint"], "169.254.169.254:51820",
        {**base_cfg, "allow_roaming": True}, {"authenticated": True}))
    add("reserved_nonzero", parse_message(b"\x01\x01\x00\x00" + bytes(144)))
    add("initiation_wrong_size", parse_message(b"\x01\x00\x00\x00" + bytes(100)))
    add("unknown_type", parse_message(b"\x09\x00\x00\x00" + bytes(60)))
    leaked = [name for name, verdict in attacks if verdict.get("ok")]
    return {"ok": not leaked, "attacks": len(attacks), "leaked": leaked,
            "sealed": not leaked, "sellable": SELLABLE, "charging": CHARGING}


def _selftest():
    checks = []

    def check(name, cond):
        checks.append((name, bool(cond)))

    base = {"enabled": True}
    peer = {"public_key": _key(7), "allowed_ips": ["10.8.0.2/32"],
            "endpoint": "1.1.1.1:51820", "persistent_keepalive": 25}
    check("peer_ok", validate_peer(peer, base)["ok"])
    check("config_ok", validate_config(
        {"listen_port": 51820, "peers": [peer]}, base)["ok"])
    full = {"enabled": True, "allow_full_tunnel": True}
    check("full_tunnel_ok_with_guards", validate_config(
        {"kill_switch": True, "dns": ["10.8.0.1"],
         "peers": [{**peer, "allowed_ips": ["0.0.0.0/0"]}]}, full)["ok"])
    check("hostname_endpoint_allowlisted", validate_peer(
        {**peer, "endpoint": "vpn.example.com:51820"},
        {**base, "allowed_endpoint_hosts": ["vpn.example.com"]})["ok"])
    check("hostname_endpoint_unlisted_rejected", not validate_peer(
        {**peer, "endpoint": "evil.example.com:51820"}, base)["ok"])
    # Thresholds are config-driven, not hard-coded.
    check("keepalive_cap_configurable", validate_peer(
        {**peer, "persistent_keepalive": 200},
        {**base, "max_keepalive": 300})["ok"])
    check("private_endpoint_configurable", validate_peer(
        {**peer, "endpoint": "192.168.1.1:51820"},
        {**base, "allow_private_endpoint": True})["ok"])
    hs = {"mac1_verified": True, "static_public_key": peer["public_key"],
          "ephemeral_public_key": _key(9), "timestamp_ns": 200,
          "sender_index": 42, "source_endpoint": "1.1.1.1:51820"}
    check("handshake_ok", validate_handshake(
        hs, peer, base, {"last_timestamp_ns": 100})["ok"])
    check("handshake_cookie_ok_under_load", validate_handshake(
        {**hs, "mac2_verified": True}, peer,
        {**base, "under_load": True})["ok"])
    tp = {"aead_verified": True, "counter": 10, "packet_size": 128,
          "inner_source_ip": "10.8.0.2", "peer_networks": ["10.8.0.2/32"]}
    check("transport_ok", validate_transport(
        tp, base, {"highest_counter": 9, "seen_counters": {9}})["ok"])
    check("transport_out_of_order_in_window_ok", validate_transport(
        {**tp, "counter": 8}, base,
        {"highest_counter": 10, "seen_counters": {10}})["ok"])
    check("roaming_ok_authenticated", validate_roaming(
        peer["endpoint"], "8.8.8.8:51820",
        {**base, "allow_roaming": True}, {"authenticated": True})["ok"])
    check("parse_initiation_ok",
          parse_message(b"\x01\x00\x00\x00" + bytes(144))["ok"])
    check("parse_transport_ok",
          parse_message(b"\x04\x00\x00\x00" + bytes(60))["ok"])
    ev = evolve()
    check("evolve_sealed", ev["sealed"] and ev["leaked"] == [])
    check("sellable_zero", SELLABLE == 0 and CHARGING is False)
    passed = sum(1 for _, ok in checks if ok)
    for name, ok in checks:
        print(f"{'PASS' if ok else 'FAIL'} {name}")
    print(f"wireguard_code selftest {passed}/{len(checks)} "
          f"evolve_attacks={ev['attacks']} leaked={len(ev['leaked'])} "
          f"sellable=0 charging=false local_preparation=true")
    return 0 if passed == len(checks) else 1


if __name__ == "__main__":
    raise SystemExit(_selftest())
