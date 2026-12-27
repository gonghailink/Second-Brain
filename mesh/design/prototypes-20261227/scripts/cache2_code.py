#!/usr/bin/env python3
"""缓存投毒堵死·第二层：胖GET/参数斗篷/编码斜杠/Host不一致/重复头/Cookie共享。
本地准备明标：未入本体、未部署、sellable=0、charging=false、真数未翻。
与 cache_code.py 错开面：本件管请求形状与 CDN 归一化差异投毒。
阈值/名单全走 config 注入不写死；开关非严格 True 一律 fail-closed。"""
import hashlib, re
from urllib.parse import urlsplit, parse_qsl, urlencode, unquote

DEFAULT_CFG = {
    "enabled": True,
    "allowed_hosts": ["app.example.com"],
    "allowed_schemes": ["https"],
    "allowed_ports": [443],
    "allowed_query_params": ["page", "lang"],
    "key_headers": ["accept-language"],
    "encoding_buckets": ["gzip", "br", "identity"],
    "max_ttl": 3600,
    "max_stale": 60,
    "max_url_len": 2048,
}
UNKEYED = {"x-forwarded-host", "x-forwarded-proto", "x-forwarded-for",
           "x-original-url", "x-rewrite-url", "x-host", "forwarded",
           "x-forwarded-server", "x-http-host-override", "x-original-host"}
CACHEABLE_STATUS = {200, 203, 204, 206, 300, 301, 404, 405, 410, 414, 501}


def _cfg_ok(cfg):
    return (isinstance(cfg, dict) and cfg.get("enabled") is True
            and isinstance(cfg.get("allowed_hosts"), list) and cfg["allowed_hosts"]
            and isinstance(cfg.get("max_ttl"), (int, float)) and cfg["max_ttl"] > 0
            and isinstance(cfg.get("max_url_len"), int) and cfg["max_url_len"] > 0)


def _headers_norm(headers):
    """headers: dict 或 [(k,v)]。重复头值不一致拒；CRLF/控制符拒。返回 (dict, reason)。"""
    items = list(headers.items()) if isinstance(headers, dict) else list(headers or [])
    out = {}
    for k, v in items:
        if not isinstance(k, str) or not isinstance(v, str):
            return None, "bad_header_type"
        if any(ord(c) < 32 or ord(c) == 127 for c in k + v):
            return None, "header_control_char"
        lk = k.strip().lower()
        if not re.fullmatch(r"[!#$%&'*+\-.^_`|~0-9a-z]+", lk):
            return None, "bad_header_name"
        val = v.strip()
        if lk in out and out[lk] != val:
            return None, f"duplicate_header_conflict:{lk}"
        out[lk] = val
    return out, "ok"


def _encoding_bucket(h, cfg):
    ae = h.get("accept-encoding", "").lower()
    if not ae:
        return "identity"
    offered = {p.split(";")[0].strip() for p in ae.split(",") if p.strip()}
    if "*" in offered:
        return None  # 通配编码不可键，拒
    for b in cfg.get("encoding_buckets", ["identity"]):
        if b in offered:
            return b
    return "identity" if "identity" in offered else None


def cache2_key(method, url, headers, body_len=0, cfg=DEFAULT_CFG):
    """返回 (key_or_None, reason)。任一投毒形状即拒缓存，不降级凑键。"""
    if not _cfg_ok(cfg):
        return None, "disabled_or_bad_cfg_fail_closed"
    if method not in ("GET", "HEAD"):
        return None, "method_not_cacheable"
    if not isinstance(body_len, int) or body_len != 0:
        return None, "fat_get_body_rejected"
    if not isinstance(url, str) or not url or len(url) > cfg["max_url_len"]:
        return None, "bad_url"
    if any(ord(c) <= 32 or ord(c) == 127 for c in url) or "\\" in url:
        return None, "url_control_or_backslash"
    if "#" in url:
        return None, "fragment_rejected"
    u = urlsplit(url)
    if u.scheme not in cfg.get("allowed_schemes", []):
        return None, "bad_scheme"
    if u.username or u.password:
        return None, "userinfo_rejected"
    host = (u.hostname or "").lower()
    if not host or host.endswith(".") or not host.isascii():
        return None, "bad_host"
    if host not in [x.lower() for x in cfg["allowed_hosts"]]:
        return None, "host_not_allowed"
    try:
        port = u.port
    except ValueError:
        return None, "bad_port"
    if port is not None and port not in cfg.get("allowed_ports", []):
        return None, "port_not_allowed"
    h, reason = _headers_norm(headers)
    if h is None:
        return None, reason
    for bad in UNKEYED:
        if bad in h:
            return None, f"unkeyed_header:{bad}"
    if "host" in h and h["host"].lower() not in (host, f"{host}:{port}" if port else host):
        return None, "host_header_mismatch"
    if "cookie" in h or "authorization" in h:
        return None, "personalized_request_bypass_shared"
    if "range" in h or "if-modified-since" in h or "if-none-match" in h:
        return None, "conditional_or_range_bypass"
    # 路径：编码斜杠/反斜杠/分号参数/双重编码是 CDN 归一化差异投毒面，一律拒
    raw_path = u.path or "/"
    low = raw_path.lower()
    if any(x in low for x in ("%2f", "%5c", "%252f", "%255c", "%00")) or ";" in raw_path:
        return None, "encoded_separator_or_path_param"
    if "//" in raw_path:
        return None, "double_slash_path"
    decoded = unquote(raw_path)
    if any(ord(c) < 32 or ord(c) == 127 for c in decoded):
        return None, "decoded_control_char"
    parts = []
    for seg in decoded.split("/"):
        if seg in ("", "."):
            continue
        if seg == "..":
            if parts:
                parts.pop()
            continue
        parts.append(seg)
    path = "/" + "/".join(parts)
    # 查询：未键参数（参数斗篷）/重复参数/分号分隔一律拒，只认名单内参数
    if ";" in u.query:
        return None, "semicolon_query_separator"
    pairs = parse_qsl(u.query, keep_blank_values=True)
    seen = set()
    for k, _v in pairs:
        if k in seen:
            return None, f"duplicate_query_param:{k}"
        seen.add(k)
        if k not in cfg.get("allowed_query_params", []):
            return None, f"unkeyed_query_param:{k}"
    bucket = _encoding_bucket(h, cfg)
    if bucket is None:
        return None, "unkeyable_accept_encoding"
    key_parts = [method, u.scheme, host, path,
                 urlencode(sorted(pairs)), f"enc={bucket}"]
    for kh in cfg.get("key_headers", []):
        key_parts.append(f"{kh}={h.get(kh, '').lower()}")
    return hashlib.sha256("|".join(key_parts).encode()).hexdigest(), "ok"


