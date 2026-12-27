#!/usr/bin/env python3
"""NetBird (WireGuard mesh) hardening gate: management/signal/relay
pinning, setup-key policy, peer enrollment, access policy, routes, DNS.

Local preparation only: sellable=0, charging=false, not deployed, no live
mesh joined and no key material accepted/stored/echoed. Callers pass parsed
policy dictionaries; this module only validates them fail-closed.
NetBird facts modelled: management + signal + relay (TURN) services,
setup keys (one-off/reusable, expiry, usage limit, ephemeral, auto-groups),
peer approval, group-based access policies, network routes / exit node,
nameserver groups, posture checks, WireGuard keys, optional PSK/Rosenpass.
"""
import base64
import ipaddress
import re

SELLABLE = 0
CHARGING = False

SECRET_FIELDS = {
    "setup_key", "setupkey", "private_key", "privatekey", "wg_private_key",
    "preshared_key", "pre_shared_key", "psk", "password", "secret",
    "turn_password", "turn_credential", "api_token", "pat", "access_token",
    "oidc_client_secret", "client_secret", "key_material",
}
HOST_RE = re.compile(r"^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$")
ID_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$")
METADATA_IPS = {"169.254.169.254", "fd00:ec2::254", "100.100.100.200"}
# NetBird overlay is CGNAT 100.64.0.0/10 by default; config may pin another.
DEFAULT_OVERLAY = "100.64.0.0/10"
PROTOCOLS = {"tcp", "udp", "icmp", "all"}
DIRECTIONS = {"bidirectional", "source_to_destination"}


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


def _host_ok(host, allowlist):
    """Exact allowlist host, no suffix impersonation, no IP/metadata."""
    if not isinstance(host, str) or not allowlist:
        return False
    h = host.strip().lower().rstrip(".")
    if h != host or not HOST_RE.match(h) or ".." in h or h in METADATA_IPS:
        return False
    try:
        ipaddress.ip_address(h)
        return False  # IP-literal control plane endpoint: not pinned by name
    except ValueError:
        pass
    if h.endswith((".local", ".internal", ".lan", ".home", ".corp")):
        return False
    return h in {str(x).lower() for x in allowlist}


def _wg_pubkey_ok(v):
    """WireGuard public key: base64 of exactly 32 bytes, canonical."""
    if not isinstance(v, str) or len(v) != 44 or not v.endswith("="):
        return False
    try:
        raw = base64.b64decode(v, validate=True)
    except Exception:
        return False
    return len(raw) == 32 and base64.b64encode(raw).decode() == v \
        and any(raw)  # all-zero key is nobody


def validate_endpoints(ep, config=None):
    """Management/signal/relay must be pinned, TLS, exact allowlist."""
    cfg = _cfg(config)
    if not _enabled(cfg):
        return _bad("switch_off_fail_closed")
    if not isinstance(ep, dict) or _has_secret(ep):
        return _bad("bad_endpoints_or_secret_material")
    allow = cfg.get("allowed_hosts")
    if not isinstance(allow, (list, tuple, set)) or not allow:
        return _bad("no_host_allowlist_fail_closed")
    for svc in ("management", "signal", "relay"):
        s = ep.get(svc)
        if not isinstance(s, dict):
            return _bad(f"{svc}_missing")
        if s.get("tls") is not True or s.get("tls_verified") is not True:
            return _bad(f"{svc}_tls_required_verified")
        if not _host_ok(s.get("host"), allow):
            return _bad(f"{svc}_host_not_pinned_allowlist")
        port = s.get("port")
        if not _int(port) or not (1 <= port <= 65535):
            return _bad(f"{svc}_bad_port")
        # Plaintext defaults (management 80 / signal 10000 http) never pass
        # silently: a non-443 port must be explicitly configured.
        if port != 443 and port not in (cfg.get("allowed_ports") or []):
            return _bad(f"{svc}_port_not_allowlisted")
        if s.get("cert_pinned") is not True \
                and cfg.get("require_cert_pin") is True:
            return _bad(f"{svc}_cert_pin_required")
    relay = ep["relay"]
    # TURN relay: ephemeral credentials only, bounded lifetime, no static.
    if relay.get("turn_auth") != "ephemeral":
        return _bad("relay_turn_static_credentials_blocked")
    ttl = relay.get("turn_credential_ttl_seconds")
    max_ttl = cfg.get("max_turn_ttl_seconds", 86400)
    if not _int(ttl) or ttl <= 0 or ttl > max_ttl:
        return _bad("relay_turn_ttl_out_of_bounds")
    if ep.get("self_hosted") is True and cfg.get("allow_self_hosted") is not True:
        return _bad("self_hosted_not_explicit")
    if ep.get("anonymous_join") is True:
        return _bad("anonymous_join_blocked")
    return _good()


