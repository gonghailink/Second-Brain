#!/usr/bin/env python3
"""DNS hardening: rebinding, poisoning, bailiwick, exfil shapes. Local prep only.

sellable=0, charging=false. Not plugged into production, no live resolution:
callers pass resolver answers in; this module only validates/pins them.
"""
import ipaddress
import re

SELLABLE = 0
CHARGING = False

LABEL_RE = re.compile(r"^[a-z0-9]([a-z0-9-]*[a-z0-9])?$")
HEX_LABEL_RE = re.compile(r"^[0-9a-f]{16,}$")
ALLOWED_QTYPES = {"A", "AAAA", "CNAME", "MX", "NS", "SRV", "CAA", "HTTPS", "SVCB"}
OPT_IN_QTYPES = {"TXT"}  # only when config explicitly allows
BLOCKED_QTYPES = {"ANY", "AXFR", "IXFR", "NULL", "OPT", "SIG", "KEY"}
BLOCKED_SUFFIXES = (".local", ".internal", ".home", ".corp", ".lan", ".intranet",
                    ".localhost", ".onion", ".invalid", ".test", ".example")
BLOCKED_HOSTS = {"localhost", "broadcasthost", "ip6-localhost", "ip6-loopback"}


def _cfg(config):
    return config if isinstance(config, dict) else {}


def _enabled(config):
    return _cfg(config).get("enabled") is True


def normalize_hostname(name, config=None):
    """Return (ok, normalized_or_reason). ASCII LDH only; IDN must arrive punycoded."""
    cfg = _cfg(config)
    if not _enabled(cfg):
        return False, "switch_off_fail_closed"
    if not isinstance(name, str) or not name or "\x00" in name:
        return False, "bad_hostname"
    if any(ord(c) < 0x21 or ord(c) == 0x7f for c in name):
        return False, "control_or_space_in_hostname"
    if name != name.strip() or "_" in name or "/" in name or "\\" in name or "@" in name or ":" in name:
        return False, "bad_hostname_chars"
    try:
        name.encode("ascii")
    except UnicodeEncodeError:
        return False, "unicode_hostname_must_be_punycode"
    host = name[:-1] if name.endswith(".") else name  # one root dot ok, normalized away
    host = host.lower()
    max_total = cfg.get("max_hostname_len", 253)
    max_label = cfg.get("max_label_len", 63)
    if not host or len(host) > max_total or host.startswith(".") or ".." in host or host.endswith("."):
        return False, "bad_hostname_length"
    labels = host.split(".")
    if len(labels) < 2:
        return False, "single_label_rejected"
    for lab in labels:
        if not (1 <= len(lab) <= max_label) or not LABEL_RE.match(lab):
            return False, "bad_label"
        if lab.startswith("xn--") and len(lab) < 7:
            return False, "bad_punycode_label"
    if host in BLOCKED_HOSTS or any(host == s[1:] or host.endswith(s) for s in BLOCKED_SUFFIXES):
        return False, "blocked_internal_suffix"
    # IP literals (incl. obfuscated) never pass as hostnames.
    if _looks_like_ip_literal(host):
        return False, "ip_literal_not_hostname"
    allowed = cfg.get("allowed_suffixes")
    if allowed is not None:
        suffixes = [str(s).lower().lstrip(".") for s in allowed]
        if not any(host == s or host.endswith("." + s) for s in suffixes):
            return False, "suffix_not_allowlisted"
    return True, host


def _looks_like_ip_literal(host):
    parts = host.split(".")
    if all(p.isdigit() for p in parts):
        return True  # 127.0.0.1, 2130706433, 0177.0.0.1, 127.1 ...
    if any(re.fullmatch(r"0[xX][0-9a-fA-F]+", p) for p in parts):
        return True  # 0x7f.0.0.1
    try:
        ipaddress.ip_address(host)
        return True
    except ValueError:
        return False


