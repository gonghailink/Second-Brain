"""请求方法/无体方法闸（生产闸准备，本地样本未部署）。

判定：此前只有 GET/POST 有处理函数，PUT/PATCH/DELETE 回
405、其余方法（HEAD/OPTIONS/TRACE/CONNECT/生造方法）由
标准库回 501，且都不在分发前统一关死；更要紧的是 GET
带 Content-Length/Transfer-Encoding 请求体时无人读体，
keep-alive 下残体会被当成下一条请求解析，造成请求走私/
连接去同步。放行前锁死：方法闭集只认 GET/POST（大小写
严格），GET 必须无体（长度缺席或 0、无传输编码），其余
一律具名拒绝并关连接，坏方法/坏值永不回显。
判定齐不等于已部署/上线。
硬闸：deployed=False sellable=0 charging=False 真数0/118。
"""
import json
import sys

ALLOWED_METHODS = ("GET", "POST")


class MethodError(Exception):
    def __init__(self, code, http_status=405):
        super().__init__(code)
        self.code = code
        self.http_status = http_status


def _values(headers, name):
    try:
        vals = headers.get_all(name)
    except Exception:
        vals = None
    if vals:
        return list(vals)
    try:
        one = headers.get(name)
    except Exception:
        one = None
    return [one] if one is not None else []


def validate(method, headers):
    """校验方法闭集与 GET 无体，坏请求具名拒绝不回显。"""
    if method not in ALLOWED_METHODS:
        raise MethodError("method_not_allowed", 405)
    if method == "GET":
        if _values(headers, "Transfer-Encoding"):
            raise MethodError("get_transfer_encoding_not_allowed", 400)
        lengths = _values(headers, "Content-Length")
        if len(lengths) > 1:
            raise MethodError("duplicate_content_length", 400)
        if lengths:
            raw = str(lengths[0]).strip()
            if not raw.isdigit():
                raise MethodError("invalid_content_length", 400)
            if int(raw) != 0:
                raise MethodError("get_body_not_allowed", 400)
    return {"method": method, "body_allowed": method == "POST"}


def status():
    """只报定义，不读环境、不解析真实请求。"""
    return {"ok": True, "deployed": False, "online": False,
            "sellable": 0, "charging": False, "purchasable": False,
            "price": None, "true_numbers": "0/118",
            "gates_passed": 0, "gates_total": 6,
            "deploy_allowed": False,
            "allowed_methods": list(ALLOWED_METHODS),
            "allow_header": "GET, POST",
            "other_methods": "named_rejected_405_method_not_allowed",
            "get_body": "named_rejected_400_get_body_not_allowed",
            "get_transfer_encoding": (
                "named_rejected_400_get_transfer_encoding_not_allowed"),
            "rejected_connection_closed": True,
            "bad_values_echoed": False}


if __name__ == "__main__":
    print(json.dumps(status(), ensure_ascii=False, sort_keys=True))
    sys.exit(2)
