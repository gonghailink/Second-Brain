#!/usr/bin/env python3
"""Defguard-shaped defensive mesh (WireGuard VPN + MFA/SSO) hardening gate.

Local preparation only: sellable=0, charging=false, not deployed, no live
VPN joined, no key/token material accepted, stored or echoed. Callers pass
parsed policy dictionaries; this module only validates them fail-closed.

Modelled facts (Defguard): core (control plane) + gateway (WireGuard
endpoint per location) + optional proxy (enrollment / password-reset edge),
locations = WireGuard networks with allowed IPs / DNS / keepalive / MTU and
MFA mode (disabled / internal TOTP / external SSO), users & groups, devices
with WireGuard public keys, enrollment tokens, ACL rules (allow/deny by
user/group/device to destination with ports/protocols), SSO via OIDC,
WebAuthn / TOTP second factors, session lifetimes, admin roles.
"""
import base64
import ipaddress
import re

SELLABLE = 0
CHARGING = False

SECRET_FIELDS = {
    "private_key", "privatekey", "wg_private_key", "preshared_key",
    "pre_shared_key", "psk", "password", "secret", "token", "enrollment_token",
    "gateway_token", "api_token", "access_token", "refresh_token",
    "oidc_client_secret", "client_secret", "totp_secret", "key_material",
    "session_cookie", "cookie",
}
# *_ref fields name a vault reference, never a value: allowed.
HOST_RE = re.compile(r"^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$")
ID_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._@-]{0,127}$")
METADATA_IPS = {"169.254.169.254", "fd00:ec2::254", "100.100.100.200"}
METADATA_NETS = [ipaddress.ip_network(n) for n in
                 ("169.254.0.0/16", "100.100.100.0/24", "fd00:ec2::/64")]
MFA_MODES = {"internal", "external"}          # disabled is never accepted
SECOND_FACTORS = {"totp", "webauthn", "email_code"}
PROTOCOLS = {"tcp", "udp", "icmp"}
ACL_ACTIONS = {"allow", "deny"}
SUBJECT_KINDS = {"user", "group", "device"}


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
            key = str(k).lower().replace("-", "_")
            if key in SECRET_FIELDS and not key.endswith("_ref"):
                return True
            if _has_secret(v):
                return True
    elif isinstance(obj, (list, tuple)):
        return any(_has_secret(x) for x in obj)
    return False


def _host_ok(host, allowlist):
    if not isinstance(host, str) or not allowlist:
        return False
    h = host.strip().lower().rstrip(".")
    if h != host or not HOST_RE.match(h) or ".." in h or h in METADATA_IPS:
        return False
    try:
        ipaddress.ip_address(h)
        return False  # IP-literal control endpoint is not pinned by name
    except ValueError:
        pass
    if h.endswith((".local", ".internal", ".lan", ".home", ".corp")):
        return False
    return h in {str(x).lower() for x in allowlist}


def _wg_pubkey_ok(v):
    if not isinstance(v, str) or len(v) != 44 or not v.endswith("="):
        return False
    try:
        raw = base64.b64decode(v, validate=True)
    except Exception:
        return False
    return len(raw) == 32 and base64.b64encode(raw).decode() == v and any(raw)


def _net(v):
    try:
        return ipaddress.ip_network(v, strict=True)
    except Exception:
        return None


def _ip(v):
    try:
        return ipaddress.ip_address(v)
    except Exception:
        return None


def _hits_metadata(net):
    return any(net.version == m.version and net.overlaps(m)
               for m in METADATA_NETS)


def _endpoint(svc, cfg, name, required=True):
    if svc is None:
        return None if not required else f"{name}_missing"
    if not isinstance(svc, dict):
        return f"{name}_bad"
    if svc.get("tls") is not True or svc.get("tls_verified") is not True:
        return f"{name}_tls_required_verified"
    if not _host_ok(svc.get("host"), cfg.get("allowed_hosts")):
        return f"{name}_host_not_pinned_allowlist"
    port = svc.get("port")
    if not _int(port) or not (1 <= port <= 65535):
        return f"{name}_bad_port"
    allowed_ports = cfg.get("allowed_control_ports") or [443]
    if port not in allowed_ports:
        return f"{name}_port_not_allowlisted"
    if cfg.get("require_cert_pin") is True and not svc.get("cert_pin_sha256"):
        return f"{name}_cert_pin_required"
    return None