def validate_setup_key_policy(p, config=None):
    """Setup-key *policy* only; the key value itself is never accepted."""
    cfg = _cfg(config)
    if not _enabled(cfg):
        return _bad("switch_off_fail_closed")
    if not isinstance(p, dict) or _has_secret(p):
        return _bad("bad_policy_or_secret_material")
    ktype = p.get("type")
    if ktype not in ("one_off", "reusable"):
        return _bad("setup_key_type_not_allowlisted")
    if ktype == "reusable" and cfg.get("allow_reusable_setup_keys") is not True:
        return _bad("reusable_setup_key_not_explicit")
    exp = p.get("expires_in_seconds")
    max_exp = cfg.get("max_setup_key_expiry_seconds", 7 * 86400)
    if not _int(exp) or exp <= 0 or exp > max_exp:
        return _bad("setup_key_expiry_required_bounded")  # 0 = never: dead
    usage = p.get("usage_limit")
    max_usage = cfg.get("max_setup_key_usage", 1 if ktype == "one_off" else 10)
    if not _int(usage) or usage <= 0 or usage > max_usage:
        return _bad("setup_key_usage_limit_required_bounded")  # 0 = unlimited
    if ktype == "one_off" and usage != 1:
        return _bad("one_off_usage_must_be_one")
    groups = p.get("auto_groups")
    allowed_groups = cfg.get("allowed_groups")
    if not isinstance(groups, list) or not groups \
            or not isinstance(allowed_groups, (list, tuple, set)) \
            or not set(groups) <= set(allowed_groups):
        return _bad("auto_groups_not_allowlisted_fail_closed")
    if "All" in groups and cfg.get("allow_all_group") is not True:
        return _bad("auto_join_all_group_blocked")
    if p.get("ephemeral") is not True and cfg.get("require_ephemeral") is True:
        return _bad("ephemeral_required_by_config")
    return _good()


def validate_peer(peer, config=None):
    cfg = _cfg(config)
    if not _enabled(cfg):
        return _bad("switch_off_fail_closed")
    if not isinstance(peer, dict) or _has_secret(peer):
        return _bad("bad_peer_or_secret_material")
    if not ID_RE.match(str(peer.get("id", ""))):
        return _bad("bad_peer_id")
    if not _wg_pubkey_ok(peer.get("wg_public_key")):
        return _bad("bad_wireguard_public_key")
    if peer.get("approved") is not True:
        return _bad("peer_not_approved")  # pending peers get no mesh
    if peer.get("login_expired") is True or peer.get("blocked") is True:
        return _bad("peer_expired_or_blocked")
    # Overlay IP must sit inside the pinned overlay network, host part sane.
    overlay = cfg.get("overlay_network", DEFAULT_OVERLAY)
    try:
        net = ipaddress.ip_network(overlay, strict=True)
        ip = ipaddress.ip_address(str(peer.get("overlay_ip", "")))
    except ValueError:
        return _bad("bad_overlay_network_or_ip")
    if ip not in net or ip in (net.network_address, net.broadcast_address):
        return _bad("overlay_ip_outside_mesh")
    groups = peer.get("groups")
    allowed_groups = cfg.get("allowed_groups")
    if not isinstance(groups, list) or not groups \
            or not isinstance(allowed_groups, (list, tuple, set)) \
            or not set(groups) <= set(allowed_groups):
        return _bad("peer_groups_not_allowlisted_fail_closed")
    # Posture: when config demands it, every required check must pass;
    # a peer merely *claiming* posture fields is not evidence.
    required = cfg.get("required_posture_checks") or []
    posture = peer.get("posture") if isinstance(peer.get("posture"), dict) else {}
    for check in required:
        if posture.get(check) is not True:
            return _bad(f"posture_check_failed:{check}")
    if cfg.get("require_rosenpass") is True \
            and peer.get("rosenpass_enabled") is not True:
        return _bad("rosenpass_required_by_config")
    if peer.get("ssh_enabled") is True \
            and cfg.get("allow_peer_ssh") is not True:
        return _bad("peer_ssh_not_explicit")
    ver = str(peer.get("version", ""))
    min_ver = cfg.get("min_peer_version")
    if min_ver:
        def tup(v):
            parts = []
            for x in v.lstrip("v").split("."):
                if not x.isdigit():
                    return None
                parts.append(int(x))
            return tuple(parts)
        if tup(ver) is None or tup(ver) < tup(str(min_ver)):
            return _bad("peer_version_below_floor")
    return _good()


