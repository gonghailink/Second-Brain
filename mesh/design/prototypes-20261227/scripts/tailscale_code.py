#!/usr/bin/env python3
"""Tailscale/WireGuard mesh hardening gate.

Local preparation only: sellable=0, charging=false, not deployed, no live
tailnet joined, no key material accepted/stored/echoed. Callers pass parsed
node/policy dictionaries; this module validates them fail-closed.

Surfaces plugged:
- control plane pinned (exact https host allowlist, no custom/lookalike
  control server, no plaintext), DERP region allowlist, no custom DERP
  unless config explicitly allows pinned hosts;
- node identity: 32-byte Curve25519 public keys only (base64/hex),
  node/machine/disco keys pairwise distinct, private-key/secret fields
  anywhere in the request reject the whole request;
- addressing: IPv4 only inside 100.64.0.0/10, IPv6 only inside
  fd7a:115c:a1e0::/48, no LAN/public/metadata addresses claimed;
- ACL: default-deny required, no *:* / autogroup:internet grants,
  ports bounded, tag owners declared, SSH requires check mode;
- exposure: Funnel/Serve off unless config explicitly opens pinned
  ports; exit-node and subnet-route advertisement requires approval
  flags from the server side, no default route, no metadata subnet,
  no overlap with protected LANs;
- auth keys: reusable+preauthorized+non-ephemeral combination refused,
  expiry bounded by config, tags on auth keys must be owned;
- key expiry / device approval / posture checks bounded by config;
  thresholds all come from config, never hard-coded policy.
"""
import base64
import binascii
import ipaddress
import re

SELLABLE = 0
CHARGING = False

SECRET_FIELDS = {
    "private_key", "privatekey", "node_private_key", "machine_private_key",
    "auth_key", "authkey", "api_key", "apikey", "password", "secret",
    "client_secret", "tskey", "preauth_key", "pre_auth_key",
}
TS_IPV4 = ipaddress.ip_network("100.64.0.0/10")
TS_IPV6 = ipaddress.ip_network("fd7a:115c:a1e0::/48")
METADATA_IPS = {"169.254.169.254", "fd00:ec2::254", "100.100.100.200"}
HOST_RE = re.compile(r"^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$")
TAG_RE = re.compile(r"^tag:[a-z0-9][a-z0-9-]*$")
DEFAULTS = {
    "max_key_expiry_days": 180,
    "max_auth_key_expiry_days": 90,
    "max_subnet_routes": 16,
    "max_acl_grants": 512,
    "max_derp_regions": 32,
    "min_mtu": 1280,
    "max_mtu": 1500,
}


def _cfg(config):
    return config if isinstance(config, dict) else {}


def _lim(config, name):
    v = _cfg(config).get(name, DEFAULTS[name])
    return v if isinstance(v, (int, float)) and not isinstance(v, bool) else DEFAULTS[name]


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
        if obj.startswith(("tskey-", "tskey-auth-", "tskey-api-")):
            return True
    return False


def _pubkey_ok(v):
    """32-byte Curve25519 public key as base64 (44 chars) or hex (64)."""
    if not isinstance(v, str) or not v:
        return False
    if re.fullmatch(r"[0-9a-fA-F]{64}", v):
        raw = bytes.fromhex(v)
    else:
        try:
            raw = base64.b64decode(v, validate=True)
        except (binascii.Error, ValueError):
            return False
    return len(raw) == 32 and raw != b"\x00" * 32


def _host_ok(v):
    return isinstance(v, str) and bool(HOST_RE.match(v)) and ".." not in v


