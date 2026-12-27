#!/usr/bin/env python3
"""缓存投毒堵死：键归一化/Vary/私有响应不入共享缓存/未键头拒绝。本地准备。"""
import hashlib, json, re
from urllib.parse import urlsplit, parse_qsl, urlencode, unquote

DEFAULT_CFG = {"enabled": True, "allowed_hosts": ["app.example.com"],
               "key_headers": ["accept-language"], "max_ttl": 3600}

def _norm_path(p):
    p = unquote(p or "/")
    parts = []
    for seg in p.split("/"):
        if seg in ("", "."): continue
        if seg == "..":
            if parts: parts.pop()
            continue
        parts.append(seg)
    return "/" + "/".join(parts)

def cache_key(url, headers, cfg=DEFAULT_CFG):
    if cfg.get("enabled") is not True: return None, "disabled_fail_closed"
    u = urlsplit(url)
    if u.scheme not in ("http", "https"): return None, "bad_scheme"
    host = (u.hostname or "").lower()
    if host not in cfg["allowed_hosts"]: return None, "host_not_allowed"
    if u.username or u.password: return None, "userinfo_rejected"
    # 未键头：影响响应的头必须在 key_headers 内，否则拒绝缓存防投毒
    influential = {"x-forwarded-host", "x-forwarded-proto", "x-original-url",
                   "x-rewrite-url", "x-host", "forwarded"}
    h = {k.lower(): v.strip() for k, v in headers.items()}
    for bad in influential:
        if bad in h: return None, f"unkeyed_header:{bad}"
    q = sorted((k, v) for k, v in parse_qsl(u.query, keep_blank_values=True))
    key_parts = [u.scheme, host, _norm_path(u.path), urlencode(q)]
    for kh in cfg["key_headers"]:
        key_parts.append(f"{kh}={h.get(kh,'').lower()}")
    return hashlib.sha256("|".join(key_parts).encode()).hexdigest(), "ok"

def store_decision(status, resp_headers, req_headers, cfg=DEFAULT_CFG):
    rh = {k.lower(): v.lower() for k, v in resp_headers.items()}
    cc = rh.get("cache-control", "")
    if status not in (200, 203, 204, 206, 300, 301, 404, 405, 410, 414, 501):
        return False, "status_not_cacheable"
    if any(x in cc for x in ("no-store", "private", "no-cache")):
        return False, "private_or_nostore"
    if "set-cookie" in rh: return False, "set_cookie_not_shared"
    if "authorization" in {k.lower() for k in req_headers} and "public" not in cc:
        return False, "authorized_not_public"
    vary = rh.get("vary", "")
    if "*" in vary: return False, "vary_star"
    vary_set = {v.strip() for v in vary.split(",") if v.strip()}
    if not vary_set.issubset(set(cfg["key_headers"]) | {"accept-encoding"}):
        return False, "vary_unkeyed"
    m = re.search(r"s-maxage=(\d+)|max-age=(\d+)", cc)
    ttl = int(m.group(1) or m.group(2)) if m else 0
    if ttl <= 0 or ttl > cfg["max_ttl"]: return False, "ttl_out_of_range"
    return True, "ok"

def evolve():
    attacks = [
        ("https://evil.com/", {}),
        ("https://app.example.com/", {"X-Forwarded-Host": "evil.com"}),
        ("https://app.example.com/", {"X-Original-URL": "/admin"}),
        ("https://user@app.example.com/", {}),
        ("https://app.example.com/%2e%2e/admin", {}),  # 归一化后与 /admin 同键，非投毒
    ]
    leaked = 0
    for url, h in attacks[:4]:
        k, _ = cache_key(url, h)
        if k is not None: leaked += 1
    k1, _ = cache_key(attacks[4][0], {})
    k2, _ = cache_key("https://app.example.com/admin", {})
    if k1 != k2: leaked += 1
    return {"leaked": leaked, "sealed": leaked == 0}

def selftest():
    n = 0
    def ck(cond):
        nonlocal n; assert cond; n += 1
    k, r = cache_key("https://app.example.com/a?b=2&a=1", {}); ck(k and r == "ok")
    k2, _ = cache_key("https://app.example.com/a?a=1&b=2", {}); ck(k == k2)
    ck(cache_key("https://evil.com/", {})[0] is None)
    ck(cache_key("https://app.example.com/", {"X-Forwarded-Host": "evil"})[0] is None)
    ck(cache_key("https://app.example.com/", {"Forwarded": "host=evil"})[0] is None)
    ck(cache_key("ftp://app.example.com/", {})[0] is None)
    ka, _ = cache_key("https://app.example.com/", {"Accept-Language": "en"})
    kb, _ = cache_key("https://app.example.com/", {"Accept-Language": "zh"})
    ck(ka != kb)
    ck(store_decision(200, {"Cache-Control": "public, max-age=60"}, {})[0])
    ck(not store_decision(200, {"Cache-Control": "private, max-age=60"}, {})[0])
    ck(not store_decision(200, {"Cache-Control": "public, max-age=60", "Set-Cookie": "a=b"}, {})[0])
    ck(not store_decision(200, {"Cache-Control": "max-age=60"}, {"Authorization": "Bearer x"})[0])
    ck(store_decision(200, {"Cache-Control": "public, max-age=60"}, {"Authorization": "Bearer x"})[0])
    ck(not store_decision(200, {"Cache-Control": "public, max-age=60", "Vary": "*"}, {})[0])
    ck(not store_decision(200, {"Cache-Control": "public, max-age=99999"}, {})[0])
    ck(not store_decision(500, {"Cache-Control": "public, max-age=60"}, {})[0])
    ev = evolve(); ck(ev["sealed"] and ev["leaked"] == 0)
    print(f"cache_code selftest {n}/{n} sealed={ev['sealed']}")
    return n

if __name__ == "__main__":
    selftest()
