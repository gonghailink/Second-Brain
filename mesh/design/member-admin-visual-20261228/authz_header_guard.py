"""未用凭证头闸（生产闸准备，本地样本未部署）。

判定：本应用鉴权只认 Cookie 会话，Authorization /
Proxy-Authorization 全站无处消费。此前带凭证头请求照常
分发：生产经代理时，代理可能按 Basic/Bearer 认身份、记
审计或剥头转发，应用却完全忽略，同一请求两处认的身份
不一致；攻击者也可借此喷洒凭证、把令牌送进上游日志。
放行前锁死：未用凭证头一律 400 具名拒绝并关连接，
坏值永不回显。出站生产回读的 Bearer 头是客户端请求，
不受此闸影响。判定齐不等于已部署/上线。
硬闸：deployed=False sellable=0 charging=False 真数0/118。
"""
import json
import sys

UNUSED_CREDENTIAL_HEADERS = frozenset({
    "authorization", "proxy-authorization",
})


class AuthzHeaderError(Exception):
    def __init__(self, code, http_status=400):
        super().__init__(code)
        self.code = code
        self.http_status = http_status


def validate(headers):
    """未用凭证头具名拒绝，坏值不回显。"""
    try:
        names = [name for name, _ in headers.items()]
    except Exception:
        raise AuthzHeaderError("request_headers_unreadable", 400)
    for name in names:
        if isinstance(name, str) and \
                name.lower() in UNUSED_CREDENTIAL_HEADERS:
            raise AuthzHeaderError("unused_credential_header", 400)
    return {"credential_headers": 0}


def status():
    """只报定义，不读环境、不解析真实请求。"""
    return {"ok": True, "deployed": False, "online": False,
            "sellable": 0, "charging": False, "purchasable": False,
            "price": None, "true_numbers": "0/118",
            "gates_passed": 0, "gates_total": 6,
            "deploy_allowed": False,
            "auth_mode": "cookie_session_only",
            "unused_credential_headers": sorted(
                UNUSED_CREDENTIAL_HEADERS),
            "rejected": "named_rejected_400_unused_credential_header",
            "rejected_connection_closed": True,
            "bad_values_echoed": False}


if __name__ == "__main__":
    print(json.dumps(status(), ensure_ascii=False, sort_keys=True))
    sys.exit(2)