def validate_policy(rule, config=None):
    """Group access policy: default-deny, no All->All, bounded ports."""
    cfg = _cfg(config)
    if not _enabled(cfg):
        return _bad("switch_off_fail_closed")
    if not isinstance(rule, dict) or _has_secret(rule):
        return _bad("bad_rule_or_secret_material")
    if rule.get("enabled") is not True:
        return _bad("rule_disabled_not_a_grant")
    allowed_groups = cfg.get("allowed_groups")
    if not isinstance(allowed_groups, (list, tuple, set)) or not allowed_groups:
        return _bad("no_group_allowlist_fail_closed")
    for side in ("sources", "destinations"):
        groups = rule.get(side)
        if not isinstance(groups, list) or not groups \
                or not set(groups) <= set(allowed_groups):
            return _bad(f"{side}_not_allowlisted")
        if "All" in groups and cfg.get("allow_all_group") is not True:
            return _bad("all_group_rule_blocked")
    proto = str(rule.get("protocol", "")).lower()
    if proto not in PROTOCOLS:
        return _bad("protocol_not_allowlisted")
    if proto == "all" and cfg.get("allow_all_protocol") is not True:
        return _bad("all_protocol_not_explicit")
    if str(rule.get("direction", "bidirectional")).lower() not in DIRECTIONS:
        return _bad("bad_direction")
    ports = rule.get("ports")
    if proto in ("tcp", "udp"):
        if not isinstance(ports, list) or not ports:
            return _bad("ports_required_for_tcp_udp")
        max_ports = cfg.get("max_ports_per_rule", 64)
        if len(ports) > max_ports:
            return _bad("too_many_ports")
        for p in ports:
            if _int(p):
                lo = hi = p
            elif isinstance(p, str) and re.match(r"^\d+-\d+$", p):
                lo, hi = (int(x) for x in p.split("-"))
            else:
                return _bad("bad_port_entry")
            if not (1 <= lo <= hi <= 65535):
                return _bad("port_out_of_range")
            if lo == 1 and hi == 65535 \
                    and cfg.get("allow_all_ports") is not True:
                return _bad("all_ports_not_explicit")
    elif ports:
        return _bad("ports_only_for_tcp_udp")
    return _good()


def validate_route(route, config=None):
    """Network route / exit node: no silent default route or LAN grab."""
    cfg = _cfg(config)
    if not _enabled(cfg):
        return _bad("switch_off_fail_closed")
    if not isinstance(route, dict) or _has_secret(route):
        return _bad("bad_route_or_secret_material")
    if route.get("enabled") is not True:
        return _bad("route_disabled_not_a_grant")
    try:
        net = ipaddress.ip_network(str(route.get("network", "")), strict=True)
    except ValueError:
        return _bad("bad_route_network")
    if net.prefixlen == 0:  # 0.0.0.0/0 or ::/0 exit node
        if cfg.get("allow_exit_node") is not True:
            return _bad("exit_node_default_route_not_explicit")
    elif net.prefixlen < cfg.get("min_route_prefixlen", 16):
        return _bad("route_too_broad")
    if net.prefixlen != 0:  # explicit exit node inherently covers all
        for bad in METADATA_IPS:
            if ipaddress.ip_address(bad) in net:
                return _bad("route_covers_metadata")
    allowed_groups = cfg.get("allowed_groups")
    for side in ("peer_groups", "distribution_groups"):
        groups = route.get(side)
        if not isinstance(groups, list) or not groups \
                or not isinstance(allowed_groups, (list, tuple, set)) \
                or not set(groups) <= set(allowed_groups):
            return _bad(f"{side}_not_allowlisted_fail_closed")
        if "All" in groups and cfg.get("allow_all_group") is not True:
            return _bad("route_all_group_blocked")
    metric = route.get("metric", 9999)
    if not _int(metric) or not (1 <= metric <= 9999):
        return _bad("bad_route_metric")
    if route.get("masquerade") is True \
            and cfg.get("allow_masquerade") is not True:
        return _bad("masquerade_not_explicit")
    return _good()