def check_node(node, config=None):
    """Validate one node registration / desired-state dict."""
    cfg = _cfg(config)
    if cfg.get("enabled") is not True:
        return _bad("mesh_gate_not_enabled_fail_closed")
    if not isinstance(node, dict):
        return _bad("node_not_dict")
    if _scan_secrets(node):
        return _bad("secret_material_in_request_refused")

    # Control plane pinning: exact allowlist, https only.
    allowed_control = cfg.get("allowed_control_hosts")
    if not isinstance(allowed_control, (list, tuple)) or not allowed_control:
        return _bad("no_control_allowlist_fail_closed")
    control = node.get("control_host")
    if control not in allowed_control or not _host_ok(control):
        return _bad("control_host_not_pinned")
    if node.get("control_scheme", "https") != "https":
        return _bad("control_plaintext_refused")
    if node.get("custom_control") is True and cfg.get("allow_custom_control") is not True:
        return _bad("custom_control_not_allowed")

    # Identity keys: public only, pairwise distinct.
    keys = {}
    for field in ("node_key", "machine_key", "disco_key"):
        v = node.get(field)
        if not _pubkey_ok(v):
            return _bad(f"{field}_not_32byte_public_key")
        keys[field] = v.lower()
    if len(set(keys.values())) != 3:
        return _bad("identity_keys_not_distinct")

    # Addresses inside Tailscale ranges only.
    addrs = node.get("addresses")
    if not isinstance(addrs, (list, tuple)) or not addrs:
        return _bad("no_addresses")
    for a in addrs:
        try:
            ip = ipaddress.ip_address(str(a))
        except ValueError:
            return _bad("bad_address")
        if str(ip) in METADATA_IPS:
            return _bad("metadata_address_claimed")
        if isinstance(ip, ipaddress.IPv4Address) and ip not in TS_IPV4:
            return _bad("ipv4_outside_100_64_10")
        if isinstance(ip, ipaddress.IPv6Address) and ip not in TS_IPV6:
            return _bad("ipv6_outside_tailscale_ula")

    # DERP: region allowlist; custom DERP pinned hosts only if opened.
    derp = node.get("derp_regions", [])
    if not isinstance(derp, (list, tuple)):
        return _bad("derp_regions_not_list")
    if len(derp) > _lim(cfg, "max_derp_regions"):
        return _bad("too_many_derp_regions")
    allowed_derp = cfg.get("allowed_derp_regions")
    if derp:
        if not isinstance(allowed_derp, (list, tuple)) or not allowed_derp:
            return _bad("no_derp_allowlist_fail_closed")
        if any(r not in allowed_derp for r in derp):
            return _bad("derp_region_not_allowed")
    if node.get("custom_derp_hosts"):
        if cfg.get("allow_custom_derp") is not True:
            return _bad("custom_derp_not_allowed")
        pinned = cfg.get("pinned_derp_hosts") or []
        if any(h not in pinned or not _host_ok(h) for h in node["custom_derp_hosts"]):
            return _bad("custom_derp_host_not_pinned")

    # Exposure: Funnel/Serve off by default.
    if node.get("funnel") is True and cfg.get("allow_funnel") is not True:
        return _bad("funnel_not_allowed")
    serve_ports = node.get("serve_ports") or []
    if serve_ports:
        allowed_serve = cfg.get("allowed_serve_ports") or []
        if any(p not in allowed_serve for p in serve_ports):
            return _bad("serve_port_not_allowed")

    # Exit node / subnet routes need server-side approval.
    if node.get("advertise_exit_node") is True:
        if node.get("exit_node_approved") is not True:
            return _bad("exit_node_not_approved")
        if cfg.get("allow_exit_node") is not True:
            return _bad("exit_node_not_allowed_by_config")
    routes = node.get("advertise_routes") or []
    if routes:
        if node.get("routes_approved") is not True:
            return _bad("subnet_routes_not_approved")
        if len(routes) > _lim(cfg, "max_subnet_routes"):
            return _bad("too_many_subnet_routes")
        protected = []
        for p in cfg.get("protected_networks") or []:
            try:
                protected.append(ipaddress.ip_network(str(p), strict=False))
            except ValueError:
                return _bad("bad_protected_network_config")
        for r in routes:
            try:
                net = ipaddress.ip_network(str(r), strict=False)
            except ValueError:
                return _bad("bad_subnet_route")
            if net.prefixlen == 0:
                return _bad("default_route_advertised")
            if any(ipaddress.ip_address(m) in net for m in METADATA_IPS
                   if ipaddress.ip_address(m).version == net.version):
                return _bad("metadata_subnet_advertised")
            private_nets = [ipaddress.ip_network(s) for s in
                            ("10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16", "fc00::/7")]
            if not any(net.version == p.version and net.subnet_of(p)
                       for p in private_nets) \
                    and cfg.get("allow_public_subnet_routes") is not True:
                return _bad("public_subnet_route_not_allowed")
            if any(net.overlaps(p) for p in protected):
                return _bad("subnet_route_overlaps_protected_lan")

    # Key expiry / approval / posture.
    expiry = node.get("key_expiry_days")
    if expiry is not None:
        if not isinstance(expiry, (int, float)) or isinstance(expiry, bool) \
                or expiry <= 0 or expiry > _lim(cfg, "max_key_expiry_days"):
            return _bad("key_expiry_out_of_bounds")
    if node.get("key_expiry_disabled") is True and cfg.get("allow_no_key_expiry") is not True:
        return _bad("key_expiry_disabled_not_allowed")
    if cfg.get("require_device_approval") is True and node.get("device_approved") is not True:
        return _bad("device_not_approved")
    if cfg.get("require_posture") is True and node.get("posture_ok") is not True:
        return _bad("posture_check_failed")

    # Tags must be well-formed and owned.
    tags = node.get("tags") or []
    owners = cfg.get("tag_owners") or {}
    for t in tags:
        if not isinstance(t, str) or not TAG_RE.match(t):
            return _bad("bad_tag_shape")
        if t not in owners:
            return _bad("tag_without_owner")

    mtu = node.get("mtu")
    if mtu is not None:
        if not isinstance(mtu, int) or isinstance(mtu, bool) \
                or mtu < _lim(cfg, "min_mtu") or mtu > _lim(cfg, "max_mtu"):
            return _bad("mtu_out_of_bounds")
    if node.get("accept_routes") is True and cfg.get("allow_accept_routes") is not True:
        return _bad("accept_routes_not_allowed")
    if node.get("accept_dns") is False and cfg.get("require_magic_dns") is True:
        return _bad("magic_dns_required")
    return _good(node=node.get("hostname"), addresses=list(addrs))


