"""请求行语法闸（生产闸准备，本地样本未部署）。

判定：方法/目标/版本已有各闸，但原始请求行语法无人验。
标准库按空白切词，容忍多空格、制表符分隔、裸 LF 换行与
行首尾空白；生产经代理时，代理可能严格拒绝、合并空白或
按另一套切词认请求，同一字节流在代理与应用两处认出的
方法/目标/版本不一致，是请求走私与连接去同步的经典入口。
放行前锁死精确语法：METHOD SP TARGET SP VERSION CRLF，
单空格分隔、纯 ASCII、无控制字符、与已解析三元组逐字
一致；畸形一律 400 具名拒绝并关连接，坏值永不回显。
判定齐不等于已部署/上线。
硬闸：deployed=False sellable=0 charging=False 真数0/118。
"""
import json
import sys

MAX_REQUEST_LINE_BYTES = 4096
TOKEN_CHARS = frozenset(
    "!#$%&'*+-.^_`|~0123456789"
    "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ")


class RequestLineError(Exception):
    def __init__(self, code, http_status=400):
        super().__init__(code)
        self.code = code
        self.http_status = http_status


def validate(raw, command, path, version):
    """校验原始请求行精确语法与已解析三元组一致。"""
    if not isinstance(raw, (bytes, bytearray)):
        raise RequestLineError("request_line_unreadable", 400)
    raw = bytes(raw)
    if len(raw) > MAX_REQUEST_LINE_BYTES:
        raise RequestLineError("request_line_too_long", 414)
    if not raw.endswith(b"\r\n"):
        raise RequestLineError("malformed_request_line", 400)
    body = raw[:-2]
    if not body or b"\r" in body or b"\n" in body or b"\t" in body:
        raise RequestLineError("malformed_request_line", 400)
    try:
        text = body.decode("ascii")
    except UnicodeDecodeError:
        raise RequestLineError("malformed_request_line", 400)
    if any(ord(ch) < 0x21 or ord(ch) == 0x7F for ch in text
           if ch != " "):
        raise RequestLineError("malformed_request_line", 400)
    parts = text.split(" ")
    if len(parts) != 3 or not all(parts):
        raise RequestLineError("malformed_request_line", 400)
    method, target, ver = parts
    if any(ch not in TOKEN_CHARS for ch in method):
        raise RequestLineError("malformed_request_line", 400)
    if (method, target, ver) != (command, path, version):
        raise RequestLineError("request_line_mismatch", 400)
    return {"grammar": "METHOD SP TARGET SP VERSION CRLF",
            "bytes": len(raw)}


def status():
    """只报定义，不读环境、不解析真实请求。"""
    return {"ok": True, "deployed": False, "online": False,
            "sellable": 0, "charging": False, "purchasable": False,
            "price": None, "true_numbers": "0/118",
            "gates_passed": 0, "gates_total": 6,
            "deploy_allowed": False,
            "grammar": "METHOD SP TARGET SP VERSION CRLF",
            "max_bytes": MAX_REQUEST_LINE_BYTES,
            "malformed": "named_rejected_400_malformed_request_line",
            "too_long": "named_rejected_414_request_line_too_long",
            "mismatch": "named_rejected_400_request_line_mismatch",
            "rejected_connection_closed": True,
            "bad_values_echoed": False}


if __name__ == "__main__":
    print(json.dumps(status(), ensure_ascii=False, sort_keys=True))
    sys.exit(2)
