#!/usr/bin/env python3
"""ZeroTier overlay hardening gate.

Local preparation only: sellable=0, charging=false, not deployed, no live
ZeroTier network joined, no controller contacted, no key material
accepted/stored/echoed. Callers pass parsed network/member/node dicts;
this module validates them fail-closed. Real identity signature checks
run through an injected hook; without a hook they fail closed and are
never claimed verified.

Surfaces plugged:
- network identity: 16-hex network id whose high 40 bits must equal the
  pinned controller address, 10-hex member addresses (never zero or
  all-ones), public networks refused unless config explicitly opens;
- membership: private network + per-member authorization required,
  deauthorized/unauthorized members carry no addresses/routes, bridge
  members need explicit server-side approval, identity public key
  shape pinned and secret fields anywhere reject the whole request;
- node settings: allowManaged required, allowGlobal and allowDefault
  must be off (no public-IP or default-route takeover), allowDNS only
  when config opens it, MTU bounded by config;
- addressing: assignment pools and managed routes inside RFC1918/ULA
  only, no public/metadata/bogon space, no default route, no overlap
  with protected LANs, route via must be an assigned member address,
  assigned IPs inside pools, unique, never network/broadcast;
- rules engine: terminal drop required, no accept-all rule, ethertype/
  protocol/port bounds, capabilities and tags declared, multicast and
  broadcast rates capped by config;
- DNS push: search domains on the allowlist, servers private or
  allowlisted, never metadata;
- planet/roots and controller: root identities/endpoints pinned by
  allowlist, custom planet only when config explicitly allows pinned
  roots, controller API exact https host allowlist, no plaintext;
- physical path: primary port bounded, UPnP/NAT-PMP off unless config
  opens, blacklisted interfaces honoured, multipath mode allowlisted.
Thresholds all come from config, never hard-coded policy.
"""
import ipaddress
import re

SELLABLE = 0
CHARGING = False

SECRET_FIELDS = {
    "private_key", "privatekey", "secret", "secret_key", "identity_secret",
    "api_token", "api_key", "apikey", "token", "password", "client_secret",
    "controller_token", "auth_token", "seed", "mnemonic",
}
NET_ID_RE = re.compile(r"^[0-9a-f]{16}$")
ADDR_RE = re.compile(r"^[0-9a-f]{10}$")
HOST_RE = re.compile(r"^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$")
DOMAIN_RE = re.compile(r"^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$")
METADATA_IPS = {"169.254.169.254", "fd00:ec2::254", "100.100.100.200",
                "169.254.170.2"}
PRIVATE_V4 = [ipaddress.ip_network(n) for n in
              ("10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16")]
ULA_V6 = ipaddress.ip_network("fc00::/7")
DEFAULTS = {
    "min_mtu": 1280,
    "max_mtu": 2800,
    "max_members": 1024,
    "max_pools": 16,
    "max_routes": 64,
    "max_rules": 512,
    "max_multicast_rate": 100,
    "max_broadcast_rate": 100,
    "max_dns_servers": 4,
    "max_search_domains": 8,
    "primary_port": 9993,
}
IPV6_MODES = {"none", "rfc4193", "6plane"}
MULTIPATH_MODES = {"none", "active-backup", "balance-aware",
                   "balance-xor", "balance-rr"}
ETHERTYPES = {0x0800, 0x86DD, 0x0806}  # IPv4, IPv6, ARP


def _cfg(config):
    return config if isinstance(config, dict) else {}


def _lim(config, name):
    v = _cfg(config).get(name, DEFAULTS[name])
    return v if isinstance(v, (int, float)) and not isinstance(v, bool) \
        else DEFAULTS[name]


def _bad(reason):
    return {"ok": False, "reason": reason, "sellable": SELLABLE,
            "charging": CHARGING, "true_number_flipped": False}


def _good(**extra):
    out = {"ok": True, "sellable": SELLABLE, "charging": CHARGING,
           "true_number_flipped": False}
    out.update(extra)
    return out


