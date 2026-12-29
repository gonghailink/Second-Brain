"""请求头总量/单值闸（生产闸准备，本地样本未部署）。

判定：此前请求头无总量上限。标准库只限单行长度与头个数
（100 个），单连接仍可堆数 MB 头数据，64 条并发下内存与
解析 CPU 无界；且 X-Forwarded-For、X-Request-Id 等安全单值
头重复出现时 headers.get 只认第一个，代理与应用认哪个全凭
顺序，歧义无防。放行前锁死：头个数、单值长度、总量有界，
安全单值头重复具名拒绝，头名须为 token、值禁控制字符，
坏值永不回显。判定齐不等于已部署/上线。
硬闸：deployed=False sellable=0 charging=False 真数0/118。
"""
import json
import re
import sys

MAX_HEADERS = 64
MAX_VALUE_CHARS = 8192
MAX_TOTAL_CHARS = 16384
TOKEN = re.compile(r"^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$")
# 安全判定依赖的单值头：重复即歧义，一律关死（Cookie 可多值，
# 由 session_guard 管；Accept 等列表头不在此列）。
SINGLETON_HEADERS = frozenset({
    "host", "content-length", "content-type", "transfer-encoding",
    "content-encoding",
    "origin", "referer", "sec-fetch-site", "expect", "authorization",
    "x-forwarded-for", "x-forwarded-proto", "x-forwarded-host",
    "x-request-id",
})


class RequestHeaderError(Exception):
    def __init__(self, code, http_status=431):
        super().__init__(code)
        self.code = code
        self.http_status = http_status


def validate(headers):
    """校验请求头总量与单值唯一性，坏头具名拒绝不回显。"""
    try:
        items = list(headers.items())
    except Exception:
        raise RequestHeaderError("request_headers_unreadable", 400)
    if len(items) > MAX_HEADERS:
        raise RequestHeaderError("too_many_request_headers")
    seen_singletons = set()
    total = 0
    for name, value in items:
        if not isinstance(name, str) or not TOKEN.match(name):
            raise RequestHeaderError("request_header_name_invalid", 400)
        if not isinstance(value, str):
            raise RequestHeaderError("request_header_value_invalid", 400)
        if len(value) > MAX_VALUE_CHARS:
            raise RequestHeaderError("request_header_value_too_large")
        if any((ord(ch) < 32 and ch != "\t") or ord(ch) == 127
               for ch in value):
            raise RequestHeaderError("request_header_value_invalid", 400)
        total += len(name) + len(value) + 4
        if total > MAX_TOTAL_CHARS:
            raise RequestHeaderError("request_headers_too_large")
        lowered = name.lower()
        if lowered in SINGLETON_HEADERS:
            if lowered in seen_singletons:
                raise RequestHeaderError(
                    "duplicate_singleton_request_header", 400)
            seen_singletons.add(lowered)
    return {"header_count": len(items), "total_chars": total}


def status():
    """只报定义，不读环境、不解析真实请求。"""
    return {"ok": True, "deployed": False, "online": False,
            "sellable": 0, "charging": False, "purchasable": False,
            "price": None, "true_numbers": "0/118",
            "gates_passed": 0, "gates_total": 6,
            "deploy_allowed": False,
            "max_headers": MAX_HEADERS,
            "max_value_chars": MAX_VALUE_CHARS,
            "max_total_chars": MAX_TOTAL_CHARS,
            "singleton_headers": sorted(SINGLETON_HEADERS),
            "duplicate_singleton": (
                "named_rejected_400_duplicate_singleton_request_header"),
            "oversize": "named_rejected_431_request_headers_too_large",
            "bad_values_echoed": False}


if __name__ == "__main__":
    print(json.dumps(status(), ensure_ascii=False, sort_keys=True))
    sys.exit(2)