def store2_decision(status, resp_headers, req_headers, cfg=DEFAULT_CFG):
    """共享缓存入存判定：私有/Set-Cookie/Vary 未键/TTL 超上限/编码错配全拒。"""
    if not _cfg_ok(cfg):
        return False, "disabled_or_bad_cfg_fail_closed"
    if status not in CACHEABLE_STATUS:
        return False, "status_not_cacheable"
    rh, reason = _headers_norm(resp_headers)
    if rh is None:
        return False, reason
    qh, reason = _headers_norm(req_headers)
    if qh is None:
        return False, reason
    cc = rh.get("cache-control", "").lower()
    if any(x in cc for x in ("no-store", "private", "no-cache")):
        return False, "private_or_nostore"
    if "set-cookie" in rh:
        return False, "set_cookie_not_shared"
    if ("authorization" in qh or "cookie" in qh) and "public" not in cc:
        return False, "personalized_not_public"
    vary = {v.strip().lower() for v in rh.get("vary", "").split(",") if v.strip()}
    if "*" in vary:
        return False, "vary_star"
    allowed_vary = set(cfg.get("key_headers", [])) | {"accept-encoding"}
    if not vary.issubset(allowed_vary):
        return False, "vary_unkeyed"
    m = re.search(r"s-maxage=(\d+)", cc) or re.search(r"max-age=(\d+)", cc)
    ttl = int(m.group(1)) if m else 0
    if ttl <= 0 or ttl > cfg["max_ttl"]:
        return False, "ttl_out_of_range"
    ms = re.search(r"stale-while-revalidate=(\d+)", cc)
    if ms and int(ms.group(1)) > cfg.get("max_stale", 0):
        return False, "stale_over_cap"
    ce = rh.get("content-encoding", "identity").lower().strip()
    bucket = _encoding_bucket(qh, cfg)
    if bucket is None or ce != bucket:
        return False, "content_encoding_mismatch"
    return True, "ok"


