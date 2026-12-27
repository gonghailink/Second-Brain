#!/usr/bin/env python3
"""Firezone (WireGuard ZTNA) hardening gate: control-plane pinning,
gateway enrollment, actor auth, resources, policies, tokens, DNS.

Local preparation only: sellable=0, charging=false, not deployed, no live
Firezone joined and no key/token material accepted, stored or echoed.
Callers pass parsed policy dictionaries; this module only validates them
fail-closed. Firezone facts modelled: portal/control plane, gateways in
sites, clients (actors) in groups, resources (CIDR/DNS/internet) with
protocol/port filters, policies binding groups to resources via gateway
groups, OIDC/SAML/email auth providers, actor/API tokens, DNS upstreams.
"""
import base64
import ipaddress
import re

SELLABLE = 0
CHARGING = False

SECRET_FIELDS = {
    "private_key", "privatekey", "wg_private_key", "preshared_key",
    "pre_shared_key", "psk", "password", "secret", "client_secret",
    "oidc_client_secret", "saml_private_key", "api_token", "actor_token",
    "token", "access_token", "refresh_token", "key_material",
    "gateway_token", "relay_token",
}
HOST_RE = re.compile(r"^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$")
ID_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$")
METADATA_IPS = {"169.254.169.254", "fd00:ec2::254", "100.100.100.200"}
DEFAULT_OVERLAY4 = "100.64.0.0/10"
RESOURCE_TYPES = {"cidr", "dns", "internet"}
PROTOCOLS = {"tcp", "udp", "icmp"}
AUTH_TYPES = {"oidc", "saml", "email_otp", "userpass"}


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
    """Exact allowlist host: no suffix impersonation, no IP literal."""
    if not isinstance(host, str) or not allowlist:
        return False
    h = host.strip().lower().rstrip(".")
    if h != host or not HOST_RE.match(h) or ".." in h or h in METADATA_IPS:
        return False
    try:
        ipaddress.ip_address(h)
        return False
    except ValueError:
        pass
    if any(s in h for s in (".local", ".internal", ".lan", ".home")):
        return False
    return h in {str(a).lower() for a in allowlist}


def _wg_pubkey_ok(v):
    if not isinstance(v, str):
        return False
    try:
        raw = base64.b64decode(v, validate=True)
    except Exception:
        return False
    return len(raw) == 32 and any(raw) and \
        base64.b64encode(raw).decode() == v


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


def _private_net(n):
    return n.is_private and not n.is_loopback and not n.is_link_local \
        and not n.is_multicast and not n.is_reserved \
        and str(n.network_address) not in METADATA_IPS


