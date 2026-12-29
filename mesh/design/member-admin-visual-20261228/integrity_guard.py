"""未用完整性摘要头闸（生产闸准备，本地样本未部署）。

判定：本应用不计算也不校验任何请求体/表示摘要，
Content-Digest/Repr-Digest/Want-Content-Digest/
Want-Repr-Digest/Digest/Want-Digest/Content-MD5 全站无处
消费。此前带摘要头请求照常分发：客户端以为请求体完整性
已被校验、或以为服务端会回摘要供核对，应用却全部静默
忽略，完整性保护是假的；生产经代理时，上游可能按摘要
语义校验、剥头或记审计，同一请求两处认的完整性不一致，
被篡改的表单体也能借摘要头显得可信。放行前锁死：未用
完整性摘要头一律 400 具名拒绝并关连接，坏值永不回显。
判定齐不等于已部署/上线。
硬闸：deployed=False sellable=0 charging=False 真数0/118。
"""
import json
import sys

UNUSED_INTEGRITY_HEADERS = frozenset({
    "content-digest", "repr-digest", "want-content-digest",
    "want-repr-digest", "digest", "want-digest", "content-md5",
})


class IntegrityError(Exception):
    def __init__(self, code, http_status=400):
        super().__init__(code)
        self.code = code
        self.http_status = http_status


def validate(headers):
    """未用完整性摘要头具名拒绝，坏值不回显。"""
    try:
        names = [name for name, _ in headers.items()]
    except Exception:
        raise IntegrityError("request_headers_unreadable", 400)
    for name in names:
        if isinstance(name, str) and \
                name.lower() in UNUSED_INTEGRITY_HEADERS:
            raise IntegrityError("unused_integrity_header", 400)
    return {"integrity_headers": 0}


def status():
    """只报定义，不读环境、不解析真实请求。"""
    return {"ok": True, "deployed": False, "online": False,
            "sellable": 0, "charging": False, "purchasable": False,
            "price": None, "true_numbers": "0/118",
            "gates_passed": 0, "gates_total": 6,
            "deploy_allowed": False,
            "integrity_semantics": "none_no_digest_verification",
            "unused_integrity_headers": sorted(
                UNUSED_INTEGRITY_HEADERS),
            "rejected": "named_rejected_400_unused_integrity_header",
            "rejected_connection_closed": True,
            "bad_values_echoed": False}


if __name__ == "__main__":
    print(json.dumps(status(), ensure_ascii=False, sort_keys=True))
    sys.exit(2)
