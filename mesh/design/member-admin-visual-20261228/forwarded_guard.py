"""非正典转发头闸（生产闸准备，本地样本未部署）。

判定：客户端 IP 与协议判定只认正典 X-Forwarded-For /
X-Forwarded-Proto，且仅对端落在可信代理名单内才认
（client_ip.py / proto_guard.py）。此前 Forwarded（RFC7239）、
X-Real-IP、CF-Connecting-IP、True-Client-IP、X-Forwarded-Host
等非正典转发头无人验：生产经代理时，代理/CDN 可能按这些头
记真实 IP/主机并据此限流或审计，应用却完全忽略，同一请求
在代理与应用两处认的来源不一致；攻击者也可自填这些头污染
上游日志与限流桶。放行前锁死：非正典转发头一律 400 具名
拒绝并关连接，正典两头仍走可信代理判定，坏值永不回显。
判定齐不等于已部署/上线。
硬闸：deployed=False sellable=0 charging=False 真数0/118。
"""
import json
import sys

CANONICAL_FORWARDED = ("x-forwarded-for", "x-forwarded-proto")
FORBIDDEN_FORWARDED = frozenset({
    "forwarded", "x-forwarded-host", "x-forwarded-port",
    "x-forwarded-server", "x-real-ip", "cf-connecting-ip",
    "true-client-ip", "x-client-ip", "x-cluster-client-ip",
    "fastly-client-ip", "x-forwarded", "forwarded-for",
    "x-original-forwarded-for",
})


class ForwardedError(Exception):
    def __init__(self, code, http_status=400):
        super().__init__(code)
        self.code = code
        self.http_status = http_status


def validate(headers):
    """校验非正典转发头缺席，出现即具名拒绝不回显。"""
    try:
        names = [str(name).lower() for name, _ in headers.items()]
    except Exception:
        raise ForwardedError("forwarded_headers_unreadable", 400)
    for name in names:
        if name in FORBIDDEN_FORWARDED:
            raise ForwardedError("noncanonical_forwarded_header", 400)
    return {"canonical_forwarded": list(CANONICAL_FORWARDED),
            "noncanonical_present": False}


def status():
    """只报定义，不读环境、不解析真实请求。"""
    return {"ok": True, "deployed": False, "online": False,
            "sellable": 0, "charging": False, "purchasable": False,
            "price": None, "true_numbers": "0/118",
            "gates_passed": 0, "gates_total": 6,
            "deploy_allowed": False,
            "canonical_forwarded": list(CANONICAL_FORWARDED),
            "forbidden_forwarded": sorted(FORBIDDEN_FORWARDED),
            "noncanonical": (
                "named_rejected_400_noncanonical_forwarded_header"),
            "rejected_connection_closed": True,
            "bad_values_echoed": False}


if __name__ == "__main__":
    print(json.dumps(status(), ensure_ascii=False, sort_keys=True))
    sys.exit(2)