def validate_qtype(qtype, config=None):
    cfg = _cfg(config)
    if not _enabled(cfg):
        return {"ok": False, "reason": "switch_off_fail_closed"}
    if not isinstance(qtype, str):
        return {"ok": False, "reason": "bad_qtype"}
    qt = qtype.upper()
    if qt in BLOCKED_QTYPES:
        return {"ok": False, "reason": "qtype_blocked"}
    if qt in OPT_IN_QTYPES:
        if cfg.get("allow_txt") is True:
            return {"ok": True, "qtype": qt}
        return {"ok": False, "reason": "qtype_needs_opt_in"}
    if qt not in ALLOWED_QTYPES:
        return {"ok": False, "reason": "qtype_not_whitelisted"}
    return {"ok": True, "qtype": qt}


def validate_resolved_ip(ip, config=None):
    """Resolved addresses must be globally routable; rebinding to LAN is refused."""
    cfg = _cfg(config)
    if not _enabled(cfg):
        return {"ok": False, "reason": "switch_off_fail_closed"}
    if not isinstance(ip, str) or not ip or ip != ip.strip():
        return {"ok": False, "reason": "bad_ip"}
    # Obfuscated IPv4 forms never accepted as resolver output.
    if _looks_like_ip_literal(ip) and "." in ip and not re.fullmatch(
            r"(0|[1-9][0-9]{0,2})(\.(0|[1-9][0-9]{0,2})){3}", ip):
        return {"ok": False, "reason": "obfuscated_ip"}
    try:
        addr = ipaddress.ip_address(ip)
    except ValueError:
        return {"ok": False, "reason": "bad_ip"}
    if isinstance(addr, ipaddress.IPv6Address) and addr.ipv4_mapped is not None:
        addr = addr.ipv4_mapped  # ::ffff:127.0.0.1 is loopback, judge the v4
    if (addr.is_private or addr.is_loopback or addr.is_link_local or addr.is_multicast
            or addr.is_reserved or addr.is_unspecified or not addr.is_global):
        # Explicit config may allow private for a named internal service, never default.
        if cfg.get("allow_private") is True and addr.is_private and not (
                addr.is_loopback or addr.is_link_local or addr.is_unspecified):
            return {"ok": True, "ip": str(addr), "private_opt_in": True}
        return {"ok": False, "reason": "non_global_ip_rebinding_blocked"}
    return {"ok": True, "ip": str(addr)}


def validate_answer_chain(qname, answers, config=None):
    """answers: [{'owner','type','value','ttl'}]. Bailiwick + CNAME chain + IP gate."""
    cfg = _cfg(config)
    if not _enabled(cfg):
        return {"ok": False, "reason": "switch_off_fail_closed"}
    ok, host = normalize_hostname(qname, cfg)
    if not ok:
        return {"ok": False, "reason": host}
    if not isinstance(answers, (list, tuple)) or not answers:
        return {"ok": False, "reason": "no_answers"}
    max_answers = cfg.get("max_answers", 32)
    max_cname = cfg.get("max_cname_depth", 8)
    min_ttl = cfg.get("min_ttl", 30)
    if len(answers) > max_answers:
        return {"ok": False, "reason": "too_many_answers_amplification"}
    chain = [host]
    seen = {host}
    ips = []
    ttl_floor = None
    current = host
    cname_depth = 0
    # Walk CNAMEs from qname; anything not reachable from qname is out of bailiwick.
    pending = list(answers)
    while True:
        mine = [a for a in pending if isinstance(a, dict)
                and isinstance(a.get("owner"), str)
                and a["owner"].rstrip(".").lower() == current]
        if not mine:
            break
        cnames = [a for a in mine if str(a.get("type", "")).upper() == "CNAME"]
        addrs = [a for a in mine if str(a.get("type", "")).upper() in ("A", "AAAA")]
        for a in mine:
            ttl = a.get("ttl")
            if not isinstance(ttl, (int, float)) or isinstance(ttl, bool) or ttl < 0:
                return {"ok": False, "reason": "bad_ttl"}
            ttl_floor = ttl if ttl_floor is None else min(ttl_floor, ttl)
        if cnames and addrs:
            return {"ok": False, "reason": "cname_and_address_same_owner"}
        if len(cnames) > 1:
            return {"ok": False, "reason": "multiple_cname"}
        if cnames:
            cname_depth += 1
            if cname_depth > max_cname:
                return {"ok": False, "reason": "cname_chain_too_deep"}
            ok, target = normalize_hostname(cnames[0].get("value"), cfg)
            if not ok:
                return {"ok": False, "reason": "cname_target_" + target}
            if target in seen:
                return {"ok": False, "reason": "cname_loop"}
            seen.add(target)
            chain.append(target)
            current = target
            continue
        for a in addrs:
            v = validate_resolved_ip(a.get("value"), cfg)
            if not v["ok"]:
                return {"ok": False, "reason": v["reason"]}
            ips.append(v["ip"])
        break
    if not ips:
        return {"ok": False, "reason": "no_address_in_bailiwick"}
    # Poison check: records for unrelated owners are ignored for use but flagged.
    stray = [a for a in answers if isinstance(a, dict)
             and str(a.get("owner", "")).rstrip(".").lower() not in seen]
    if stray and cfg.get("reject_stray_records") is not False:
        return {"ok": False, "reason": "out_of_bailiwick_records"}
    if ttl_floor is not None and ttl_floor < min_ttl:
        return {"ok": False, "reason": "ttl_too_low_rebinding_risk", "ttl": ttl_floor}
    return {"ok": True, "host": host, "chain": chain, "ips": ips,
            "pin_ttl": ttl_floor, "pinned": True}