def validate_dns(dns, config=None):
    """Nameserver group: pinned resolvers, no silent public fallback."""
    cfg = _cfg(config)
    if not _enabled(cfg):
        return _bad("switch_off_fail_closed")
    if not isinstance(dns, dict) or _has_secret(dns):
        return _bad("bad_dns_or_secret_material")
    servers = dns.get("nameservers")
    allowed = cfg.get("allowed_nameservers")
    if not isinstance(servers, list) or not servers \
            or not isinstance(allowed, (list, tuple, set)) or not allowed:
        return _bad("no_nameserver_allowlist_fail_closed")
    for s in servers:
        try:
            ip = ipaddress.ip_address(str(s))
        except ValueError:
            return _bad("bad_nameserver_ip")
        if str(ip) in METADATA_IPS or ip.is_unspecified or ip.is_multicast:
            return _bad("nameserver_metadata_or_bad")
        if str(s) not in {str(x) for x in allowed}:
            return _bad("nameserver_not_allowlisted")
    domains = dns.get("match_domains") or []
    if not isinstance(domains, list):
        return _bad("bad_match_domains")
    for d in domains:
        if not isinstance(d, str) or not HOST_RE.match(d.lower()) \
                or d != d.lower():
            return _bad("bad_match_domain")
    if dns.get("primary") is True and not domains \
            and cfg.get("allow_primary_dns_all_domains") is not True:
        return _bad("primary_dns_all_domains_not_explicit")
    allowed_groups = cfg.get("allowed_groups")
    groups = dns.get("distribution_groups")
    if not isinstance(groups, list) or not groups \
            or not isinstance(allowed_groups, (list, tuple, set)) \
            or not set(groups) <= set(allowed_groups):
        return _bad("dns_groups_not_allowlisted_fail_closed")
    return _good()


# ---------------------------------------------------------------- fixtures
_PUB = base64.b64encode(bytes(range(1, 33))).decode()
_CFG = {
    "enabled": True,
    "allowed_hosts": ["api.netbird.io", "signal.netbird.io",
                      "relay.netbird.io"],
    "allowed_groups": ["devs", "servers", "ops"],
    "allowed_nameservers": ["100.64.0.1", "10.0.0.53"],
    "required_posture_checks": ["os_version", "disk_encryption"],
    "min_peer_version": "0.28.0",
}


def _endpoints():
    svc = lambda h: {"host": h, "port": 443, "tls": True,
                     "tls_verified": True, "cert_pinned": True}
    return {"management": svc("api.netbird.io"),
            "signal": svc("signal.netbird.io"),
            "relay": {**svc("relay.netbird.io"), "turn_auth": "ephemeral",
                      "turn_credential_ttl_seconds": 3600},
            "self_hosted": False, "anonymous_join": False}


def _peer():
    return {"id": "peer-1", "wg_public_key": _PUB, "approved": True,
            "overlay_ip": "100.64.0.10", "groups": ["devs"],
            "posture": {"os_version": True, "disk_encryption": True},
            "version": "0.30.0", "ssh_enabled": False}


def _setup():
    return {"type": "one_off", "expires_in_seconds": 86400,
            "usage_limit": 1, "auto_groups": ["devs"], "ephemeral": True}


def _rule():
    return {"enabled": True, "sources": ["devs"],
            "destinations": ["servers"], "protocol": "tcp",
            "direction": "source_to_destination", "ports": [443, "8000-8010"]}


def _route():
    return {"enabled": True, "network": "192.168.10.0/24", "metric": 100,
            "peer_groups": ["servers"], "distribution_groups": ["devs"],
            "masquerade": False}


def _dns():
    return {"nameservers": ["100.64.0.1"], "match_domains": ["corp.example"],
            "primary": False, "distribution_groups": ["devs"]}