def validate_deployment(dep, config=None):
    """Core + gateway control channel + optional proxy, all pinned/TLS."""
    cfg = _cfg(config)
    if not _enabled(cfg):
        return _bad("switch_off_fail_closed")
    if not isinstance(dep, dict) or _has_secret(dep):
        return _bad("bad_deployment_or_secret_material")
    if not cfg.get("allowed_hosts"):
        return _bad("no_host_allowlist_fail_closed")
    for name, required in (("core", True), ("gateway_control", True),
                           ("proxy", False)):
        err = _endpoint(dep.get(name), cfg, name, required)
        if err:
            return _bad(err)
    # Proxy is the only public edge; core must not be public-facing.
    if dep.get("core", {}).get("public_exposure") is True:
        return _bad("core_must_not_be_public")
    if dep.get("proxy") is not None and \
            dep["proxy"].get("enrollment_only") is not True and \
            cfg.get("allow_proxy_general") is not True:
        return _bad("proxy_must_be_enrollment_edge_only")
    # Gateway authenticates to core with a vault-referenced token only.
    gw = dep.get("gateway_control") or {}
    if not isinstance(gw.get("token_ref"), str) or not gw["token_ref"]:
        return _bad("gateway_token_ref_required_no_value")
    if gw.get("mtls") is not True and cfg.get("allow_gateway_no_mtls") is not True:
        return _bad("gateway_mtls_required")
    # Database / secrets: references only, encryption at rest declared.
    if dep.get("secrets_encrypted_at_rest") is not True:
        return _bad("secrets_encryption_at_rest_required")
    if dep.get("audit_log") is not True:
        return _bad("audit_log_required")
    return _good()


def validate_location(loc, config=None):
    """One WireGuard location: network, allowed IPs, DNS, MFA, ACL default."""
    cfg = _cfg(config)
    if not _enabled(cfg):
        return _bad("switch_off_fail_closed")
    if not isinstance(loc, dict) or _has_secret(loc):
        return _bad("bad_location_or_secret_material")
    if not isinstance(loc.get("id"), str) or not ID_RE.match(loc["id"]):
        return _bad("bad_location_id")
    net = _net(loc.get("network"))
    if net is None or net.is_unspecified or _hits_metadata(net):
        return _bad("bad_location_network")
    if net.prefixlen == 0:
        return _bad("location_network_not_default_route")
    if net.is_global and cfg.get("allow_public_location_net") is not True:
        return _bad("location_network_must_be_private_overlay")
    # Gateway endpoint: pinned host (or global IP only if config allows).
    ep = loc.get("endpoint_host")
    if cfg.get("allow_endpoint_ip") is True and _ip(ep) is not None:
        addr = _ip(ep)
        if not addr.is_global or str(addr) in METADATA_IPS:
            return _bad("endpoint_ip_must_be_global")
    elif not _host_ok(ep, cfg.get("allowed_hosts")):
        return _bad("endpoint_host_not_pinned_allowlist")
    port = loc.get("endpoint_port")
    if not _int(port) or not (1 <= port <= 65535):
        return _bad("bad_endpoint_port")
    # Allowed IPs: explicit, no silent full tunnel, no metadata coverage
    # except via an explicitly opened exit location.
    allowed = loc.get("allowed_ips")
    if not isinstance(allowed, (list, tuple)) or not allowed:
        return _bad("allowed_ips_required_explicit")
    max_allowed = cfg.get("max_allowed_ips") or 64
    if len(allowed) > max_allowed:
        return _bad("too_many_allowed_ips")
    for entry in allowed:
        n = _net(entry)
        if n is None:
            return _bad("bad_allowed_ip_entry")
        if n.prefixlen == 0:
            if cfg.get("allow_exit_location") is not True:
                return _bad("full_tunnel_exit_not_opened")
            if loc.get("kill_switch") is not True:
                return _bad("exit_location_requires_kill_switch")
        elif _hits_metadata(n):
            return _bad("allowed_ips_cover_metadata")
    # DNS: pinned resolvers only, no public fallback sneaking in.
    dns = loc.get("dns") or []
    dns_allow = {str(x) for x in (cfg.get("allowed_dns") or [])}
    if dns and not dns_allow:
        return _bad("dns_without_allowlist_fail_closed")
    for d in dns:
        addr = _ip(d)
        if addr is None or str(addr) not in dns_allow \
                or str(addr) in METADATA_IPS:
            return _bad("dns_not_allowlisted")
    # MFA is the point of Defguard: disabled MFA never passes.
    if loc.get("mfa_mode") not in MFA_MODES:
        return _bad("mfa_required_internal_or_external")
    if loc.get("mfa_mode") == "external" and \
            loc.get("sso_provider") not in (cfg.get("allowed_sso") or []):
        return _bad("external_mfa_sso_not_allowlisted")
    # ACL posture: default deny, rules evaluated elsewhere.
    if loc.get("acl_default") != "deny":
        return _bad("acl_default_must_be_deny")
    if loc.get("acl_enabled") is not True and \
            cfg.get("allow_location_without_acl") is not True:
        return _bad("acl_must_be_enabled")
    keepalive = loc.get("keepalive_s")
    if keepalive is not None:
        max_ka = cfg.get("max_keepalive_s") or 60
        if not _int(keepalive) or not (0 <= keepalive <= max_ka):
            return _bad("keepalive_out_of_bounds")
    mtu = loc.get("mtu")
    if mtu is not None:
        lo, hi = cfg.get("mtu_range") or (576, 1500)
        if not _int(mtu) or not (lo <= mtu <= hi):
            return _bad("mtu_out_of_bounds")
    if loc.get("gateway_pubkey") is not None and \
            not _wg_pubkey_ok(loc["gateway_pubkey"]):
        return _bad("bad_gateway_pubkey")
    return _good(location=loc["id"])


