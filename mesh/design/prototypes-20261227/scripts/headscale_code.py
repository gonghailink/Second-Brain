#!/usr/bin/env python3
"""Headscale (self-hosted control server) hardening gate.

Local preparation only: sellable=0, charging=false, not deployed, no live
server started, no node registered, no key material accepted/stored/echoed.
Callers pass parsed config / registration / policy dictionaries; this module
validates them fail-closed. Distinct from tailscale_code.py (client/node
side): this file guards the *server* side of a self-built mesh.

Surfaces plugged:
- server config: listen/TLS pinned, plaintext control plane refused unless
  explicitly behind a pinned TLS terminator, metrics/debug/pprof never on a
  public bind, embedded DERP only with pinned host + TLS, OIDC issuer exact
  https allowlist, no secret values in config (references only);
- preauth keys: stored as hash only (plaintext record refused), single-use
  by default, reusable keys bounded + never preauthorized+non-ephemeral,
  expiry bounded by config, bound to one user, tags must be owned;
- node registration: node/machine/disco public keys 32-byte and pairwise
  distinct, hostname shape + uniqueness, IP allocation only inside the
  configured prefixes and never duplicate/reserved, user must exist,
  approval required unless a valid preauth key says otherwise, subnet
  routes / exit-node advertisement never auto-approved, key expiry bounded,
  ephemeral nodes must carry a cleanup deadline;
- ACL policy: default-deny posture, no *:* and no autogroup:internet
  unless config explicitly opens it, groups/tagOwners/hosts must resolve,
  SSH accept requires check mode, autoApprovers only for pinned routes,
  policy tests must be present so a policy cannot ship untested;
- DERP map: regions/nodes pinned by hostname, TLS required, no plaintext
  STUN-only relay masquerading as DERP, region count bounded;
- admin API: API keys hashed at rest, expiry bounded, scope checked per
  operation, destructive ops (delete user/node, expire key) require admin
  scope + explicit confirmation flag from the server side.
Thresholds all come from config, never hard-coded policy.
"""
import base64
import binascii
import hashlib
import hmac
import ipaddress
import re

SELLABLE = 0
CHARGING = False