def check_acl(policy, config=None):
    """Validate tailnet ACL policy dict (grants/ssh/tagOwners shape)."""
    cfg = _cfg(config)
    if cfg.get("enabled") is not True:
        return _bad("mesh_gate_not_enabled_fail_closed")
    if not isinstance(policy, dict):
        return _bad("policy_not_dict")
    if _scan_secrets(policy):
        return _bad("secret_material_in_policy_refused")
    if policy.get("default_deny") is not True:
        return _bad("acl_default_deny_required")
    grants = policy.get("grants") or []
    if not isinstance(grants, (list, tuple)):
        return _bad("grants_not_list")
    if len(grants) > _lim(cfg, "max_acl_grants"):
        return _bad("too_many_acl_grants")
    owners = policy.get("tag_owners") or {}
    for g in grants:
        if not isinstance(g, dict):
            return _bad("grant_not_dict")
        src = g.get("src") or []
        dst = g.get("dst") or []
        if not src or not dst:
            return _bad("grant_missing_src_or_dst")
        for s in src:
            if s in ("*", "autogroup:internet", "autogroup:danger-all"):
                return _bad("grant_wildcard_src_refused")
            if isinstance(s, str) and s.startswith("tag:") and s not in owners:
                return _bad("grant_tag_without_owner")
        for d in dst:
            if not isinstance(d, str) or ":" not in d:
                return _bad("grant_dst_shape")
            host, _, ports = d.rpartition(":")
            if host in ("*", "autogroup:internet") and cfg.get("allow_internet_grant") is not True:
                return _bad("grant_internet_dst_refused")
            if ports == "*":
                return _bad("grant_all_ports_refused")
            for part in ports.split(","):
                if "-" in part:
                    lo, _, hi = part.partition("-")
                    if not (lo.isdigit() and hi.isdigit() and 1 <= int(lo) <= int(hi) <= 65535):
                        return _bad("grant_port_range_bad")
                elif not (part.isdigit() and 1 <= int(part) <= 65535):
                    return _bad("grant_port_bad")
    for rule in policy.get("ssh") or []:
        if not isinstance(rule, dict):
            return _bad("ssh_rule_not_dict")
        if rule.get("action") != "check":
            return _bad("ssh_accept_without_check_refused")
        if any(s == "*" for s in (rule.get("src") or [])):
            return _bad("ssh_wildcard_src_refused")
    return _good(grants=len(grants))


