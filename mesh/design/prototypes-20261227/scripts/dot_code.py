#!/usr/bin/env python3
"""DNS-over-TLS (DoT) hardening (local preparation, fail-closed).

Seals RFC 7858 (DoT) + RFC 8310 strict-privacy profile + RFC 8467
padding: pinned resolver allowlist (authentication domain name + SPKI
pin), port 853 only, TLS >= 1.2 with strong suites, SNI = auth name,
ALPN "dot", certificate SAN/pin/expiry binding, NO opportunistic
plaintext fallback (downgrade = hard fail, never port 53), no 0-RTT
(replay), session tickets capped and same-resolver only, TCP length
framing, pipelining with unique in-flight IDs, message-size/in-flight
caps, ECS (client-subnet) leak refused, padding block-size policy,
bootstrap only via pinned IP + auth name (no unauthenticated bootstrap
DNS). No real network. sellable=0, charging=false.
"""
import base64, binascii, hashlib, hmac, ipaddress, re

DEFAULTS = {"enabled": False,
            "resolvers": (),            # pinned dicts, see validate_resolver
            "allowed_ports": (853,),    # DoT port only; 53 dead in config
            "min_tls": "1.2",           # "1.2" | "1.3"
            "ciphers": ("TLS_AES_256_GCM_SHA384", "TLS_AES_128_GCM_SHA256",
                        "TLS_CHACHA20_POLY1305_SHA256",
                        "ECDHE-ECDSA-AES256-GCM-SHA384",
                        "ECDHE-RSA-AES256-GCM-SHA384",
                        "ECDHE-ECDSA-AES128-GCM-SHA256",
                        "ECDHE-RSA-AES128-GCM-SHA256"),
            "require_alpn_dot": True,
            "require_sni": True,
            "allow_0rtt": False,       # replay: never configurable on
            "max_ticket_lifetime_s": 86400,
            "max_message_bytes": 65535,
            "max_inflight": 128,
            "query_timeout_s": 10,
            "idle_timeout_s": 120,
            "padding_block_query": 128,     # RFC 8467 recommended
            "padding_block_response": 468,
            "require_padding": True,
            "allow_ecs": False,             # client-subnet leak
            "allow_qname_minimisation_off": False}
_LABEL = re.compile(r"^(?!-)[a-z0-9-]{1,63}(?<!-)$")
_TLS_ORDER = {"1.0": 0, "1.1": 1, "1.2": 2, "1.3": 3}
_WEAK = ("RC4", "DES", "3DES", "EXPORT", "NULL", "MD5", "aNULL", "eNULL",
         "ADH", "AECDH", "PSK-", "SRP", "DSS", "SEED", "IDEA", "CAMELLIA128-SHA")


def _cfg(cfg):
    c = dict(DEFAULTS); c.update(cfg or {})
    if c["enabled"] is not True:
        raise ValueError("switch_off_fail_closed")
    if not c["resolvers"]:
        raise ValueError("bad_config_no_pinned_resolver")
    if not c["allowed_ports"] or 53 in c["allowed_ports"] or \
            any(not isinstance(p, int) or isinstance(p, bool)
                or p < 1 or p > 65535 for p in c["allowed_ports"]):
        raise ValueError("bad_config_port")     # plaintext 53 dead
    if c["min_tls"] not in ("1.2", "1.3"):
        raise ValueError("bad_config_min_tls")
    if not c["ciphers"] or any(any(w in s.upper() for w in _WEAK)
                               for s in c["ciphers"]):
        raise ValueError("bad_config_cipher")
    if c["allow_0rtt"]:
        raise ValueError("bad_config_0rtt")     # replay never on
    for k in ("max_ticket_lifetime_s", "max_message_bytes", "max_inflight",
              "query_timeout_s", "idle_timeout_s", "padding_block_query",
              "padding_block_response"):
        if not isinstance(c[k], int) or isinstance(c[k], bool) or c[k] <= 0:
            raise ValueError("bad_config")
    if c["max_message_bytes"] > 65535:
        raise ValueError("bad_config_message_cap")
    return c


def _fail(reason):
    return {"ok": False, "reason": reason}