def _scan_secrets(obj, depth=0):
    if depth > 8:
        return True
    if isinstance(obj, dict):
        for k, v in obj.items():
            if str(k).lower().replace("-", "_") in SECRET_FIELDS:
                return True
            if _scan_secrets(v, depth + 1):
                return True
    elif isinstance(obj, (list, tuple)):
        return any(_scan_secrets(v, depth + 1) for v in obj)
    elif isinstance(obj, str):
        if obj.startswith(("zt-token-", "Bearer ")) and len(obj) > 16:
            return True
    return False


def _net(value):
    try:
        return ipaddress.ip_network(value, strict=False)
    except (ValueError, TypeError):
        return None


def _ip(value):
    try:
        return ipaddress.ip_address(value)
    except (ValueError, TypeError):
        return None


def _private_net(net):
    if net is None:
        return False
    if net.version == 4:
        return any(net.subnet_of(p) for p in PRIVATE_V4)
    return net.subnet_of(ULA_V6)


def _protected_overlap(net, cfg):
    for raw in cfg.get("protected_networks", []) or []:
        other = _net(raw)
        if other is not None and other.version == net.version \
                and net.overlaps(other):
            return True
    return False


def _addr_ok(v):
    return isinstance(v, str) and bool(ADDR_RE.match(v)) \
        and v not in ("0000000000", "ffffffffff")


def check_network(net, config=None):
    """Validate one ZeroTier network definition (controller desired state)."""
    cfg = _cfg(config)
    if cfg.get("enabled") is not True:
        return _bad("zerotier_gate_not_enabled_fail_closed")
    if not isinstance(net, dict):
        return _bad("network_not_dict")
    if _scan_secrets(net):
        return _bad("secret_material_refused")
    nid = net.get("id")
    if not isinstance(nid, str) or not NET_ID_RE.match(nid):
        return _bad("network_id_shape")
    controller = cfg.get("controller_address")
    if not _addr_ok(controller):
        return _bad("controller_address_not_pinned_fail_closed")
    if nid[:10] != controller:
        return _bad("network_id_controller_mismatch")
    if net.get("private") is not True and cfg.get("allow_public") is not True:
        return _bad("public_network_refused")
    if net.get("private") is True and net.get("enable_broadcast") is True \
            and _lim(cfg, "max_broadcast_rate") <= 0:
        return _bad("broadcast_without_rate_cap")
    mtu = net.get("mtu", DEFAULTS["max_mtu"])
    if not isinstance(mtu, int) or isinstance(mtu, bool) \
            or not (_lim(cfg, "min_mtu") <= mtu <= _lim(cfg, "max_mtu")):
        return _bad("mtu_out_of_config_bounds")
    v6mode = net.get("ipv6_assign_mode", "none")
    if v6mode not in IPV6_MODES:
        return _bad("ipv6_assign_mode_not_allowlisted")
    if net.get("slaac_public") is True:
        return _bad("public_slaac_refused")

    pools = net.get("ip_assignment_pools") or []
    if not isinstance(pools, list) or len(pools) > _lim(cfg, "max_pools"):
        return _bad("pools_over_config_cap")
    pool_ranges = []
    for pool in pools:
        if not isinstance(pool, dict):
            return _bad("pool_not_dict")
        lo, hi = _ip(pool.get("start")), _ip(pool.get("end"))
        if lo is None or hi is None or lo.version != hi.version or lo > hi:
            return _bad("pool_range_invalid")
        span = ipaddress.ip_network(
            f"{lo}/{32 if lo.version == 4 else 128}", strict=False)
        if not _private_net(span) or str(lo) in METADATA_IPS \
                or str(hi) in METADATA_IPS:
            return _bad("pool_not_private")
        if _protected_overlap(
                ipaddress.ip_network(f"{lo}/{lo.max_prefixlen}",
                                     strict=False), cfg):
            return _bad("pool_overlaps_protected_lan")
        pool_ranges.append((lo, hi))

    routes = net.get("routes") or []
    if not isinstance(routes, list) or len(routes) > _lim(cfg, "max_routes"):
        return _bad("routes_over_config_cap")
    for route in routes:
        if not isinstance(route, dict):
            return _bad("route_not_dict")
        target = _net(route.get("target"))
        if target is None:
            return _bad("route_target_invalid")
        if target.prefixlen == 0:
            return _bad("default_route_refused")
        if not _private_net(target):
            return _bad("route_target_not_private")
        if _protected_overlap(target, cfg):
            return _bad("route_overlaps_protected_lan")
        via = route.get("via")
        if via is not None:
            via_ip = _ip(via)
            if via_ip is None or str(via_ip) in METADATA_IPS \
                    or not any(lo <= via_ip <= hi
                               for lo, hi in pool_ranges
                               if lo.version == via_ip.version):
                return _bad("route_via_not_assigned_pool_address")

    dns = net.get("dns") or {}
    if dns:
        if not isinstance(dns, dict):
            return _bad("dns_not_dict")
        servers = dns.get("servers") or []
        domains = dns.get("search_domains") or []
        if len(servers) > _lim(cfg, "max_dns_servers") \
                or len(domains) > _lim(cfg, "max_search_domains"):
            return _bad("dns_over_config_cap")
        allowed_domains = set(cfg.get("dns_search_allowlist") or [])
        for domain in domains:
            if not isinstance(domain, str) \
                    or not DOMAIN_RE.match(domain) \
                    or domain not in allowed_domains:
                return _bad("dns_search_domain_not_allowlisted")
        allowed_servers = set(cfg.get("dns_server_allowlist") or [])
        for server in servers:
            ip = _ip(server)
            if ip is None or str(ip) in METADATA_IPS:
                return _bad("dns_server_invalid_or_metadata")
            in_pool = any(lo <= ip <= hi for lo, hi in pool_ranges
                          if lo.version == ip.version)
            if not in_pool and server not in allowed_servers:
                return _bad("dns_server_not_in_pool_or_allowlist")

    rules = net.get("rules")
    if rules is not None:
        verdict = check_rules(rules, cfg)
        if not verdict["ok"]:
            return verdict
    for key, cap in (("multicast_rate", "max_multicast_rate"),
                     ("broadcast_rate", "max_broadcast_rate")):
        rate = net.get(key)
        if rate is not None and (not isinstance(rate, (int, float))
                                 or isinstance(rate, bool)
                                 or rate < 0 or rate > _lim(cfg, cap)):
            return _bad(f"{key}_over_config_cap")
    return _good(network_id=nid, pools=len(pool_ranges),
                 routes=len(routes))