def check_rebinding(first_ips, second_ips, config=None):
    """Second resolution flipping public->private (or to a new set mid-pin) is refused."""
    cfg = _cfg(config)
    if not _enabled(cfg):
        return {"ok": False, "reason": "switch_off_fail_closed"}
    for ip in list(first_ips or []) + list(second_ips or []):
        v = validate_resolved_ip(ip, cfg)
        if not v["ok"]:
            return {"ok": False, "reason": "rebinding_" + v["reason"]}
    if not first_ips or not second_ips:
        return {"ok": False, "reason": "empty_resolution"}
    if set(first_ips) != set(second_ips) and cfg.get("pin_strict") is not False:
        return {"ok": False, "reason": "resolution_changed_under_pin"}
    return {"ok": True, "ips": sorted(set(first_ips))}


def validate_response(query, response, config=None):
    """Spoof gate: txid/question/source/flags must match the query we sent."""
    cfg = _cfg(config)
    if not _enabled(cfg):
        return {"ok": False, "reason": "switch_off_fail_closed"}
    if not isinstance(query, dict) or not isinstance(response, dict):
        return {"ok": False, "reason": "bad_message"}
    if response.get("txid") != query.get("txid") or query.get("txid") is None:
        return {"ok": False, "reason": "txid_mismatch_spoof"}
    ok_q, qname = normalize_hostname(query.get("qname"), cfg)
    ok_r, rname = normalize_hostname(response.get("qname"), cfg)
    if not ok_q or not ok_r or qname != rname:
        return {"ok": False, "reason": "question_name_mismatch"}
    if str(response.get("qtype", "")).upper() != str(query.get("qtype", "")).upper():
        return {"ok": False, "reason": "question_type_mismatch"}
    servers = cfg.get("allowed_servers")
    if servers is not None and response.get("server") not in servers:
        return {"ok": False, "reason": "untrusted_server"}
    if response.get("qr") is not True:
        return {"ok": False, "reason": "not_a_response"}
    if response.get("rcode") not in (0, "NOERROR"):
        return {"ok": False, "reason": "rcode_not_noerror"}
    if response.get("tc") is True:
        return {"ok": False, "reason": "truncated_retry_tcp"}
    return validate_answer_chain(qname, response.get("answers"), cfg)


def audit_query_name(name, config=None):
    """Exfil-shape audit: long encoded labels under a parent are flagged, not resolved."""
    cfg = _cfg(config)
    ok, host = normalize_hostname(name, cfg)
    if not ok:
        return {"ok": False, "reason": host}
    max_labels = cfg.get("max_labels", 8)
    max_data_label = cfg.get("max_data_label_len", 32)
    labels = host.split(".")
    if len(labels) > max_labels:
        return {"ok": False, "reason": "too_many_labels_exfil_shape"}
    for lab in labels[:-2]:
        if len(lab) > max_data_label or HEX_LABEL_RE.match(lab):
            return {"ok": False, "reason": "encoded_label_exfil_shape"}
    return {"ok": True, "host": host}


