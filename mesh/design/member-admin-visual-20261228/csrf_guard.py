"""CSRF 严格来源闸（生产闸准备，本地样本未部署）。

判定：此前 post_guard 只在 Origin 存在时比对、Sec-Fetch-Site
只拦 cross-site——Origin 缺席即放行。现代浏览器对一切 POST
（含同源表单）都发 Origin，缺席只剩非浏览器伪造与旧客户端；
同站子域（same-site）带会话 cookie 的跨源 POST 也未拦，
登录 CSRF 同样无防。放行前锁死：Sec-Fetch-Site 仅认
same-origin/none，cross-site/same-site/畸形/重复具名拒绝；
Origin 必须单值、http/https、无路径查询、主机与 Host 严格
一致；Origin 缺席只许 Referer 同主机兜底；两者皆缺具名
拒绝 csrf_origin_missing，坏值永不回显。判定齐不等于已
部署/上线。
硬闸：deployed=False sellable=0 charging=False 真数0/118。
"""
import json
import sys
from urllib.parse import urlparse

MAX_HEADER_CHARS = 2048
FETCH_SITE_ALLOWED = {"same-origin", "none"}


def _all(headers, name):
    try:
        values = headers.get_all(name)
    except Exception:
        values = None
    if values is None:
        value = headers.get(name)
        return [value] if value is not None else []
    return list(values)


def _host_matches(value, host, allow_path):
    if not value or len(value) > MAX_HEADER_CHARS:
        return False
    if any(ord(ch) < 33 or ord(ch) == 127 for ch in value):
        return False
    try:
        parsed = urlparse(value)
        _ = parsed.port
    except ValueError:
        return False
    if parsed.scheme not in ("http", "https"):
        return False
    if parsed.username or parsed.password:
        return False
    if not allow_path and (parsed.path not in ("", "/")
                           or parsed.query or parsed.fragment):
        return False
    return bool(host) and parsed.netloc.lower() == host


def validate(headers):
    """返回具名拒绝码，None 为放行。坏值永不回显。"""
    fetch_site = _all(headers, "Sec-Fetch-Site")
    if len(fetch_site) > 1:
        return "csrf_fetch_site_invalid"
    if fetch_site:
        value = fetch_site[0].strip().lower()
        if value == "cross-site":
            return "csrf_cross_site_rejected"
        if value == "same-site":
            return "csrf_same_site_rejected"
        if value not in FETCH_SITE_ALLOWED:
            return "csrf_fetch_site_invalid"
    host = (headers.get("Host") or "").strip().lower()
    origins = _all(headers, "Origin")
    if len(origins) > 1:
        return "csrf_origin_duplicate"
    if origins:
        if _host_matches(origins[0].strip(), host, allow_path=False):
            return None
        return "csrf_origin_mismatch"
    referers = _all(headers, "Referer")
    if len(referers) > 1:
        return "csrf_referer_duplicate"
    if referers:
        if _host_matches(referers[0].strip(), host, allow_path=True):
            return None
        return "csrf_referer_mismatch"
    return "csrf_origin_missing"


def status():
    return {
        "deployed": False,
        "online": False,
        "sellable": 0,
        "charging": False,
        "purchasable": False,
        "price": None,
        "true_numbers": "0/118",
        "deploy_allowed": False,
        "fetch_site_allowed": sorted(FETCH_SITE_ALLOWED),
        "origin_required_or_referer_fallback": True,
        "missing_origin": "named_rejected_csrf_origin_missing",
        "bad_value": "named_rejected_never_echoed",
    }


if __name__ == "__main__":
    print(json.dumps(status(), ensure_ascii=False))
    sys.exit(2)
