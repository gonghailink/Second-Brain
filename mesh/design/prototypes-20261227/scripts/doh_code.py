#!/usr/bin/env python3
"""Encrypted DNS (DoH/DoT/DoQ) hardening. Local preparation only.

sellable=0, charging=false. Not plugged into production, no live resolution:
callers pass endpoint/request/response shapes in; this module only validates.
Distinct from dns_code.py (answer validation): this guards the encrypted
transport itself -- no plaintext downgrade, no fallback, no ECS/QNAME leaks.
"""
import base64
import ipaddress
import re

SELLABLE = 0
CHARGING = False

PROTOCOLS = {"doh": 443, "dot": 853, "doq": 853}
BLOCKED_SUFFIXES = (".local", ".internal", ".home", ".corp", ".lan",
                    ".intranet", ".localhost", ".onion", ".invalid", ".test")
LABEL_RE = re.compile(r"^[a-z0-9]([a-z0-9-]*[a-z0-9])?$")
PIN_RE = re.compile(r"^sha256/[A-Za-z0-9+/]{43}=$")
B64URL_RE = re.compile(r"^[A-Za-z0-9_-]+$")


def _cfg(config):
    return config if isinstance(config, dict) else {}


def _enabled(config):
    return _cfg(config).get("enabled") is True


def _host_ok(host):
    if not isinstance(host, str) or not host or len(host) > 253:
        return False
    try:
        host.encode("ascii")
    except UnicodeEncodeError:
        return False
    host = host.lower().rstrip(".")
    if host in ("localhost",) or any(host.endswith(s) for s in BLOCKED_SUFFIXES):
        return False
    try:
        ipaddress.ip_address(host)
        return False  # IP-literal endpoint: no SNI/cert identity, metadata risk
    except ValueError:
        pass
    parts = host.split(".")
    if len(parts) < 2 or all(p.isdigit() for p in parts):
        return False
    return all(1 <= len(p) <= 63 and LABEL_RE.match(p) for p in parts)


def validate_endpoint(ep, config=None):
    """Endpoint dict: protocol, host, port, path(doh), tls{...}, bootstrap_ips."""
    cfg = _cfg(config)
    if not _enabled(cfg):
        return False, "switch_off_fail_closed"
    if not isinstance(ep, dict):
        return False, "bad_endpoint"
    proto = ep.get("protocol")
    if proto not in PROTOCOLS:
        return False, "plaintext_or_unknown_protocol_rejected"  # do53 never
    host = ep.get("host")
    if not _host_ok(host):
        return False, "bad_endpoint_host"
    host = host.lower().rstrip(".")
    allowed = cfg.get("allowed_hosts")
    if not allowed:
        return False, "no_allowlist_fail_closed"
    if host not in [str(h).lower() for h in allowed]:
        return False, "host_not_allowlisted"
    if ep.get("port", PROTOCOLS[proto]) != PROTOCOLS[proto]:
        return False, "nonstandard_port_rejected"
    if proto == "doh":
        path = ep.get("path", "/dns-query")
        if not isinstance(path, str) or not path.startswith("/") or ".." in path \
                or "?" in path or "#" in path or "\\" in path or "//" in path:
            return False, "bad_doh_path"
        allowed_paths = cfg.get("allowed_paths", ["/dns-query"])
        if path not in allowed_paths:
            return False, "path_not_allowlisted"
    tls = ep.get("tls") if isinstance(ep.get("tls"), dict) else {}
    if tls.get("verify") is not True:
        return False, "tls_verify_required"
    if tls.get("sni") != host:
        return False, "sni_mismatch"
    if tls.get("min_version") not in ("TLS1.2", "TLS1.3"):
        return False, "tls_version_too_low"
    pins = cfg.get("spki_pins")
    if pins:
        if tls.get("spki_pin") not in pins or not PIN_RE.match(str(tls.get("spki_pin", ""))):
            return False, "spki_pin_mismatch"
    alpn = tls.get("alpn")
    want = {"doh": ("h2", "h3"), "dot": ("dot",), "doq": ("doq",)}[proto]
    if alpn not in want:
        return False, "alpn_mismatch"
    # Bootstrap IPs (to resolve the resolver) must be pinned config, global only.
    boot = ep.get("bootstrap_ips") or []
    pinned = cfg.get("bootstrap_ips")
    if boot and pinned is not None and sorted(map(str, boot)) != sorted(map(str, pinned)):
        return False, "bootstrap_not_pinned"
    for ip in boot:
        try:
            addr = ipaddress.ip_address(str(ip))
        except ValueError:
            return False, "bad_bootstrap_ip"
        if not addr.is_global:
            return False, "bootstrap_not_global"
    return True, "ok"


