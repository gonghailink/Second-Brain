"""Expect 延迟应答闸（生产闸准备，本地样本未部署）。

判定：此前全站不处理 Expect 头。标准库 parse_request 在
protocol_version>=HTTP/1.1 时会在 Host/CSRF/请求体等闸之前
自动回 100 Continue，等于先邀客户端上传请求体、再验身份与
来源；现行 protocol_version=HTTP/1.0 又永不回 100，合规
客户端（curl 等）只能干等超时才发体。放行前锁死：Expect
只认单值 100-continue 且仅 POST，判定为 deferred 后绝不
立即应答——等 post_guard 的 CSRF 与请求体头校验全过，才在
读体前发 100 Continue；任一闸拒绝直接回最终错误、不发 100。
不支持/重复/畸形/非 POST 的 Expect 一律 417 具名拒绝，
坏值永不回显。判定齐不等于已部署/上线。
硬闸：deployed=False sellable=0 charging=False 真数0/118。
"""
import json
import sys

MAX_HEADER_CHARS = 128
CONTINUE_TOKEN = "100-continue"


def _all(headers, name):
    try:
        values = headers.get_all(name)
    except Exception:
        values = None
    if values is None:
        value = headers.get(name)
        return [value] if value is not None else []
    return list(values)


def classify(headers, method):
    """返回 (状态, 具名错误或 None)。

    状态：none=无 Expect；deferred=合规 100-continue 待闸后
    应答；rejected=具名拒绝（417）。坏值永不回显。
    """
    values = _all(headers, "Expect")
    if not values:
        return ("none", None)
    if len(values) > 1:
        return ("rejected", "expect_duplicate")
    value = values[0]
    if (not isinstance(value, str) or len(value) > MAX_HEADER_CHARS
            or any(ord(ch) < 33 or ord(ch) == 127 for ch in value.strip())
            or value.strip().lower() != CONTINUE_TOKEN):
        return ("rejected", "expect_unsupported")
    if (method or "").upper() != "POST":
        return ("rejected", "expect_not_allowed_for_method")
    return ("deferred", None)


def status():
    """只报定义，不读环境、不解析真实请求。"""
    return {"ok": True, "deployed": False, "online": False,
            "sellable": 0, "charging": False, "purchasable": False,
            "price": None, "true_numbers": "0/118",
            "gates_passed": 0, "gates_total": 6,
            "deploy_allowed": False,
            "continue_100_deferred_until_post_guard": True,
            "auto_continue_before_guards": False,
            "unsupported_expect": "named_rejected_417_expect_unsupported",
            "duplicate_expect": "named_rejected_417_expect_duplicate",
            "non_post_expect": "named_rejected_417_expect_not_allowed_for_method",
            "rejected_request_gets_no_continue": True,
            "bad_values_echoed": False}


if __name__ == "__main__":
    print(json.dumps(status(), ensure_ascii=False, sort_keys=True))
    sys.exit(2)