def check_control(req, config=None):
    """Portal/control plane, relays and auth providers pinned."""
    c = _cfg(config)
    if not _enabled(c):
        return _bad("switch_not_strict_true")
    if not isinstance(req, dict) or _has_secret(req):
        return _bad("secret_material_rejected")
    if not _host_ok(req.get("portal_host"), c.get("portal_hosts")):
        return _bad("portal_host_not_pinned")
    if req.get("tls_verified") is not True:
        return _bad("portal_tls_unverified")
    if c.get("require_cert_pin") is True and req.get("cert_pinned") is not True:
        return _bad("portal_cert_not_pinned")
    relays = req.get("relays") or []
    if not isinstance(relays, list) or len(relays) > int(c.get("max_relays", 16)):
        return _bad("relay_count")
    for r in relays:
        if not isinstance(r, dict) or _has_secret(r):
            return _bad("relay_secret")
        if not _host_ok(r.get("host"), c.get("relay_hosts")):
            return _bad("relay_host_not_pinned")
        if r.get("stun_only") is True and c.get("allow_stun_only") is not True:
            return _bad("stun_only_relay")
    auths = req.get("auth_providers") or []
    if not isinstance(auths, list) or not auths:
        return _bad("no_auth_provider")
    for a in auths:
        if not isinstance(a, dict) or _has_secret(a):
            return _bad("auth_secret")
        t = a.get("type")
        if t not in AUTH_TYPES:
            return _bad("auth_type")
        if t == "userpass" and c.get("allow_userpass") is not True:
            return _bad("userpass_disabled")
        if t == "oidc":
            if not _host_ok(a.get("issuer_host"), c.get("oidc_issuer_hosts")):
                return _bad("oidc_issuer_not_pinned")
            if a.get("pkce") is not True:
                return _bad("oidc_pkce_required")
        if t == "saml" and a.get("signed_assertions") is not True:
            return _bad("saml_unsigned_assertions")
        if t == "email_otp":
            doms = a.get("allowed_domains") or []
            if not doms or "*" in doms:
                return _bad("email_otp_open_domain")
            allowed = {str(d).lower() for d in c.get("email_domains") or []}
            if allowed and not {str(d).lower() for d in doms} <= allowed:
                return _bad("email_otp_domain_not_allowed")
        if a.get("auto_create_actors") is True and \
                c.get("allow_auto_create") is not True:
            return _bad("auto_create_actors")
        if a.get("auto_admin") is True:
            return _bad("auto_admin_forbidden")
    if req.get("public_signup") is True:
        return _bad("public_signup_forbidden")
    return _good(relays=len(relays), auth_providers=len(auths))


def check_gateway(req, config=None):
    """Gateway enrollment: pinned site, key, version, no self-approval."""
    c = _cfg(config)
    if not _enabled(c):
        return _bad("switch_not_strict_true")
    if not isinstance(req, dict) or _has_secret(req):
        return _bad("secret_material_rejected")
    if not ID_RE.match(str(req.get("id") or "")):
        return _bad("gateway_id")
    sites = {str(s) for s in c.get("sites") or []}
    if not sites or str(req.get("site")) not in sites:
        return _bad("gateway_site_not_pinned")
    if not _wg_pubkey_ok(req.get("public_key")):
        return _bad("gateway_public_key")
    if req.get("approved_by_server") is not True:
        return _bad("gateway_not_server_approved")
    if req.get("self_approved") is True:
        return _bad("gateway_self_approved")
    ver = req.get("version")
    floor = c.get("min_gateway_version")
    if floor is not None:
        def parts(v):
            try:
                return tuple(int(x) for x in str(v).split("."))
            except Exception:
                return None
        if parts(ver) is None or parts(floor) is None or parts(ver) < parts(floor):
            return _bad("gateway_version_below_floor")
    if req.get("internet_gateway") is True and \
            c.get("allow_internet_gateway") is not True:
        return _bad("internet_gateway_disabled")
    return _good(site=req.get("site"))


def check_actor(req, config=None):
    """Client/actor enrollment: group, overlay IP, posture, expiry."""
    c = _cfg(config)
    if not _enabled(c):
        return _bad("switch_not_strict_true")
    if not isinstance(req, dict) or _has_secret(req):
        return _bad("secret_material_rejected")
    if not ID_RE.match(str(req.get("id") or "")):
        return _bad("actor_id")
    if req.get("disabled") is True or req.get("deleted") is True:
        return _bad("actor_disabled")
    groups = req.get("groups") or []
    allowed = {str(g) for g in c.get("groups") or []}
    if not isinstance(groups, list) or not groups or not allowed:
        return _bad("actor_groups")
    if not {str(g) for g in groups} <= allowed:
        return _bad("actor_group_not_allowed")
    if "Everyone" in groups and c.get("allow_everyone_group") is not True:
        return _bad("everyone_group_disabled")
    if not _wg_pubkey_ok(req.get("public_key")):
        return _bad("actor_public_key")
    overlay = _net(c.get("overlay4") or DEFAULT_OVERLAY4)
    ip = _ip(req.get("ipv4"))
    if overlay is None or ip is None or ip not in overlay or \
            ip in (overlay.network_address, overlay.broadcast_address):
        return _bad("actor_ipv4_outside_overlay")
    if req.get("is_admin") is True and c.get("allow_admin_actors") is not True:
        return _bad("admin_actor_disabled")
    exp = req.get("token_expires_in_s")
    cap = int(c.get("max_token_lifetime_s", 2592000))
    if not _int(exp) or exp <= 0 or exp > cap:
        return _bad("actor_token_lifetime")
    return _good(groups=len(groups))