def validate_request(req, config=None):
    """DoH request shape + privacy: no ECS leak, QNAME minimization, padding."""
    cfg = _cfg(config)
    if not _enabled(cfg):
        return False, "switch_off_fail_closed"
    if not isinstance(req, dict):
        return False, "bad_request"
    if req.get("fallback_plaintext") is True or req.get("opportunistic") is True:
        return False, "downgrade_fallback_rejected_strict_only"
    method = req.get("method", "POST")
    if method not in ("GET", "POST"):
        return False, "bad_method"
    if req.get("content_type") != "application/dns-message":
        return False, "bad_content_type"
    if req.get("accept") not in (None, "application/dns-message"):
        return False, "bad_accept"
    size = req.get("query_bytes")
    cap = cfg.get("max_query_bytes", 4096)
    if not isinstance(size, int) or isinstance(size, bool) or not (12 <= size <= cap):
        return False, "bad_query_size"
    if method == "GET":
        param = req.get("dns_param", "")
        if not isinstance(param, str) or not B64URL_RE.match(param) or "=" in param:
            return False, "dns_param_must_be_base64url_nopad"
        try:
            raw = base64.urlsafe_b64decode(param + "=" * (-len(param) % 4))
        except Exception:
            return False, "dns_param_undecodable"
        if len(raw) != size:
            return False, "dns_param_size_mismatch"
        if cfg.get("prefer_post", True) and req.get("cacheable_get") is True:
            return False, "get_cache_leak_rejected_use_post"
    qname = str(req.get("qname", "")).lower().rstrip(".")
    if not _host_ok(qname):
        return False, "bad_qname"
    # Internal names must never leak to a public encrypted resolver.
    if any(qname.endswith(s) for s in BLOCKED_SUFFIXES) or qname == "localhost":
        return False, "internal_name_leak"
    if req.get("ecs_present") is True and cfg.get("allow_ecs") is not True:
        return False, "ecs_subnet_leak_rejected"
    if req.get("qname_minimization") is not True and cfg.get("require_qmin", True):
        return False, "qname_minimization_required"
    if req.get("edns_padding") is not True and cfg.get("require_padding", True):
        return False, "edns_padding_required"
    if req.get("zero_rtt") is True and cfg.get("allow_zero_rtt") is not True:
        return False, "zero_rtt_replay_rejected"
    if req.get("txid") not in (0, None):
        return False, "doh_txid_must_be_zero"
    if req.get("cookies") or req.get("authorization"):
        return False, "tracking_headers_rejected"
    return True, "ok"


def validate_response(resp, config=None):
    cfg = _cfg(config)
    if not _enabled(cfg):
        return False, "switch_off_fail_closed"
    if not isinstance(resp, dict):
        return False, "bad_response"
    if resp.get("status") != 200:
        return False, "bad_status_no_fallback"
    if resp.get("content_type") != "application/dns-message":
        return False, "bad_content_type"
    if resp.get("question_matches") is not True:
        return False, "question_mismatch_poisoning"
    if resp.get("txid") not in (0, None):
        return False, "txid_must_be_zero"
    size = resp.get("response_bytes")
    cap = cfg.get("max_response_bytes", 65535)
    if not isinstance(size, int) or isinstance(size, bool) or not (12 <= size <= cap):
        return False, "bad_response_size"
    ttl = resp.get("cache_ttl")
    max_ttl = cfg.get("max_cache_ttl", 86400)
    if ttl is not None and (not isinstance(ttl, int) or ttl < 0 or ttl > max_ttl):
        return False, "cache_ttl_out_of_range"
    if resp.get("set_cookie"):
        return False, "tracking_cookie_rejected"
    if resp.get("downgrade_redirect"):
        return False, "downgrade_redirect_rejected"
    return True, "ok"


def _good_cfg():
    return {"enabled": True, "allowed_hosts": ["dns.example.net"],
            "bootstrap_ips": ["9.9.9.9"]}


def _good_ep():
    return {"protocol": "doh", "host": "dns.example.net", "port": 443,
            "path": "/dns-query",
            "tls": {"verify": True, "sni": "dns.example.net",
                    "min_version": "TLS1.3", "alpn": "h2"},
            "bootstrap_ips": ["9.9.9.9"]}


