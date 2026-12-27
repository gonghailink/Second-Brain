#!/usr/bin/env python3
"""CORS 堵死代码 · 自适应进化堵漏洞 (本地准备, 未部署)

图纸行: CORS 跨域堵死。
规矩:
- 开关默认关 fail-closed: 无 config / cors_enabled 非严格 True 一律拒跨域。
- Origin 白名单精确匹配 (scheme+host+port), 通配 * 永不放行带凭证请求,
  白名单里写 * 也拒 (防误配)。
- 带凭证 (credentials) 时 ACAO 绝不为 *, 必须回显精确白名单 Origin,
  且 Allow-Credentials 只对白名单 Origin 发。
- Origin 规范化: 大小写 host、默认端口、尾斜杠、空 Origin、null Origin、
  多 Origin 头 (空格/逗号拼接) 一律拒; 子域不自动放行 (evil.example.com
  不等于 example.com, example.com.evil.com 更拒)。
- 预检 (OPTIONS): 方法/请求头白名单, 私有网络访问 (PNA) 默认拒,
  Max-Age 走 config 不写死。
- Vary: Origin 必带, 防缓存投毒。
- 进化面: 变异攻击多路试打, 全堵才 sealed, 漏过记教训遗传。
sellable=0, charging=false, 真数未翻。
"""
from urllib.parse import urlparse

DEFAULT_CONFIG = {
    "cors_enabled": False,
    "allowed_origins": [],
    "allowed_methods": ["GET", "POST"],
    "allowed_headers": ["content-type", "authorization"],
    "allow_credentials": False,
    "max_age": 600,
    "allow_private_network": False,
}


def _norm_origin(origin):
    """规范化 Origin, 坏形状返回 None。"""
    if not isinstance(origin, str) or not origin:
        return None
    if origin.strip() != origin or " " in origin or "," in origin:
        return None  # 多 Origin / 空白拼接
    if origin == "null":
        return None  # 沙箱/文件 null origin 永不放行
    p = urlparse(origin)
    if p.scheme not in ("http", "https") or not p.hostname:
        return None
    if p.path not in ("", "/") or p.query or p.fragment or p.username or p.password:
        return None
    host = p.hostname.lower()
    port = p.port
    default = 443 if p.scheme == "https" else 80
    if port and port != default:
        return f"{p.scheme}://{host}:{port}"
    return f"{p.scheme}://{host}"


def check_cors(origin, method="GET", request_headers=None, credentials=False,
               private_network=False, config=None):
    """判定一次跨域请求。返回 dict, allowed=False 即堵死。"""
    cfg = dict(DEFAULT_CONFIG)
    if isinstance(config, dict):
        cfg.update(config)
    deny = lambda reason: {"allowed": False, "reason": reason,
                           "headers": {"Vary": "Origin"},
                           "sellable": 0, "charging": False}
    if cfg.get("cors_enabled") is not True:
        return deny("cors_disabled_fail_closed")
    norm = _norm_origin(origin)
    if norm is None:
        return deny("bad_origin_shape")
    allowed = set()
    for o in cfg.get("allowed_origins") or []:
        if o == "*":
            return deny("wildcard_in_allowlist_misconfig")
        n = _norm_origin(o)
        if n:
            allowed.add(n)
    if norm not in allowed:
        return deny("origin_not_allowlisted")
    if private_network and cfg.get("allow_private_network") is not True:
        return deny("private_network_denied")
    headers = {"Access-Control-Allow-Origin": norm, "Vary": "Origin"}
    if credentials:
        if cfg.get("allow_credentials") is not True:
            return deny("credentials_not_allowed")
        headers["Access-Control-Allow-Credentials"] = "true"
    if method.upper() == "OPTIONS":  # 预检
        req_method = (request_headers or {}).get("access-control-request-method", "")
        if req_method.upper() not in [m.upper() for m in cfg["allowed_methods"]]:
            return deny("preflight_method_not_allowed")
        req_hdrs = (request_headers or {}).get("access-control-request-headers", "")
        want = [h.strip().lower() for h in req_hdrs.split(",") if h.strip()]
        if any(h not in [a.lower() for a in cfg["allowed_headers"]] for h in want):
            return deny("preflight_header_not_allowed")
        headers["Access-Control-Allow-Methods"] = ", ".join(cfg["allowed_methods"])
        headers["Access-Control-Allow-Headers"] = ", ".join(cfg["allowed_headers"])
        headers["Access-Control-Max-Age"] = str(int(cfg["max_age"]))
    return {"allowed": True, "reason": "allowlisted_exact_origin",
            "headers": headers, "sellable": 0, "charging": False}


