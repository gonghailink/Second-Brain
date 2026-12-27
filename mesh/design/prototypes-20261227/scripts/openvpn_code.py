#!/usr/bin/env python3
"""OpenVPN hardening gate: cipher/TLS/remote/route/push/session checks.

Local preparation only: sellable=0, charging=false, not deployed, no live
tunnel and no key material accepted/stored/echoed. Callers pass parsed
config/session dictionaries; this module only validates them fail-closed.
"""
import ipaddress
import re

SELLABLE = 0
CHARGING = False

STRONG_CIPHERS = {"AES-256-GCM", "AES-128-GCM", "CHACHA20-POLY1305"}
WEAK_CIPHERS = {"BF-CBC", "DES-CBC", "DES-EDE3-CBC", "AES-128-CBC",
                "AES-192-CBC", "AES-256-CBC", "CAMELLIA-128-CBC",
                "CAMELLIA-256-CBC", "SEED-CBC", "RC2-CBC", "none", "NONE"}
STRONG_AUTH = {"SHA256", "SHA384", "SHA512", "SHA3-256", "SHA3-384",
               "SHA3-512", "BLAKE2b512", "BLAKE2s256"}
WEAK_AUTH = {"MD5", "SHA1", "SHA224", "none", "NONE"}
STRONG_GROUPS = {"X25519", "secp256r1", "secp384r1", "secp521r1",
                 "ffdhe2048", "ffdhe3072", "ffdhe4096", "ffdhe6144",
                 "ffdhe8192"}
WEAK_GROUPS = {"ffdhe1024", "ffdhe1536", "secp192r1", "secp224r1",
               "modp1024", "modp1536"}
SECRET_FIELDS = {"static_key", "tls_auth_key", "tls_crypt_key", "private_key",
                 "password", "secret", "key_material", "auth_pass",
                 "pkcs12_password"}
# Server PUSH options that may never be accepted silently.
DANGEROUS_PUSH = {"route", "route-ipv6", "redirect-gateway", "dhcp-option",
                  "up", "down", "script-security", "plugin", "auth-user-pass",
                  "compress", "comp-lzo", "cipher", "auth", "data-ciphers"}
HOST_RE = re.compile(r"^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$")
METADATA_IPS = {"169.254.169.254", "fd00:ec2::254"}
METADATA_NETS = [ipaddress.ip_network("169.254.0.0/16"),
                 ipaddress.ip_network("fd00:ec2::/64")]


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


def _num(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool)


def _secret_scan(obj):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if str(k).lower() in SECRET_FIELDS:
                return True
            if _secret_scan(v):
                return True
    elif isinstance(obj, (list, tuple)):
        return any(_secret_scan(x) for x in obj)
    return False


def _is_private_or_bad_ip(text):
    try:
        ip = ipaddress.ip_address(str(text))
    except ValueError:
        return None
    if str(ip) in METADATA_IPS:
        return True
    return (ip.is_private or ip.is_loopback or ip.is_link_local
            or ip.is_multicast or ip.is_unspecified or ip.is_reserved)


def _net_bad(text, allow_default):
    try:
        net = ipaddress.ip_network(str(text), strict=False)
    except ValueError:
        return "bad_network"
    if net.prefixlen == 0 and not allow_default:
        return "default_route_silent"
    for m in METADATA_NETS:
        if net.version == m.version and net.overlaps(m):
            return "metadata_route"
    return None