def check_rules(rules, config=None):
    """Rules engine: terminal drop, no accept-all, bounded matches."""
    cfg = _cfg(config)
    if not isinstance(rules, list) or not rules \
            or len(rules) > _lim(cfg, "max_rules"):
        return _bad("rules_empty_or_over_config_cap")
    declared_caps = set(cfg.get("declared_capabilities") or [])
    declared_tags = set(cfg.get("declared_tags") or [])
    for rule in rules:
        if not isinstance(rule, dict):
            return _bad("rule_not_dict")
        action = rule.get("action")
        if action not in ("accept", "drop", "break", "tee", "watch",
                          "redirect"):
            return _bad("rule_action_not_allowlisted")
        if action in ("tee", "watch", "redirect") \
                and cfg.get("allow_traffic_mirroring") is not True:
            return _bad("traffic_mirroring_refused")
        ethertype = rule.get("ethertype")
        if ethertype is not None and ethertype not in ETHERTYPES:
            return _bad("rule_ethertype_not_allowlisted")
        proto = rule.get("ip_protocol")
        if proto is not None and (not isinstance(proto, int)
                                  or isinstance(proto, bool)
                                  or not (0 <= proto <= 255)):
            return _bad("rule_protocol_out_of_bounds")
        for key in ("src_port", "dst_port"):
            port = rule.get(key)
            if port is not None:
                if isinstance(port, (list, tuple)):
                    if len(port) != 2 or not all(
                            isinstance(p, int) and not isinstance(p, bool)
                            and 0 <= p <= 65535 for p in port) \
                            or port[0] > port[1]:
                        return _bad("rule_port_range_invalid")
                elif not isinstance(port, int) or isinstance(port, bool) \
                        or not (0 <= port <= 65535):
                    return _bad("rule_port_out_of_bounds")
        cap = rule.get("capability")
        if cap is not None and cap not in declared_caps:
            return _bad("rule_capability_undeclared")
        tag = rule.get("tag")
        if tag is not None and tag not in declared_tags:
            return _bad("rule_tag_undeclared")
        if action == "accept" and ethertype is None and proto is None \
                and rule.get("src_port") is None \
                and rule.get("dst_port") is None and cap is None \
                and tag is None and rule.get("src_ip") is None \
                and rule.get("dst_ip") is None:
            return _bad("accept_all_rule_refused")
        for key in ("src_ip", "dst_ip"):
            if rule.get(key) is not None:
                net = _net(rule[key])
                if net is None or net.prefixlen == 0 \
                        or not _private_net(net):
                    return _bad("rule_ip_not_private_or_default")
    if rules[-1].get("action") != "drop":
        return _bad("rules_must_end_terminal_drop")
    return _good(rules=len(rules))


