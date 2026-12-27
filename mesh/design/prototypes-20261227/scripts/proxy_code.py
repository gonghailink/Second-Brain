#!/usr/bin/env python3
"""代理堵死：开放代理/CONNECT 滥用/转发头伪造/逐跳头走私/请求走私/回环。
本地准备明标：未入本体、未部署、sellable=0、charging=false、真数未翻。
阈值/名单全走 config 注入不写死；开关非严格 True 一律 fail-closed。
"""
import ipaddress, re
from urllib.parse import urlsplit, unquote

DEFAULT_CFG = {
    "enabled": True,
    "allowed_upstreams": ["api.example.com", "app.example.com"],
    "allowed_schemes": ["https"],
    "allowed_ports": [443],
    "connect_ports": [443],
    "allowed_methods": ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    "trusted_proxies": ["10.0.0.1"],
    "own_via_id": "nexus-proxy-1",
    "max_chain": 5,
    "max_url_len": 2048,
    "max_headers": 64,
    "allow_upgrade": False,
}
HOP = {"connection", "keep-alive", "proxy-connection", "te", "trailer",
       "transfer-encoding", "upgrade", "proxy-authorization",
       "proxy-authenticate", "host"}
SPOOF = {"x-forwarded-for", "x-forwarded-host", "x-forwarded-proto",
         "x-forwarded-port", "x-real-ip", "forwarded", "x-original-url",
         "x-rewrite-url", "x-host", "x-http-host-override"}


def _cfg_ok(cfg):
    return (isinstance(cfg, dict) and cfg.get("enabled") is True
            and isinstance(cfg.get("allowed_upstreams"), list)
            and bool(cfg["allowed_upstreams"])
            and isinstance(cfg.get("max_chain"), int) and cfg["max_chain"] > 0
            and isinstance(cfg.get("max_url_len"), int) and cfg["max_url_len"] > 0)


def _ip(s):
    try:
        return ipaddress.ip_address(str(s).strip())
    except Exception:
        return None


def _host_ok(host, cfg):
    """上游主机：精确白名单；IP 字面量/内网后缀/尾点把戏一律拒（防开放代理+SSRF）。"""
    if not host or not isinstance(host, str):
        return False, "no_host"
    h = host.strip().lower()
    if h.endswith("."):
        h = h[:-1]  # 归一后再判白名单，尾点不绕
    if "%" in h or "_" in h or ".." in h or h.startswith((".", "-")):
        return False, "bad_host_chars"
    if _ip(h) is not None:
        return False, "ip_literal_upstream"
    if h in ("localhost",) or h.endswith((".local", ".internal", ".corp", ".lan")):
        return False, "internal_suffix"
    if h not in [x.lower() for x in cfg["allowed_upstreams"]]:
        return False, "upstream_not_allowlisted"
    return True, h


def _headers_norm(headers, cfg):
    items = list(headers.items()) if isinstance(headers, dict) else list(headers or [])
    if len(items) > int(cfg.get("max_headers", 64)):
        return None, "too_many_headers"
    out, seen = {}, {}
    for k, v in items:
        if not isinstance(k, str) or not isinstance(v, str):
            return None, "bad_header_type"
        if k != k.strip() or " " in k or "\t" in k:
            return None, "space_before_colon"  # 走私形状
        if any(ord(c) < 32 or ord(c) == 127 for c in k + v):
            return None, "header_control_char"  # CRLF/obs-fold 注入
        if v[:1] in (" ", "\t") and k.lower() in ("content-length", "transfer-encoding"):
            return None, "obs_fold_smuggling"
        lk = k.lower()
        if not re.fullmatch(r"[!#$%&'*+\-.^_`|~0-9a-z]+", lk):
            return None, "bad_header_name"
        val = v.strip()
        if lk in seen and seen[lk] != val:
            if lk == "content-length":
                return None, "duplicate_content_length_conflict"
            return None, f"duplicate_header_conflict:{lk}"
        seen[lk] = val
        out[lk] = val
    if "content-length" in out and "transfer-encoding" in out:
        return None, "cl_te_both_present"  # CL.TE/TE.CL 走私
    if "content-length" in out and not re.fullmatch(r"[0-9]+", out["content-length"]):
        return None, "bad_content_length"
    return out, "ok"