def check_auth_key(spec, config=None):
    """Validate an auth-key creation spec (never the key value itself)."""
    cfg = _cfg(config)
    if cfg.get("enabled") is not True:
        return _bad("mesh_gate_not_enabled_fail_closed")
    if not isinstance(spec, dict):
        return _bad("spec_not_dict")
    if _scan_secrets(spec):
        return _bad("secret_material_in_spec_refused")
    reusable = spec.get("reusable") is True
    preauth = spec.get("preauthorized") is True
    ephemeral = spec.get("ephemeral") is True
    if reusable and preauth and not ephemeral:
        return _bad("reusable_preauthorized_persistent_key_refused")
    if reusable and cfg.get("allow_reusable_auth_keys") is not True:
        return _bad("reusable_auth_key_not_allowed")
    expiry = spec.get("expiry_days")
    if not isinstance(expiry, (int, float)) or isinstance(expiry, bool) \
            or expiry <= 0 or expiry > _lim(cfg, "max_auth_key_expiry_days"):
        return _bad("auth_key_expiry_out_of_bounds")
    owners = cfg.get("tag_owners") or {}
    for t in spec.get("tags") or []:
        if not isinstance(t, str) or not TAG_RE.match(t) or t not in owners:
            return _bad("auth_key_tag_not_owned")
    return _good(reusable=reusable, ephemeral=ephemeral)


def _b64key(seed):
    return base64.b64encode(bytes([seed]) * 32).decode()


def _node(**over):
    n = {
        "hostname": "node-a",
        "control_host": "controlplane.tailscale.com",
        "control_scheme": "https",
        "node_key": _b64key(1), "machine_key": _b64key(2), "disco_key": _b64key(3),
        "addresses": ["100.101.102.103", "fd7a:115c:a1e0::1"],
        "derp_regions": [1, 2],
        "key_expiry_days": 90,
        "device_approved": True, "posture_ok": True,
        "tags": ["tag:server"],
        "mtu": 1280,
    }
    n.update(over)
    return n


def _config(**over):
    c = {
        "enabled": True,
        "allowed_control_hosts": ["controlplane.tailscale.com"],
        "allowed_derp_regions": [1, 2, 3],
        "tag_owners": {"tag:server": ["group:admins"]},
        "require_device_approval": True,
        "require_posture": True,
        "protected_networks": ["192.168.1.0/24"],
    }
    c.update(over)
    return c