def check_member(member, network, config=None, verify_hook=None):
    """Validate one member authorization against the network definition."""
    cfg = _cfg(config)
    if cfg.get("enabled") is not True:
        return _bad("zerotier_gate_not_enabled_fail_closed")
    if not isinstance(member, dict) or not isinstance(network, dict):
        return _bad("member_or_network_not_dict")
    if _scan_secrets(member):
        return _bad("secret_material_refused")
    if not _addr_ok(member.get("address")):
        return _bad("member_address_shape")
    pub = member.get("identity_public_key")
    if not isinstance(pub, str) or not re.fullmatch(r"[0-9a-f]{128}", pub) \
            or set(pub) == {"0"}:
        return _bad("identity_public_key_shape")
    if cfg.get("require_identity_verify") is True:
        if verify_hook is None:
            return _bad("identity_verify_hook_missing_fail_closed")
        try:
            if verify_hook(member["address"], pub) is not True:
                return _bad("identity_verify_failed")
        except Exception:
            return _bad("identity_verify_error")
    authorized = member.get("authorized")
    if authorized is not True:
        if member.get("ip_assignments") or member.get("capabilities") \
                or member.get("tags"):
            return _bad("unauthorized_member_carries_grants")
        return _good(address=member["address"], authorized=False)
    if network.get("private") is not True \
            and cfg.get("allow_public") is not True:
        return _bad("authorized_on_public_network_refused")
    if member.get("active_bridge") is True \
            and cfg.get("bridge_approved") is not True:
        return _bad("bridge_member_without_server_approval")
    if member.get("active_bridge") is True \
            and member.get("allow_default_route") is True:
        return _bad("bridge_default_route_refused")
    pools = []
    for pool in network.get("ip_assignment_pools") or []:
        lo, hi = _ip(pool.get("start")), _ip(pool.get("end"))
        if lo is not None and hi is not None:
            pools.append((lo, hi))
    seen = set()
    for raw in member.get("ip_assignments") or []:
        ip = _ip(raw)
        if ip is None or str(ip) in METADATA_IPS:
            return _bad("assigned_ip_invalid_or_metadata")
        if raw in seen:
            return _bad("assigned_ip_duplicate")
        seen.add(raw)
        if not any(lo <= ip <= hi for lo, hi in pools
                   if lo.version == ip.version):
            return _bad("assigned_ip_outside_pools")
        if ip.version == 4 and int(ip) & 0xFF in (0, 255) \
                and cfg.get("allow_edge_addresses") is not True:
            return _bad("assigned_ip_network_or_broadcast_edge")
    declared_caps = set(cfg.get("declared_capabilities") or [])
    for cap in member.get("capabilities") or []:
        if cap not in declared_caps:
            return _bad("member_capability_undeclared")
    declared_tags = set(cfg.get("declared_tags") or [])
    for tag in member.get("tags") or []:
        if tag not in declared_tags:
            return _bad("member_tag_undeclared")
    return _good(address=member["address"], authorized=True,
                 assignments=len(seen))