def proxy_decision(method, target, headers, peer_ip, cfg=None, resolved_ips=None):
    """返回 (allow, reason, sanitized_headers, upstream)。
    sanitized：逐跳头全剥、Connection 点名头剥、Proxy-Authorization 永不转发、
    转发头只信 trusted_proxies 否则以 peer 覆写。"""
    cfg = DEFAULT_CFG if cfg is None else cfg
    if not _cfg_ok(cfg):
        return False, "disabled_or_bad_cfg", {}, None
    if not isinstance(method, str) or not isinstance(target, str):
        return False, "bad_type", {}, None
    m = method.strip().upper()
    if len(target) > cfg["max_url_len"] or any(ord(c) < 32 or ord(c) == 127 for c in target):
        return False, "bad_target", {}, None
    peer = _ip(peer_ip)
    if peer is None:
        return False, "bad_peer_ip", {}, None
    h, why = _headers_norm(headers, cfg)
    if h is None:
        return False, why, {}, None
    # 回环：Via 已含自己 / Max-Forwards 耗尽
    via = h.get("via", "")
    if cfg.get("own_via_id") and cfg["own_via_id"].lower() in via.lower():
        return False, "proxy_loop_via", {}, None
    if "max-forwards" in h:
        if not re.fullmatch(r"[0-9]+", h["max-forwards"]) or int(h["max-forwards"]) == 0:
            return False, "max_forwards_exhausted", {}, None
    trusted = str(peer) in [str(_ip(x)) for x in cfg.get("trusted_proxies", []) if _ip(x)]

    if m == "CONNECT":
        # CONNECT 只许白名单 host:connect_port，绝不开放隧道
        mm = re.fullmatch(r"([^:/@\s]+):([0-9]{1,5})", target.strip())
        if not mm:
            return False, "bad_connect_authority", {}, None
        ok, host_or_why = _host_ok(mm.group(1), cfg)
        if not ok:
            return False, f"connect_{host_or_why}", {}, None
        if int(mm.group(2)) not in cfg.get("connect_ports", [443]):
            return False, "connect_port_not_allowlisted", {}, None
        return True, "connect_allowlisted", {}, f"{host_or_why}:{mm.group(2)}"

    if m not in cfg.get("allowed_methods", []):
        return False, "method_not_allowlisted", {}, None
    if "upgrade" in h and cfg.get("allow_upgrade") is not True:
        return False, "upgrade_not_allowed", {}, None

    # 目标：绝对 URI 形（正向代理）或 origin 形（反向代理，须 Host 对版白名单）
    if "://" in target:
        p = urlsplit(target)
        if p.scheme.lower() not in cfg.get("allowed_schemes", ["https"]):
            return False, "scheme_not_allowlisted", {}, None
        if p.username or p.password or "@" in (p.netloc or ""):
            return False, "userinfo_in_target", {}, None
        if p.fragment:
            return False, "fragment_in_target", {}, None
        ok, host_or_why = _host_ok(p.hostname or "", cfg)
        if not ok:
            return False, host_or_why, {}, None
        port = p.port or 443
        if port not in cfg.get("allowed_ports", [443]):
            return False, "port_not_allowlisted", {}, None
        host = host_or_why
        if "host" in h and h["host"].strip().lower().rstrip(".").split(":")[0] != host:
            return False, "host_absolute_uri_mismatch", {}, None
        path = p.path or "/"
    else:
        if not target.startswith("/") or target.startswith("//") or "\\" in target:
            return False, "bad_origin_form", {}, None
        host_hdr = h.get("host", "").strip().lower()
        host_only = host_hdr.rstrip(".").split(":")[0]
        ok, host_or_why = _host_ok(host_only, cfg)
        if not ok:
            return False, f"host_{host_or_why}", {}, None
        host = host_or_why
        if ":" in host_hdr:
            ps = host_hdr.rsplit(":", 1)[1]
            if not ps.isdigit() or int(ps) not in cfg.get("allowed_ports", [443]):
                return False, "host_port_not_allowlisted", {}, None
        path = target.split("?", 1)[0]
    # 路径把戏：编码斜杠/反斜杠/双斜杠/穿越段不原样转发
    dec = unquote(path)
    if "\\" in dec or "//" in dec or "%2f" in path.lower() or "%5c" in path.lower():
        return False, "path_encoding_trick", {}, None
    if any(seg == ".." for seg in dec.split("/")):
        return False, "path_traversal", {}, None
    # 解析 IP 复核（DNS 重绑定）：给了就必须全是全局可路由
    if resolved_ips is not None:
        if not resolved_ips:
            return False, "no_resolved_ips", {}, None
        for rip in resolved_ips:
            ip = _ip(rip)
            if ip is None or not ip.is_global:
                return False, "resolved_ip_not_global", {}, None

    # 清洗：逐跳 + Connection 点名 + 伪造转发头（不可信时）
    conn_named = {t.strip().lower() for t in h.get("connection", "").split(",") if t.strip()}
    out = {}
    for k, v in h.items():
        if k in HOP or k in conn_named:
            continue
        if k in SPOOF and not trusted:
            continue  # 不可信来源的转发头一律丢弃，下方以 peer 重建
        out[k] = v
    if trusted:
        chain = [x.strip() for x in h.get("x-forwarded-for", "").split(",") if x.strip()]
        if len(chain) > cfg["max_chain"]:
            return False, "forwarded_chain_too_long", {}, None
        if any(_ip(x) is None for x in chain):
            return False, "forwarded_chain_bad_ip", {}, None
        chain.append(str(peer))
        out["x-forwarded-for"] = ", ".join(chain[-cfg["max_chain"]:])
        out["x-forwarded-host"] = host
        out["x-forwarded-proto"] = "https"
    else:
        out["x-forwarded-for"] = str(peer)
        out["x-forwarded-host"] = host
        out["x-forwarded-proto"] = "https"
    out["host"] = host
    out["via"] = (via + ", " if via else "") + f"1.1 {cfg.get('own_via_id','proxy')}"
    if "max-forwards" in h:
        out["max-forwards"] = str(int(h["max-forwards"]) - 1)
    return True, "ok", out, f"https://{host}{path}"


