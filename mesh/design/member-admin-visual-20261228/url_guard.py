"""请求目标/查询闸：路径与查询单一正本校验（本地样本，未部署）。

判定：此前请求目标无长度上限、查询串 parse_qs 无字段上限，控制
字符/反斜杠/片段/编码穿越段可造成路由歧义；更要紧的是多处把
原始查询串写进审计详情，搜索词/邮箱/令牌形值会进哈希链落盘。
现统一：目标有界、路径段解码后不得为 . 或 ..、编码控制/斜杠/
反斜杠具名拒绝、查询字段/键/值有界且键不重复；审计详情只留
查询键名、邮箱脱敏、长度有界。坏目标具名拒绝、永不回显。
闸齐不等于已部署：六闸0/6、deploy_allowed恒False、sellable=0、
真数0/118。
"""
import json
import re
import sys
from urllib.parse import parse_qsl, unquote, urlparse

MAX_TARGET_CHARS = 2048
MAX_QUERY_CHARS = 1024
MAX_QUERY_FIELDS = 32
MAX_QUERY_KEY_CHARS = 64
MAX_QUERY_VALUE_CHARS = 512
MAX_AUDIT_DETAIL_CHARS = 200
_BAD_PERCENT = re.compile(r"%(?![0-9A-Fa-f]{2})")
_KEY_OK = re.compile(r"^[A-Za-z0-9_\-]{1,64}$")
_EMAIL = re.compile(r"[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}")


class UrlError(ValueError):
    """具名请求目标错误，只带错误码与状态，不回显请求内容。"""

    def __init__(self, code, http_status=400):
        super().__init__(code)
        self.code = code
        self.http_status = http_status


def _check_percent(text):
    if _BAD_PERCENT.search(text):
        raise UrlError("invalid_percent_encoding")
    for m in re.finditer(r"%([0-9A-Fa-f]{2})", text):
        byte = int(m.group(1), 16)
        if byte <= 0x1F or byte in (0x7F, 0x2F, 0x5C):
            raise UrlError("encoded_control_or_separator_forbidden")


def validate(target):
    """验请求目标，返回 (path, query_pairs)；坏目标具名拒绝。"""
    raw = str(target or "")
    if not raw:
        raise UrlError("missing_request_target")
    if len(raw) > MAX_TARGET_CHARS:
        raise UrlError("request_target_too_large", 414)
    if any(ord(ch) <= 32 or ord(ch) == 127 or ord(ch) > 126
           for ch in raw):
        raise UrlError("invalid_request_target")
    if "\\" in raw or "#" in raw:
        raise UrlError("invalid_request_target")
    if "://" in raw:
        parsed = urlparse(raw)
        if parsed.scheme.lower() not in ("http", "https") \
                or not parsed.netloc:
            raise UrlError("invalid_request_target")
        path, query = parsed.path or "/", parsed.query
    else:
        if not raw.startswith("/"):
            raise UrlError("invalid_request_target")
        path, _, query = raw.partition("?")
    if len(query) > MAX_QUERY_CHARS:
        raise UrlError("query_too_large", 414)
    _check_percent(path)
    _check_percent(query)
    try:
        decoded_path = unquote(path, encoding="utf-8", errors="strict")
    except (UnicodeDecodeError, ValueError):
        raise UrlError("invalid_utf8_target")
    if "//" in decoded_path:
        raise UrlError("invalid_request_target")
    for segment in decoded_path.split("/"):
        if segment in (".", ".."):
            raise UrlError("path_traversal_forbidden")
    pairs = []
    if query:
        if query.count("&") + 1 > MAX_QUERY_FIELDS:
            raise UrlError("too_many_query_fields")
        try:
            pairs = parse_qsl(query, keep_blank_values=True,
                              encoding="utf-8", errors="strict",
                              max_num_fields=MAX_QUERY_FIELDS)
        except (UnicodeDecodeError, ValueError):
            raise UrlError("invalid_query")
        if len(pairs) > MAX_QUERY_FIELDS:
            raise UrlError("too_many_query_fields")
        seen = set()
        for key, value in pairs:
            if not _KEY_OK.match(key):
                raise UrlError("invalid_query_key")
            if key in seen:
                raise UrlError("duplicate_query_key")
            seen.add(key)
            if len(value) > MAX_QUERY_VALUE_CHARS:
                raise UrlError("query_value_too_large", 414)
            if any(ord(ch) <= 31 or ord(ch) == 127 for ch in value):
                raise UrlError("invalid_query_value")
    return path, pairs


def audit_detail(detail):
    """审计详情脱敏：查询只留键名，邮箱脱敏，长度有界。"""
    text = str(detail or "")
    if "=" in text and ("&" in text or "?" in text
                        or re.match(r"^[A-Za-z0-9_\-]+=", text)):
        query = text.split("?", 1)[-1]
        keys = []
        for part in query.split("&"):
            key = part.split("=", 1)[0].strip()
            if _KEY_OK.match(key) and key not in keys:
                keys.append(key)
        text = "query_keys:" + ",".join(keys) if keys else "query_redacted"
    text = _EMAIL.sub("email_redacted", text)
    text = "".join(ch if 32 <= ord(ch) != 127 else " " for ch in text)
    return text[:MAX_AUDIT_DETAIL_CHARS]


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
        "single_source": "url_guard.validate",
        "max_target_chars": MAX_TARGET_CHARS,
        "max_query_fields": MAX_QUERY_FIELDS,
        "path_traversal": "named_rejected",
        "duplicate_query_key": "named_rejected",
        "audit_query_values": "never_stored_keys_only",
        "bad_target": "named_rejected_never_echoed",
        "blockers": ["helmsman_release_pending", "cockpit_not_deployed",
                     "production_readback_not_connected",
                     "true_numbers_0_of_118"],
    }


if __name__ == "__main__":
    print(json.dumps(status(), ensure_ascii=False, sort_keys=True))
    sys.exit(2)