def validate_enrollment(enr, config=None):
    """Device enrollment: token policy only (no value), key, IP in location."""
    cfg = _cfg(config)
    if not _enabled(cfg):
        return _bad("switch_off_fail_closed")
    if not isinstance(enr, dict) or _has_secret(enr):
        return _bad("bad_enrollment_or_secret_material")
    for field in ("user_id", "device_id", "location_id"):
        if not isinstance(enr.get(field), str) or not ID_RE.match(enr[field]):
            return _bad(f"bad_{field}")
    if enr.get("user_active") is not True:
        return _bad("user_must_be_active")
    if enr.get("user_mfa_enrolled") is not True:
        return _bad("user_mfa_must_be_enrolled_before_device")
    if not _wg_pubkey_ok(enr.get("device_pubkey")):
        return _bad("bad_device_pubkey")
    if enr.get("pubkey_unique") is not True:
        return _bad("device_pubkey_must_be_unique")
    # Token policy: single use, bounded TTL, bound to this user+device.
    tok = enr.get("token_policy")
    if not isinstance(tok, dict):
        return _bad("token_policy_required")
    if tok.get("single_use") is not True:
        return _bad("enrollment_token_must_be_single_use")
    ttl = tok.get("ttl_s")
    max_ttl = cfg.get("max_enrollment_ttl_s") or 86400
    if not _int(ttl) or not (0 < ttl <= max_ttl):
        return _bad("enrollment_ttl_out_of_bounds")
    if tok.get("bound_user_id") != enr["user_id"] or \
            tok.get("bound_device_id") != enr["device_id"]:
        return _bad("enrollment_token_must_bind_user_and_device")
    if tok.get("stored_as_hash") is not True:
        return _bad("enrollment_token_stored_as_hash_only")
    # Assigned overlay IP inside the location network, not edge/reserved.
    net = _net(enr.get("location_network"))
    addr = _ip(enr.get("assigned_ip"))
    if net is None or addr is None or addr.version != net.version \
            or addr not in net:
        return _bad("assigned_ip_outside_location")
    if addr in (net.network_address, net.broadcast_address) \
            or str(addr) in METADATA_IPS:
        return _bad("assigned_ip_reserved")
    if enr.get("assigned_ip_unique") is not True:
        return _bad("assigned_ip_must_be_unique")
    if enr.get("admin_approved") is not True and \
            cfg.get("allow_self_enrollment") is not True:
        return _bad("enrollment_requires_admin_approval")
    return _good(device=enr["device_id"])


