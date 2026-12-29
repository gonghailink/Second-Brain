"""HTTPS 协议闸（生产闸准备，本地样本未部署）。

判定：正式鉴权 production 模式已发 Secure cookie 与 HSTS，但
请求 scheme 从未判定——应用本体是明文 http 服务（只绑回环），
生产靠反向代理终结 TLS；若代理或入口误配成 http，登录密码与
会话 cookie 仍会明文进出，闸面毫无察觉。反之无条件信
X-Forwarded-Proto，攻击者自填 https 即可冒充加密通道。放行前
锁死：转发协议头仅当对端落在可信代理名单（与 client_ip 同一
环境名单）内、且单值单 token 为 http/https 时才认；不可信
对端的转发头一律忽略，重复/逗号链/畸形一律按 http
fail-closed。production（及未知鉴权模式）下除健康/就绪探针
外 scheme 非 https 具名拒绝；local_demo 样本不拦。判定齐
不等于已部署/上线。
硬闸：deployed=False sellable=0 charging=False 真数0/118。
"""
import ipaddress
import json
import sys

import client_ip

PROBE_PATHS = {"/health", "/readyz"}
SCHEMES = {"http", "https"}


def _trusted_peer(peer, trusted):
    try:
        addr = ipaddress.ip_address((peer or "").strip())
    except ValueError:
        return False
    return any(addr in net for net in (trusted or ()))


def resolve(peer, forwarded_proto_values=None, trusted=()):
    """返回 (有效 scheme, 来源标记)。应用本体明文，直连恒 http。"""
    values = list(forwarded_proto_values or [])
    if not _trusted_peer(peer, trusted):
        if values:
            return ("http", "untrusted_forwarded_proto_ignored")
        return ("http", "direct_http")
    if not values:
        return ("http", "trusted_proxy_no_forwarded_proto")
    if len(values) != 1:
        return ("http", "invalid_forwarded_proto_fail_closed")
    token = (values[0] or "").strip().lower()
    if token not in SCHEMES:
        # 逗号链/畸形/未知协议不猜，按 http fail-closed。
        return ("http", "invalid_forwarded_proto_fail_closed")
    return (token, "x_forwarded_proto")


def check(auth_mode, path, peer, forwarded_proto_values=None,
          trusted=()):
    """返回 (是否放行, 具名错误或 None, 有效 scheme)。"""
    scheme, _source = resolve(peer, forwarded_proto_values, trusted)
    if auth_mode == "local_demo":
        return (True, None, scheme)
    clean_path = (path or "").split("?", 1)[0]
    if clean_path in PROBE_PATHS:
        # 探针只证明活着/就绪判定，不带凭证，回环 http 可探。
        return (True, None, scheme)
    if scheme == "https":
        return (True, None, scheme)
    return (False, "https_required_in_production", scheme)


def status():
    """只报定义，不读环境、不解析真实请求。"""
    return {"ok": True, "deployed": False, "online": False,
            "sellable": 0, "charging": False, "purchasable": False,
            "price": None, "true_numbers": "0/118",
            "gates_passed": 0, "gates_total": 6,
            "deploy_allowed": False,
            "production_requires_https": True,
            "forwarded_proto_trust": "trusted_proxy_peer_only",
            "trusted_proxies_env": client_ip.ENV_NAME,
            "untrusted_forwarded_proto": "ignored",
            "invalid_forwarded_proto": "http_fail_closed",
            "probe_paths_exempt": sorted(PROBE_PATHS),
            "local_demo_exempt": True,
            "app_direct_scheme": "http_loopback_only"}


if __name__ == "__main__":
    print(json.dumps(status(), ensure_ascii=False, sort_keys=True))
    sys.exit(2)
