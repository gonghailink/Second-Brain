"""请求体解析闸：POST 体单一正本校验（本地样本，未部署）。

判定：post_guard 此前只查跨站来源与 Content-Length 上限，
Transfer-Encoding（chunked 残体污染 keep-alive 下一请求）、重复
Content-Length（请求走私）、非表单 Content-Type（text/plain 简单
请求绕 CSRF 前置）、坏 UTF-8（下游 decode 抛错变 500）、超多字段
（parse_qs 无上限耗 CPU）全漏。现统一：头先验、体预读校验、
校验后回填供下游原样读；坏体具名拒绝不回显内容。闸齐不等于
已部署：六闸0/6、deploy_allowed恒False、sellable=0、真数0/118。
"""
import json
import re
import sys
from urllib.parse import parse_qsl

MAX_POST_BYTES = 65536
MAX_FIELDS = 64
MAX_KEY_CHARS = 128
MAX_VALUE_CHARS = 8192
FORM_CONTENT_TYPE = "application/x-www-form-urlencoded"
_ALLOWED_CHARSETS = ("", "utf-8", "utf8")
_BAD_PERCENT = re.compile(r"%(?![0-9A-Fa-f]{2})")
_KEY_OK = re.compile(r"^[A-Za-z0-9_.\-]{1,128}$")


class BodyError(ValueError):
    """具名请求体错误，只带错误码与状态，不回显请求内容。"""

    def __init__(self, code, http_status=400):
        super().__init__(code)
        self.code = code
        self.http_status = http_status


def _all(headers, name):
    get_all = getattr(headers, "get_all", None)
    if get_all is not None:
        return [str(v) for v in (get_all(name) or [])]
    value = headers.get(name)
    return [] if value is None else [str(value)]


def validate_headers(headers):
    """验 POST 头，返回声明的体长；坏头具名拒绝。"""
    for value in _all(headers, "Transfer-Encoding"):
        if value.strip().lower() not in ("", "identity"):
            raise BodyError("transfer_encoding_forbidden")
    lengths = _all(headers, "Content-Length")
    if len(lengths) > 1:
        raise BodyError("duplicate_content_length")
    raw = lengths[0].strip() if lengths else "0"
    if not raw.isdigit():
        raise BodyError("invalid_content_length")
    length = int(raw)
    if length > MAX_POST_BYTES:
        raise BodyError("request_body_too_large", 413)
    if length > 0:
        types = _all(headers, "Content-Type")
        if len(types) != 1:
            raise BodyError("unsupported_content_type", 415)
        parts = [p.strip() for p in types[0].split(";")]
        charset = ""
        for param in parts[1:]:
            if param.lower().startswith("charset="):
                charset = param.split("=", 1)[1].strip().strip('"').lower()
            elif param:
                raise BodyError("unsupported_content_type", 415)
        if parts[0].lower() != FORM_CONTENT_TYPE or charset not in _ALLOWED_CHARSETS:
            raise BodyError("unsupported_content_type", 415)
    return length


def parse_body(body):
    """验表单体字节，返回字段对列表；坏体具名拒绝不回显。"""
    if len(body) > MAX_POST_BYTES:
        raise BodyError("request_body_too_large", 413)
    try:
        text = body.decode("utf-8")
    except UnicodeDecodeError:
        raise BodyError("invalid_utf8_body")
    if _BAD_PERCENT.search(text):
        raise BodyError("invalid_percent_encoding")
    try:
        pairs = parse_qsl(text, keep_blank_values=True,
                          max_num_fields=MAX_FIELDS + 1)
    except ValueError:
        raise BodyError("too_many_form_fields", 413)
    if len(pairs) > MAX_FIELDS:
        raise BodyError("too_many_form_fields", 413)
    for key, value in pairs:
        if not _KEY_OK.match(key):
            raise BodyError("invalid_form_field")
        if len(value) > MAX_VALUE_CHARS:
            raise BodyError("form_value_too_large", 413)
    return pairs


def status():
    return {
        "ok": True,
        "deployed": False,
        "online": False,
        "sellable": 0,
        "charging": False,
        "purchasable": False,
        "price": None,
        "true_numbers": "0/118",
        "gates_passed": 0,
        "gates_total": 6,
        "deploy_allowed": False,
        "single_source": "body_guard.validate_headers+parse_body",
        "max_post_bytes": MAX_POST_BYTES,
        "max_fields": MAX_FIELDS,
        "max_value_chars": MAX_VALUE_CHARS,
        "transfer_encoding": "forbidden_except_identity",
        "duplicate_content_length": "named_rejected",
        "content_type": "form_urlencoded_utf8_only",
        "bad_body": "named_rejected_never_echoed",
        "blockers": ["helmsman_release_pending", "cockpit_not_deployed",
                     "production_readback_not_connected",
                     "true_numbers_0_of_118"],
    }


if __name__ == "__main__":
    print(json.dumps(status(), ensure_ascii=False, sort_keys=True))
    sys.exit(2)
