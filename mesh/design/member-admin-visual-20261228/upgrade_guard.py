"""协议升级/Connection 令牌闸（生产闸准备，本地样本未部署）。

判定：此前不验 Upgrade、HTTP2-Settings、Sec-WebSocket-* 与
Connection 令牌。应用只说 HTTP/1.0/1.1 的 GET/POST，升级请求
会被当普通请求分发；生产经代理时，代理可能按升级语义切换
协议而应用仍按普通请求解析，连接语义去同步。Connection 里
的未知/冲突令牌（close 与 keep-alive 并存、点名要剥的头名）
同理，代理与应用认法不一致。放行前锁死：升级头一律 501
具名拒绝，Connection 只认 keep-alive/close 单义令牌，其余
400 具名拒绝并关连接，坏值永不回显。
判定齐不等于已部署/上线。
硬闸：deployed=False sellable=0 charging=False 真数0/118。
"""
import json
import re
import sys

ALLOWED_CONNECTION_TOKENS = ("keep-alive", "close")
UPGRADE_HEADERS = ("Upgrade", "HTTP2-Settings")
_TOKEN = re.compile(r"^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$")


class UpgradeError(Exception):
    def __init__(self, code, http_status=400):
        super().__init__(code)
        self.code = code
        self.http_status = http_status


def _values(headers, name):
    try:
        return headers.get_all(name) or []
    except Exception:
        return []


def validate(headers):
    """校验升级头与 Connection 令牌闭集，坏值具名拒绝不回显。"""
    for name in UPGRADE_HEADERS:
        if _values(headers, name):
            raise UpgradeError("protocol_upgrade_not_supported", 501)
    try:
        names = [str(k) for k in headers.keys()]
    except Exception:
        names = []
    if any(n.lower().startswith("sec-websocket-") for n in names):
        raise UpgradeError("protocol_upgrade_not_supported", 501)
    tokens = []
    for value in _values(headers, "Connection"):
        for raw in str(value).split(","):
            token = raw.strip().lower()
            if not token or not _TOKEN.match(token):
                raise UpgradeError("malformed_connection_header", 400)
            tokens.append(token)
    if "upgrade" in tokens:
        raise UpgradeError("protocol_upgrade_not_supported", 501)
    unknown = [t for t in tokens if t not in ALLOWED_CONNECTION_TOKENS]
    if unknown:
        raise UpgradeError("connection_token_not_supported", 400)
    if len(set(tokens)) != len(tokens):
        raise UpgradeError("duplicate_connection_token", 400)
    if "close" in tokens and "keep-alive" in tokens:
        raise UpgradeError("conflicting_connection_tokens", 400)
    return {"connection_tokens": tokens}


def status():
    """只报定义，不读环境、不解析真实请求。"""
    return {"ok": True, "deployed": False, "online": False,
            "sellable": 0, "charging": False, "purchasable": False,
            "price": None, "true_numbers": "0/118",
            "gates_passed": 0, "gates_total": 6,
            "deploy_allowed": False,
            "allowed_connection_tokens": list(ALLOWED_CONNECTION_TOKENS),
            "upgrade_headers": (
                "named_rejected_501_protocol_upgrade_not_supported"),
            "unknown_or_conflicting_tokens": "named_rejected_400",
            "rejected_connection_closed": True,
            "bad_values_echoed": False}


if __name__ == "__main__":
    print(json.dumps(status(), ensure_ascii=False, sort_keys=True))
    sys.exit(2)