def validate_user_auth(auth, config=None):
    """User authentication posture: SSO or password+MFA, session bounds."""
    cfg = _cfg(config)
    if not _enabled(cfg):
        return _bad("switch_off_fail_closed")
    if not isinstance(auth, dict) or _has_secret(auth):
        return _bad("bad_auth_or_secret_material")
    if not isinstance(auth.get("user_id"), str) \
            or not ID_RE.match(auth["user_id"]):
        return _bad("bad_user_id")
    method = auth.get("method")
    if method == "sso":
        if auth.get("sso_provider") not in (cfg.get("allowed_sso") or []):
            return _bad("sso_provider_not_allowlisted")
        if auth.get("sso_mfa_asserted") is not True and \
                not (set(auth.get("second_factors") or []) & SECOND_FACTORS):
            return _bad("sso_without_mfa_assertion_or_second_factor")
    elif method == "password":
        if not (set(auth.get("second_factors") or []) & SECOND_FACTORS):
            return _bad("password_requires_second_factor")
        min_len = cfg.get("min_password_length") or 12
        if not _int(auth.get("password_length")) \
                or auth["password_length"] < min_len:
            return _bad("password_too_short")
        if auth.get("password_breach_checked") is not True:
            return _bad("password_breach_check_required")
    else:
        return _bad("unknown_auth_method")
    session = auth.get("session_ttl_s")
    max_session = cfg.get("max_session_ttl_s") or 43200
    if not _int(session) or not (0 < session <= max_session):
        return _bad("session_ttl_out_of_bounds")
    if auth.get("is_admin") is True:
        # Admins: hardware-grade factor + shorter session, config-bound.
        if "webauthn" not in (auth.get("second_factors") or []) and \
                cfg.get("allow_admin_without_webauthn") is not True:
            return _bad("admin_requires_webauthn")
        admin_max = cfg.get("max_admin_session_ttl_s") or 14400
        if session > admin_max:
            return _bad("admin_session_too_long")
    if auth.get("account_locked") is True:
        return _bad("account_locked")
    return _good(user=auth["user_id"])


def validate_acl_rule(rule, config=None):
    """One ACL rule: explicit subjects, destination, ports; no allow-all."""
    cfg = _cfg(config)
    if not _enabled(cfg):
        return _bad("switch_off_fail_closed")
    if not isinstance(rule, dict) or _has_secret(rule):
        return _bad("bad_acl_rule_or_secret_material")
    if rule.get("action") not in ACL_ACTIONS:
        return _bad("bad_acl_action")
    subjects = rule.get("subjects")
    if not isinstance(subjects, (list, tuple)) or not subjects:
        return _bad("acl_subjects_required")
    groups_allow = set(cfg.get("known_groups") or [])
    for s in subjects:
        if not isinstance(s, dict) or s.get("kind") not in SUBJECT_KINDS:
            return _bad("bad_acl_subject")
        if not isinstance(s.get("id"), str) or not ID_RE.match(s["id"]):
            return _bad("bad_acl_subject_id")
        if s["id"] in ("*", "all", "everyone", "any"):
            return _bad("acl_wildcard_subject_forbidden")
        if s["kind"] == "group" and groups_allow \
                and s["id"] not in groups_allow:
            return _bad("acl_unknown_group")
    dest = _net(rule.get("destination"))
    if dest is None:
        return _bad("bad_acl_destination")
    if dest.prefixlen == 0 and rule["action"] == "allow" \
            and cfg.get("allow_acl_any_destination") is not True:
        return _bad("acl_allow_any_destination_forbidden")
    if _hits_metadata(dest) and rule["action"] == "allow":
        return _bad("acl_allow_metadata_forbidden")
    protocols = rule.get("protocols") or []
    if not protocols or not set(protocols) <= PROTOCOLS:
        return _bad("bad_acl_protocols")
    ports = rule.get("ports") or []
    if rule["action"] == "allow" and set(protocols) & {"tcp", "udp"} \
            and not ports and cfg.get("allow_acl_all_ports") is not True:
        return _bad("acl_tcp_udp_requires_ports")
    max_ports = cfg.get("max_acl_ports") or 64
    if len(ports) > max_ports:
        return _bad("too_many_acl_ports")
    for p in ports:
        if _int(p):
            if not (1 <= p <= 65535):
                return _bad("acl_port_out_of_range")
        elif isinstance(p, (list, tuple)) and len(p) == 2 \
                and all(_int(x) for x in p):
            lo, hi = p
            if not (1 <= lo <= hi <= 65535):
                return _bad("acl_port_range_bad")
            max_span = cfg.get("max_acl_port_span") or 1024
            if hi - lo + 1 > max_span and rule["action"] == "allow":
                return _bad("acl_port_range_too_wide")
        else:
            return _bad("bad_acl_port_entry")
    expiry = rule.get("expires_in_s")
    if expiry is not None:
        max_expiry = cfg.get("max_acl_expiry_s") or 31536000
        if not _int(expiry) or not (0 < expiry <= max_expiry):
            return _bad("acl_expiry_out_of_bounds")
    return _good(action=rule["action"])


