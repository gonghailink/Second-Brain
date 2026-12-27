#!/usr/bin/env python3
"""CAA hardening (RFC 8659): who may issue certificates for a domain.

Local preparation only. sellable=0, charging=false. Not plugged into
production, no live DNS: callers pass the CAA record sets they fetched
(climbing the tree themselves or via records_by_domain); this module only
decides allow/deny fail-closed.

Blocked shapes: unknown critical tags, reserved flag bits, malformed
issue values, unknown/duplicate parameters, accounturi / validationmethods
mismatch, ";" deny-all, issuewild confusion, suffix-lookalike CAs,
lookup failure treated as "no CAA", unsigned answers when DNSSEC required.
"""
import re

SELLABLE = 0
CHARGING = False

KNOWN_TAGS = {"issue", "issuewild", "iodef"}
LABEL_RE = re.compile(r"^[a-z0-9]([a-z0-9-]*[a-z0-9])?$")
TAG_RE = re.compile(r"^[a-z0-9]+$")
PARAM_RE = re.compile(r"^([a-z][a-z0-9-]*)=(.*)$")
KNOWN_PARAMS = {"accounturi", "validationmethods"}
KNOWN_METHODS = {"dns-01", "http-01", "tls-alpn-01", "email-reply-00"}


def _cfg(config):
    return config if isinstance(config, dict) else {}


def _enabled(config):
    return _cfg(config).get("enabled") is True


def normalize_domain(name, config=None):
    cfg = _cfg(config)
    if not isinstance(name, str) or not name or "\x00" in name:
        return False, "bad_domain"
    if any(ord(c) < 0x21 or ord(c) == 0x7f for c in name):
        return False, "control_or_space_in_domain"
    if name != name.strip() or "_" in name or "/" in name or "\\" in name or "@" in name or ":" in name or "*" in name:
        return False, "bad_domain_chars"
    try:
        name.encode("ascii")
    except UnicodeEncodeError:
        return False, "unicode_domain_must_be_punycode"
    host = name[:-1] if name.endswith(".") else name
    host = host.lower()
    if not host or len(host) > cfg.get("max_domain_len", 253) or host.startswith(".") or ".." in host or host.endswith("."):
        return False, "bad_domain_length"
    labels = host.split(".")
    if len(labels) < 2:
        return False, "single_label_rejected"
    for lab in labels:
        if not (1 <= len(lab) <= cfg.get("max_label_len", 63)) or not LABEL_RE.match(lab):
            return False, "bad_label"
    if all(p.isdigit() for p in labels):
        return False, "ip_literal_not_domain"
    return True, host