def check(req, config=None):
    """Validate a parsed OpenVPN client/server config + session claim."""
    config = _cfg(config)
    if not _enabled(config):
        return _bad("switch_off_fail_closed")
    if not isinstance(req, dict):
        return _bad("bad_request")
    if _secret_scan(req):
        return _bad("secret_material_rejected")

    # --- mode / static key ---
    if req.get("static_key_mode") or req.get("secret_mode"):
        return _bad("static_key_mode_no_pfs")
    mode = str(req.get("mode", "client")).lower()
    if mode not in ("client", "server"):
        return _bad("bad_mode")

    # --- data channel ciphers: AEAD only, no fallback downgrade ---
    ciphers = req.get("data_ciphers")
    if not isinstance(ciphers, (list, tuple)) or not ciphers:
        return _bad("data_ciphers_missing")
    for c in ciphers:
        if c in WEAK_CIPHERS or c not in STRONG_CIPHERS:
            return _bad("weak_or_unknown_cipher:%s" % c)
    if req.get("data_ciphers_fallback"):
        return _bad("cipher_fallback_downgrade")
    if req.get("ncp_disable") or req.get("ncp_disabled"):
        return _bad("ncp_disabled_legacy_negotiation")
    legacy = req.get("cipher")
    if legacy is not None and legacy not in STRONG_CIPHERS:
        return _bad("legacy_weak_cipher")

    # --- auth digest (control/data HMAC) ---
    auth = req.get("auth", "SHA256")
    if auth in WEAK_AUTH or auth not in STRONG_AUTH:
        return _bad("weak_auth_digest")

    # --- compression: VORACLE ---
    comp = str(req.get("compress", "no")).lower()
    if comp not in ("no", "none", "off", ""):
        return _bad("compression_voracle")
    if req.get("comp_lzo"):
        return _bad("comp_lzo_voracle")
    if str(req.get("allow_compression", "no")).lower() not in ("no", "off"):
        return _bad("allow_compression_must_be_no")

    # --- TLS control channel ---
    tls_min = str(req.get("tls_version_min", "1.2"))
    if tls_min not in ("1.2", "1.3"):
        return _bad("tls_version_too_old")
    if req.get("tls_version_max") and str(req["tls_version_max"]) not in ("1.2", "1.3"):
        return _bad("tls_version_max_weak")
    groups = req.get("tls_groups") or req.get("ecdh_curve")
    if isinstance(groups, str):
        groups = [groups]
    if groups:
        for g in groups:
            if g in WEAK_GROUPS or g not in STRONG_GROUPS:
                return _bad("weak_tls_group:%s" % g)
    # tls-crypt (v2 preferred) or tls-auth required: DoS / port-scan shield.
    shield = str(req.get("tls_shield", "")).lower()
    if shield not in ("tls-crypt-v2", "tls-crypt", "tls-auth"):
        return _bad("tls_shield_required")
    if shield == "tls-auth":
        kd = req.get("key_direction")
        expect = 1 if mode == "client" else 0
        if kd != expect:
            return _bad("key_direction_mismatch")
    # Certificate identity pinning.
    if req.get("remote_cert_tls") != "server" and mode == "client":
        return _bad("remote_cert_tls_server_required")
    if mode == "client" and not req.get("verify_x509_name"):
        return _bad("verify_x509_name_required")
    cert = req.get("peer_cert") or {}
    if cert:
        if cert.get("verified") is not True:
            return _bad("cert_unverified")
        if cert.get("expired") or cert.get("revoked"):
            return _bad("cert_expired_or_revoked")
        if cert.get("self_signed") and not config.get("allow_pinned_self_signed"):
            return _bad("cert_self_signed")
        if mode == "client" and cert.get("eku") not in (None, "serverAuth"):
            return _bad("cert_eku_not_server")
        if mode == "server" and cert.get("eku") not in (None, "clientAuth"):
            return _bad("cert_eku_not_client")
    if req.get("crl_verify") is False and mode == "server":
        return _bad("crl_verify_required")

    # --- remote endpoint pinning (client) ---
    if mode == "client":
        remote = req.get("remote")
        allow_hosts = config.get("allow_hosts")
        if not isinstance(allow_hosts, (list, tuple)) or not allow_hosts:
            return _bad("allow_hosts_not_configured_fail_closed")
        if not isinstance(remote, dict):
            return _bad("remote_missing")
        host = str(remote.get("host", "")).lower()
        if host not in [str(h).lower() for h in allow_hosts]:
            return _bad("remote_host_not_allowlisted")
        if not HOST_RE.match(host) and _is_private_or_bad_ip(host) is None:
            return _bad("remote_host_shape")
        bad_ip = _is_private_or_bad_ip(host)
        if bad_ip and not config.get("allow_private_remote"):
            return _bad("remote_private_or_metadata")
        ports = config.get("allow_ports", [1194])
        if remote.get("port", 1194) not in ports:
            return _bad("remote_port_not_allowlisted")
        protos = config.get("allow_protos", ["udp"])
        if str(remote.get("proto", "udp")).lower() not in protos:
            return _bad("remote_proto_not_allowlisted")
        if req.get("remote_random") and not config.get("allow_remote_random"):
            return _bad("remote_random_unpinned")
        if req.get("resolv_retry_infinite"):
            return _bad("resolv_retry_infinite_hang")

    # --- authentication: cert required, password-only rejected ---
    auth_method = str(req.get("auth_method", "cert")).lower()
    if auth_method in ("password", "auth-user-pass", "username-password"):
        return _bad("password_only_auth")
    if req.get("username_as_common_name"):
        return _bad("username_as_common_name_spoof")
    if req.get("duplicate_cn") and not config.get("allow_duplicate_cn"):
        return _bad("duplicate_cn")
    if req.get("client_to_client") and not config.get("allow_client_to_client"):
        return _bad("client_to_client_isolation")

    # --- scripts / plugins: default dead ---
    ss = req.get("script_security", 0)
    if not _num(ss) or ss > int(config.get("max_script_security", 1)):
        return _bad("script_security_too_high")
    for k in ("up_script", "down_script", "plugin", "auth_user_pass_verify"):
        if req.get(k) and not config.get("allow_scripts"):
            return _bad("script_or_plugin_rejected:%s" % k)

    # --- routes / DNS leak / kill switch ---
    allow_default = config.get("allow_default_route") is True
    for r in req.get("routes") or []:
        bad = _net_bad(r, allow_default)
        if bad:
            return _bad(bad)
    if req.get("redirect_gateway"):
        if not allow_default:
            return _bad("redirect_gateway_silent_default")
        if req.get("block_outside_dns") is not True:
            return _bad("dns_leak_block_outside_dns_required")
        if req.get("ipv6_leak_protection") is not True and \
                config.get("require_ipv6_leak_protection", True):
            return _bad("ipv6_leak_unprotected")
        if req.get("kill_switch") is not True and \
                config.get("require_kill_switch", True):
            return _bad("kill_switch_required")
    dns_allow = config.get("allow_dns")
    for d in req.get("dns_servers") or []:
        if _is_private_or_bad_ip(d) and str(d) not in (dns_allow or []):
            # Private DNS is normal inside tunnel only if allowlisted.
            if not dns_allow:
                return _bad("dns_not_allowlisted_fail_closed")
            return _bad("dns_not_allowlisted")
        if dns_allow and str(d) not in [str(x) for x in dns_allow]:
            return _bad("dns_not_allowlisted")

    # --- server PUSH options: dangerous ones never silent ---
    for opt in req.get("pushed_options") or []:
        name = str(opt).split()[0].lower() if str(opt).split() else ""
        if name in DANGEROUS_PUSH and not config.get("allow_dangerous_push"):
            return _bad("dangerous_push_option:%s" % name)
        if name in ("up", "down", "plugin", "script-security"):
            return _bad("push_script_never")

    # --- session / renegotiation / replay ---
    reneg = req.get("reneg_sec", 3600)
    max_reneg = int(config.get("max_reneg_sec", 3600))
    if not _num(reneg) or reneg <= 0 or reneg > max_reneg:
        return _bad("reneg_sec_out_of_bounds")
    if req.get("replay_window") is not None:
        rw = req["replay_window"]
        if not _num(rw) or rw < int(config.get("min_replay_window", 64)):
            return _bad("replay_window_too_small")
    if req.get("mute_replay_warnings") and config.get("forbid_mute_replay", True):
        return _bad("mute_replay_warnings_hides_attack")
    mtu = req.get("tun_mtu", 1500)
    if not _num(mtu) or mtu < 576 or mtu > int(config.get("max_tun_mtu", 9000)):
        return _bad("tun_mtu_out_of_bounds")
    if req.get("fragment"):
        return _bad("fragment_deprecated_dos")
    if mode == "server":
        mc = req.get("max_clients")
        cap = int(config.get("max_clients_cap", 1024))
        if mc is not None and (not _num(mc) or mc <= 0 or mc > cap):
            return _bad("max_clients_out_of_bounds")
        if str(req.get("topology", "subnet")) != "subnet":
            return _bad("topology_must_be_subnet")
        pool = req.get("ifconfig_pool")
        if pool:
            bad = _net_bad(pool, False)
            if bad:
                return _bad("ifconfig_pool_" + bad)
    return _good(mode=mode, ciphers=list(ciphers), shield=shield)