def _good_req():
    return {"method": "POST", "content_type": "application/dns-message",
            "query_bytes": 33, "qname": "www.example.com",
            "qname_minimization": True, "edns_padding": True, "txid": 0}


def evolve(config=None):
    """Mutation attacks; all must be sealed (rejected)."""
    cfg = _good_cfg()
    attacks = []
    def ep(**kw):
        e = _good_ep(); e.update(kw); return e
    def req(**kw):
        r = _good_req(); r.update(kw); return r
    attacks.append(("plaintext_do53", validate_endpoint(ep(protocol="udp53"), cfg)))
    attacks.append(("ip_literal_meta", validate_endpoint(ep(host="169.254.169.254"), cfg)))
    attacks.append(("suffix_host", validate_endpoint(ep(host="dns.example.net.evil.com"), cfg)))
    attacks.append(("no_verify", validate_endpoint(ep(tls={**_good_ep()["tls"], "verify": False}), cfg)))
    attacks.append(("sni_mismatch", validate_endpoint(ep(tls={**_good_ep()["tls"], "sni": "evil.com"}), cfg)))
    attacks.append(("tls10", validate_endpoint(ep(tls={**_good_ep()["tls"], "min_version": "TLS1.0"}), cfg)))
    attacks.append(("bad_path", validate_endpoint(ep(path="/../admin"), cfg)))
    attacks.append(("bootstrap_private", validate_endpoint(ep(bootstrap_ips=["192.168.1.1"]), cfg)))
    attacks.append(("fallback", validate_request(req(fallback_plaintext=True), cfg)))
    attacks.append(("ecs_leak", validate_request(req(ecs_present=True), cfg)))
    attacks.append(("no_qmin", validate_request(req(qname_minimization=False), cfg)))
    attacks.append(("no_padding", validate_request(req(edns_padding=False), cfg)))
    attacks.append(("zero_rtt", validate_request(req(zero_rtt=True), cfg)))
    attacks.append(("internal_leak", validate_request(req(qname="db.corp"), cfg)))
    attacks.append(("tracking", validate_request(req(cookies="id=1"), cfg)))
    attacks.append(("resp_poison", validate_response(
        {"status": 200, "content_type": "application/dns-message",
         "question_matches": False, "response_bytes": 100}, cfg)))
    attacks.append(("resp_downgrade", validate_response(
        {"status": 200, "content_type": "application/dns-message",
         "question_matches": True, "response_bytes": 100,
         "downgrade_redirect": "http://dns.example.net"}, cfg)))
    leaked = [n for n, (ok, _) in attacks if ok]
    return {"sealed": not leaked, "leaked": len(leaked), "attacks": len(attacks),
            "leaked_names": leaked}


def selftest():
    cfg = _good_cfg()
    checks = []
    def chk(name, cond):
        checks.append((name, bool(cond)))
    chk("good_endpoint", validate_endpoint(_good_ep(), cfg)[0])
    chk("good_request", validate_request(_good_req(), cfg)[0])
    chk("good_response", validate_response(
        {"status": 200, "content_type": "application/dns-message",
         "question_matches": True, "response_bytes": 100, "cache_ttl": 300}, cfg)[0])
    chk("switch_off", not validate_endpoint(_good_ep(), {})[0])
    chk("dot_ok", validate_endpoint(
        {"protocol": "dot", "host": "dns.example.net", "port": 853,
         "tls": {"verify": True, "sni": "dns.example.net",
                 "min_version": "TLS1.2", "alpn": "dot"}}, cfg)[0])
    # config-driven cap: shrink max_query_bytes, good request now rejected
    chk("config_cap", not validate_request(_good_req(), {**cfg, "max_query_bytes": 16})[0])
    # GET with correct base64url nopad param
    raw = b"\x00" * 33
    param = base64.urlsafe_b64encode(raw).decode().rstrip("=")
    chk("get_ok", validate_request(
        {**_good_req(), "method": "GET", "dns_param": param}, cfg)[0])
    chk("get_padded_rejected", not validate_request(
        {**_good_req(), "method": "GET", "dns_param": param + "="}, cfg)[0])
    ev = evolve()
    chk("evolve_sealed", ev["sealed"] and ev["leaked"] == 0)
    chk("sellable0", SELLABLE == 0 and CHARGING is False)
    failed = [n for n, ok in checks if not ok]
    print(f"doh_code selftest {len(checks)-len(failed)}/{len(checks)} "
          f"evolve {ev['attacks']} attacks leaked={ev['leaked']}")
    if failed:
        print("FAILED:", failed)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(selftest())