def valid_auth_name(name):
    """Authentication domain name: real FQDN, never IP/localhost/internal."""
    if not isinstance(name, str) or not name or len(name) > 253:
        return False
    h = name.lower()
    if h != name or h.endswith(".") or ".." in h or "_" in h or \
            " " in h or "*" in h or ":" in h:
        return False
    try:
        ipaddress.ip_address(h)
        return False                            # IP literal is not auth name
    except ValueError:
        pass
    labels = h.split(".")
    if len(labels) < 2 or labels[-1].isdigit():
        return False
    if h == "localhost" or h.endswith((".local", ".internal", ".corp",
                                       ".home", ".lan", ".invalid",
                                       ".test", ".example", ".onion")):
        return False
    return all(_LABEL.match(x) for x in labels)


def _pin_bytes(pin):
    """SPKI pin: base64 or hex SHA-256, exactly 32 bytes."""
    if not isinstance(pin, str) or not pin:
        return None
    try:
        raw = bytes.fromhex(pin)
        if len(raw) == 32:
            return raw
    except ValueError:
        pass
    try:
        raw = base64.b64decode(pin, validate=True)
    except (binascii.Error, ValueError):
        return None
    return raw if len(raw) == 32 else None


def validate_resolver(res, cfg=None):
    """Pinned resolver entry: auth name + port + SPKI pin (+ backup pin)."""
    try:
        c = _cfg(cfg)
    except ValueError as e:
        return _fail(str(e))
    if not isinstance(res, dict):
        return _fail("bad_resolver")
    name = res.get("auth_name")
    if not valid_auth_name(name):
        return _fail("bad_auth_name")
    port = res.get("port", 853)
    if port not in c["allowed_ports"]:
        return _fail("port_not_allowed")
    pin = _pin_bytes(res.get("spki_pin"))
    if pin is None:
        return _fail("bad_spki_pin")
    backup = res.get("backup_pin")
    if backup is not None:
        b = _pin_bytes(backup)
        if b is None or hmac.compare_digest(b, pin):
            return _fail("bad_backup_pin")      # backup must differ
    ips = res.get("bootstrap_ips") or ()
    for ip in ips:
        try:
            addr = ipaddress.ip_address(ip)
        except (ValueError, TypeError):
            return _fail("bad_bootstrap_ip")
        if not addr.is_global:
            return _fail("bootstrap_ip_not_global")
    if res.get("bootstrap_via_plaintext_dns"):
        return _fail("plaintext_bootstrap_dead")
    return {"ok": True, "auth_name": name, "port": port}


def _pinned(c, auth_name):
    for res in c["resolvers"]:
        if isinstance(res, dict) and res.get("auth_name") == auth_name:
            return res
    return None