def check_resource(req, config=None):
    """Resource: CIDR/DNS/internet with protocol/port filters."""
    c = _cfg(config)
    if not _enabled(c):
        return _bad("switch_not_strict_true")
    if not isinstance(req, dict) or _has_secret(req):
        return _bad("secret_material_rejected")
    if not ID_RE.match(str(req.get("id") or "")):
        return _bad("resource_id")
    t = req.get("type")
    if t not in RESOURCE_TYPES:
        return _bad("resource_type")
    sites = {str(s) for s in c.get("sites") or []}
    if not sites or str(req.get("site")) not in sites:
        return _bad("resource_site_not_pinned")
    if t == "internet":
        if c.get("allow_internet_resource") is not True:
            return _bad("internet_resource_disabled")
        if req.get("kill_switch") is not True:
            return _bad("internet_kill_switch_required")
    elif t == "cidr":
        n = _net(req.get("address"))
        if n is None:
            return _bad("resource_cidr")
        if n.prefixlen == 0:
            return _bad("resource_default_route_use_internet_type")
        if str(n.network_address) in METADATA_IPS or \
                any(_ip(m) in n for m in METADATA_IPS if _ip(m).version == n.version):
            return _bad("resource_metadata_covered")
        if n.is_loopback or n.is_link_local or n.is_multicast:
            return _bad("resource_bad_range")
        if not _private_net(n) and c.get("allow_public_cidr") is not True:
            return _bad("resource_public_cidr_disabled")
        minpfx = int(c.get("min_cidr_prefixlen", 8))
        if n.version == 4 and n.prefixlen < minpfx:
            return _bad("resource_cidr_too_wide")
    else:  # dns
        addr = req.get("address")
        if not isinstance(addr, str) or "*" in addr and \
                c.get("allow_wildcard_dns") is not True:
            return _bad("resource_dns_wildcard")
        host = str(addr).lstrip("*.").lower()
        if not HOST_RE.match(host) or ".." in host:
            return _bad("resource_dns_host")
        doms = {str(d).lower() for d in c.get("dns_domains") or []}
        if doms and not any(host == d or host.endswith("." + d) for d in doms):
            return _bad("resource_dns_domain_not_allowed")
    filters = req.get("filters")
    if filters is None:
        if c.get("require_filters") is True and t != "internet":
            return _bad("resource_filters_required")
        filters = []
    if not isinstance(filters, list) or len(filters) > int(c.get("max_filters", 32)):
        return _bad("resource_filter_count")
    for f in filters:
        if not isinstance(f, dict):
            return _bad("resource_filter")
        p = f.get("protocol")
        if p not in PROTOCOLS:
            return _bad("resource_filter_protocol")
        ports = f.get("ports") or []
        if p == "icmp" and ports:
            return _bad("icmp_ports_meaningless")
        if p in ("tcp", "udp"):
            if not ports:
                return _bad("resource_filter_all_ports")
            if len(ports) > int(c.get("max_filter_ports", 64)):
                return _bad("resource_filter_port_count")
            for pr in ports:
                if isinstance(pr, str) and "-" in pr:
                    a, _, b = pr.partition("-")
                    if not (a.isdigit() and b.isdigit() and
                            1 <= int(a) <= int(b) <= 65535 and
                            int(b) - int(a) < int(c.get("max_port_range", 1024))):
                        return _bad("resource_filter_port_range")
                elif not _int(pr) or not 1 <= pr <= 65535:
                    return _bad("resource_filter_port")
    return _good(type=t, filters=len(filters))