def evolve(config=None):
    cfg = {"enabled": True}
    attacks = []
    # Rebinding / private answers.
    for ip in ["127.0.0.1", "10.0.0.5", "192.168.1.1", "169.254.169.254",
               "::1", "::ffff:127.0.0.1", "0.0.0.0", "224.0.0.1", "0177.0.0.1"]:
        attacks.append(("ip", ip, validate_resolved_ip(ip, cfg)["ok"]))
    # Hostname tricks.
    for h in ["localhost", "a.local", "x.internal", "127.0.0.1", "2130706433",
              "0x7f.0.0.1", "-bad.example.com", "a..example.com", "under_score.example.com",
              "exa mple.com", "single", "a.example.com.."]:
        attacks.append(("host", h, normalize_hostname(h, cfg)[0]))
    # Chain tricks: CNAME to internal, loop, poison stray, low TTL.
    chains = [
        [{"owner": "a.example.com", "type": "CNAME", "value": "b.internal", "ttl": 300}],
        [{"owner": "a.example.com", "type": "CNAME", "value": "b.example.com", "ttl": 300},
         {"owner": "b.example.com", "type": "CNAME", "value": "a.example.com", "ttl": 300}],
        [{"owner": "a.example.com", "type": "A", "value": "93.184.216.34", "ttl": 300},
         {"owner": "bank.example.com", "type": "A", "value": "10.0.0.9", "ttl": 300}],
        [{"owner": "a.example.com", "type": "A", "value": "93.184.216.34", "ttl": 0}],
        [{"owner": "a.example.com", "type": "A", "value": "169.254.169.254", "ttl": 300}],
    ]
    for i, ch in enumerate(chains):
        attacks.append(("chain%d" % i, "a.example.com",
                        validate_answer_chain("a.example.com", ch, cfg)["ok"]))
    # Spoofed response + exfil name + blocked qtypes.
    q = {"txid": 4242, "qname": "a.example.com", "qtype": "A"}
    r = {"txid": 1111, "qname": "a.example.com", "qtype": "A", "qr": True, "rcode": 0,
         "answers": [{"owner": "a.example.com", "type": "A",
                      "value": "93.184.216.34", "ttl": 300}]}
    attacks.append(("spoof", "txid", validate_response(q, r, cfg)["ok"]))
    attacks.append(("exfil", "hexlabel",
                    audit_query_name("0123456789abcdef0123456789abcdef.evil.example.com", cfg)["ok"]))
    for qt in ["ANY", "AXFR", "TXT"]:
        attacks.append(("qtype", qt, validate_qtype(qt, cfg)["ok"]))
    attacks.append(("rebind", "flip",
                    check_rebinding(["93.184.216.34"], ["127.0.0.1"], cfg)["ok"]))
    leaked = [(k, v) for k, v, ok in attacks if ok]
    return {"sealed": not leaked, "leaked": leaked, "attacks": len(attacks)}


