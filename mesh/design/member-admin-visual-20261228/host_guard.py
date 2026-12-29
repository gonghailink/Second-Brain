"""Host 头白名单闸：防 DNS 重绑定与 Host 注入（本地样本，未部署）。

判定：此前全站不验 Host，post_guard 的 Origin 对比还拿请求自带的
Host 当基准。回环管理员面最怕 DNS 重绑定——攻击者域名解析到
127.0.0.1 后，浏览器带着攻击者域名 Host 直达本地服务；生产经
代理时伪造 Host 又能污染重定向与找回链接基准。现统一：Host
必须单值、格式合法、落在白名单内（默认仅回环三名，生产由环境
MEMBER_ADMIN_ALLOWED_HOSTS 显式给全名单，通配符具名拒绝）；
绝对形式请求目标的主机必须与 Host 一致。坏 Host 具名拒绝、
永不回显。闸齐不等于已部署：六闸0/6、deploy_allowed恒False、
sellable=0、真数0/118。
"""
import ipaddress
import json
import os
import re
import sys
from urllib.parse import urlparse

ENV_NAME = "MEMBER_ADMIN_ALLOWED_HOSTS"
MAX_ENTRIES = 32
DEFAULT_ALLOWED = (("127.0.0.1", None), ("localhost", None), ("::1", None))
_LABEL = re.compile(r"^[a-z0-9]([a-z0-9-]*[a-z0-9])?$")
_FORBIDDEN = set(" \t\r\n/@#?%*_\\<>'\"`|,;()[]{}!$&+=~^")


class HostError(ValueError):
    """具名 Host 错误，只带错误码与状态，不回显请求内容。"""

    def __init__(self, code, http_status=400):
        super().__init__(code)
        self.code = code
        self.http_status = http_status


class HostConfigError(ValueError):
    """白名单配置坏：只报名与变量名，不回显配置值。"""


def _normalize(raw, code):
    """归一 Host/名单项为 (host, port|None)；坏值抛 HostError(code)。"""
    value = str(raw).strip().lower()
    if not value or len(value) > 255:
        raise HostError(code)
    if any(ord(ch) <= 32 or ord(ch) == 127 or ord(ch) > 126
           for ch in value):
        raise HostError(code)
    port = None
    if value.startswith("["):
        end = value.find("]")
        if end < 0:
            raise HostError(code)
        inside, rest = value[1:end], value[end + 1:]
        try:
            host = ipaddress.IPv6Address(inside).compressed
        except ValueError:
            raise HostError(code)
        if rest:
            if not rest.startswith(":") or not rest[1:].isdigit():
                raise HostError(code)
            port = int(rest[1:])
    else:
        if any(ch in _FORBIDDEN for ch in value):
            raise HostError(code)
        if value.count(":") > 1:
            raise HostError(code)
        host = value
        if ":" in value:
            host, _, raw_port = value.rpartition(":")
            if not raw_port.isdigit():
                raise HostError(code)
            port = int(raw_port)
        host = host[:-1] if host.endswith(".") else host
        if not host or len(host) > 253 or ".." in host:
            raise HostError(code)
        try:
            host = ipaddress.IPv4Address(host).compressed
        except ValueError:
            labels = host.split(".")
            if all(label.isdigit() for label in labels):
                raise HostError(code)
            for label in labels:
                if not 1 <= len(label) <= 63 or not _LABEL.match(label):
                    raise HostError(code)
    if port is not None and not 1 <= port <= 65535:
        raise HostError(code)
    return host, port


def parse_allowed(env=None):
    """读白名单：未配置默认仅回环；配置了就是全名单（通配拒绝）。"""
    raw = (os.environ.get(ENV_NAME) if env is None
           else env.get(ENV_NAME))
    if raw is None or not str(raw).strip():
        return DEFAULT_ALLOWED, "default_loopback"
    parts = [p.strip() for p in str(raw).split(",")]
    if not parts or len(parts) > MAX_ENTRIES or any(not p for p in parts):
        raise HostConfigError("invalid_allowed_hosts_config:" + ENV_NAME)
    entries = []
    for part in parts:
        try:
            entry = _normalize(part, "invalid_allowed_host_entry")
        except HostError:
            raise HostConfigError(
                "invalid_allowed_hosts_config:" + ENV_NAME)
        if entry not in entries:
            entries.append(entry)
    return tuple(entries), "configured"


def _all(headers, name):
    get_all = getattr(headers, "get_all", None)
    if get_all is not None:
        return [str(v) for v in (get_all(name) or [])]
    value = headers.get(name)
    return [] if value is None else [str(value)]


def validate(headers, path="", allowed=None):
    """验请求 Host 与绝对形式目标；通过返回归一主机名。"""
    hosts = _all(headers, "Host")
    if not hosts:
        raise HostError("missing_host")
    if len(hosts) > 1:
        raise HostError("duplicate_host")
    host, port = _normalize(hosts[0], "invalid_host")
    entries = parse_allowed()[0] if allowed is None else allowed
    if not any(entry_host == host
               and (entry_port is None or entry_port == port)
               for entry_host, entry_port in entries):
        raise HostError("host_not_allowed", 421)
    target = str(path or "")
    if "://" in target:
        parsed = urlparse(target)
        if parsed.scheme.lower() not in ("http", "https") \
                or not parsed.netloc:
            raise HostError("invalid_absolute_form_target")
        try:
            t_host, t_port = _normalize(parsed.netloc, "invalid_host")
        except HostError:
            raise HostError("invalid_absolute_form_target")
        if t_host != host or (t_port is not None and port is not None
                              and t_port != port):
            raise HostError("absolute_form_host_mismatch")
    return host


def status():
    try:
        entries, mode = parse_allowed()
        config_valid, count = True, len(entries)
    except HostConfigError:
        config_valid, count, mode = False, 0, "invalid_config"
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
        "single_source": "host_guard.validate",
        "allowed_hosts_mode": mode,
        "allowed_hosts_count": count,
        "config_valid": config_valid,
        "configured_names_echoed": False,
        "wildcard": "named_rejected",
        "dns_rebinding": "host_allowlist_default_loopback_only",
        "duplicate_host": "named_rejected",
        "absolute_form": "must_match_host_header",
        "bad_host": "named_rejected_never_echoed",
        "blockers": ["helmsman_release_pending", "cockpit_not_deployed",
                     "production_readback_not_connected",
                     "true_numbers_0_of_118"],
    }


if __name__ == "__main__":
    print(json.dumps(status(), ensure_ascii=False, sort_keys=True))
    sys.exit(2)
