#!/usr/bin/env python3
"""重定向堵死代码 · 自适应进化堵漏洞 (本地准备, 未部署)

图纸行: 开放重定向 (open redirect) 堵死。
规矩:
- 开关默认关 fail-closed: 无 config / redirect_enabled 非严格 True 一律拒。
- 站内跳转只许单斜杠绝对路径 (/dashboard), 协议相对 //evil.com、
  反斜杠 /\\evil.com、裸相对路径、点段穿越一律拒。
- 站外跳转只许 https + 白名单精确 origin (scheme+host+port),
  子域不自动放行, scheme 降级 http 默认拒, 带凭证/@混淆拒,
  非标准端口不在白名单拒, 白名单写 * 判误配拒。
- 危险 scheme (javascript:/data:/vbscript:/file:/blob:) 一律拒;
  百分号编码/双重编码绕过先反复解码再判; 空白/制表/换行/CRLF
  头注入、控制符、反斜杠一律拒 (浏览器会剥离空白再解析)。
- 非 ASCII 主机 (同形字) 拒, 只认白名单里的 punycode 精确形。
- 重定向链逐跳复检: 跳数上限走 config 不写死, 环路拒,
  https->http 降级拒, 任一跳出白名单整链拒。
- 进化面: 变异攻击多路试打, 全堵才 sealed, 漏过记教训遗传。
sellable=0, charging=false, 真数未翻。
"""
import re
from urllib.parse import unquote, urlparse

DEFAULT_CONFIG = {
    "redirect_enabled": False,
    "allowed_origins": [],
    "allow_http_external": False,
    "allow_bare_relative": False,
    "max_hops": 5,
}

_DANGEROUS_SCHEMES = ("javascript", "data", "vbscript", "file", "blob",
                      "about", "chrome", "view-source")


def _fully_decode(s, rounds=4):
    """反复百分号解码, 防双重编码绕过。"""
    for _ in range(rounds):
        d = unquote(s)
        if d == s:
            break
        s = d
    return s


def _norm_origin(origin):
    """规范化白名单 origin, 坏形状返回 None。"""
    if not isinstance(origin, str) or not origin:
        return None
    if any(ord(c) < 0x21 or ord(c) == 0x7f for c in origin) or "\\" in origin:
        return None
    p = urlparse(origin)
    if p.scheme not in ("http", "https") or not p.hostname:
        return None
    if p.path not in ("", "/") or p.query or p.fragment or p.username or p.password:
        return None
    host = p.hostname.lower()
    if not host.isascii():
        return None
    try:
        port = p.port
    except ValueError:
        return None
    default = 443 if p.scheme == "https" else 80
    if port and port != default:
        return f"{p.scheme}://{host}:{port}"
    return f"{p.scheme}://{host}"


def _deny(reason):
    return {"allowed": False, "reason": reason, "target": None,
            "sellable": 0, "charging": False}


def check_redirect(target, config=None):
    """判定一次重定向目标。allowed=False 即堵死, 不回显危险目标。"""
    cfg = dict(DEFAULT_CONFIG)
    if isinstance(config, dict):
        cfg.update(config)
    if cfg.get("redirect_enabled") is not True:
        return _deny("redirect_disabled_fail_closed")
    if not isinstance(target, str) or not target:
        return _deny("empty_target")
    # 浏览器剥离空白/制表/换行再解析: 含之即拒, 防 CRLF 头注入
    if any(ord(c) < 0x21 or ord(c) == 0x7f for c in target):
        return _deny("whitespace_or_control_in_target")
    if "\\" in target:
        return _deny("backslash_in_target")
    decoded = _fully_decode(target)
    if any(ord(c) < 0x21 or ord(c) == 0x7f for c in decoded) or "\\" in decoded:
        return _deny("encoded_control_or_backslash")
    low = decoded.lower()
    for scheme in _DANGEROUS_SCHEMES:
        if low.startswith(scheme + ":"):
            return _deny("dangerous_scheme")
    # 编码后现形协议相对 / scheme 混淆
    if decoded.startswith("//"):
        return _deny("protocol_relative_denied")
    if re.match(r"^[a-z][a-z0-9+.-]*:", low) and not low.startswith(("http://", "https://")):
        return _deny("non_http_scheme_denied")
    if low.startswith(("http:", "https:")) and not low.startswith(("http://", "https://")):
        return _deny("scheme_slash_confusion")

    # 站内: 单斜杠绝对路径
    if target.startswith("/"):
        if target.startswith("//"):
            return _deny("protocol_relative_denied")
        path = decoded.split("?", 1)[0].split("#", 1)[0]
        if any(seg in (".", "..") for seg in path.split("/")):
            return _deny("dot_segment_traversal")
        return {"allowed": True, "reason": "same_site_absolute_path",
                "target": target, "sellable": 0, "charging": False}

    # 裸相对路径: 默认拒, config 明开才放行且不许穿越/冒号
    if not low.startswith(("http://", "https://")):
        if cfg.get("allow_bare_relative") is not True:
            return _deny("bare_relative_denied")
        if ":" in decoded.split("/", 1)[0] or ".." in decoded.split("/"):
            return _deny("bare_relative_traversal_or_scheme")
        return {"allowed": True, "reason": "bare_relative_allowed_by_config",
                "target": target, "sellable": 0, "charging": False}

    # 站外: https + 白名单精确 origin
    p = urlparse(target)
    if p.username or p.password or "@" in (p.netloc or ""):
        return _deny("userinfo_in_target")
    if not p.hostname or not p.hostname.isascii():
        return _deny("non_ascii_or_missing_host")
    if p.scheme == "http" and cfg.get("allow_http_external") is not True:
        return _deny("http_downgrade_denied")
    allowed = set()
    for o in cfg.get("allowed_origins") or []:
        if o == "*":
            return _deny("wildcard_in_allowlist_misconfig")
        n = _norm_origin(o)
        if n:
            allowed.add(n)
    origin = _norm_origin(f"{p.scheme}://{p.netloc}")
    if origin is None or origin not in allowed:
        return _deny("origin_not_allowlisted")
    return {"allowed": True, "reason": "allowlisted_exact_origin",
            "target": target, "sellable": 0, "charging": False}