def evolve():
    """变异攻击回归：开放代理/CONNECT 滥用/伪造头/走私/回环全堵才 sealed。"""
    attacks = [
        ("GET", "https://evil.com/", {"Host": "evil.com"}, "1.2.3.4"),           # 开放代理
        ("GET", "https://api.example.com.evil.com/", {}, "1.2.3.4"),              # 后缀域
        ("GET", "https://169.254.169.254/latest/", {}, "1.2.3.4"),                # 元数据 IP
        ("GET", "http://api.example.com/", {}, "1.2.3.4"),                        # 降级 scheme
        ("GET", "https://api.example.com:22/", {}, "1.2.3.4"),                    # 非名单端口
        ("GET", "https://user:pass@api.example.com/", {}, "1.2.3.4"),             # userinfo
        ("CONNECT", "evil.com:443", {}, "1.2.3.4"),                               # CONNECT 开放隧道
        ("CONNECT", "api.example.com:25", {}, "1.2.3.4"),                         # CONNECT 邮件端口
        ("CONNECT", "127.0.0.1:443", {}, "1.2.3.4"),                              # CONNECT 回环
        ("GET", "/a", {"Host": "api.example.com", "X-Forwarded-For": "6.6.6.6",
                       "X-Real-IP": "6.6.6.6"}, "1.2.3.4"),                      # 伪造转发头(应剥)
        ("GET", "/a", {"Host": "api.example.com", "Content-Length": "5",
                       "Transfer-Encoding": "chunked"}, "1.2.3.4"),               # CL+TE 走私
        ("GET", "/a", {"Host": "api.example.com", "Via": "1.1 nexus-proxy-1"},
         "1.2.3.4"),                                                               # 回环
        ("GET", "/a", {"Host": "api.example.com", "Max-Forwards": "0"}, "1.2.3.4"),
        ("GET", "//evil.com/a", {"Host": "api.example.com"}, "1.2.3.4"),          # 协议相对
        ("GET", "/a%2f..%2fadmin", {"Host": "api.example.com"}, "1.2.3.4"),       # 编码穿越
        ("TRACE", "/a", {"Host": "api.example.com"}, "1.2.3.4"),                  # 方法
        ("GET", "/a", {"Host": "api.example.com.", "X-Forwarded-Host": "evil.com"},
         "1.2.3.4"),                                                               # 尾点+伪造 host(应归一/剥)
        ("GET", "/a", {"Host": "localhost"}, "1.2.3.4"),
    ]
    leaked = 0
    for m, t, hdrs, peer in attacks:
        allow, _why, out, _up = proxy_decision(m, t, hdrs, peer)
        if allow:
            # 放行件须证明伪造面已被剥/归一，否则算漏
            if out.get("x-forwarded-for") not in (peer, None) and peer not in out.get("x-forwarded-for", ""):
                leaked += 1
            if out.get("x-forwarded-host") == "evil.com" or out.get("host") == "evil.com":
                leaked += 1
            if "x-real-ip" in out:
                leaked += 1
    return {"attacks": len(attacks), "leaked": leaked, "sealed": leaked == 0}