def _base_client():
    return {
        "mode": "client",
        "data_ciphers": ["AES-256-GCM", "CHACHA20-POLY1305"],
        "auth": "SHA256",
        "compress": "no", "allow_compression": "no",
        "tls_version_min": "1.2", "tls_groups": ["X25519", "secp384r1"],
        "tls_shield": "tls-crypt-v2",
        "remote_cert_tls": "server", "verify_x509_name": "vpn.example.com",
        "peer_cert": {"verified": True, "eku": "serverAuth"},
        "remote": {"host": "vpn.example.com", "port": 1194, "proto": "udp"},
        "auth_method": "cert", "script_security": 1,
        "routes": ["10.8.0.0/24"], "dns_servers": ["10.8.0.1"],
        "reneg_sec": 3600, "replay_window": 256, "tun_mtu": 1500,
    }


def _base_config():
    return {"enabled": True, "allow_hosts": ["vpn.example.com"],
            "allow_ports": [1194], "allow_protos": ["udp", "tcp"],
            "allow_dns": ["10.8.0.1"]}


def evolve():
    """Mutation attacks; every one must be blocked (sealed, leaked=0)."""
    import copy
    attacks = []

    def atk(name, mutate, cfg_mutate=None):
        req = copy.deepcopy(_base_client())
        cfg = copy.deepcopy(_base_config())
        mutate(req)
        if cfg_mutate:
            cfg_mutate(cfg)
        attacks.append((name, check(req, cfg)["ok"]))

    atk("switch_off", lambda r: None, lambda c: c.update(enabled=False))
    atk("static_key", lambda r: r.update(static_key_mode=True))
    atk("cbc_cipher", lambda r: r.update(data_ciphers=["AES-256-CBC"]))
    atk("bf_cipher", lambda r: r.update(data_ciphers=["BF-CBC"]))
    atk("none_cipher", lambda r: r.update(data_ciphers=["none"]))
    atk("fallback", lambda r: r.update(data_ciphers_fallback="AES-128-CBC"))
    atk("ncp_disable", lambda r: r.update(ncp_disable=True))
    atk("sha1_auth", lambda r: r.update(auth="SHA1"))
    atk("compress", lambda r: r.update(compress="lz4"))
    atk("comp_lzo", lambda r: r.update(comp_lzo=True))
    atk("tls10", lambda r: r.update(tls_version_min="1.0"))
    atk("weak_group", lambda r: r.update(tls_groups=["ffdhe1024"]))
    atk("no_shield", lambda r: r.update(tls_shield=""))
    atk("tls_auth_wrong_dir",
        lambda r: r.update(tls_shield="tls-auth", key_direction=0))
    atk("no_remote_cert_tls", lambda r: r.update(remote_cert_tls=None))
    atk("no_verify_name", lambda r: r.update(verify_x509_name=None))
    atk("cert_revoked", lambda r: r["peer_cert"].update(revoked=True))
    atk("cert_wrong_eku", lambda r: r["peer_cert"].update(eku="clientAuth"))
    atk("rogue_remote",
        lambda r: r["remote"].update(host="evil.example.com"))
    atk("metadata_remote",
        lambda r: r["remote"].update(host="169.254.169.254"),
        lambda c: c.update(allow_hosts=["169.254.169.254"]))
    atk("password_only", lambda r: r.update(auth_method="password"))
    atk("duplicate_cn", lambda r: r.update(duplicate_cn=True))
    atk("client_to_client", lambda r: r.update(client_to_client=True))
    atk("script_security3", lambda r: r.update(script_security=3))
    atk("up_script", lambda r: r.update(up_script="/tmp/x.sh"))
    atk("default_route", lambda r: r.update(routes=["0.0.0.0/0"]))
    atk("metadata_route", lambda r: r.update(routes=["169.254.0.0/16"]))
    atk("redirect_no_dns_block", lambda r: r.update(redirect_gateway=True),
        lambda c: c.update(allow_default_route=True))
    atk("dns_hijack", lambda r: r.update(dns_servers=["8.8.8.8"]))
    atk("push_route", lambda r: r.update(pushed_options=["route 0.0.0.0 0.0.0.0"]))
    atk("push_up", lambda r: r.update(pushed_options=["up /tmp/x.sh"]),
        lambda c: c.update(allow_dangerous_push=True))
    atk("reneg_never", lambda r: r.update(reneg_sec=0))
    atk("reneg_huge", lambda r: r.update(reneg_sec=86400))
    atk("replay_small", lambda r: r.update(replay_window=8))
    atk("mute_replay", lambda r: r.update(mute_replay_warnings=True))
    atk("fragment", lambda r: r.update(fragment=1200))
    atk("secret_field", lambda r: r.update(private_key="x"))
    atk("username_cn", lambda r: r.update(username_as_common_name=True))
    leaked = [n for n, ok in attacks if ok]
    return {"sealed": not leaked, "leaked": len(leaked),
            "attacks": len(attacks), "leaked_names": leaked}