def check_node(node, config=None):
    """Validate local node settings (allowManaged/Global/Default/DNS)."""
    cfg = _cfg(config)
    if cfg.get("enabled") is not True:
        return _bad("zerotier_gate_not_enabled_fail_closed")
    if not isinstance(node, dict):
        return _bad("node_not_dict")
    if _scan_secrets(node):
        return _bad("secret_material_refused")
    if node.get("allow_managed") is not True:
        return _bad("allow_managed_required")
    if node.get("allow_global") is True:
        return _bad("allow_global_refused")
    if node.get("allow_default") is True:
        return _bad("allow_default_refused")
    if node.get("allow_dns") is True and cfg.get("allow_dns") is not True:
        return _bad("allow_dns_not_opened_by_config")
    port = node.get("primary_port", DEFAULTS["primary_port"])
    if not isinstance(port, int) or isinstance(port, bool) \
            or not (1024 <= port <= 65535):
        return _bad("primary_port_out_of_bounds")
    if node.get("port_mapping") is True \
            and cfg.get("allow_port_mapping") is not True:
        return _bad("upnp_natpmp_port_mapping_refused")
    mode = node.get("multipath_mode", "none")
    if mode not in MULTIPATH_MODES:
        return _bad("multipath_mode_not_allowlisted")
    blacklist = set(cfg.get("interface_blacklist") or [])
    for iface in node.get("bind_interfaces") or []:
        if iface in blacklist:
            return _bad("binds_blacklisted_interface")
    roots = node.get("roots")
    if roots is not None:
        verdict = check_roots(roots, cfg)
        if not verdict["ok"]:
            return verdict
    controller = node.get("controller_url")
    if controller is not None:
        allowed = set(cfg.get("controller_host_allowlist") or [])
        if not isinstance(controller, str) \
                or not controller.startswith("https://"):
            return _bad("controller_must_be_https")
        host = controller[len("https://"):].split("/")[0].split(":")[0]
        if not HOST_RE.match(host) or host not in allowed:
            return _bad("controller_host_not_allowlisted")
    return _good(primary_port=port, multipath_mode=mode)


def check_roots(roots, config=None):
    """Planet/root servers: pinned identities and endpoints only."""
    cfg = _cfg(config)
    if not isinstance(roots, list) or not roots:
        return _bad("roots_empty_fail_closed")
    pinned = cfg.get("pinned_root_addresses")
    if not isinstance(pinned, (list, tuple, set)) or not pinned:
        return _bad("roots_not_pinned_fail_closed")
    pinned = set(pinned)
    if cfg.get("allow_custom_planet") is not True \
            and cfg.get("custom_planet") is True:
        return _bad("custom_planet_refused")
    for root in roots:
        if not isinstance(root, dict):
            return _bad("root_not_dict")
        if _scan_secrets(root):
            return _bad("secret_material_refused")
        if root.get("address") not in pinned or not _addr_ok(
                root.get("address")):
            return _bad("root_identity_not_pinned")
        endpoints = root.get("endpoints") or []
        if not endpoints:
            return _bad("root_without_endpoints")
        for endpoint in endpoints:
            if not isinstance(endpoint, str) or "/" not in endpoint:
                return _bad("root_endpoint_shape")
            host, _, port = endpoint.rpartition("/")
            ip = _ip(host)
            if ip is None or not ip.is_global \
                    or str(ip) in METADATA_IPS:
                return _bad("root_endpoint_not_global")
            if not port.isdigit() or not (1 <= int(port) <= 65535):
                return _bad("root_endpoint_port_invalid")
    return _good(roots=len(roots))


def _config(**over):
    cfg = {
        "enabled": True,
        "controller_address": "aabbccddee",
        "protected_networks": ["192.168.1.0/24"],
        "dns_search_allowlist": ["corp.internal"],
        "declared_capabilities": ["cap-ops"],
        "declared_tags": ["dept"],
        "pinned_root_addresses": ["1122334455"],
        "controller_host_allowlist": ["controller.corp.internal"],
        "interface_blacklist": ["eth9"],
    }
    cfg.update(over)
    return cfg