def evolve(config=None):
    """变异攻击试打: 全堵才 sealed。"""
    cfg = dict(DEFAULT_CONFIG)
    if isinstance(config, dict):
        cfg.update(config)
    attacks = [
        ("https://evil.com", {}),
        ("https://app.example.com.evil.com", {}),
        ("https://evilapp.example.com", {}),
        ("null", {}),
        ("https://app.example.com https://evil.com", {}),
        ("https://app.example.com,https://evil.com", {}),
        ("https://app.example.com@evil.com", {}),
        ("https://app.example.com/path", {}),
        ("javascript://app.example.com", {}),
        ("https://app.example.com:8443", {}),
        ("http://app.example.com", {}),  # scheme 降级
    ]
    lessons, leaked = [], []
    for origin, kw in attacks:
        r = check_cors(origin, config=cfg, **kw)
        if r["allowed"]:
            leaked.append(origin)
            lessons.append(f"cors_leak:{origin}")
    return {"sealed": not leaked, "leaked": leaked, "lessons": lessons,
            "attacks": len(attacks)}


def selftest():
    cfg = {"cors_enabled": True,
           "allowed_origins": ["https://app.example.com"],
           "allow_credentials": True, "max_age": 300}
    t = []
    t.append(check_cors("https://app.example.com", config=cfg)["allowed"])
    t.append(not check_cors("https://app.example.com")["allowed"])  # 默认关
    t.append(not check_cors("https://app.example.com",
                            config={**cfg, "cors_enabled": "yes"})["allowed"])
    t.append(not check_cors("https://evil.com", config=cfg)["allowed"])
    t.append(not check_cors("https://sub.app.example.com", config=cfg)["allowed"])
    t.append(not check_cors("null", config=cfg)["allowed"])
    r = check_cors("https://app.example.com", credentials=True, config=cfg)
    t.append(r["allowed"] and r["headers"]["Access-Control-Allow-Origin"]
             == "https://app.example.com"
             and r["headers"]["Access-Control-Allow-Credentials"] == "true")
    t.append(not check_cors("https://app.example.com", credentials=True,
                            config={**cfg, "allow_credentials": False})["allowed"])
    t.append(not check_cors("https://app.example.com",
                            config={**cfg, "allowed_origins": ["*"]})["allowed"])
    pre = check_cors("https://app.example.com", method="OPTIONS", config=cfg,
                     request_headers={"access-control-request-method": "POST",
                                      "access-control-request-headers": "content-type"})
    t.append(pre["allowed"] and pre["headers"]["Access-Control-Max-Age"] == "300")
    t.append(not check_cors("https://app.example.com", method="OPTIONS", config=cfg,
                            request_headers={"access-control-request-method": "DELETE"})["allowed"])
    t.append(not check_cors("https://app.example.com", private_network=True,
                            config=cfg)["allowed"])
    t.append(check_cors("https://APP.example.com:443", config=cfg)["allowed"])
    ev = evolve(cfg)
    t.append(ev["sealed"] and ev["leaked"] == [])
    passed = sum(1 for x in t if x)
    print(f"cors_code selftest {passed}/{len(t)}")
    return passed == len(t)


if __name__ == "__main__":
    raise SystemExit(0 if selftest() else 1)