def validate_gateway(gw, config=None):
    """Gateway node: bound to one location, stats, no silent rebind."""
    cfg = _cfg(config)
    if not _enabled(cfg):
        return _bad("switch_off_fail_closed")
    if not isinstance(gw, dict) or _has_secret(gw):
        return _bad("bad_gateway_or_secret_material")
    for field in ("gateway_id", "location_id"):
        if not isinstance(gw.get(field), str) or not ID_RE.match(gw[field]):
            return _bad(f"bad_{field}")
    if not _wg_pubkey_ok(gw.get("gateway_pubkey")):
        return _bad("bad_gateway_pubkey")
    if gw.get("registered_with_core") is not True:
        return _bad("gateway_must_register_with_core")
    if gw.get("location_binding_verified") is not True:
        return _bad("gateway_location_binding_must_be_verified")
    if gw.get("nat_traversal") is True and \
            cfg.get("allow_nat_traversal") is not True:
        return _bad("nat_traversal_not_opened")
    if gw.get("stats_reporting") is not True:
        return _bad("gateway_stats_reporting_required")
    peers = gw.get("peer_count")
    max_peers = cfg.get("max_peers_per_gateway") or 4096
    if peers is not None and (not _int(peers) or not (0 <= peers <= max_peers)):
        return _bad("peer_count_out_of_bounds")
    return _good(gateway=gw["gateway_id"])


# --------------------------------------------------------------------------
def _key(seed):
    return base64.b64encode(bytes([seed]) * 32).decode()