def validate_connection(conn, cfg=None):
    """One DoT connection attempt under strict-privacy profile."""
    try:
        c = _cfg(cfg)
    except ValueError as e:
        return _fail(str(e))
    if not isinstance(conn, dict):
        return _fail("bad_connection")
    # Downgrade / fallback: the whole point of strict privacy.
    if conn.get("transport") != "tls":
        return _fail("plaintext_transport_dead")
    if conn.get("fallback_to_plaintext") or conn.get("opportunistic"):
        return _fail("opportunistic_fallback_dead")
    if conn.get("port", 853) not in c["allowed_ports"]:
        return _fail("port_not_allowed")
    name = conn.get("auth_name")
    if not valid_auth_name(name):
        return _fail("bad_auth_name")
    pinned = _pinned(c, name)
    if pinned is None:
        return _fail("resolver_not_pinned")
    if conn.get("port", 853) != pinned.get("port", 853):
        return _fail("port_mismatch_pinned")
    # TLS floor + suite.
    ver = conn.get("tls_version")
    if ver not in _TLS_ORDER or _TLS_ORDER[ver] < _TLS_ORDER[c["min_tls"]]:
        return _fail("tls_below_floor")
    cipher = conn.get("cipher")
    if cipher not in c["ciphers"]:
        return _fail("cipher_not_allowed")
    if ver == "1.3" and not str(cipher).startswith("TLS_"):
        return _fail("cipher_version_mismatch")
    if ver == "1.2" and str(cipher).startswith("TLS_AES"):
        return _fail("cipher_version_mismatch")
    # SNI = auth name (privacy + routing); IP/absent SNI dead.
    if c["require_sni"] and conn.get("sni") != name:
        return _fail("sni_mismatch")
    # ALPN must negotiate exactly "dot".
    if c["require_alpn_dot"] and conn.get("alpn") != "dot":
        return _fail("alpn_not_dot")
    # Certificate: verified, SAN exact, unexpired, SPKI pin match.
    cert = conn.get("cert")
    if not isinstance(cert, dict) or cert.get("verified") is not True:
        return _fail("cert_not_verified")
    sans = cert.get("sans") or ()
    if name not in sans:
        return _fail("cert_san_mismatch")       # wildcard not accepted here
    if cert.get("expired") or cert.get("not_yet_valid") or \
            cert.get("revoked") or cert.get("self_signed"):
        return _fail("cert_invalid")
    spki = cert.get("spki_sha256")
    spki_raw = _pin_bytes(spki) if isinstance(spki, str) else spki
    if not isinstance(spki_raw, (bytes, bytearray)) or len(spki_raw) != 32:
        return _fail("bad_cert_spki")
    pins = [_pin_bytes(pinned.get("spki_pin"))]
    if pinned.get("backup_pin"):
        pins.append(_pin_bytes(pinned["backup_pin"]))
    if not any(p and hmac.compare_digest(bytes(spki_raw), p) for p in pins):
        return _fail("spki_pin_mismatch")
    # 0-RTT / early data: replay, always dead.
    if conn.get("early_data") or conn.get("zero_rtt"):
        return _fail("zero_rtt_dead")
    # Session resumption: same resolver only, ticket lifetime capped,
    # no cross-resolver / cross-name ticket reuse (tracking + auth bypass).
    ticket = conn.get("session_ticket")
    if ticket is not None:
        if not isinstance(ticket, dict):
            return _fail("bad_session_ticket")
        if ticket.get("issued_by") != name:
            return _fail("ticket_cross_resolver")
        life = ticket.get("lifetime_s")
        if not isinstance(life, int) or isinstance(life, bool) or \
                life <= 0 or life > c["max_ticket_lifetime_s"]:
            return _fail("ticket_lifetime_over_cap")
        if ticket.get("reused"):
            return _fail("ticket_reuse")
    if conn.get("renegotiation"):
        return _fail("renegotiation_dead")
    if conn.get("compression"):
        return _fail("compression_dead")        # CRIME-class
    if conn.get("client_cert_required") and not conn.get("client_cert"):
        return _fail("client_cert_missing")
    return {"ok": True, "auth_name": name, "tls_version": ver}


def validate_message(msg, cfg=None, inflight_ids=()):
    """One DNS message over the DoT stream (TCP length framing)."""
    try:
        c = _cfg(cfg)
    except ValueError as e:
        return _fail(str(e))
    if not isinstance(msg, dict):
        return _fail("bad_message")
    frame_len = msg.get("frame_length")         # 2-byte length prefix value
    payload = msg.get("payload_bytes")
    if not isinstance(frame_len, int) or isinstance(frame_len, bool) or \
            not isinstance(payload, int) or isinstance(payload, bool):
        return _fail("bad_framing")
    if frame_len != payload or payload < 12:
        return _fail("framing_length_mismatch")
    if payload > c["max_message_bytes"]:
        return _fail("message_too_large")
    mid = msg.get("dns_id")
    if not isinstance(mid, int) or isinstance(mid, bool) or \
            mid < 0 or mid > 65535:
        return _fail("bad_dns_id")
    if mid in tuple(inflight_ids or ()):
        return _fail("inflight_id_collision")   # pipelining needs unique IDs
    if len(tuple(inflight_ids or ())) >= c["max_inflight"]:
        return _fail("inflight_over_cap")
    # Privacy leaks inside the query.
    if msg.get("ecs_option") and not c["allow_ecs"]:
        return _fail("ecs_leak_dead")
    if msg.get("qname_minimisation") is False and \
            not c["allow_qname_minimisation_off"]:
        return _fail("qname_minimisation_off")
    # RFC 8467 padding: padded length a multiple of the block size.
    if c["require_padding"]:
        block = c["padding_block_response"] if msg.get("is_response") \
            else c["padding_block_query"]
        padded = msg.get("padded_length")
        if not isinstance(padded, int) or isinstance(padded, bool) or \
                padded < payload or padded % block != 0:
            return _fail("padding_policy_violation")
    timeout = msg.get("timeout_s", c["query_timeout_s"])
    if not isinstance(timeout, (int, float)) or isinstance(timeout, bool) \
            or timeout <= 0 or timeout > c["query_timeout_s"]:
        return _fail("timeout_over_cap")
    return {"ok": True, "dns_id": mid}