def check_policy(req, config=None):
    """Policy binds one group to one resource; no Everyone->internet."""
    c = _cfg(config)
    if not _enabled(c):
        return _bad("switch_not_strict_true")
    if not isinstance(req, dict) or _has_secret(req):
        return _bad("secret_material_rejected")
    groups = {str(g) for g in c.get("groups") or []}
    if str(req.get("group")) not in groups:
        return _bad("policy_group_not_allowed")
    if req.get("group") == "Everyone" and \
            c.get("allow_everyone_group") is not True:
        return _bad("everyone_group_disabled")
    resources = c.get("resources") or {}
    res = resources.get(req.get("resource_id")) if isinstance(resources, dict) else None
    if not isinstance(res, dict):
        return _bad("policy_resource_unknown")
    if res.get("type") == "internet" and \
            c.get("allow_internet_resource") is not True:
        return _bad("internet_resource_disabled")
    if req.get("group") == "Everyone" and res.get("type") == "internet":
        return _bad("everyone_to_internet_forbidden")
    if req.get("disabled") is True:
        return _bad("policy_disabled")
    return _good(resource_type=res.get("type"))


def check_token(req, config=None):
    """Actor/API token policy only; token values never accepted."""
    c = _cfg(config)
    if not _enabled(c):
        return _bad("switch_not_strict_true")
    if not isinstance(req, dict) or _has_secret(req):
        return _bad("secret_material_rejected")
    kind = req.get("kind")
    if kind not in ("actor", "api", "gateway"):
        return _bad("token_kind")
    exp = req.get("expires_in_s")
    cap = int(c.get("max_token_lifetime_s", 2592000))
    if not _int(exp) or exp <= 0 or exp > cap:
        return _bad("token_lifetime")
    if kind == "api":
        scopes = req.get("scopes") or []
        allowed = {str(s) for s in c.get("api_scopes") or ["read"]}
        if not scopes or not {str(s) for s in scopes} <= allowed:
            return _bad("api_scope_not_allowed")
        if "admin" in scopes and c.get("allow_admin_api") is not True:
            return _bad("admin_api_disabled")
    if req.get("reusable") is True and kind == "gateway" and \
            c.get("allow_reusable_gateway_token") is not True:
        return _bad("reusable_gateway_token_disabled")
    if req.get("bound_actor") is None and kind == "actor":
        return _bad("actor_token_unbound")
    return _good(kind=kind)


def check_dns(req, config=None):
    """DNS upstreams/search domains pushed to clients."""
    c = _cfg(config)
    if not _enabled(c):
        return _bad("switch_not_strict_true")
    if not isinstance(req, dict) or _has_secret(req):
        return _bad("secret_material_rejected")
    ups = req.get("upstreams") or []
    allowed = {str(u) for u in c.get("dns_upstreams") or []}
    if not isinstance(ups, list) or not ups or not allowed:
        return _bad("dns_upstreams")
    for u in ups:
        if str(u) not in allowed:
            return _bad("dns_upstream_not_pinned")
        ip = _ip(u)
        if ip is not None and str(ip) in METADATA_IPS:
            return _bad("dns_metadata_upstream")
    doms = req.get("search_domains") or []
    allowed_d = {str(d).lower() for d in c.get("dns_domains") or []}
    for d in doms:
        if allowed_d and str(d).lower() not in allowed_d:
            return _bad("dns_search_domain_not_allowed")
    if req.get("doh_fallback_public") is True:
        return _bad("public_doh_fallback_forbidden")
    return _good(upstreams=len(ups))


def _key():
    return base64.b64encode(bytes([7]) * 32).decode()