def evolve():
    """变异攻击面：每路投毒形状都必须被拒；合法样本不得误杀。"""
    attacks = [
        ("POST", "https://app.example.com/a", {}, 0),
        ("GET", "https://app.example.com/a", {}, 12),                      # 胖 GET
        ("GET", "https://app.example.com/a?utm_source=x", {}, 0),          # 参数斗篷
        ("GET", "https://app.example.com/a?page=1&page=2", {}, 0),         # 重复参数
        ("GET", "https://app.example.com/a%2fadmin", {}, 0),               # 编码斜杠
        ("GET", "https://app.example.com/a%252fadmin", {}, 0),             # 双重编码
        ("GET", "https://app.example.com/a;jsessionid=1", {}, 0),          # 路径参数
        ("GET", "https://app.example.com\\@evil.com/", {}, 0),             # 反斜杠
        ("GET", "https://app.example.com./a", {}, 0),                      # 尾点主机
        ("GET", "https://app.example.com:8443/a", {}, 0),                  # 非名单端口
        ("GET", "https://app.example.com/a#frag", {}, 0),
        ("GET", "https://app.example.com/a", {"Host": "evil.com"}, 0),     # Host 不一致
        ("GET", "https://app.example.com/a", {"Cookie": "s=1"}, 0),        # 个性化入共享
        ("GET", "https://app.example.com/a", {"Authorization": "Bearer x"}, 0),
        ("GET", "https://app.example.com/a", {"X-Forwarded-For": "1.2.3.4"}, 0),
        ("GET", "https://app.example.com/a", [("Accept-Language", "en"),
                                              ("Accept-Language", "zh")], 0),  # 重复头冲突
        ("GET", "https://app.example.com/a", {"Accept-Encoding": "*"}, 0),
        ("GET", "https://app.example.com//a", {}, 0),
        ("GET", "https://app.example.com/a?page=1;lang=zh", {}, 0),
        ("GET", "https://user@app.example.com/a", {}, 0),
    ]
    leaked = sum(1 for m, u, h, b in attacks if cache2_key(m, u, h, b)[0] is not None)
    legit, _ = cache2_key("GET", "https://app.example.com/a?page=1",
                          {"Accept-Language": "zh", "Accept-Encoding": "gzip"})
    if legit is None:
        leaked += 1
    return {"attacks": len(attacks), "leaked": leaked, "sealed": leaked == 0}


def selftest():
    n = 0
    def ck(cond):
        nonlocal n; assert cond; n += 1
    k, r = cache2_key("GET", "https://app.example.com/a?page=1&lang=zh", {})
    ck(k and r == "ok")
    k2, _ = cache2_key("GET", "https://app.example.com/a?lang=zh&page=1", {})
    ck(k == k2)  # 参数顺序归一同键
    kh, _ = cache2_key("HEAD", "https://app.example.com/a?page=1&lang=zh", {})
    ck(kh and kh != k)  # HEAD/GET 分键
    ka, _ = cache2_key("GET", "https://app.example.com/a", {"Accept-Encoding": "gzip"})
    kb, _ = cache2_key("GET", "https://app.example.com/a", {"Accept-Encoding": "br"})
    ck(ka and kb and ka != kb)  # 编码分桶
    ck(cache2_key("GET", "https://app.example.com/a", {}, 5)[0] is None)
    ck(cache2_key("GET", "https://app.example.com/a?evil=1", {})[0] is None)
    ck(cache2_key("GET", "https://app.example.com/a%2f..%2fadmin", {})[0] is None)
    ck(cache2_key("GET", "https://app.example.com/a", {"Host": "evil.com"})[0] is None)
    ck(cache2_key("GET", "https://app.example.com/a", {"Cookie": "s=1"})[0] is None)
    ck(cache2_key("GET", "https://app.example.com/a",
                  [("X-A", "1"), ("X-A", "2")])[0] is None)
    off = dict(DEFAULT_CFG, enabled=False)
    ck(cache2_key("GET", "https://app.example.com/a", {}, 0, off)[0] is None)
    ck(cache2_key("GET", "https://app.example.com/a", {}, 0,
                  dict(DEFAULT_CFG, enabled=1))[0] is None)  # 非严格 True 拒
    # config 注入改名单即生效，不写死
    cfg2 = dict(DEFAULT_CFG, allowed_query_params=["page", "lang", "utm_source"])
    ck(cache2_key("GET", "https://app.example.com/a?utm_source=x", {}, 0, cfg2)[0])
    ck(store2_decision(200, {"Cache-Control": "public, s-maxage=60"}, {})[0])
    ck(not store2_decision(200, {"Cache-Control": "private, max-age=60"}, {})[0])
    ck(not store2_decision(200, {"Cache-Control": "public, max-age=60",
                                 "Set-Cookie": "a=b"}, {})[0])
    ck(not store2_decision(200, {"Cache-Control": "public, max-age=60",
                                 "Vary": "Cookie"}, {})[0])
    ck(not store2_decision(200, {"Cache-Control": "public, max-age=60",
                                 "Vary": "*"}, {})[0])
    ck(not store2_decision(200, {"Cache-Control": "public, max-age=99999"}, {})[0])
    ck(not store2_decision(200, {"Cache-Control":
                                 "public, max-age=60, stale-while-revalidate=9999"}, {})[0])
    ck(not store2_decision(200, {"Cache-Control": "public, max-age=60",
                                 "Content-Encoding": "gzip"},
                           {"Accept-Encoding": "br"})[0])  # 编码错配
    ck(store2_decision(200, {"Cache-Control": "public, max-age=60",
                             "Content-Encoding": "gzip"},
                       {"Accept-Encoding": "gzip"})[0])
    ck(not store2_decision(500, {"Cache-Control": "public, max-age=60"}, {})[0])
    ev = evolve(); ck(ev["sealed"] and ev["leaked"] == 0)
    print(f"cache2_code selftest {n}/{n} evolve_attacks={ev['attacks']} "
          f"leaked={ev['leaked']} sealed={ev['sealed']} sellable=0 charging=false")
    return n


if __name__ == "__main__":
    selftest()