def on_failure(action, cfg=None):
    """Strict privacy: failure NEVER falls back to plaintext/opportunistic."""
    try:
        _cfg(cfg)
    except ValueError as e:
        return _fail(str(e))
    if action in ("retry_same_resolver", "retry_next_pinned_resolver",
                  "fail_closed"):
        return {"ok": True, "action": action}
    return _fail("fallback_action_dead")        # plaintext/system resolver


def evolve(cfg=None):
    """Mutation attacks against the strict-privacy profile; all sealed."""
    base = dict(cfg or {})
    pin = hashlib.sha256(b"dot-spki").digest()
    pin_b64 = base64.b64encode(pin).decode()
    resolver = {"auth_name": "dns.example.net", "port": 853,
                "spki_pin": pin_b64,
                "backup_pin": base64.b64encode(
                    hashlib.sha256(b"backup").digest()).decode(),
                "bootstrap_ips": ["93.184.216.34"]}
    base.setdefault("enabled", True)
    base.setdefault("resolvers", (resolver,))
    good = {"transport": "tls", "port": 853, "auth_name": "dns.example.net",
            "tls_version": "1.3", "cipher": "TLS_AES_256_GCM_SHA384",
            "sni": "dns.example.net", "alpn": "dot",
            "cert": {"verified": True, "sans": ["dns.example.net"],
                     "spki_sha256": pin_b64}}
    attacks = []
    def mut(**kw):
        m = dict(good); m.update(kw); return m
    def mutcert(**kw):
        cert = dict(good["cert"]); cert.update(kw)
        return mut(cert=cert)
    attacks += [
        ("plaintext53", mut(transport="udp", port=53)),
        ("opportunistic", mut(opportunistic=True)),
        ("fallback", mut(fallback_to_plaintext=True)),
        ("wrong_port", mut(port=8853)),
        ("unpinned", mut(auth_name="evil.example.net",
                         sni="evil.example.net")),
        ("tls10", mut(tls_version="1.0",
                      cipher="ECDHE-RSA-AES128-GCM-SHA256")),
        ("weak_cipher", mut(tls_version="1.2", cipher="RC4-SHA")),
        ("no_sni", mut(sni=None)),
        ("ip_sni", mut(sni="93.184.216.34")),
        ("alpn_h2", mut(alpn="h2")),
        ("alpn_none", mut(alpn=None)),
        ("cert_unverified", mutcert(verified=False)),
        ("cert_san_wild", mutcert(sans=["*.example.net"])),
        ("cert_expired", mutcert(expired=True)),
        ("cert_selfsigned", mutcert(self_signed=True)),
        ("pin_mismatch", mutcert(spki_sha256=base64.b64encode(
            hashlib.sha256(b"evil").digest()).decode())),
        ("zero_rtt", mut(zero_rtt=True)),
        ("ticket_cross", mut(session_ticket={
            "issued_by": "other.example.net", "lifetime_s": 3600})),
        ("ticket_long", mut(session_ticket={
            "issued_by": "dns.example.net", "lifetime_s": 99999999})),
        ("ticket_reuse", mut(session_ticket={
            "issued_by": "dns.example.net", "lifetime_s": 3600,
            "reused": True})),
        ("renegotiation", mut(renegotiation=True)),
        ("compression", mut(compression=True)),
    ]
    leaked = [n for n, a in attacks if validate_connection(a, base)["ok"]]
    msg = {"frame_length": 64, "payload_bytes": 64, "dns_id": 7,
           "padded_length": 128}
    msg_attacks = [
        ("frame_mismatch", dict(msg, frame_length=63)),
        ("tiny", dict(msg, frame_length=5, payload_bytes=5)),
        ("ecs", dict(msg, ecs_option=True)),
        ("no_padding", dict(msg, padded_length=64)),
        ("bad_padding_block", dict(msg, padded_length=192)),
    ]
    leaked += [n for n, a in msg_attacks if validate_message(a, base)["ok"]]
    if validate_message(msg, base, inflight_ids=(7,))["ok"]:
        leaked.append("id_collision")
    if on_failure("fallback_plaintext", base)["ok"]:
        leaked.append("failure_fallback")
    if on_failure("use_system_resolver", base)["ok"]:
        leaked.append("failure_system")
    return {"sealed": not leaked, "leaked": leaked,
            "attacks": len(attacks) + len(msg_attacks) + 3,
            "good_ok": validate_connection(good, base)["ok"]
            and validate_message(msg, base)["ok"]}