def _fixtures():
    cfg = {
        "enabled": True,
        "allowed_hosts": ["core.example.com", "gw.example.com",
                          "enroll.example.com", "vpn.example.com"],
        "allowed_control_ports": [443],
        "allowed_dns": ["10.10.0.1"],
        "allowed_sso": ["oidc-main"],
        "known_groups": ["ops", "dev"],
        "max_enrollment_ttl_s": 3600,
        "max_session_ttl_s": 28800,
        "max_admin_session_ttl_s": 7200,
    }
    dep = {
        "core": {"host": "core.example.com", "port": 443, "tls": True,
                 "tls_verified": True, "public_exposure": False},
        "gateway_control": {"host": "gw.example.com", "port": 443,
                            "tls": True, "tls_verified": True,
                            "token_ref": "vault:defguard/gateway",
                            "mtls": True},
        "proxy": {"host": "enroll.example.com", "port": 443, "tls": True,
                  "tls_verified": True, "enrollment_only": True},
        "secrets_encrypted_at_rest": True, "audit_log": True,
    }
    loc = {
        "id": "office", "network": "10.10.0.0/24",
        "endpoint_host": "vpn.example.com", "endpoint_port": 51820,
        "allowed_ips": ["10.10.0.0/24", "192.168.50.0/24"],
        "dns": ["10.10.0.1"], "mfa_mode": "internal",
        "acl_default": "deny", "acl_enabled": True,
        "keepalive_s": 25, "mtu": 1280, "gateway_pubkey": _key(7),
    }
    enr = {
        "user_id": "alice", "device_id": "alice-laptop",
        "location_id": "office", "user_active": True,
        "user_mfa_enrolled": True, "device_pubkey": _key(9),
        "pubkey_unique": True,
        "token_policy": {"single_use": True, "ttl_s": 1800,
                         "bound_user_id": "alice",
                         "bound_device_id": "alice-laptop",
                         "stored_as_hash": True},
        "location_network": "10.10.0.0/24", "assigned_ip": "10.10.0.10",
        "assigned_ip_unique": True, "admin_approved": True,
    }
    auth = {"user_id": "alice", "method": "password",
            "second_factors": ["totp", "webauthn"], "password_length": 16,
            "password_breach_checked": True, "session_ttl_s": 3600,
            "is_admin": False}
    rule = {"action": "allow",
            "subjects": [{"kind": "group", "id": "ops"}],
            "destination": "192.168.50.0/24", "protocols": ["tcp"],
            "ports": [22, 443]}
    gw = {"gateway_id": "gw-office", "location_id": "office",
          "gateway_pubkey": _key(7), "registered_with_core": True,
          "location_binding_verified": True, "nat_traversal": False,
          "stats_reporting": True, "peer_count": 12}
    return cfg, dep, loc, enr, auth, rule, gw


def evolve():
    """Mutation attacks; every one must be sealed (rejected)."""
    import copy
    cfg, dep, loc, enr, auth, rule, gw = _fixtures()
    attacks = []

    def atk(name, fn, obj, mutate, config=None):
        o = copy.deepcopy(obj)
        mutate(o)
        attacks.append((name, fn(o, config or cfg)["ok"]))

    atk("core_public", validate_deployment, dep,
        lambda o: o["core"].update(public_exposure=True))
    atk("core_suffix_host", validate_deployment, dep,
        lambda o: o["core"].update(host="core.example.com.evil.com"))
    atk("core_no_tls", validate_deployment, dep,
        lambda o: o["core"].update(tls=False))
    atk("gateway_token_value", validate_deployment, dep,
        lambda o: o["gateway_control"].update(token="abc123"))
    atk("gateway_no_mtls", validate_deployment, dep,
        lambda o: o["gateway_control"].update(mtls=False))
    atk("no_audit", validate_deployment, dep,
        lambda o: o.update(audit_log=False))
    atk("mfa_disabled", validate_location, loc,
        lambda o: o.update(mfa_mode="disabled"))
    atk("full_tunnel_silent", validate_location, loc,
        lambda o: o.update(allowed_ips=["0.0.0.0/0"]))
    atk("metadata_allowed", validate_location, loc,
        lambda o: o.update(allowed_ips=["169.254.0.0/16"]))
    atk("public_dns_fallback", validate_location, loc,
        lambda o: o.update(dns=["8.8.8.8"]))
    atk("acl_default_allow", validate_location, loc,
        lambda o: o.update(acl_default="allow"))
    atk("acl_disabled", validate_location, loc,
        lambda o: o.update(acl_enabled=False))
    atk("external_mfa_unknown_sso", validate_location, loc,
        lambda o: o.update(mfa_mode="external", sso_provider="evil"))
    atk("enroll_no_mfa", validate_enrollment, enr,
        lambda o: o.update(user_mfa_enrolled=False))
    atk("enroll_token_reusable", validate_enrollment, enr,
        lambda o: o["token_policy"].update(single_use=False))
    atk("enroll_token_unbound", validate_enrollment, enr,
        lambda o: o["token_policy"].update(bound_user_id="mallory"))
    atk("enroll_token_plaintext_store", validate_enrollment, enr,
        lambda o: o["token_policy"].update(stored_as_hash=False))
    atk("enroll_ip_outside", validate_enrollment, enr,
        lambda o: o.update(assigned_ip="10.99.0.10"))
    atk("enroll_private_key", validate_enrollment, enr,
        lambda o: o.update(private_key="x"))
    atk("password_no_second_factor", validate_user_auth, auth,
        lambda o: o.update(second_factors=[]))
    atk("sso_unknown_provider", validate_user_auth, auth,
        lambda o: o.update(method="sso", sso_provider="evil",
                           sso_mfa_asserted=True))
    atk("admin_no_webauthn", validate_user_auth, auth,
        lambda o: o.update(is_admin=True, second_factors=["totp"]))
    atk("session_too_long", validate_user_auth, auth,
        lambda o: o.update(session_ttl_s=999999))
    atk("acl_allow_all_dest", validate_acl_rule, rule,
        lambda o: o.update(destination="0.0.0.0/0"))
    atk("acl_wildcard_subject", validate_acl_rule, rule,
        lambda o: o.update(subjects=[{"kind": "group", "id": "*"}]))
    atk("acl_metadata_allow", validate_acl_rule, rule,
        lambda o: o.update(destination="169.254.169.254/32"))
    atk("acl_all_ports", validate_acl_rule, rule,
        lambda o: o.update(ports=[]))
    atk("acl_unknown_group", validate_acl_rule, rule,
        lambda o: o.update(subjects=[{"kind": "group", "id": "ghost"}]))
    atk("gateway_unregistered", validate_gateway, gw,
        lambda o: o.update(registered_with_core=False))
    atk("gateway_rebind_unverified", validate_gateway, gw,
        lambda o: o.update(location_binding_verified=False))
    atk("switch_not_strict_true", validate_location, loc,
        lambda o: None, config=dict(cfg, enabled=1))
    leaked = [name for name, ok in attacks if ok]
    return {"attacks": len(attacks), "leaked": leaked,
            "sealed": not leaked, "sellable": SELLABLE,
            "charging": CHARGING, "true_number_flipped": False}