def parse_record(rec, config=None):
    """Parse one CAA record dict {flags, tag, value} or '0 issue \"ca.example\"'.

    Returns (ok, parsed_or_reason). parsed: flags, critical, tag, value,
    ca (issue/issuewild only; None means ';' deny-all), params dict.
    """
    cfg = _cfg(config)
    if not _enabled(cfg):
        return False, "switch_off_fail_closed"
    if isinstance(rec, str):
        m = re.match(r'^\s*(\d{1,3})\s+([A-Za-z0-9]+)\s+"([^"]*)"\s*$', rec)
        if not m:
            return False, "bad_record_text"
        rec = {"flags": int(m.group(1)), "tag": m.group(2), "value": m.group(3)}
    if not isinstance(rec, dict):
        return False, "bad_record"
    flags, tag, value = rec.get("flags"), rec.get("tag"), rec.get("value")
    if not isinstance(flags, int) or isinstance(flags, bool) or not (0 <= flags <= 255):
        return False, "bad_flags"
    if flags & ~128:
        return False, "reserved_flag_bits_set"
    critical = bool(flags & 128)
    if not isinstance(tag, str):
        return False, "bad_tag"
    tag = tag.lower()
    if not TAG_RE.match(tag) or len(tag) > cfg.get("max_tag_len", 32):
        return False, "bad_tag"
    if tag not in KNOWN_TAGS:
        if critical:
            return False, "unknown_critical_tag"
        return True, {"flags": flags, "critical": critical, "tag": tag,
                      "value": value, "ca": None, "params": {}, "ignored": True}
    if not isinstance(value, str) or not value or "\x00" in value or '"' in value:
        return False, "bad_value"
    if len(value) > cfg.get("max_value_len", 512):
        return False, "value_too_long"
    if any(ord(c) < 0x20 or ord(c) == 0x7f for c in value):
        return False, "control_in_value"
    parsed = {"flags": flags, "critical": critical, "tag": tag, "value": value,
              "ca": None, "params": {}, "ignored": False}
    if tag == "iodef":
        if not (value.startswith("mailto:") or value.startswith("https://")):
            return False, "iodef_must_be_mailto_or_https"
        rest = value.split(":", 1)[1].lstrip("/")
        if not rest or " " in value or ";" in value:
            return False, "bad_iodef_value"
        return True, parsed
    # issue / issuewild: ';' alone denies all; else ca-domain [; params]
    if value.strip() == ";":
        parsed["ca"] = None
        parsed["deny_all"] = True
        return True, parsed
    parts = [p.strip() for p in value.split(";")]
    if not parts[0]:
        return False, "empty_ca_domain"
    ok, ca = normalize_domain(parts[0], cfg)
    if not ok:
        return False, "bad_ca_domain:" + ca
    parsed["ca"] = ca
    parsed["deny_all"] = False
    params = {}
    for raw in parts[1:]:
        if not raw:
            return False, "empty_parameter"
        m = PARAM_RE.match(raw)
        if not m:
            return False, "bad_parameter"
        key, val = m.group(1), m.group(2).strip()
        if key not in KNOWN_PARAMS:
            return False, "unknown_parameter:" + key
        if key in params:
            return False, "duplicate_parameter:" + key
        if not val or " " in val:
            return False, "bad_parameter_value:" + key
        if key == "validationmethods":
            methods = val.split(",")
            if not methods or any(mm not in KNOWN_METHODS for mm in methods):
                return False, "bad_validationmethods"
            if len(set(methods)) != len(methods):
                return False, "duplicate_validationmethod"
            params[key] = methods
        else:  # accounturi
            if not (val.startswith("https://") or val.startswith("urn:")):
                return False, "bad_accounturi"
            params[key] = val
    parsed["params"] = params
    return True, parsed


def _ancestors(domain):
    labels = domain.split(".")
    return [".".join(labels[i:]) for i in range(len(labels) - 1)]  # stop above TLD


def evaluate(domain, records_by_domain, ca, config=None, wildcard=False,
             account_uri=None, validation_method=None,
             lookup_status="ok", dnssec_validated=None):
    """Decide whether `ca` may issue for `domain` (wildcard cert if wildcard).

    records_by_domain: {domain: [records]} for the domain and ancestors
    already fetched. Closest ancestor with a relevant issue/issuewild set
    wins (RFC 8659 tree climbing). Returns dict verdict allow/deny + reason.
    """
    cfg = _cfg(config)
    deny = lambda reason, **kw: {"verdict": "deny", "reason": reason,
                                 "sellable": SELLABLE, "charging": CHARGING, **kw}
    if not _enabled(cfg):
        return deny("switch_off_fail_closed")
    if lookup_status != "ok":
        return deny("lookup_failed_fail_closed")  # SERVFAIL != no CAA
    if cfg.get("require_dnssec") is True and dnssec_validated is not True:
        return deny("dnssec_required_not_validated")
    ok, dom = normalize_domain(domain, cfg)
    if not ok:
        return deny("bad_domain:" + dom)
    ok, ca_norm = normalize_domain(ca, cfg)
    if not ok:
        return deny("bad_ca:" + ca_norm)
    if not isinstance(records_by_domain, dict):
        return deny("bad_records")
    max_records = cfg.get("max_records_per_set", 32)
    for node in _ancestors(dom):
        raw_set = None
        for key, val in records_by_domain.items():
            okk, kn = normalize_domain(key, cfg) if isinstance(key, str) else (False, "")
            if okk and kn == node:
                raw_set = val
                break
        if raw_set is None:
            continue
        if not isinstance(raw_set, list) or len(raw_set) > max_records:
            return deny("bad_record_set", at=node)
        parsed = []
        for rec in raw_set:
            okp, p = parse_record(rec, cfg)
            if not okp:
                return deny("malformed_caa:" + p, at=node)
            parsed.append(p)
        relevant = [p for p in parsed if p["tag"] == ("issuewild" if wildcard else "issue")]
        if wildcard and not relevant:
            relevant = [p for p in parsed if p["tag"] == "issue"]
        if not relevant:
            continue  # only iodef/ignored here; keep climbing
        # Relevant set found at closest node: decide here, never climb past it.
        for p in relevant:
            if p.get("deny_all"):
                return deny("deny_all_semicolon", at=node)
        for p in relevant:
            if p["ca"] != ca_norm:  # exact match; lookalike/subdomain never counts
                continue
            params = p["params"]
            if "accounturi" in params and account_uri != params["accounturi"]:
                continue
            if "validationmethods" in params and validation_method not in params["validationmethods"]:
                continue
            return {"verdict": "allow", "reason": "caa_match", "at": node,
                    "ca": ca_norm, "sellable": SELLABLE, "charging": CHARGING}
        return deny("ca_not_authorized", at=node)
    if cfg.get("require_caa") is True:
        return deny("no_caa_required_by_policy")
    return {"verdict": "allow", "reason": "no_caa_records", "ca": ca_norm,
            "sellable": SELLABLE, "charging": CHARGING}


