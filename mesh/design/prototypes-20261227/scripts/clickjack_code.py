#!/usr/bin/env python3
"""Clickjacking defense gate (local preparation, not deployed).

Default deny framing. Only exact allowlisted ancestor origins in config
may frame; CSP frame-ancestors is authoritative, X-Frame-Options is
legacy fallback (DENY/SAMEORIGIN only, ALLOW-FROM is obsolete/rejected).
sellable=0, charging=false, true numbers not flipped.
"""
import re
from urllib.parse import urlparse

SELLABLE = 0
CHARGING = False
LOCAL_PREPARATION = True

ORIGIN_RE = re.compile(r"^https://[a-z0-9.-]+(?::\d{1,5})?$")


def _valid_origin(o):
    if not isinstance(o, str) or o != o.strip() or o != o.lower():
        return False
    if not ORIGIN_RE.match(o):
        return False
    p = urlparse(o)
    return bool(p.hostname) and "." in p.hostname and ".." not in p.hostname \
        and not p.hostname.startswith((".", "-")) and not p.hostname.endswith((".", "-"))


def build_headers(cfg=None):
    """Return framing headers, or None (fail-closed) on bad config."""
    cfg = cfg or {}
    if not isinstance(cfg, dict):
        return None
    mode = cfg.get("mode", "deny")  # deny | sameorigin | allowlist
    if mode not in ("deny", "sameorigin", "allowlist"):
        return None
    if mode == "deny":
        return {"Content-Security-Policy": "frame-ancestors 'none'",
                "X-Frame-Options": "DENY"}
    if mode == "sameorigin":
        return {"Content-Security-Policy": "frame-ancestors 'self'",
                "X-Frame-Options": "SAMEORIGIN"}
    allow = cfg.get("allow_ancestors")
    if not isinstance(allow, (list, tuple)) or not allow:
        return None
    if any(not _valid_origin(o) for o in allow):
        return None  # wildcards / http / paths / null all rejected
    if len(set(allow)) != len(allow):
        return None
    # XFO cannot express allowlist (ALLOW-FROM obsolete) -> DENY fallback
    # for legacy browsers, CSP governs modern ones.
    return {"Content-Security-Policy": "frame-ancestors 'self' " + " ".join(allow),
            "X-Frame-Options": "DENY"}


def may_frame(ancestor_origin, self_origin, cfg=None):
    """Decide whether ancestor may frame us. Fail-closed on any doubt."""
    cfg = cfg or {}
    if not isinstance(cfg, dict) or not _valid_origin(self_origin):
        return False
    mode = cfg.get("mode", "deny")
    if mode == "deny":
        return False
    if not _valid_origin(ancestor_origin):
        return False  # null / sandboxed opaque / malformed ancestors denied
    if mode == "sameorigin":
        return ancestor_origin == self_origin
    if mode == "allowlist":
        if ancestor_origin == self_origin:
            return True
        allow = cfg.get("allow_ancestors")
        if not isinstance(allow, (list, tuple)):
            return False
        return ancestor_origin in allow  # exact match: no subdomain wildcard
    return False


def audit_headers(headers):
    """Audit a response header dict; return list of findings ([] = sealed)."""
    if not isinstance(headers, dict):
        return ["headers_not_dict"]
    h = {str(k).lower(): str(v) for k, v in headers.items()}
    findings = []
    csp = h.get("content-security-policy", "")
    m = re.search(r"frame-ancestors\s+([^;]+)", csp)
    if not m:
        findings.append("missing_frame_ancestors")
    else:
        srcs = m.group(1).split()
        if "*" in srcs:
            findings.append("wildcard_frame_ancestors")
        if any(s.startswith("http://") for s in srcs):
            findings.append("http_ancestor_allowed")
        if "'unsafe-inline'" in srcs or "data:" in srcs:
            findings.append("unsafe_frame_ancestor_source")
    xfo = h.get("x-frame-options", "")
    if not xfo:
        findings.append("missing_x_frame_options")
    elif xfo.upper() not in ("DENY", "SAMEORIGIN"):
        findings.append("bad_x_frame_options")  # ALLOW-FROM etc. rejected
    return findings


def evolve(cfg=None):
    """Mutation attacks against the gate; sealed only if all blocked."""
    cfg = cfg or {"mode": "allowlist",
                  "allow_ancestors": ["https://partner.example.com"]}
    self_o = "https://cockpit.example.com"
    attacks = [
        "https://evil.com",
        "https://partner.example.com.evil.com",   # suffix trick
        "https://sub.partner.example.com",        # subdomain not auto-allowed
        "http://partner.example.com",             # scheme downgrade
        "https://partner.example.com:8443",       # port mismatch
        "null",                                    # opaque/sandboxed ancestor
        "https://partner.example.com@evil.com",   # userinfo trick
        "HTTPS://PARTNER.EXAMPLE.COM",            # case variant not exact
        "https://partner.example.com/",           # trailing slash not an origin
        "", None, 123,
    ]
    leaked = [a for a in attacks if may_frame(a, self_o, cfg)]
    legit_ok = may_frame("https://partner.example.com", self_o, cfg) \
        and may_frame(self_o, self_o, cfg)
    return {"sealed": not leaked and legit_ok, "leaked": leaked,
            "legit_ok": legit_ok, "attacks": len(attacks)}


def _selftest():
    n = 0
    def ck(cond):
        nonlocal n
        assert cond, f"check {n+1} failed"
        n += 1
    ck(build_headers()["X-Frame-Options"] == "DENY")
    ck("'none'" in build_headers()["Content-Security-Policy"])
    ck(build_headers({"mode": "sameorigin"})["X-Frame-Options"] == "SAMEORIGIN")
    ck(build_headers({"mode": "bogus"}) is None)
    ck(build_headers({"mode": "allowlist", "allow_ancestors": ["*"]}) is None)
    ck(build_headers({"mode": "allowlist", "allow_ancestors": ["http://a.example.com"]}) is None)
    ck(build_headers({"mode": "allowlist", "allow_ancestors": []}) is None)
    h = build_headers({"mode": "allowlist", "allow_ancestors": ["https://partner.example.com"]})
    ck(h is not None and "https://partner.example.com" in h["Content-Security-Policy"])
    ck(audit_headers(h) == [])
    ck(audit_headers({}) != [])
    ck("wildcard_frame_ancestors" in audit_headers(
        {"Content-Security-Policy": "frame-ancestors *", "X-Frame-Options": "DENY"}))
    ck("bad_x_frame_options" in audit_headers(
        {"Content-Security-Policy": "frame-ancestors 'none'",
         "X-Frame-Options": "ALLOW-FROM https://x.example.com"}))
    ck(may_frame("https://evil.com", "https://cockpit.example.com") is False)
    ck(may_frame("https://cockpit.example.com", "https://cockpit.example.com",
                 {"mode": "sameorigin"}) is True)
    r = evolve()
    ck(r["sealed"] and r["leaked"] == [])
    ck(SELLABLE == 0 and CHARGING is False)
    print(f"clickjack_code selftest {n}/{n} sealed={r['sealed']} "
          f"attacks={r['attacks']} leaked=0 sellable=0")
    return n


if __name__ == "__main__":
    _selftest()