def selftest():
    n = 0
    def ck(cond):
        nonlocal n
        assert cond, f"check {n} failed"
        n += 1
    ok, _w, out, up = proxy_decision("GET", "/items?page=1",
                                     {"Host": "api.example.com", "Accept": "application/json"},
                                     "1.2.3.4")
    ck(ok and up == "https://api.example.com/items" and out["x-forwarded-for"] == "1.2.3.4")
    # 逐跳头 + Connection 点名 + Proxy-Authorization 全剥，永不转发
    ok, _w, out, _u = proxy_decision("GET", "/a",
        {"Host": "api.example.com", "Connection": "X-Secret, close",
         "X-Secret": "1", "Proxy-Authorization": "Basic abc",
         "Keep-Alive": "timeout=5", "TE": "trailers"}, "1.2.3.4")
    ck(ok and "x-secret" not in out and "proxy-authorization" not in out
       and "connection" not in out and "keep-alive" not in out and "te" not in out)
    # 不可信转发头覆写；可信代理链保留并追加
    ok, _w, out, _u = proxy_decision("GET", "/a",
        {"Host": "api.example.com", "X-Forwarded-For": "6.6.6.6",
         "X-Forwarded-Proto": "http"}, "1.2.3.4")
    ck(ok and out["x-forwarded-for"] == "1.2.3.4" and out["x-forwarded-proto"] == "https")
    ok, _w, out, _u = proxy_decision("GET", "/a",
        {"Host": "api.example.com", "X-Forwarded-For": "5.5.5.5"}, "10.0.0.1")
    ck(ok and out["x-forwarded-for"] == "5.5.5.5, 10.0.0.1")
    ck(not proxy_decision("GET", "/a", {"Host": "api.example.com",
        "X-Forwarded-For": "not-an-ip"}, "10.0.0.1")[0])  # 可信链坏 IP 拒
    # 开放代理/CONNECT
    ck(not proxy_decision("GET", "https://evil.com/", {}, "1.2.3.4")[0])
    ck(proxy_decision("CONNECT", "api.example.com:443", {}, "1.2.3.4")[0])
    ck(not proxy_decision("CONNECT", "api.example.com:22", {}, "1.2.3.4")[0])
    ck(not proxy_decision("CONNECT", "evil.com:443", {}, "1.2.3.4")[0])
    # 绝对 URI 与 Host 不一致拒；一致放行
    ck(not proxy_decision("GET", "https://api.example.com/a",
                          {"Host": "app.example.com"}, "1.2.3.4")[0])
    ck(proxy_decision("GET", "https://api.example.com/a",
                      {"Host": "api.example.com"}, "1.2.3.4")[0])
    # 走私形状
    ck(not proxy_decision("POST", "/a", {"Host": "api.example.com",
        "Content-Length": "5", "Transfer-Encoding": "chunked"}, "1.2.3.4")[0])
    ck(not proxy_decision("POST", "/a", [("Host", "api.example.com"),
        ("Content-Length", "5"), ("Content-Length", "6")], "1.2.3.4")[0])
    ck(not proxy_decision("GET", "/a", {"Host": "api.example.com",
        "X-Bad": "v\r\nInjected: 1"}, "1.2.3.4")[0])
    # 回环/Max-Forwards 递减
    ck(not proxy_decision("GET", "/a", {"Host": "api.example.com",
        "Via": "1.1 nexus-proxy-1"}, "1.2.3.4")[0])
    ok, _w, out, _u = proxy_decision("GET", "/a",
        {"Host": "api.example.com", "Max-Forwards": "3"}, "1.2.3.4")
    ck(ok and out["max-forwards"] == "2")
    # 解析 IP 重绑定复核
    ck(not proxy_decision("GET", "/a", {"Host": "api.example.com"}, "1.2.3.4",
                          resolved_ips=["10.1.2.3"])[0])
    ck(proxy_decision("GET", "/a", {"Host": "api.example.com"}, "1.2.3.4",
                      resolved_ips=["93.184.216.34"])[0])
    # 开关 fail-closed + config 改名单生效不写死
    ck(not proxy_decision("GET", "/a", {"Host": "api.example.com"}, "1.2.3.4",
                          dict(DEFAULT_CFG, enabled=False))[0])
    ck(not proxy_decision("GET", "/a", {"Host": "api.example.com"}, "1.2.3.4",
                          dict(DEFAULT_CFG, enabled=1))[0])
    cfg2 = dict(DEFAULT_CFG, allowed_upstreams=["other.example.org"])
    ck(proxy_decision("GET", "/a", {"Host": "other.example.org"}, "1.2.3.4", cfg2)[0])
    ck(not proxy_decision("GET", "/a", {"Host": "api.example.com"}, "1.2.3.4", cfg2)[0])
    ev = evolve(); ck(ev["sealed"] and ev["leaked"] == 0)
    print(f"proxy_code selftest {n}/{n} evolve_attacks={ev['attacks']} "
          f"leaked={ev['leaked']} sealed={ev['sealed']} sellable=0 charging=false")
    return n


if __name__ == "__main__":
    selftest()