def evolve(config=None):
    """Mutation attacks; every one must be denied (or correctly allowed)."""
    cfg = {"enabled": True, **_cfg(config)}
    base = {"example.com": [{"flags": 0, "tag": "issue", "value": "letsencrypt.org"}]}
    attacks = [
        ("other_ca", evaluate("example.com", base, "digicert.com", cfg), "deny"),
        ("lookalike_suffix", evaluate("example.com", base, "letsencrypt.org.evil.com", cfg), "deny"),
        ("subdomain_ca", evaluate("example.com", base, "sub.letsencrypt.org", cfg), "deny"),
        ("deny_all", evaluate("example.com", {"example.com": ['0 issue ";"']}, "letsencrypt.org", cfg), "deny"),
        ("unknown_critical", evaluate("example.com", {"example.com": [
            {"flags": 128, "tag": "issue", "value": "letsencrypt.org"},
            {"flags": 128, "tag": "futuretag", "value": "x"}]}, "letsencrypt.org", cfg), "deny"),
        ("reserved_flags", evaluate("example.com", {"example.com": [
            {"flags": 1, "tag": "issue", "value": "letsencrypt.org"}]}, "letsencrypt.org", cfg), "deny"),
        ("unknown_param", evaluate("example.com", {"example.com": [
            '0 issue "letsencrypt.org; evil=1"']}, "letsencrypt.org", cfg), "deny"),
        ("dup_param", evaluate("example.com", {"example.com": [
            '0 issue "letsencrypt.org; validationmethods=dns-01; validationmethods=http-01"']},
            "letsencrypt.org", cfg, validation_method="dns-01"), "deny"),
        ("account_mismatch", evaluate("example.com", {"example.com": [
            '0 issue "letsencrypt.org; accounturi=https://acme.example/acct/1"']},
            "letsencrypt.org", cfg, account_uri="https://acme.example/acct/2"), "deny"),
        ("account_missing", evaluate("example.com", {"example.com": [
            '0 issue "letsencrypt.org; accounturi=https://acme.example/acct/1"']},
            "letsencrypt.org", cfg), "deny"),
        ("method_mismatch", evaluate("example.com", {"example.com": [
            '0 issue "letsencrypt.org; validationmethods=dns-01"']},
            "letsencrypt.org", cfg, validation_method="http-01"), "deny"),
        ("wild_blocked", evaluate("example.com", {"example.com": [
            '0 issue "letsencrypt.org"', '0 issuewild ";"']},
            "letsencrypt.org", cfg, wildcard=True), "deny"),
        ("lookup_fail", evaluate("example.com", {}, "letsencrypt.org", cfg,
                                 lookup_status="servfail"), "deny"),
        ("dnssec_required", evaluate("example.com", base, "letsencrypt.org",
                                     {**cfg, "require_dnssec": True},
                                     dnssec_validated=False), "deny"),
        ("parent_overridden_by_child", evaluate("sub.example.com", {
            "example.com": ['0 issue "letsencrypt.org"'],
            "sub.example.com": ['0 issue "digicert.com"']}, "letsencrypt.org", cfg), "deny"),
        ("switch_off", evaluate("example.com", base, "letsencrypt.org", {}), "deny"),
    ]
    leaked = [name for name, res, want in attacks if res["verdict"] != want]
    return {"attacks": len(attacks), "leaked": len(leaked), "leaked_names": leaked,
            "sealed": not leaked, "sellable": SELLABLE, "charging": CHARGING}