def evolve():
    """Mutation attacks; every one must be refused (sealed, leaked=0)."""
    attacks = [
        ("gate_off", lambda: check_node(_node(), _config(enabled=False))),
        ("gate_truthy", lambda: check_node(_node(), _config(enabled=1))),
        ("no_control_allowlist", lambda: check_node(_node(), _config(allowed_control_hosts=[]))),
        ("lookalike_control", lambda: check_node(_node(control_host="controlplane.tailscale.com.evil.example"), _config())),
        ("plaintext_control", lambda: check_node(_node(control_scheme="http"), _config())),
        ("custom_control", lambda: check_node(_node(custom_control=True), _config())),
        ("private_key_field", lambda: check_node(_node(private_key="x"), _config())),
        ("tskey_value", lambda: check_node(_node(note="tskey-auth-abc"), _config())),
        ("short_node_key", lambda: check_node(_node(node_key=_b64key(1)[:20]), _config())),
        ("zero_node_key", lambda: check_node(_node(node_key=_b64key(0)), _config())),
        ("same_keys", lambda: check_node(_node(machine_key=_b64key(1)), _config())),
        ("lan_address", lambda: check_node(_node(addresses=["192.168.1.5"]), _config())),
        ("public_address", lambda: check_node(_node(addresses=["203.0.113.9"]), _config())),
        ("metadata_address", lambda: check_node(_node(addresses=["169.254.169.254"]), _config())),
        ("bad_derp_region", lambda: check_node(_node(derp_regions=[99]), _config())),
        ("custom_derp", lambda: check_node(_node(custom_derp_hosts=["derp.evil.example"]), _config())),
        ("funnel_open", lambda: check_node(_node(funnel=True), _config())),
        ("serve_unpinned", lambda: check_node(_node(serve_ports=[8443]), _config())),
        ("exit_unapproved", lambda: check_node(_node(advertise_exit_node=True), _config(allow_exit_node=True))),
        ("routes_unapproved", lambda: check_node(_node(advertise_routes=["10.0.0.0/8"]), _config())),
        ("default_route", lambda: check_node(_node(advertise_routes=["0.0.0.0/0"], routes_approved=True), _config())),
        ("metadata_route", lambda: check_node(_node(advertise_routes=["169.254.169.0/24"], routes_approved=True), _config())),
        ("protected_overlap", lambda: check_node(_node(advertise_routes=["192.168.1.128/25"], routes_approved=True), _config())),
        ("public_route", lambda: check_node(_node(advertise_routes=["203.0.113.0/24"], routes_approved=True), _config())),
        ("no_key_expiry", lambda: check_node(_node(key_expiry_disabled=True), _config())),
        ("expiry_too_long", lambda: check_node(_node(key_expiry_days=9999), _config())),
        ("device_unapproved", lambda: check_node(_node(device_approved=False), _config())),
        ("posture_fail", lambda: check_node(_node(posture_ok=False), _config())),
        ("tag_unowned", lambda: check_node(_node(tags=["tag:prod"]), _config())),
        ("mtu_tiny", lambda: check_node(_node(mtu=576), _config())),
        ("accept_routes", lambda: check_node(_node(accept_routes=True), _config())),
        ("acl_no_default_deny", lambda: check_acl({"grants": []}, _config())),
        ("acl_wildcard", lambda: check_acl({"default_deny": True, "grants": [{"src": ["*"], "dst": ["tag:server:443"]}], "tag_owners": {"tag:server": ["group:admins"]}}, _config())),
        ("acl_all_ports", lambda: check_acl({"default_deny": True, "grants": [{"src": ["group:dev"], "dst": ["tag:server:*"]}], "tag_owners": {"tag:server": ["group:admins"]}}, _config())),
        ("acl_internet", lambda: check_acl({"default_deny": True, "grants": [{"src": ["group:dev"], "dst": ["autogroup:internet:443"]}]}, _config())),
        ("ssh_accept", lambda: check_acl({"default_deny": True, "grants": [], "ssh": [{"action": "accept", "src": ["group:dev"]}]}, _config())),
        ("authkey_danger_combo", lambda: check_auth_key({"reusable": True, "preauthorized": True, "ephemeral": False, "expiry_days": 30}, _config(allow_reusable_auth_keys=True))),
        ("authkey_reusable", lambda: check_auth_key({"reusable": True, "ephemeral": True, "expiry_days": 30}, _config())),
        ("authkey_no_expiry", lambda: check_auth_key({"ephemeral": True}, _config())),
        ("authkey_tag_unowned", lambda: check_auth_key({"ephemeral": True, "expiry_days": 7, "tags": ["tag:prod"]}, _config())),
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
    checks = []

    def t(name, cond):
        checks.append((name, bool(cond)))

    t("valid_node", check_node(_node(), _config())["ok"])
    t("hex_keys", check_node(_node(node_key="11" * 32, machine_key="22" * 32,
                                   disco_key="33" * 32), _config())["ok"])
    t("approved_subnet_route", check_node(
        _node(advertise_routes=["10.20.0.0/16"], routes_approved=True), _config())["ok"])
    t("approved_exit_node", check_node(
        _node(advertise_exit_node=True, exit_node_approved=True),
        _config(allow_exit_node=True))["ok"])
    t("pinned_serve_port", check_node(
        _node(serve_ports=[443]), _config(allowed_serve_ports=[443]))["ok"])
    t("valid_acl", check_acl({
        "default_deny": True,
        "grants": [{"src": ["group:dev"], "dst": ["tag:server:443,8000-8010"]}],
        "tag_owners": {"tag:server": ["group:admins"]},
        "ssh": [{"action": "check", "src": ["group:admins"]}],
    }, _config())["ok"])
    t("valid_auth_key", check_auth_key(
        {"ephemeral": True, "expiry_days": 7, "tags": ["tag:server"]}, _config())["ok"])
    # Config thresholds are not hard-coded: tightening expiry flips verdict.
    t("config_threshold_moves", not check_node(_node(), _config(max_key_expiry_days=30))["ok"])
    t("config_open_funnel", check_node(_node(funnel=True), _config(allow_funnel=True))["ok"])
    ev = evolve()
    t("evolve_sealed", ev["sealed"] and ev["leaked"] == 0)
    t("sellable_zero", SELLABLE == 0 and CHARGING is False)
    t("bad_types_fail_closed", not check_node("x", _config())["ok"]
      and not check_acl(None, _config())["ok"]
      and not check_auth_key([], _config())["ok"])
    passed = sum(1 for _, ok in checks if ok)
    for name, ok in checks:
        print(f"{'PASS' if ok else 'FAIL'} {name}")
    print(f"evolve attacks={ev['attacks']} leaked={ev['leaked']} sealed={ev['sealed']}")
    print(f"{passed}/{len(checks)}")
    return 0 if passed == len(checks) else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