def check_chain(targets, config=None):
    """重定向链逐跳复检: 跳数/环路/降级/出白名单任一即整链拒。"""
    cfg = dict(DEFAULT_CONFIG)
    if isinstance(config, dict):
        cfg.update(config)
    if not isinstance(targets, (list, tuple)) or not targets:
        return _deny("empty_chain")
    try:
        max_hops = int(cfg.get("max_hops", 5))
    except (TypeError, ValueError):
        return _deny("bad_max_hops_config")
    if max_hops < 1 or len(targets) > max_hops:
        return _deny("too_many_hops")
    seen, prev_scheme = set(), None
    for t in targets:
        r = check_redirect(t, config=cfg)
        if not r["allowed"]:
            return _deny(f"hop_denied:{r['reason']}")
        if t in seen:
            return _deny("redirect_loop")
        seen.add(t)
        scheme = urlparse(t).scheme or "same-site"
        if prev_scheme == "https" and scheme == "http":
            return _deny("chain_scheme_downgrade")
        if scheme in ("http", "https"):
            prev_scheme = scheme
    return {"allowed": True, "reason": "chain_ok", "target": targets[-1],
            "hops": len(targets), "sellable": 0, "charging": False}


def evolve(config=None):
    """变异攻击试打: 全堵才 sealed。"""
    cfg = dict(DEFAULT_CONFIG)
    if isinstance(config, dict):
        cfg.update(config)
    attacks = [
        "//evil.com/phish",
        "/\\evil.com",
        "\\\\evil.com",
        "https://evil.com",
        "https://app.example.com.evil.com",
        "https://evilapp.example.com",
        "https://app.example.com@evil.com",
        "http://app.example.com",          # scheme 降级
        "javascript:alert(1)",
        "data:text/html,<script>1</script>",
        "%2f%2fevil.com",                  # 编码协议相对
        "%252f%252fevil.com",              # 双重编码
        "/%2e%2e/admin",                   # 编码穿越
        "https:/\\evil.com",
        "https:evil.com",
        "java\tscript:alert(1)",
        "/ok\r\nLocation: https://evil.com",
        "https://app.example.com:8443",    # 非白名单端口
        "dashboard",                       # 裸相对默认拒
        "https://аpp.example.com",         # 同形字主机 (西里尔 а)
    ]
    lessons, leaked = [], []
    for a in attacks:
        if check_redirect(a, config=cfg)["allowed"]:
            leaked.append(a)
            lessons.append(f"redirect_leak:{a}")
    return {"sealed": not leaked, "leaked": leaked, "lessons": lessons,
            "attacks": len(attacks)}


def selftest():
    cfg = {"redirect_enabled": True,
           "allowed_origins": ["https://app.example.com"],
           "max_hops": 3}
    t = []
    t.append(check_redirect("/dashboard", config=cfg)["allowed"])
    t.append(check_redirect("/a/b?next=1#frag", config=cfg)["allowed"])
    t.append(not check_redirect("/dashboard")["allowed"])  # 默认关
    t.append(not check_redirect("/dashboard",
                                config={**cfg, "redirect_enabled": "yes"})["allowed"])
    t.append(check_redirect("https://app.example.com/welcome", config=cfg)["allowed"])
    t.append(check_redirect("https://APP.example.com:443/x", config=cfg)["allowed"])
    t.append(not check_redirect("https://evil.com", config=cfg)["allowed"])
    t.append(not check_redirect("//evil.com", config=cfg)["allowed"])
    t.append(not check_redirect("http://app.example.com", config=cfg)["allowed"])
    t.append(check_redirect("http://app.example.com",
                            config={**cfg, "allowed_origins": ["http://app.example.com"],
                                    "allow_http_external": True})["allowed"])
    t.append(not check_redirect("https://app.example.com",
                                config={**cfg, "allowed_origins": ["*"]})["allowed"])
    t.append(not check_redirect("dashboard", config=cfg)["allowed"])
    t.append(check_redirect("dashboard",
                            config={**cfg, "allow_bare_relative": True})["allowed"])
    t.append(not check_redirect("../admin",
                                config={**cfg, "allow_bare_relative": True})["allowed"])
    t.append(check_chain(["/a", "/b", "https://app.example.com/c"],
                         config=cfg)["allowed"])
    t.append(not check_chain(["/a", "/b", "/c", "/d"], config=cfg)["allowed"])
    t.append(check_chain(["/a", "/b", "/c", "/d"],
                         config={**cfg, "max_hops": 5})["allowed"])  # config 不写死
    t.append(not check_chain(["/a", "/b", "/a"], config=cfg)["allowed"])  # 环路
    t.append(not check_chain(["https://app.example.com/a", "//evil.com"],
                             config=cfg)["allowed"])
    ev = evolve(cfg)
    t.append(ev["sealed"] and ev["leaked"] == [])
    passed = sum(1 for x in t if x)
    print(f"redirect_code selftest {passed}/{len(t)}")
    return passed == len(t)


if __name__ == "__main__":
    raise SystemExit(0 if selftest() else 1)