def _selftest():
    cfg = {"enabled": True}
    checks = []

    def check(name, cond):
        checks.append((name, bool(cond)))

    base = {"example.com": [{"flags": 0, "tag": "issue", "value": "letsencrypt.org"}]}
    check("allow_match", evaluate("example.com", base, "letsencrypt.org", cfg)["verdict"] == "allow")
    check("allow_subdomain_inherits", evaluate("www.example.com", base, "letsencrypt.org", cfg)["verdict"] == "allow")
    check("allow_case_trailing_dot", evaluate("WWW.Example.COM.", base, "LetsEncrypt.org.", cfg)["verdict"] == "allow")
    check("deny_other_ca", evaluate("example.com", base, "digicert.com", cfg)["verdict"] == "deny")
    check("no_caa_allows_default", evaluate("example.com", {}, "anyca.example", cfg)["verdict"] == "allow")
    check("no_caa_denied_when_required",
          evaluate("example.com", {}, "anyca.example", {**cfg, "require_caa": True})["verdict"] == "deny")
    check("wildcard_falls_back_to_issue",
          evaluate("example.com", base, "letsencrypt.org", cfg, wildcard=True)["verdict"] == "allow")
    check("issuewild_governs_wildcard", evaluate("example.com", {"example.com": [
        '0 issue "digicert.com"', '0 issuewild "letsencrypt.org"']},
        "letsencrypt.org", cfg, wildcard=True)["verdict"] == "allow")
    check("issuewild_ignored_for_plain", evaluate("example.com", {"example.com": [
        '0 issue "digicert.com"', '0 issuewild "letsencrypt.org"']},
        "letsencrypt.org", cfg)["verdict"] == "deny")
    check("account_and_method_match", evaluate("example.com", {"example.com": [
        '0 issue "letsencrypt.org; accounturi=https://acme.example/acct/1; validationmethods=dns-01,http-01"']},
        "letsencrypt.org", cfg, account_uri="https://acme.example/acct/1",
        validation_method="http-01")["verdict"] == "allow")
    check("iodef_only_climbs", evaluate("sub.example.com", {
        "sub.example.com": ['0 iodef "mailto:security@example.com"'],
        "example.com": ['0 issue "letsencrypt.org"']}, "letsencrypt.org", cfg)["verdict"] == "allow")
    check("unknown_noncritical_ignored", evaluate("example.com", {"example.com": [
        '0 issue "letsencrypt.org"', {"flags": 0, "tag": "futuretag", "value": "x"}]},
        "letsencrypt.org", cfg)["verdict"] == "allow")
    check("parse_text_record", parse_record('128 issue "letsencrypt.org"', cfg)[1]["critical"] is True)
    check("bad_iodef_http", not parse_record('0 iodef "http://example.com/report"', cfg)[0])
    check("config_cap_records", evaluate("example.com", {"example.com": [
        '0 issue "letsencrypt.org"'] * 3}, "letsencrypt.org",
        {**cfg, "max_records_per_set": 2})["verdict"] == "deny")
    ev = evolve()
    check("evolve_sealed", ev["sealed"] and ev["leaked"] == 0)
    failed = [n for n, ok in checks if not ok]
    print(f"caa_code selftest {len(checks) - len(failed)}/{len(checks)} "
          f"evolve {ev['attacks']} attacks leaked={ev['leaked']} sealed={ev['sealed']} "
          f"sellable={SELLABLE} charging={str(CHARGING).lower()}")
    if failed:
        print("FAILED:", failed)
    return 0 if not failed else 1


if __name__ == "__main__":
    raise SystemExit(_selftest())