def selftest():
    import copy
    cfg = _base_config()
    base = _base_client()
    cases = []
    cases.append(("legal_client", check(base, cfg)["ok"]))
    srv = {"mode": "server", "data_ciphers": ["AES-256-GCM"],
           "auth": "SHA256", "tls_version_min": "1.3",
           "tls_shield": "tls-crypt-v2", "auth_method": "cert",
           "script_security": 1, "topology": "subnet",
           "ifconfig_pool": "10.8.0.0/24", "max_clients": 100,
           "crl_verify": True, "reneg_sec": 3600}
    cases.append(("legal_server", check(srv, cfg)["ok"]))
    # Config thresholds are not hard-coded: raising reneg cap admits it.
    r = copy.deepcopy(base); r["reneg_sec"] = 7200
    c2 = copy.deepcopy(cfg); c2["max_reneg_sec"] = 7200
    cases.append(("config_reneg_cap", check(r, c2)["ok"]
                  and not check(r, cfg)["ok"]))
    # Redirect-gateway legal only with full leak protection + config opt-in.
    r = copy.deepcopy(base)
    r.update(redirect_gateway=True, block_outside_dns=True,
             ipv6_leak_protection=True, kill_switch=True)
    c3 = copy.deepcopy(cfg); c3["allow_default_route"] = True
    cases.append(("redirect_protected", check(r, c3)["ok"]
                  and not check(r, cfg)["ok"]))
    # tls-auth with correct direction legal.
    r = copy.deepcopy(base); r.update(tls_shield="tls-auth", key_direction=1)
    cases.append(("tls_auth_dir_ok", check(r, cfg)["ok"]))
    for name, mut in [
            ("cbc_rejected", lambda r: r.update(data_ciphers=["AES-256-CBC"])),
            ("compress_rejected", lambda r: r.update(compress="lz4")),
            ("no_shield_rejected", lambda r: r.update(tls_shield="")),
            ("rogue_remote_rejected",
             lambda r: r["remote"].update(host="evil.example.com")),
            ("push_route_rejected",
             lambda r: r.update(pushed_options=["route 0.0.0.0 0.0.0.0"])),
            ("password_only_rejected",
             lambda r: r.update(auth_method="password")),
            ("script_rejected", lambda r: r.update(script_security=3)),
            ("default_route_rejected", lambda r: r.update(routes=["0.0.0.0/0"]))]:
        r = copy.deepcopy(base); mut(r)
        cases.append((name, not check(r, cfg)["ok"]))
    ev = evolve()
    cases.append(("evolve_sealed", ev["sealed"] and ev["leaked"] == 0))
    passed = sum(1 for _, ok in cases if ok)
    for name, ok in cases:
        print("%s %s" % ("PASS" if ok else "FAIL", name))
    print("evolve attacks=%d leaked=%d" % (ev["attacks"], ev["leaked"]))
    print("%d/%d" % (passed, len(cases)))
    return 0 if passed == len(cases) else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
