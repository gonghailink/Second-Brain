"""未用条件/范围头闸（生产闸准备，本地样本未部署）。

判定：本应用响应不发 ETag/Last-Modified、Cache-Control
恒 no-store，也无 206 部分内容、304 未修改、412 前置
条件失败语义，Range/If-Range/If-Match/If-None-Match/
If-Modified-Since/If-Unmodified-Since 全站无处消费。此前
带条件头请求照常分发并回全量响应：客户端以为 If-Match
护着并发写、以为 Range 只取一段、以为 If-None-Match 能
省流量，应用却全部静默忽略，前置条件是假保护；生产经
代理/缓存时，上游可能按条件语义回 304/206 或剥头转发，
同一请求两处认的语义不一致。放行前锁死：未用条件/范围
头一律 400 具名拒绝并关连接，坏值永不回显。判定齐不
等于已部署/上线。
硬闸：deployed=False sellable=0 charging=False 真数0/118。
"""
import json
import sys

UNUSED_CONDITIONAL_HEADERS = frozenset({
    "range", "if-range", "if-match", "if-none-match",
    "if-modified-since", "if-unmodified-since",
})


class ConditionalError(Exception):
    def __init__(self, code, http_status=400):
        super().__init__(code)
        self.code = code
        self.http_status = http_status


def validate(headers):
    """未用条件/范围头具名拒绝，坏值不回显。"""
    try:
        names = [name for name, _ in headers.items()]
    except Exception:
        raise ConditionalError("request_headers_unreadable", 400)
    for name in names:
        if isinstance(name, str) and \
                name.lower() in UNUSED_CONDITIONAL_HEADERS:
            raise ConditionalError("unused_conditional_header", 400)
    return {"conditional_headers": 0}


def status():
    """只报定义，不读环境、不解析真实请求。"""
    return {"ok": True, "deployed": False, "online": False,
            "sellable": 0, "charging": False, "purchasable": False,
            "price": None, "true_numbers": "0/118",
            "gates_passed": 0, "gates_total": 6,
            "deploy_allowed": False,
            "conditional_semantics": "none_no_etag_no_store",
            "unused_conditional_headers": sorted(
                UNUSED_CONDITIONAL_HEADERS),
            "rejected": "named_rejected_400_unused_conditional_header",
            "rejected_connection_closed": True,
            "bad_values_echoed": False}


if __name__ == "__main__":
    print(json.dumps(status(), ensure_ascii=False, sort_keys=True))
    sys.exit(2)
