#!/usr/bin/env python3
"""响应头堵死代码（本地准备明标，未入本体/未部署，真数未翻）。

图纸行：自适应进化堵漏洞——响应头面。
默认关 fail-closed；开关开后强制安全响应头，剥离信息泄露头，
敏感响应禁缓存；evolve() 变异试打全堵才 sealed。
sellable=0, charging=False。
"""
import re

DEFAULTS = {
    "enabled": False,
    "hsts_max_age": 31536000,
    "csp": ("default-src 'self'; script-src 'self'; object-src 'none'; "
            "base-uri 'self'; frame-ancestors 'none'; form-action 'self'"),
    "referrer_policy": "no-referrer",
    "permissions_policy": "camera=(), microphone=(), geolocation=(), payment=()",
    "coop": "same-origin",
    "coep": "require-corp",
    "corp": "same-origin",
}
LEAK_HEADERS = {"server", "x-powered-by", "x-aspnet-version", "x-runtime"}
UNSAFE_CSP = ("'unsafe-inline'", "'unsafe-eval'", "*", "data:", "http:")


def _cfg(config):
    c = dict(DEFAULTS)
    if config:
        c.update(config)
    return c


def apply_headers(headers, config=None, sensitive=False, https=True):
    """Return (ok, out_headers, reasons). Fail-closed when disabled/bad config."""
    c = _cfg(config)
    if c.get("enabled") is not True:
        return False, {}, ["disabled_fail_closed"]
    if not isinstance(headers, dict):
        return False, {}, ["bad_headers"]
    age = c.get("hsts_max_age")
    if not isinstance(age, int) or isinstance(age, bool) or age < 31536000:
        return False, {}, ["hsts_too_short"]
    csp = str(c.get("csp", ""))
    if any(u in csp for u in UNSAFE_CSP) or "frame-ancestors" not in csp \
            or "object-src 'none'" not in csp:
        return False, {}, ["unsafe_csp"]
    if c.get("referrer_policy") not in ("no-referrer", "strict-origin-when-cross-origin", "same-origin"):
        return False, {}, ["weak_referrer_policy"]
    out, reasons = {}, []
    for k, v in headers.items():
        lk = str(k).lower()
        if lk in LEAK_HEADERS:
            reasons.append(f"stripped:{lk}")
            continue
        if "\r" in str(v) or "\n" in str(v):
            return False, {}, ["header_injection"]
        out[lk] = str(v)
    out["content-security-policy"] = csp
    out["x-content-type-options"] = "nosniff"
    out["referrer-policy"] = c["referrer_policy"]
    out["permissions-policy"] = str(c["permissions_policy"])
    out["cross-origin-opener-policy"] = str(c["coop"])
    out["cross-origin-embedder-policy"] = str(c["coep"])
    out["cross-origin-resource-policy"] = str(c["corp"])
    out["x-frame-options"] = "DENY"
    if https:
        out["strict-transport-security"] = f"max-age={age}; includeSubDomains; preload"
    else:
        reasons.append("no_hsts_on_http")
    if sensitive:
        out["cache-control"] = "no-store"
        out["pragma"] = "no-cache"
    return True, out, reasons


def audit(headers):
    """List missing/weak security headers in a response header dict."""
    h = {str(k).lower(): str(v) for k, v in (headers or {}).items()}
    holes = []
    for req in ("content-security-policy", "x-content-type-options",
                "strict-transport-security", "referrer-policy",
                "permissions-policy"):
        if req not in h:
            holes.append(f"missing:{req}")
    if h.get("x-content-type-options", "").lower() != "nosniff" and "x-content-type-options" in h:
        holes.append("weak:nosniff")
    if any(u in h.get("content-security-policy", "") for u in UNSAFE_CSP):
        holes.append("weak:csp")
    if h.get("access-control-allow-origin") == "*" and \
            h.get("access-control-allow-credentials", "").lower() == "true":
        holes.append("weak:cors_wildcard_credentials")
    for lk in LEAK_HEADERS & set(h):
        holes.append(f"leak:{lk}")
    return holes


def evolve(config=None):
    """Mutation attacks: each must be blocked/stripped; sealed only if all blocked."""
    cfg = dict(config or {}, enabled=True)
    attacks = [
        ({"Server": "nginx/1.0"}, lambda o: "server" not in o),
        ({"X-Powered-By": "PHP"}, lambda o: "x-powered-by" not in o),
        ({"X-Test": "a\r\nSet-Cookie: evil=1"}, lambda o: o == {}),
        ({}, lambda o: "content-security-policy" in o and "unsafe" not in o["content-security-policy"]),
        ({}, lambda o: o.get("x-frame-options") == "DENY"),
        ({}, lambda o: o.get("x-content-type-options") == "nosniff"),
    ]
    leaked = 0
    for hdrs, check in attacks:
        ok, out, _ = apply_headers(hdrs, cfg, sensitive=True)
        if hdrs.get("X-Test") and ok:
            leaked += 1
        elif not check(out):
            leaked += 1
    ok, out, _ = apply_headers({}, cfg, sensitive=True)
    if out.get("cache-control") != "no-store":
        leaked += 1
    return {"sealed": leaked == 0, "leaked": leaked, "attacks": len(attacks) + 1,
            "sellable": 0, "charging": False, "local_preparation": True}


def _selftest():
    cfg = {"enabled": True}
    tests = []
    def t(name, cond): tests.append((name, bool(cond)))
    t("disabled_fail_closed", apply_headers({}, {})[0] is False)
    t("non_true_enabled_rejected", apply_headers({}, {"enabled": "yes"})[0] is False)
    ok, out, _ = apply_headers({}, cfg)
    t("csp_present_safe", ok and "unsafe" not in out["content-security-policy"])
    t("nosniff", out["x-content-type-options"] == "nosniff")
    t("hsts", "max-age=31536000" in out["strict-transport-security"])
    t("frame_deny", out["x-frame-options"] == "DENY")
    t("referrer", out["referrer-policy"] == "no-referrer")
    t("permissions", "camera=()" in out["permissions-policy"])
    t("coop_coep_corp", all(k in out for k in (
        "cross-origin-opener-policy", "cross-origin-embedder-policy",
        "cross-origin-resource-policy")))
    ok2, out2, r2 = apply_headers({"Server": "x", "X-Powered-By": "y"}, cfg)
    t("leak_stripped", ok2 and "server" not in out2 and "x-powered-by" not in out2)
    t("injection_rejected", apply_headers({"X-A": "a\nb"}, cfg)[0] is False)
    t("sensitive_no_store", apply_headers({}, cfg, sensitive=True)[1]["cache-control"] == "no-store")
    t("weak_csp_config_rejected", apply_headers({}, dict(cfg, csp="default-src * 'unsafe-inline'"))[0] is False)
    t("short_hsts_rejected", apply_headers({}, dict(cfg, hsts_max_age=100))[0] is False)
    t("config_age_not_hardcoded", "max-age=63072000" in apply_headers(
        {}, dict(cfg, hsts_max_age=63072000))[1]["strict-transport-security"])
    t("audit_holes", len(audit({})) >= 5)
    t("audit_clean", audit(out) == [])
    ev = evolve()
    t("evolve_sealed", ev["sealed"] and ev["leaked"] == 0)
    passed = sum(1 for _, c in tests if c)
    for name, c in tests:
        print(("PASS" if c else "FAIL"), name)
    print(f"{passed}/{len(tests)}")
    return 0 if passed == len(tests) else 1


if __name__ == "__main__":
    raise SystemExit(_selftest())