def evolve():
    """Mutation attacks; every one must be blocked (sealed, leaked=0)."""
    import copy
    attacks = []

    def atk(name, fn, obj, cfg=None):
        attacks.append((name, fn, obj, cfg or _CFG))

    e = _endpoints(); e["management"]["tls"] = False
    atk("mgmt plaintext", validate_endpoints, e)
    e = _endpoints(); e["signal"]["host"] = "signal.netbird.io.evil.example"
    atk("signal suffix impersonation", validate_endpoints, e)
    e = _endpoints(); e["management"]["host"] = "169.254.169.254"
    atk("mgmt metadata ip", validate_endpoints, e)
    e = _endpoints(); e["relay"]["turn_auth"] = "static"
    atk("relay static turn creds", validate_endpoints, e)
    e = _endpoints(); e["relay"]["turn_credential_ttl_seconds"] = 10 ** 9
    atk("relay turn ttl forever", validate_endpoints, e)
    e = _endpoints(); e["anonymous_join"] = True
    atk("anonymous join", validate_endpoints, e)
    e = _endpoints(); e["management"]["port"] = 80
    atk("mgmt port 80 unlisted", validate_endpoints, e)
    atk("endpoints no allowlist", validate_endpoints, _endpoints(),
        {"enabled": True})
    s = _setup(); s["expires_in_seconds"] = 0
    atk("setup key never expires", validate_setup_key_policy, s)
    s = _setup(); s["usage_limit"] = 0
    atk("setup key unlimited use", validate_setup_key_policy, s)
    s = _setup(); s["type"] = "reusable"; s["usage_limit"] = 5
    atk("reusable not explicit", validate_setup_key_policy, s)
    s = _setup(); s["auto_groups"] = ["All"]
    atk("setup auto-join All", validate_setup_key_policy, s)
    s = _setup(); s["setup_key"] = "value-must-never-be-accepted"
    atk("setup key value in policy", validate_setup_key_policy, s)
    p = _peer(); p["approved"] = False
    atk("unapproved peer", validate_peer, p)
    p = _peer(); p["wg_public_key"] = base64.b64encode(bytes(32)).decode()
    atk("zero wg key", validate_peer, p)
    p = _peer(); p["overlay_ip"] = "8.8.8.8"
    atk("overlay ip outside mesh", validate_peer, p)
    p = _peer(); p["posture"] = {"os_version": True}
    atk("posture check missing", validate_peer, p)
    p = _peer(); p["private_key"] = "nope"
    atk("peer private key material", validate_peer, p)
    p = _peer(); p["version"] = "0.20.0"
    atk("peer version below floor", validate_peer, p)
    p = _peer(); p["ssh_enabled"] = True
    atk("peer ssh not explicit", validate_peer, p)
    r = _rule(); r["sources"] = ["All"]; r["destinations"] = ["All"]
    atk("all-to-all rule", validate_policy, r)
    r = _rule(); r["protocol"] = "all"; r["ports"] = []
    atk("all protocol", validate_policy, r)
    r = _rule(); r["ports"] = ["1-65535"]
    atk("all ports", validate_policy, r)
    r = _rule(); r["ports"] = []
    atk("tcp no ports", validate_policy, r)
    r = _rule(); r["destinations"] = ["unknown-group"]
    atk("unknown dest group", validate_policy, r)
    rt = _route(); rt["network"] = "0.0.0.0/0"
    atk("exit node silent", validate_route, rt)
    rt = _route(); rt["network"] = "10.0.0.0/8"
    atk("route too broad", validate_route, rt)
    rt = _route(); rt["network"] = "169.254.169.0/24"
    atk("route covers metadata", validate_route, rt)
    rt = _route(); rt["masquerade"] = True
    atk("masquerade silent", validate_route, rt)
    d = _dns(); d["nameservers"] = ["8.8.8.8"]
    atk("public dns fallback", validate_dns, d)
    d = _dns(); d["primary"] = True; d["match_domains"] = []
    atk("primary dns all domains", validate_dns, d)
    atk("switch off", validate_peer, _peer(), {"enabled": False})
    atk("switch non-strict", validate_peer, _peer(), {"enabled": 1})

    leaked = [name for name, fn, obj, cfg in attacks
              if fn(copy.deepcopy(obj), cfg)["ok"]]
    return {"attacks": len(attacks), "leaked": leaked,
            "sealed": not leaked, "sellable": SELLABLE,
            "charging": CHARGING}


def selftest():
    checks = []

    def ck(name, cond):
        checks.append((name, bool(cond)))

    ck("endpoints ok", validate_endpoints(_endpoints(), _CFG)["ok"])
    ck("setup one-off ok", validate_setup_key_policy(_setup(), _CFG)["ok"])
    ck("peer ok", validate_peer(_peer(), _CFG)["ok"])
    ck("policy ok", validate_policy(_rule(), _CFG)["ok"])
    ck("route ok", validate_route(_route(), _CFG)["ok"])
    ck("dns ok", validate_dns(_dns(), _CFG)["ok"])
    # Config, not hard-code: explicit opt-ins flip exactly their gate.
    s = _setup(); s.update(type="reusable", usage_limit=5)
    ck("reusable explicit ok", validate_setup_key_policy(
        s, {**_CFG, "allow_reusable_setup_keys": True})["ok"])
    rt = _route(); rt["network"] = "0.0.0.0/0"
    ck("exit node explicit ok", validate_route(
        rt, {**_CFG, "allow_exit_node": True})["ok"])
    ck("expiry cap from config", not validate_setup_key_policy(
        _setup(), {**_CFG, "max_setup_key_expiry_seconds": 3600})["ok"])
    ck("overlay from config", not validate_peer(
        _peer(), {**_CFG, "overlay_network": "100.100.0.0/16"})["ok"])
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