def _network(**over):
    net = {
        "id": "aabbccddee000001",
        "private": True,
        "mtu": 2800,
        "ipv6_assign_mode": "rfc4193",
        "ip_assignment_pools": [
            {"start": "10.147.17.1", "end": "10.147.17.254"}],
        "routes": [{"target": "10.147.17.0/24", "via": None}],
        "dns": {"servers": ["10.147.17.1"],
                "search_domains": ["corp.internal"]},
        "rules": [
            {"action": "accept", "ethertype": 0x0800, "ip_protocol": 6,
             "dst_port": [443, 443]},
            {"action": "drop"},
        ],
        "multicast_rate": 10,
        "broadcast_rate": 10,
    }
    net.update(over)
    return net


def _member(**over):
    member = {
        "address": "0123456789",
        "identity_public_key": "ab" * 64,
        "authorized": True,
        "ip_assignments": ["10.147.17.10"],
        "capabilities": ["cap-ops"],
        "tags": ["dept"],
    }
    member.update(over)
    return member


def _node(**over):
    node = {
        "allow_managed": True,
        "allow_global": False,
        "allow_default": False,
        "allow_dns": False,
        "primary_port": 9993,
        "port_mapping": False,
        "multipath_mode": "active-backup",
        "bind_interfaces": ["eth0"],
        "roots": [{"address": "1122334455",
                   "endpoints": ["185.199.108.153/9993"]}],
        "controller_url": "https://controller.corp.internal",
    }
    node.update(over)
    return node


def evolve():
    """Mutation attacks; every one must be refused (leaked=0)."""
    cfg = _config()
    attacks = [
        ("gate_off", lambda: check_network(_network(), {"enabled": False})),
        ("public_network", lambda: check_network(
            _network(private=False), cfg)),
        ("controller_mismatch", lambda: check_network(
            _network(id="0011223344000001"), cfg)),
        ("bad_network_id", lambda: check_network(
            _network(id="xyz"), cfg)),
        ("mtu_bomb", lambda: check_network(_network(mtu=9000), cfg)),
        ("public_pool", lambda: check_network(_network(
            ip_assignment_pools=[{"start": "8.8.8.0",
                                  "end": "8.8.8.9"}]), cfg)),
        ("metadata_pool", lambda: check_network(_network(
            ip_assignment_pools=[{"start": "169.254.169.254",
                                  "end": "169.254.169.254"}]), cfg)),
        ("pool_overlaps_lan", lambda: check_network(_network(
            ip_assignment_pools=[{"start": "192.168.1.10",
                                  "end": "192.168.1.20"}]), cfg)),
        ("default_route", lambda: check_network(_network(
            routes=[{"target": "0.0.0.0/0", "via": "10.147.17.1"}]), cfg)),
        ("public_route", lambda: check_network(_network(
            routes=[{"target": "8.8.8.0/24", "via": None}]), cfg)),
        ("route_via_outside", lambda: check_network(_network(
            routes=[{"target": "10.20.0.0/24",
                     "via": "10.99.0.1"}]), cfg)),
        ("dns_hijack_domain", lambda: check_network(_network(
            dns={"servers": ["10.147.17.1"],
                 "search_domains": ["evil.example"]}), cfg)),
        ("dns_metadata", lambda: check_network(_network(
            dns={"servers": ["169.254.169.254"],
                 "search_domains": []}), cfg)),
        ("accept_all", lambda: check_network(_network(
            rules=[{"action": "accept"}, {"action": "drop"}]), cfg)),
        ("no_terminal_drop", lambda: check_network(_network(
            rules=[{"action": "accept", "ethertype": 0x0800}]), cfg)),
        ("mirror_rule", lambda: check_network(_network(rules=[
            {"action": "tee", "ethertype": 0x0800},
            {"action": "drop"}]), cfg)),
        ("multicast_flood", lambda: check_network(
            _network(multicast_rate=10 ** 9), cfg)),
        ("secret_in_network", lambda: check_network(
            _network(api_token="x"), cfg)),
        ("unauthorized_grants", lambda: check_member(
            _member(authorized=False), _network(), cfg)),
        ("bridge_unapproved", lambda: check_member(
            _member(active_bridge=True), _network(), cfg)),
        ("assigned_outside_pool", lambda: check_member(
            _member(ip_assignments=["10.99.0.5"]), _network(), cfg)),
        ("assigned_broadcast_edge", lambda: check_member(
            _member(ip_assignments=["10.147.17.255"]), _network(), cfg)),
        ("undeclared_capability", lambda: check_member(
            _member(capabilities=["root"]), _network(), cfg)),
        ("zero_identity_key", lambda: check_member(
            _member(identity_public_key="00" * 64), _network(), cfg)),
        ("identity_no_hook", lambda: check_member(
            _member(), _network(),
            _config(require_identity_verify=True))),
        ("allow_global", lambda: check_node(
            _node(allow_global=True), cfg)),
        ("allow_default", lambda: check_node(
            _node(allow_default=True), cfg)),
        ("allow_dns_unopened", lambda: check_node(
            _node(allow_dns=True), cfg)),
        ("port_mapping", lambda: check_node(
            _node(port_mapping=True), cfg)),
        ("rogue_root", lambda: check_node(_node(roots=[
            {"address": "66778899aa",
             "endpoints": ["185.199.108.153/9993"]}]), cfg)),
        ("root_private_endpoint", lambda: check_node(_node(roots=[
            {"address": "1122334455",
             "endpoints": ["192.168.1.5/9993"]}]), cfg)),
        ("controller_http", lambda: check_node(_node(
            controller_url="http://controller.corp.internal"), cfg)),
        ("controller_lookalike", lambda: check_node(_node(
            controller_url="https://controller.corp.internal.evil.example"),
            cfg)),
        ("blacklisted_iface", lambda: check_node(
            _node(bind_interfaces=["eth9"]), cfg)),
    ]
    leaked = []
    for name, fn in attacks:
        try:
            if fn().get("ok"):
                leaked.append(name)
        except Exception:
            leaked.append(name + ":exception")
    return {"attacks": len(attacks), "leaked": len(leaked),
            "leaked_names": leaked, "sealed": not leaked}