def _base():
    cfg = {"enabled": True, "portal_hosts": ["portal.example.com"],
           "relay_hosts": ["relay.example.com"],
           "oidc_issuer_hosts": ["idp.example.com"],
           "email_domains": ["example.com"], "sites": ["hq"],
           "groups": ["eng", "ops"], "dns_domains": ["corp.example.com"],
           "dns_upstreams": ["10.0.0.53"],
           "resources": {"r1": {"type": "cidr"}, "rnet": {"type": "internet"}}}
    return cfg


def evolve():
    """Mutation attacks; every one must be sealed (rejected)."""
    cfg = _base()
    attacks = []
    def add(name, fn, req, c=None):
        attacks.append((name, fn(req, c or cfg)))
    add("portal_suffix", check_control,
        {"portal_host": "portal.example.com.evil.com", "tls_verified": True,
         "auth_providers": [{"type": "oidc", "issuer_host": "idp.example.com",
                             "pkce": True}]})
    add("portal_tls", check_control,
        {"portal_host": "portal.example.com", "tls_verified": False,
         "auth_providers": [{"type": "oidc", "issuer_host": "idp.example.com",
                             "pkce": True}]})
    add("oidc_no_pkce", check_control,
        {"portal_host": "portal.example.com", "tls_verified": True,
         "auth_providers": [{"type": "oidc", "issuer_host": "idp.example.com"}]})
    add("auto_admin", check_control,
        {"portal_host": "portal.example.com", "tls_verified": True,
         "auth_providers": [{"type": "oidc", "issuer_host": "idp.example.com",
                             "pkce": True, "auto_admin": True}]})
    add("public_signup", check_control,
        {"portal_host": "portal.example.com", "tls_verified": True,
         "public_signup": True,
         "auth_providers": [{"type": "oidc", "issuer_host": "idp.example.com",
                             "pkce": True}]})
    add("gateway_site", check_gateway,
        {"id": "gw1", "site": "evil", "public_key": _key(),
         "approved_by_server": True})
    add("gateway_self_approve", check_gateway,
        {"id": "gw1", "site": "hq", "public_key": _key(),
         "approved_by_server": True, "self_approved": True})
    add("gateway_bad_key", check_gateway,
        {"id": "gw1", "site": "hq", "public_key": "AAAA",
         "approved_by_server": True})
    add("actor_everyone", check_actor,
        {"id": "a1", "groups": ["Everyone"], "public_key": _key(),
         "ipv4": "100.64.0.2", "token_expires_in_s": 3600},
        dict(cfg, groups=["eng", "Everyone"]))
    add("actor_ip_outside", check_actor,
        {"id": "a1", "groups": ["eng"], "public_key": _key(),
         "ipv4": "10.0.0.2", "token_expires_in_s": 3600})
    add("actor_token_forever", check_actor,
        {"id": "a1", "groups": ["eng"], "public_key": _key(),
         "ipv4": "100.64.0.2", "token_expires_in_s": 0})
    add("resource_default", check_resource,
        {"id": "r1", "type": "cidr", "site": "hq", "address": "0.0.0.0/0"})
    add("resource_metadata", check_resource,
        {"id": "r1", "type": "cidr", "site": "hq",
         "address": "169.254.169.254/32"})
    add("resource_public", check_resource,
        {"id": "r1", "type": "cidr", "site": "hq", "address": "8.8.8.0/24"})
    add("resource_internet_off", check_resource,
        {"id": "rnet", "type": "internet", "site": "hq", "kill_switch": True})
    add("resource_all_ports", check_resource,
        {"id": "r1", "type": "cidr", "site": "hq", "address": "10.0.0.0/24",
         "filters": [{"protocol": "tcp", "ports": []}]})
    add("resource_wildcard_dns", check_resource,
        {"id": "r1", "type": "dns", "site": "hq",
         "address": "*.corp.example.com"})
    add("policy_everyone_internet", check_policy,
        {"group": "Everyone", "resource_id": "rnet"},
        dict(cfg, groups=["eng", "Everyone"], allow_everyone_group=True,
             allow_internet_resource=True))
    add("policy_unknown_resource", check_policy,
        {"group": "eng", "resource_id": "nope"})
    add("token_value", check_token,
        {"kind": "actor", "expires_in_s": 3600, "bound_actor": "a1",
         "token": "should-not-be-here"})
    add("api_admin_scope", check_token,
        {"kind": "api", "expires_in_s": 3600, "scopes": ["admin"]})
    add("dns_public_fallback", check_dns,
        {"upstreams": ["8.8.8.8"]})
    add("switch_not_true", check_control,
        {"portal_host": "portal.example.com", "tls_verified": True,
         "auth_providers": [{"type": "oidc", "issuer_host": "idp.example.com",
                             "pkce": True}]},
        dict(cfg, enabled=1))
    leaked = [n for n, r in attacks if r.get("ok")]
    return {"ok": not leaked, "attacks": len(attacks), "leaked": leaked,
            "sealed": len(attacks) - len(leaked)}


