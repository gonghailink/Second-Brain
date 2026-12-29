"""真实客户端 IP 判定闸（生产闸准备，本地样本未部署）。

判定：登录/注册/找回/验证的限流此前直接用 TCP 对端地址。
生产经反向代理（Cloudflare/网关）后对端恒为代理，全员挤同一
限流桶误伤；反之无条件信 X-Forwarded-For，攻击者自填转发头
即可轮换身份绕过限流。放行前锁死：默认不信任何转发头，只认
对端；仅当对端落在环境配置的可信代理名单内，才从转发链右端
向左跳过可信代理取第一个不可信地址为客户端。坏配置具名拒绝，
坏转发链回退对端不猜。判定齐不等于已部署/上线。
硬闸：deployed=False sellable=0 charging=False 真数0/118。
"""
import ipaddress
import os
import sys

ENV_NAME = "MEMBER_ADMIN_TRUSTED_PROXIES"
MAX_CHAIN = 16


class ClientIpConfigError(ValueError):
    """具名可信代理配置错误，只带变量名与原因，不回显配置值。"""


def parse_trusted(env=None):
    """解析可信代理名单（逗号分隔 IP/CIDR）；空=不信任何代理。"""
    env = os.environ if env is None else env
    raw = (env.get(ENV_NAME) or "").strip()
    if not raw:
        return ()
    nets = []
    for item in raw.split(","):
        item = item.strip()
        if not item:
            raise ClientIpConfigError(
                "invalid_trusted_proxy:" + ENV_NAME + "（空项）")
        try:
            nets.append(ipaddress.ip_network(item, strict=False))
        except ValueError:
            raise ClientIpConfigError(
                "invalid_trusted_proxy:" + ENV_NAME
                + "（须 IP/CIDR 逗号名单）")
    return tuple(nets)


def _addr(text):
    try:
        return ipaddress.ip_address((text or "").strip())
    except ValueError:
        return None


def _trusted(addr, nets):
    return addr is not None and any(addr in net for net in nets)


def resolve(peer, forwarded_for=None, trusted=()):
    """返回 (客户端IP, 来源标记)。来源: peer/x_forwarded_for。"""
    peer_addr = _addr(peer)
    if peer_addr is None:
        return (str(peer or ""), "peer_unparseable")
    if not trusted or not _trusted(peer_addr, trusted):
        # 对端不可信：转发头一律忽略，防自填绕过限流。
        return (str(peer_addr), "peer")
    entries = [e.strip() for e in (forwarded_for or "").split(",")
               if e.strip()]
    if not entries or len(entries) > MAX_CHAIN:
        return (str(peer_addr), "peer")
    chain = []
    for entry in entries:
        addr = _addr(entry)
        if addr is None:
            # 转发链有坏项：不猜，回退对端（代理桶）fail-closed。
            return (str(peer_addr), "peer_invalid_forwarded_chain")
        chain.append(addr)
    for addr in reversed(chain):
        if not _trusted(addr, trusted):
            return (str(addr), "x_forwarded_for")
    # 全链可信：最左即原始客户端。
    return (str(chain[0]), "x_forwarded_for")


def status():
    """只报定义，不读环境、不解析真实请求。"""
    return {"env": ENV_NAME, "default_trust": "none",
            "untrusted_peer_forwarded_for": "ignored",
            "trusted_peer_resolution":
                "rightmost_untrusted_in_forwarded_chain",
            "invalid_chain": "fallback_peer_fail_closed",
            "rate_limit_source": "resolved_client_ip",
            "resolution_is_deployment": False,
            "deployed": False, "online": False,
            "sellable": 0, "charging": False, "purchasable": False,
            "price": None, "true_numbers": "0/118",
            "gates_passed": 0, "gates_total": 6,
            "deploy_allowed": False}


if __name__ == "__main__":
    try:
        nets = parse_trusted()
    except ClientIpConfigError as exc:
        print(str(exc), file=sys.stderr)
        sys.exit(2)
    print(f"trusted_proxies={len(nets)} default_trust=none "
          "deployed=False sellable=0 charging=False 真数0/118")