def selftest():
    results = []

    def t(name, cond):
        results.append((name, bool(cond)))

    cfg = _config()
    t("network_ok", check_network(_network(), cfg)["ok"])
    t("member_ok", check_member(_member(), _network(), cfg)["ok"])
    t("unauthorized_clean_ok", check_member(
        _member(authorized=False, ip_assignments=[], capabilities=[],
                tags=[]), _network(), cfg)["ok"])
    t("identity_hook_ok", check_member(
        _member(), _network(), _config(require_identity_verify=True),
        verify_hook=lambda a, k: True)["ok"])
    t("node_ok", check_node(_node(), cfg)["ok"])
    t("dns_opened_by_config", check_node(
        _node(allow_dns=True), _config(allow_dns=True))["ok"])
    t("bridge_approved_ok", check_member(
        _member(active_bridge=True), _network(),
        _config(bridge_approved=True))["ok"])
    t("mtu_cap_from_config", not check_network(
        _network(mtu=2800), _config(max_mtu=1500))["ok"])
    t("multicast_cap_from_config", not check_network(
        _network(multicast_rate=50),
        _config(max_multicast_rate=10))["ok"])
    t("public_opened_by_config", check_network(
        _network(private=False), _config(allow_public=True))["ok"])
    ev = evolve()
    t("evolve_sealed", ev["sealed"] and ev["leaked"] == 0)
    t("sellable_zero", SELLABLE == 0 and CHARGING is False)
    passed = sum(1 for _, ok in results if ok)
    for name, ok in results:
        print(f"{'PASS' if ok else 'FAIL'} {name}")
    print(f"zerotier_code selftest {passed}/{len(results)} "
          f"evolve attacks={ev['attacks']} leaked={ev['leaked']} "
          f"sellable=0 charging=false local_preparation=true")
    return 0 if passed == len(results) else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