def _selftest():
    pin = base64.b64encode(hashlib.sha256(b"dot-spki").digest()).decode()
    resolver = {"auth_name": "dns.example.net", "port": 853,
                "spki_pin": pin,
                "backup_pin": base64.b64encode(
                    hashlib.sha256(b"backup").digest()).decode(),
                "bootstrap_ips": ["93.184.216.34"]}
    cfg = {"enabled": True, "resolvers": (resolver,)}
    good = {"transport": "tls", "port": 853, "auth_name": "dns.example.net",
            "tls_version": "1.3", "cipher": "TLS_AES_256_GCM_SHA384",
            "sni": "dns.example.net", "alpn": "dot",
            "cert": {"verified": True, "sans": ["dns.example.net"],
                     "spki_sha256": pin}}
    checks = []
    def chk(name, cond):
        checks.append((name, bool(cond)))
    chk("switch_off", not validate_connection(good, {"resolvers": (resolver,)})["ok"])
    chk("no_resolver_cfg", _cfg_raises({"enabled": True}))
    chk("port53_cfg_dead", _cfg_raises(dict(cfg, allowed_ports=(53, 853))))
    chk("0rtt_cfg_dead", _cfg_raises(dict(cfg, allow_0rtt=True)))
    chk("resolver_ok", validate_resolver(resolver, cfg)["ok"])
    chk("resolver_ip_name", not validate_resolver(
        dict(resolver, auth_name="93.184.216.34"), cfg)["ok"])
    chk("resolver_bad_pin", not validate_resolver(
        dict(resolver, spki_pin="AAAA"), cfg)["ok"])
    chk("resolver_same_backup", not validate_resolver(
        dict(resolver, backup_pin=pin), cfg)["ok"])
    chk("resolver_private_bootstrap", not validate_resolver(
        dict(resolver, bootstrap_ips=["192.168.1.1"]), cfg)["ok"])
    chk("good_conn", validate_connection(good, cfg)["ok"])
    chk("tls12_ok", validate_connection(
        dict(good, tls_version="1.2",
             cipher="ECDHE-ECDSA-AES128-GCM-SHA256"), cfg)["ok"])
    chk("tls13_floor_cfg", not validate_connection(
        dict(good, tls_version="1.2",
             cipher="ECDHE-ECDSA-AES128-GCM-SHA256"),
        dict(cfg, min_tls="1.3"))["ok"])
    chk("backup_pin_ok", validate_connection(
        dict(good, cert=dict(good["cert"], spki_sha256=resolver["backup_pin"])),
        cfg)["ok"])
    msg = {"frame_length": 64, "payload_bytes": 64, "dns_id": 7,
           "padded_length": 128}
    chk("good_msg", validate_message(msg, cfg)["ok"])
    chk("response_padding", validate_message(
        dict(msg, is_response=True, padded_length=468), cfg)["ok"])
    chk("inflight_cap_cfg", not validate_message(
        msg, dict(cfg, max_inflight=1), inflight_ids=(1,))["ok"])
    chk("failure_retry_ok", on_failure("retry_next_pinned_resolver", cfg)["ok"])
    ev = evolve(cfg)
    chk("evolve_sealed", ev["sealed"] and ev["good_ok"])
    failed = [n for n, ok in checks if not ok]
    print(f"dot_code selftest {len(checks)-len(failed)}/{len(checks)} "
          f"evolve_attacks={ev['attacks']} leaked={len(ev['leaked'])}")
    if failed:
        print("FAILED:", failed)
        return 1
    return 0


def _cfg_raises(cfg):
    try:
        _cfg(cfg)
        return False
    except ValueError:
        return True


if __name__ == "__main__":
    raise SystemExit(_selftest())