def selftest():
    cfg = {"enabled": True}
    checks = []
    def ck(name, cond): checks.append((name, bool(cond)))
    ck("switch off", not normalize_hostname("example.com")[0])
    ck("normal host", normalize_hostname("Example.COM.", cfg) == (True, "example.com"))
    ck("punycode ok", normalize_hostname("xn--nxasmq6b.example.com", cfg)[0])
    ck("unicode rejected", not normalize_hostname("例子.example.com", cfg)[0])
    ck("localhost blocked", not normalize_hostname("localhost", cfg)[0])
    ck("internal suffix blocked", not normalize_hostname("db.corp", cfg)[0])
    ck("ip literal blocked", not normalize_hostname("127.0.0.1", cfg)[0])
    ck("obfuscated ip blocked", not normalize_hostname("0x7f.0.0.1", cfg)[0])
    ck("allowlist suffix", normalize_hostname("a.example.com",
       {"enabled": True, "allowed_suffixes": ["example.com"]})[0])
    ck("allowlist rejects other", not normalize_hostname("a.evil.com",
       {"enabled": True, "allowed_suffixes": ["example.com"]})[0])
    ck("label cap config", not normalize_hostname("abcdef.example.com",
       {"enabled": True, "max_label_len": 4})[0])
    ck("qtype A ok", validate_qtype("a", cfg)["ok"])
    ck("qtype ANY blocked", not validate_qtype("ANY", cfg)["ok"])
    ck("qtype TXT opt-in off", not validate_qtype("TXT", cfg)["ok"])
    ck("qtype TXT opt-in on", validate_qtype("TXT", {"enabled": True, "allow_txt": True})["ok"])
    ck("public ip ok", validate_resolved_ip("93.184.216.34", cfg)["ok"])
    ck("private ip blocked", not validate_resolved_ip("192.168.0.1", cfg)["ok"])
    ck("metadata ip blocked", not validate_resolved_ip("169.254.169.254", cfg)["ok"])
    ck("mapped loopback blocked", not validate_resolved_ip("::ffff:127.0.0.1", cfg)["ok"])
    ck("private opt-in", validate_resolved_ip("192.168.0.1",
       {"enabled": True, "allow_private": True})["ok"])
    good = [{"owner": "a.example.com", "type": "CNAME", "value": "b.example.net", "ttl": 300},
            {"owner": "b.example.net", "type": "A", "value": "93.184.216.34", "ttl": 300}]
    r = validate_answer_chain("a.example.com", good, cfg)
    ck("cname chain pinned", r["ok"] and r["ips"] == ["93.184.216.34"] and r["pinned"])
    ck("cname loop blocked", not validate_answer_chain("a.example.com", [
        {"owner": "a.example.com", "type": "CNAME", "value": "b.example.com", "ttl": 300},
        {"owner": "b.example.com", "type": "CNAME", "value": "a.example.com", "ttl": 300}], cfg)["ok"])
    ck("poison stray blocked", not validate_answer_chain("a.example.com", [
        {"owner": "a.example.com", "type": "A", "value": "93.184.216.34", "ttl": 300},
        {"owner": "bank.example.com", "type": "A", "value": "93.184.216.35", "ttl": 300}], cfg)["ok"])
    ck("low ttl blocked", not validate_answer_chain("a.example.com", [
        {"owner": "a.example.com", "type": "A", "value": "93.184.216.34", "ttl": 1}], cfg)["ok"])
    ck("min ttl config", validate_answer_chain("a.example.com", [
        {"owner": "a.example.com", "type": "A", "value": "93.184.216.34", "ttl": 5}],
        {"enabled": True, "min_ttl": 1})["ok"])
    ck("rebinding flip blocked", not check_rebinding(["93.184.216.34"], ["10.0.0.1"], cfg)["ok"])
    ck("rebinding stable ok", check_rebinding(["93.184.216.34"], ["93.184.216.34"], cfg)["ok"])
    q = {"txid": 7, "qname": "a.example.com", "qtype": "A"}
    resp = {"txid": 7, "qname": "A.Example.com", "qtype": "A", "qr": True, "rcode": 0,
            "server": "1.1.1.1",
            "answers": [{"owner": "a.example.com", "type": "A",
                         "value": "93.184.216.34", "ttl": 300}]}
    ck("response ok", validate_response(q, resp,
       {"enabled": True, "allowed_servers": ["1.1.1.1"]})["ok"])
    ck("response spoof server", not validate_response(q, resp,
       {"enabled": True, "allowed_servers": ["8.8.8.8"]})["ok"])
    ck("exfil hex label blocked",
       not audit_query_name("0123456789abcdef0123.evil.example.com", cfg)["ok"])
    ck("normal query audit ok", audit_query_name("www.example.com", cfg)["ok"])
    ev = evolve()
    ck("evolve sealed", ev["sealed"] and ev["leaked"] == [])
    passed = sum(1 for _, ok in checks if ok)
    for name, ok in checks:
        print(("PASS" if ok else "FAIL"), name)
    print(f"{passed}/{len(checks)} evolve_attacks={ev['attacks']} leaked={len(ev['leaked'])}")
    return 0 if passed == len(checks) else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