def selftest():
    cfg = _base()
    tests = []
    def t(name, cond):
        tests.append((name, bool(cond)))
    t("control_ok", check_control(
        {"portal_host": "portal.example.com", "tls_verified": True,
         "relays": [{"host": "relay.example.com"}],
         "auth_providers": [{"type": "oidc", "issuer_host": "idp.example.com",
                             "pkce": True}]}, cfg)["ok"])
    t("gateway_ok", check_gateway(
        {"id": "gw1", "site": "hq", "public_key": _key(),
         "approved_by_server": True, "version": "1.4.0"},
        dict(cfg, min_gateway_version="1.3.0"))["ok"])
    t("gateway_old_version", not check_gateway(
        {"id": "gw1", "site": "hq", "public_key": _key(),
         "approved_by_server": True, "version": "1.2.0"},
        dict(cfg, min_gateway_version="1.3.0"))["ok"])
    t("actor_ok", check_actor(
        {"id": "a1", "groups": ["eng"], "public_key": _key(),
         "ipv4": "100.64.0.2", "token_expires_in_s": 3600}, cfg)["ok"])
    t("resource_cidr_ok", check_resource(
        {"id": "r1", "type": "cidr", "site": "hq", "address": "10.0.0.0/24",
         "filters": [{"protocol": "tcp", "ports": [443, "8000-8010"]}]},
        cfg)["ok"])
    t("resource_dns_ok", check_resource(
        {"id": "r2", "type": "dns", "site": "hq",
         "address": "git.corp.example.com"}, cfg)["ok"])
    t("internet_explicit_ok", check_resource(
        {"id": "rnet", "type": "internet", "site": "hq", "kill_switch": True},
        dict(cfg, allow_internet_resource=True))["ok"])
    t("policy_ok", check_policy({"group": "eng", "resource_id": "r1"}, cfg)["ok"])
    t("token_ok", check_token(
        {"kind": "actor", "expires_in_s": 3600, "bound_actor": "a1"}, cfg)["ok"])
    t("dns_ok", check_dns(
        {"upstreams": ["10.0.0.53"], "search_domains": ["corp.example.com"]},
        cfg)["ok"])
    # Thresholds are config, not hard-coded: tightening lifetime flips verdict.
    t("config_threshold", not check_token(
        {"kind": "actor", "expires_in_s": 3600, "bound_actor": "a1"},
        dict(cfg, max_token_lifetime_s=60))["ok"])
    ev = evolve()
    t("evolve_sealed", ev["ok"] and ev["leaked"] == [])
    passed = sum(1 for _, ok in tests if ok)
    return {"ok": passed == len(tests), "passed": passed,
            "total": len(tests), "evolve": ev,
            "failed": [n for n, ok in tests if not ok]}


if __name__ == "__main__":
    import json
    import sys
    r = selftest()
    print(json.dumps(r, ensure_ascii=False))
    sys.exit(0 if r["ok"] else 1)