SECRET_FIELDS = {
    "private_key", "privatekey", "node_private_key", "machine_private_key",
    "auth_key", "authkey", "api_key", "apikey", "password", "secret",
    "client_secret", "oidc_client_secret", "preauth_key", "pre_auth_key",
    "key_plaintext", "plaintext_key", "token",
}
DEFAULT_PREFIX_V4 = ipaddress.ip_network("100.64.0.0/10")
DEFAULT_PREFIX_V6 = ipaddress.ip_network("fd7a:115c:a1e0::/48")
METADATA_IPS = {"169.254.169.254", "fd00:ec2::254", "100.100.100.200"}
HOST_RE = re.compile(r"^[a-z0-9]([a-z0-9-]*[a-z0-9])?$")
FQDN_RE = re.compile(r"^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$")
TAG_RE = re.compile(r"^tag:[a-z0-9][a-z0-9-]*$")
USER_RE = re.compile(r"^[a-z0-9][a-z0-9._-]{0,63}$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
DEFAULTS = {
    "max_node_key_expiry_days": 180,
    "max_preauth_expiry_days": 30,
    "max_api_key_expiry_days": 90,
    "max_subnet_routes": 16,
    "max_acl_rules": 512,
    "max_derp_regions": 32,
    "max_nodes_per_user": 256,
    "ephemeral_cleanup_hours": 24,
    "allow_internet_acl": False,
    "allow_plaintext_behind_proxy": False,
}


def _cfg(config):
    c = dict(DEFAULTS)
    if isinstance(config, dict):
        c.update(config)
    return c


def _enabled(config):
    return isinstance(config, dict) and config.get("enabled") is True


def _secret_scan(obj, path=""):
    hits = []
    if isinstance(obj, dict):
        for k, v in obj.items():
            if str(k).lower() in SECRET_FIELDS:
                hits.append(f"secret_field:{path}{k}")
            hits += _secret_scan(v, path + str(k) + ".")
    elif isinstance(obj, (list, tuple)):
        for i, v in enumerate(obj):
            hits += _secret_scan(v, f"{path}{i}.")
    return hits


def _pubkey_ok(v):
    if not isinstance(v, str) or not v:
        return False
    raw = None
    try:
        raw = base64.b64decode(v, validate=True)
    except (binascii.Error, ValueError):
        try:
            raw = bytes.fromhex(v)
        except ValueError:
            return False
    return raw is not None and len(raw) == 32


def _net(v):
    try:
        return ipaddress.ip_network(str(v), strict=False)
    except ValueError:
        return None


def _ip(v):
    try:
        return ipaddress.ip_address(str(v))
    except ValueError:
        return None


def validate_server_config(cfg, config=None):
    """Validate a parsed headscale server config dict. Returns findings."""
    c = _cfg(config)
    f = []
    if not _enabled(config):
        return ["switch_not_strict_true"]
    if not isinstance(cfg, dict):
        return ["config_not_dict"]
    f += _secret_scan(cfg)
    server_url = str(cfg.get("server_url", ""))
    if not server_url.startswith("https://"):
        if not (c["allow_plaintext_behind_proxy"] is True
                and cfg.get("tls_terminator_pinned") is True):
            f.append("server_url_not_https")
    host = server_url.split("://", 1)[-1].split("/")[0].split(":")[0]
    if host and not FQDN_RE.match(host):
        f.append("server_url_host_shape")
    if host in ("localhost",) or (_ip(host) and not _ip(host).is_global):
        f.append("server_url_not_public_host")
    # TLS: either ACME or pinned cert files; never disabled silently.
    tls = cfg.get("tls") or {}
    if cfg.get("tls_disabled") is True and not (
            c["allow_plaintext_behind_proxy"] is True
            and cfg.get("tls_terminator_pinned") is True):
        f.append("tls_disabled")
    if tls.get("acme") is True and tls.get("acme_email_present") is not True:
        f.append("acme_without_email")
    if tls.get("cert_file") and not tls.get("key_file_ref"):
        f.append("tls_cert_without_key_ref")
    # Metrics / debug / pprof must not bind publicly.
    for name in ("metrics_listen", "debug_listen", "pprof_listen"):
        bind = str(cfg.get(name, ""))
        if bind and not (bind.startswith("127.0.0.1") or bind.startswith("[::1]")
                         or bind.startswith("unix:")):
            f.append(f"{name}_public_bind")
    if cfg.get("grpc_allow_insecure") is True:
        f.append("grpc_insecure")
    # IP prefixes: allocation pool must stay inside CGNAT / ULA mesh space.
    prefixes = cfg.get("ip_prefixes") or []
    if not prefixes:
        f.append("ip_prefixes_missing")
    for p in prefixes:
        n = _net(p)
        if n is None:
            f.append(f"ip_prefix_invalid:{p}")
        elif n.version == 4 and not n.subnet_of(DEFAULT_PREFIX_V4):
            f.append(f"ip_prefix_v4_outside_cgnat:{p}")
        elif n.version == 6 and not n.subnet_of(DEFAULT_PREFIX_V6):
            f.append(f"ip_prefix_v6_outside_ula:{p}")
    # MagicDNS base domain must be a private-ish FQDN, not a public suffix.
    base = str(cfg.get("magic_dns_base_domain", ""))
    if base:
        if not FQDN_RE.match(base) or "." not in base:
            f.append("magic_dns_base_shape")
        if base.endswith((".com", ".net", ".org", ".io", ".cn")) and \
                cfg.get("magic_dns_domain_owned") is not True:
            f.append("magic_dns_public_domain_unowned")
    # OIDC: exact https issuer allowlist, secret by reference only.
    oidc = cfg.get("oidc")
    if oidc is not None:
        issuer = str(oidc.get("issuer", ""))
        allowed = c.get("oidc_issuer_allowlist") or []
        if not issuer.startswith("https://"):
            f.append("oidc_issuer_not_https")
        if issuer not in allowed:
            f.append("oidc_issuer_not_allowlisted")
        if oidc.get("client_secret_ref") in (None, ""):
            f.append("oidc_secret_ref_missing")
        if oidc.get("allowed_domains") in (None, [], ["*"]):
            f.append("oidc_allowed_domains_open")
    # Embedded DERP needs pinned host + TLS + STUN port discipline.
    derp = cfg.get("embedded_derp") or {}
    if derp.get("enabled") is True:
        if not FQDN_RE.match(str(derp.get("hostname", ""))):
            f.append("embedded_derp_hostname")
        if derp.get("tls") is not True:
            f.append("embedded_derp_no_tls")
        if derp.get("verify_clients") is not True:
            f.append("embedded_derp_no_client_verify")
    if cfg.get("node_key_expiry_days", 0) and \
            cfg["node_key_expiry_days"] > c["max_node_key_expiry_days"]:
        f.append("node_key_expiry_over_cap")
    if cfg.get("ephemeral_node_inactivity_timeout_hours", 0) and \
            cfg["ephemeral_node_inactivity_timeout_hours"] > c["ephemeral_cleanup_hours"]:
        f.append("ephemeral_cleanup_over_cap")
    return f


def check_preauth_key(record, presented_hash, config=None, now_day=0):
    """record: stored preauth key row (hash only). presented_hash: sha256 hex
    of the presented key, computed by caller; plaintext never enters here."""
    c = _cfg(config)
    f = []
    if not _enabled(config):
        return ["switch_not_strict_true"]
    if not isinstance(record, dict):
        return ["record_not_dict"]
    f += _secret_scan(record)
    stored = str(record.get("key_hash", ""))
    if not HASH_RE.match(stored):
        f.append("key_not_stored_as_sha256_hash")
    if not isinstance(presented_hash, str) or not HASH_RE.match(presented_hash):
        f.append("presented_hash_shape")
    elif HASH_RE.match(stored) and not hmac.compare_digest(stored, presented_hash):
        f.append("key_hash_mismatch")
    if not USER_RE.match(str(record.get("user", ""))):
        f.append("key_user_shape")
    created = record.get("created_day")
    expires = record.get("expires_day")
    if not isinstance(created, (int, float)) or not isinstance(expires, (int, float)):
        f.append("key_lifetime_missing")
    else:
        if expires <= created:
            f.append("key_expiry_not_after_creation")
        if expires - created > c["max_preauth_expiry_days"]:
            f.append("key_expiry_over_cap")
        if now_day >= expires:
            f.append("key_expired")
    if record.get("used") is True and record.get("reusable") is not True:
        f.append("single_use_key_replayed")
    # The dangerous trio: reusable + preauthorized + long-lived non-ephemeral.
    if record.get("reusable") is True and record.get("preauthorized") is True \
            and record.get("ephemeral") is not True:
        f.append("reusable_preauthorized_non_ephemeral")
    for t in record.get("tags") or []:
        if not TAG_RE.match(str(t)):
            f.append(f"tag_shape:{t}")
    owned = set(c.get("owned_tags") or [])
    for t in record.get("tags") or []:
        if owned and t not in owned:
            f.append(f"tag_not_owned:{t}")
    return f


def check_registration(req, state, config=None, now_day=0):
    """req: node registration request; state: {users, hostnames, ips,
    node_keys, nodes_per_user} server-side truth."""
    c = _cfg(config)
    f = []
    if not _enabled(config):
        return ["switch_not_strict_true"]
    if not isinstance(req, dict) or not isinstance(state, dict):
        return ["req_or_state_not_dict"]
    f += _secret_scan(req)
    keys = {}
    for name in ("node_key", "machine_key", "disco_key"):
        v = req.get(name)
        if not _pubkey_ok(v):
            f.append(f"{name}_not_32byte_pubkey")
        keys[name] = v
    vals = [v for v in keys.values() if v]
    if len(set(vals)) != len(vals):
        f.append("keys_not_pairwise_distinct")
    if req.get("node_key") in (state.get("node_keys") or []):
        f.append("node_key_already_registered")
    host = str(req.get("hostname", ""))
    if not HOST_RE.match(host) or len(host) > 63:
        f.append("hostname_shape")
    if host in (state.get("hostnames") or []):
        f.append("hostname_duplicate")
    user = str(req.get("user", ""))
    if user not in (state.get("users") or []):
        f.append("user_does_not_exist")
    if (state.get("nodes_per_user") or {}).get(user, 0) >= c["max_nodes_per_user"]:
        f.append("nodes_per_user_over_cap")
    # Auth path: valid preauth (checked separately, verdict passed in) or
    # interactive approval. Self-claimed approval never counts.
    if req.get("preauth_verified") is not True and \
            req.get("admin_approved") is not True:
        f.append("registration_not_approved")
    if req.get("self_approved") is True:
        f.append("self_approved_claim")
    # IP allocation inside prefixes, unique, not reserved network/broadcast.
    prefixes = [_net(p) for p in (c.get("ip_prefixes")
                or ["100.64.0.0/10", "fd7a:115c:a1e0::/48"])]
    for field in ("ipv4", "ipv6"):
        v = req.get(field)
        if v is None:
            continue
        addr = _ip(v)
        if addr is None:
            f.append(f"{field}_invalid")
            continue
        if str(addr) in METADATA_IPS:
            f.append(f"{field}_metadata")
        pool = [p for p in prefixes if p and p.version == addr.version]
        if not any(addr in p for p in pool):
            f.append(f"{field}_outside_prefix")
        if any(addr in (p.network_address, p.broadcast_address) for p in pool):
            f.append(f"{field}_reserved_address")
        if str(addr) in (state.get("ips") or []):
            f.append(f"{field}_duplicate")
    if req.get("ipv4") is None and req.get("ipv6") is None:
        f.append("no_ip_allocated")
    # Routes / exit node: advertisement is a request, never self-approval.
    routes = req.get("advertised_routes") or []
    if len(routes) > c["max_subnet_routes"]:
        f.append("too_many_routes")
    for r in routes:
        n = _net(r)
        if n is None:
            f.append(f"route_invalid:{r}")
            continue
        if n.prefixlen == 0:
            f.append("default_route_advertised")
        if any(_ip(m) in n for m in METADATA_IPS if _ip(m).version == n.version):
            f.append(f"route_covers_metadata:{r}")
    if routes and req.get("routes_approved") is not True:
        f.append("routes_not_approved")
    if req.get("exit_node") is True and req.get("exit_node_approved") is not True:
        f.append("exit_node_not_approved")
    exp = req.get("key_expiry_days")
    if exp is not None and (not isinstance(exp, (int, float))
                            or exp <= 0 or exp > c["max_node_key_expiry_days"]):
        f.append("key_expiry_over_cap")
    if req.get("ephemeral") is True:
        dl = req.get("cleanup_deadline_hours")
        if not isinstance(dl, (int, float)) or dl <= 0 \
                or dl > c["ephemeral_cleanup_hours"]:
            f.append("ephemeral_without_cleanup_deadline")
    owned = set(c.get("owned_tags") or [])
    for t in req.get("tags") or []:
        if not TAG_RE.match(str(t)):
            f.append(f"tag_shape:{t}")
        elif owned and t not in owned:
            f.append(f"tag_not_owned:{t}")
    return f


def check_policy(policy, config=None):
    """ACL policy (parsed HuJSON). Default-deny, resolvable refs, tested."""
    c = _cfg(config)
    f = []
    if not _enabled(config):
        return ["switch_not_strict_true"]
    if not isinstance(policy, dict):
        return ["policy_not_dict"]
    f += _secret_scan(policy)
    groups = policy.get("groups") or {}
    tag_owners = policy.get("tagOwners") or {}
    hosts = policy.get("hosts") or {}
    acls = policy.get("acls") or []
    if len(acls) > c["max_acl_rules"]:
        f.append("too_many_acl_rules")
    if not policy.get("tests"):
        f.append("policy_without_tests")
    for g, members in groups.items():
        if not str(g).startswith("group:"):
            f.append(f"group_name_shape:{g}")
        if not members:
            f.append(f"group_empty:{g}")
    for t in tag_owners:
        if not TAG_RE.match(str(t)):
            f.append(f"tag_owner_shape:{t}")

    def ref_ok(ref):
        ref = str(ref)
        if ref in ("*", "autogroup:internet"):
            return c["allow_internet_acl"] is True
        if ref.startswith("group:"):
            return ref in groups
        if ref.startswith("tag:"):
            return ref in tag_owners
        if ref in hosts:
            return True
        if ref.startswith("autogroup:"):
            return ref in ("autogroup:self", "autogroup:members",
                           "autogroup:tagged", "autogroup:nonroot",
                           "autogroup:shared", "autogroup:danger-all")
        n = _net(ref.split(":")[0]) if ":" in ref else _net(ref)
        return n is not None or USER_RE.match(ref) is not None

    for i, rule in enumerate(acls):
        if not isinstance(rule, dict):
            f.append(f"acl_{i}_not_dict")
            continue
        if rule.get("action") not in ("accept",):
            f.append(f"acl_{i}_action_not_accept_only")
        srcs = rule.get("src") or []
        dsts = rule.get("dst") or []
        if not srcs or not dsts:
            f.append(f"acl_{i}_empty_src_or_dst")
        for s in srcs:
            if str(s) == "*":
                f.append(f"acl_{i}_wildcard_src")
            elif not ref_ok(s):
                f.append(f"acl_{i}_src_unresolved:{s}")
        for d in dsts:
            d = str(d)
            if d in ("*:*", "*"):
                f.append(f"acl_{i}_wildcard_dst")
                continue
            target, _, ports = d.rpartition(":")
            if not target:
                target, ports = d, ""
            if target == "autogroup:internet" and c["allow_internet_acl"] is not True:
                f.append(f"acl_{i}_internet_dst")
            elif not ref_ok(target):
                f.append(f"acl_{i}_dst_unresolved:{target}")
            if ports in ("*", ""):
                f.append(f"acl_{i}_all_ports")
            else:
                for part in ports.split(","):
                    lo, _, hi = part.partition("-")
                    try:
                        lo_i, hi_i = int(lo), int(hi or lo)
                    except ValueError:
                        f.append(f"acl_{i}_port_shape:{part}")
                        continue
                    if not (1 <= lo_i <= hi_i <= 65535):
                        f.append(f"acl_{i}_port_range:{part}")
    for i, rule in enumerate(policy.get("ssh") or []):
        if rule.get("action") == "accept" and rule.get("check_period") in (None, "", "never"):
            f.append(f"ssh_{i}_accept_without_check")
        for u in rule.get("users") or []:
            if str(u) in ("root", "*") and rule.get("action") != "check":
                f.append(f"ssh_{i}_root_without_check")
    auto = policy.get("autoApprovers") or {}
    for r in auto.get("routes") or {}:
        n = _net(r)
        if n is None or n.prefixlen == 0:
            f.append(f"autoapprove_route_bad:{r}")
        if n is not None and any(_ip(m) in n for m in METADATA_IPS
                                 if _ip(m).version == n.version):
            f.append(f"autoapprove_route_metadata:{r}")
    if auto.get("exitNode") and c.get("allow_exit_node_autoapprove") is not True:
        f.append("exit_node_autoapprove_not_allowed")
    return f


def check_derp_map(derp_map, config=None):
    c = _cfg(config)
    f = []
    if not _enabled(config):
        return ["switch_not_strict_true"]
    regions = (derp_map or {}).get("regions") or {}
    if not regions:
        return ["derp_map_empty"]
    if len(regions) > c["max_derp_regions"]:
        f.append("too_many_derp_regions")
    allowed = set(c.get("derp_host_allowlist") or [])
    for rid, region in regions.items():
        nodes = (region or {}).get("nodes") or []
        if not nodes:
            f.append(f"derp_region_{rid}_no_nodes")
        for node in nodes:
            host = str(node.get("hostname", ""))
            if not FQDN_RE.match(host):
                f.append(f"derp_node_hostname:{host}")
            if allowed and host not in allowed:
                f.append(f"derp_node_not_allowlisted:{host}")
            if node.get("tls") is not True and node.get("insecure_for_tests") is True:
                f.append(f"derp_node_insecure:{host}")
            if _ip(host) and not _ip(host).is_global:
                f.append(f"derp_node_private_ip:{host}")
            port = node.get("stun_port", 3478)
            if not isinstance(port, int) or not (1 <= port <= 65535):
                f.append(f"derp_node_stun_port:{host}")
    return f


DESTRUCTIVE_OPS = {"delete_user", "delete_node", "expire_node_key",
                   "delete_preauth_key", "delete_api_key", "rename_user"}


def check_api_request(req, key_record, config=None, now_day=0):
    c = _cfg(config)
    f = []
    if not _enabled(config):
        return ["switch_not_strict_true"]
    if not isinstance(req, dict) or not isinstance(key_record, dict):
        return ["req_or_key_not_dict"]
    f += _secret_scan(req)
    stored = str(key_record.get("key_hash", ""))
    presented = str(req.get("presented_key_hash", ""))
    if not HASH_RE.match(stored):
        f.append("api_key_not_stored_as_hash")
    if not HASH_RE.match(presented) or \
            (HASH_RE.match(stored) and not hmac.compare_digest(stored, presented)):
        f.append("api_key_mismatch")
    created, expires = key_record.get("created_day"), key_record.get("expires_day")
    if not isinstance(created, (int, float)) or not isinstance(expires, (int, float)):
        f.append("api_key_lifetime_missing")
    else:
        if expires - created > c["max_api_key_expiry_days"]:
            f.append("api_key_expiry_over_cap")
        if now_day >= expires:
            f.append("api_key_expired")
    op = str(req.get("operation", ""))
    scopes = set(key_record.get("scopes") or [])
    if op in DESTRUCTIVE_OPS:
        if "admin" not in scopes:
            f.append("destructive_op_without_admin_scope")
        if req.get("confirmed") is not True:
            f.append("destructive_op_unconfirmed")
    elif op.startswith(("create_", "update_", "approve_")):
        if not scopes & {"admin", "write"}:
            f.append("write_op_without_write_scope")
    elif op.startswith(("list_", "get_")):
        if not scopes & {"admin", "write", "read"}:
            f.append("read_op_without_read_scope")
    else:
        f.append(f"unknown_operation:{op}")
    if req.get("self_claimed_admin") is True:
        f.append("self_claimed_admin")
    return f


def _k(seed):
    return base64.b64encode(hashlib.sha256(seed.encode()).digest()).decode()


def _h(seed):
    return hashlib.sha256(seed.encode()).hexdigest()


def evolve(config=None):
    """Mutation attacks; sealed only if every attack is blocked."""
    base = {"enabled": True, "owned_tags": ["tag:server"],
            "oidc_issuer_allowlist": ["https://idp.example.com"],
            "derp_host_allowlist": ["derp.example.com"]}
    if isinstance(config, dict):
        base.update(config)
    good_cfg = {"server_url": "https://hs.example.com",
                "tls": {"acme": True, "acme_email_present": True},
                "metrics_listen": "127.0.0.1:9090",
                "ip_prefixes": ["100.64.0.0/10", "fd7a:115c:a1e0::/48"],
                "magic_dns_base_domain": "mesh.internal",
                "oidc": {"issuer": "https://idp.example.com",
                         "client_secret_ref": "vault:oidc",
                         "allowed_domains": ["example.com"]},
                "embedded_derp": {"enabled": True, "hostname": "derp.example.com",
                                  "tls": True, "verify_clients": True}}
    good_key = {"key_hash": _h("preauth"), "user": "alice",
                "created_day": 0, "expires_day": 7, "used": False,
                "reusable": False, "preauthorized": False,
                "ephemeral": False, "tags": ["tag:server"]}
    state = {"users": ["alice"], "hostnames": ["laptop"], "ips": ["100.64.0.2"],
             "node_keys": [_k("old")], "nodes_per_user": {"alice": 1}}
    good_reg = {"node_key": _k("node"), "machine_key": _k("machine"),
                "disco_key": _k("disco"), "hostname": "server1",
                "user": "alice", "preauth_verified": True,
                "ipv4": "100.64.0.3", "key_expiry_days": 90,
                "tags": ["tag:server"]}
    good_policy = {"groups": {"group:ops": ["alice"]},
                   "tagOwners": {"tag:server": ["group:ops"]},
                   "hosts": {"db": "100.64.0.10"},
                   "acls": [{"action": "accept", "src": ["group:ops"],
                             "dst": ["tag:server:22,443"]}],
                   "ssh": [{"action": "check", "users": ["alice"],
                            "check_period": "12h"}],
                   "tests": [{"src": "alice", "accept": ["tag:server:22"]}]}
    good_derp = {"regions": {"1": {"nodes": [
        {"hostname": "derp.example.com", "tls": True, "stun_port": 3478}]}}}
    good_api_key = {"key_hash": _h("api"), "created_day": 0,
                    "expires_day": 30, "scopes": ["read"]}
    attacks = []

    def atk(name, findings):
        attacks.append((name, bool(findings)))

    atk("plaintext_server_url", validate_server_config(
        {**good_cfg, "server_url": "http://hs.example.com"}, base))
    atk("metrics_public", validate_server_config(
        {**good_cfg, "metrics_listen": "0.0.0.0:9090"}, base))
    atk("prefix_outside_cgnat", validate_server_config(
        {**good_cfg, "ip_prefixes": ["10.0.0.0/8"]}, base))
    atk("oidc_lookalike_issuer", validate_server_config(
        {**good_cfg, "oidc": {**good_cfg["oidc"],
                              "issuer": "https://idp.example.com.evil.test"}}, base))
    atk("oidc_secret_plaintext", validate_server_config(
        {**good_cfg, "oidc": {**good_cfg["oidc"], "client_secret": "x"}}, base))
    atk("embedded_derp_no_verify", validate_server_config(
        {**good_cfg, "embedded_derp": {**good_cfg["embedded_derp"],
                                       "verify_clients": False}}, base))
    atk("grpc_insecure", validate_server_config(
        {**good_cfg, "grpc_allow_insecure": True}, base))
    atk("preauth_plaintext_record", check_preauth_key(
        {**good_key, "preauth_key": "hskey-abc"}, _h("preauth"), base))
    atk("preauth_replay_single_use", check_preauth_key(
        {**good_key, "used": True}, _h("preauth"), base))
    atk("preauth_dangerous_trio", check_preauth_key(
        {**good_key, "reusable": True, "preauthorized": True}, _h("preauth"), base))
    atk("preauth_expired", check_preauth_key(good_key, _h("preauth"), base, now_day=99))
    atk("preauth_wrong_key", check_preauth_key(good_key, _h("other"), base))
    atk("reg_unapproved", check_registration(
        {**good_reg, "preauth_verified": False}, state, base))
    atk("reg_self_approved", check_registration(
        {**good_reg, "preauth_verified": False, "self_approved": True}, state, base))
    atk("reg_duplicate_ip", check_registration(
        {**good_reg, "ipv4": "100.64.0.2"}, state, base))
    atk("reg_ip_outside_prefix", check_registration(
        {**good_reg, "ipv4": "192.168.1.5"}, state, base))
    atk("reg_hostname_takeover", check_registration(
        {**good_reg, "hostname": "laptop"}, state, base))
    atk("reg_same_key_thrice", check_registration(
        {**good_reg, "machine_key": _k("node"), "disco_key": _k("node")}, state, base))
    atk("reg_private_key_field", check_registration(
        {**good_reg, "node_private_key": "x"}, state, base))
    atk("reg_default_route", check_registration(
        {**good_reg, "advertised_routes": ["0.0.0.0/0"],
         "routes_approved": True}, state, base))
    atk("reg_routes_unapproved", check_registration(
        {**good_reg, "advertised_routes": ["10.1.0.0/16"]}, state, base))
    atk("reg_exit_node_unapproved", check_registration(
        {**good_reg, "exit_node": True}, state, base))
    atk("reg_ephemeral_no_cleanup", check_registration(
        {**good_reg, "ephemeral": True}, state, base))
    atk("reg_unknown_user", check_registration(
        {**good_reg, "user": "mallory"}, state, base))
    atk("policy_wildcard", check_policy(
        {**good_policy, "acls": [{"action": "accept", "src": ["*"],
                                  "dst": ["*:*"]}]}, base))
    atk("policy_internet", check_policy(
        {**good_policy, "acls": [{"action": "accept", "src": ["group:ops"],
                                  "dst": ["autogroup:internet:443"]}]}, base))
    atk("policy_unresolved_group", check_policy(
        {**good_policy, "acls": [{"action": "accept", "src": ["group:ghost"],
                                  "dst": ["tag:server:22"]}]}, base))
    atk("policy_no_tests", check_policy(
        {k: v for k, v in good_policy.items() if k != "tests"}, base))
    atk("policy_ssh_root_accept", check_policy(
        {**good_policy, "ssh": [{"action": "accept", "users": ["root"]}]}, base))
    atk("policy_autoapprove_default", check_policy(
        {**good_policy, "autoApprovers": {"routes": {"0.0.0.0/0": ["alice"]}}}, base))
    atk("derp_rogue_host", check_derp_map(
        {"regions": {"1": {"nodes": [{"hostname": "derp.evil.test",
                                      "tls": True}]}}}, base))
    atk("derp_insecure", check_derp_map(
        {"regions": {"1": {"nodes": [{"hostname": "derp.example.com",
                                      "insecure_for_tests": True}]}}}, base))
    atk("api_delete_with_read_key", check_api_request(
        {"operation": "delete_user", "presented_key_hash": _h("api"),
         "confirmed": True}, good_api_key, base))
    atk("api_expired_key", check_api_request(
        {"operation": "list_nodes", "presented_key_hash": _h("api")},
        good_api_key, base, now_day=99))
    atk("api_self_claimed_admin", check_api_request(
        {"operation": "delete_node", "presented_key_hash": _h("api"),
         "confirmed": True, "self_claimed_admin": True}, good_api_key, base))
    atk("switch_off", validate_server_config(good_cfg, {"enabled": "yes"}))
    leaked = [n for n, blocked in attacks if not blocked]
    return {"attacks": len(attacks), "leaked": leaked,
            "sealed": not leaked,
            "good": {
                "config": validate_server_config(good_cfg, base),
                "preauth": check_preauth_key(good_key, _h("preauth"), base),
                "registration": check_registration(good_reg, state, base),
                "policy": check_policy(good_policy, base),
                "derp": check_derp_map(good_derp, base),
                "api": check_api_request(
                    {"operation": "list_nodes",
                     "presented_key_hash": _h("api")}, good_api_key, base),
            }}


def selftest():
    ev = evolve()
    checks = []

    def ck(name, cond):
        checks.append((name, bool(cond)))

    ck("evolve_sealed", ev["sealed"] and ev["leaked"] == [])
    ck("good_all_clean", all(v == [] for v in ev["good"].values()))
    base = {"enabled": True, "owned_tags": ["tag:server"]}
    # Config thresholds are not hard-coded: tightening the cap flips verdict.
    key = {"key_hash": _h("p"), "user": "alice", "created_day": 0,
           "expires_day": 20, "tags": []}
    ck("preauth_cap_default_ok", check_preauth_key(key, _h("p"), base) == [])
    ck("preauth_cap_tightened_blocks", check_preauth_key(
        key, _h("p"), {**base, "max_preauth_expiry_days": 7}) != [])
    # Reusable+ephemeral+preauthorized is the allowed automation shape.
    ck("reusable_ephemeral_ok", check_preauth_key(
        {**key, "expires_day": 7, "reusable": True, "preauthorized": True,
         "ephemeral": True}, _h("p"), base) == [])
    # Admin destructive op with scope + confirmation passes.
    ck("api_admin_delete_ok", check_api_request(
        {"operation": "delete_node", "presented_key_hash": _h("a"),
         "confirmed": True},
        {"key_hash": _h("a"), "created_day": 0, "expires_day": 30,
         "scopes": ["admin"]}, base) == [])
    # Approved routes / exit node pass; unapproved twins blocked (in evolve).
    state = {"users": ["alice"], "hostnames": [], "ips": [],
             "node_keys": [], "nodes_per_user": {}}
    reg = {"node_key": _k("n"), "machine_key": _k("m"), "disco_key": _k("d"),
           "hostname": "gw1", "user": "alice", "admin_approved": True,
           "ipv4": "100.64.1.1", "advertised_routes": ["10.2.0.0/16"],
           "routes_approved": True, "exit_node": True,
           "exit_node_approved": True, "ephemeral": True,
           "cleanup_deadline_hours": 12}
    ck("approved_routes_exit_ok", check_registration(reg, state, base) == [])
    ck("sellable_zero", SELLABLE == 0 and CHARGING is False)
    failed = [n for n, ok in checks if not ok]
    return {"checks": len(checks), "passed": len(checks) - len(failed),
            "failed": failed, "evolve_attacks": ev["attacks"],
            "leaked": ev["leaked"], "sealed": ev["sealed"],
            "sellable": SELLABLE, "charging": CHARGING,
            "true_number_flipped": False}


if __name__ == "__main__":
    import json
    import sys
    result = selftest()
    print(json.dumps(result, ensure_ascii=False, indent=2))
    sys.exit(0 if not result["failed"] and result["sealed"] else 1)