def selftest():
    cfg, dep, loc, enr, auth, rule, gw = _fixtures()
    checks = []

    def ck(name, cond):
        checks.append((name, bool(cond)))

    ck("deployment_ok", validate_deployment(dep, cfg)["ok"])
    ck("location_ok", validate_location(loc, cfg)["ok"])
    ck("enrollment_ok", validate_enrollment(enr, cfg)["ok"])
    ck("auth_ok", validate_user_auth(auth, cfg)["ok"])
    ck("acl_ok", validate_acl_rule(rule, cfg)["ok"])
    ck("gateway_ok", validate_gateway(gw, cfg)["ok"])
    # External MFA with allowlisted SSO passes; exit location needs both
    # config opening and kill switch (thresholds/switches not hard-coded).
    ext = dict(loc, mfa_mode="external", sso_provider="oidc-main")
    ck("external_mfa_ok", validate_location(ext, cfg)["ok"])
    exit_loc = dict(loc, allowed_ips=["0.0.0.0/0"], kill_switch=True)
    ck("exit_closed_by_default",
       not validate_location(exit_loc, cfg)["ok"])
    ck("exit_opened_with_kill_switch",
       validate_location(exit_loc, dict(cfg, allow_exit_location=True))["ok"])
    # Config-bound thresholds: tightening enrollment TTL flips the verdict.
    ck("ttl_threshold_from_config",
       not validate_enrollment(enr, dict(cfg, max_enrollment_ttl_s=60))["ok"])
    ck("deny_rule_any_dest_ok",
       validate_acl_rule(dict(rule, action="deny",
                              destination="0.0.0.0/0", ports=[]), cfg)["ok"])
    ev = evolve()
    ck("evolve_sealed", ev["sealed"] and ev["attacks"] >= 25)
    passed = sum(1 for _, ok in checks if ok)
    return {"passed": passed, "total": len(checks),
            "checks": checks, "evolve": ev,
            "sellable": SELLABLE, "charging": CHARGING,
            "true_number_flipped": False}


if __name__ == "__main__":
    import json
    import sys
    result = selftest()
    print(json.dumps(result, ensure_ascii=False, indent=2))
    sys.exit(0 if result["passed"] == result["total"] else 1)
