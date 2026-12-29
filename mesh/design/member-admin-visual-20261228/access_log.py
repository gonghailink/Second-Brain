"""脱敏结构化访问日志闸（生产闸准备，本地样本未部署）。

判定：正式鉴权、启动闸、客户端IP判定、连接守护已在，但访问
日志全关（log_message 空转），生产排障无据；直接开默认日志又会
把验证令牌等查询串、邮箱、会话写进日志。默认关，环境给路径才
写 JSONL：只记时间/方法/脱敏路径/状态/字节/耗时/客户端IP哈希，
永不记查询串、Cookie、授权头、UA、来源、邮箱、请求体。文件
0600、单代轮换，坏配置具名拒绝、启动退出2。日志齐不等于已
部署/上线。
硬闸：deployed=False sellable=0 charging=False 真数0/118。
"""
import hashlib
import json
import os
import pathlib
import re
import stat
import sys
import threading
import time
from urllib.parse import unquote, urlparse

import request_id as _request_id

PATH_ENV = "MEMBER_ADMIN_ACCESS_LOG_PATH"
MAX_ENV = "MEMBER_ADMIN_ACCESS_LOG_MAX_BYTES"
DEFAULT_MAX_BYTES = 10 * 1024 * 1024
MAX_BOUNDS = (64 * 1024, 100 * 1024 * 1024)
METHODS = {"GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"}
_TOKEN_SEGMENT = re.compile(r"^[A-Za-z0-9_\-]{32,}$")
_HEX_SEGMENT = re.compile(r"^[0-9a-fA-F]{24,}$")


class AccessLogConfigError(ValueError):
    """具名访问日志配置错误，只带变量名与原因，不回显配置值。"""


def sanitize_path(raw_path):
    """只留路径：丢查询串，邮箱形/令牌形路径段具名脱敏。"""
    try:
        path = urlparse(str(raw_path or "/")).path or "/"
    except ValueError:
        return "/<redacted>"
    segments = []
    for segment in path.split("/"):
        decoded = unquote(segment)
        if "@" in decoded:
            segments.append("<email>")
        elif _TOKEN_SEGMENT.match(decoded) or _HEX_SEGMENT.match(decoded):
            segments.append("<token>")
        else:
            segments.append(segment[:128])
    cleaned = "/".join(segments)
    if not cleaned.startswith("/"):
        cleaned = "/" + cleaned
    return cleaned[:512]


def _bounded_max(env):
    raw = (env.get(MAX_ENV) or "").strip()
    if not raw:
        return DEFAULT_MAX_BYTES
    try:
        value = int(raw, 10)
    except ValueError:
        raise AccessLogConfigError(
            "invalid_access_log_max_bytes:" + MAX_ENV
            + f"（须 {MAX_BOUNDS[0]}-{MAX_BOUNDS[1]} 整数）")
    if not MAX_BOUNDS[0] <= value <= MAX_BOUNDS[1]:
        raise AccessLogConfigError(
            "invalid_access_log_max_bytes:" + MAX_ENV
            + f"（须 {MAX_BOUNDS[0]}-{MAX_BOUNDS[1]} 整数）")
    return value


def load_config(env=None):
    """解析并校验配置；不给路径=关，坏路径具名拒绝不回显。"""
    env = os.environ if env is None else env
    max_bytes = _bounded_max(env)
    raw = (env.get(PATH_ENV) or "").strip()
    if not raw:
        return {"enabled": False, "path": None, "max_bytes": max_bytes}
    path = pathlib.Path(raw)
    if path.is_symlink() or path.parent.is_symlink():
        raise AccessLogConfigError(
            "access_log_path_symlink_forbidden:" + PATH_ENV)
    if not path.parent.is_dir():
        raise AccessLogConfigError(
            "access_log_parent_missing:" + PATH_ENV)
    if path.exists():
        info = path.lstat()
        if not stat.S_ISREG(info.st_mode):
            raise AccessLogConfigError(
                "access_log_not_regular_file:" + PATH_ENV)
        if stat.S_IMODE(info.st_mode) & 0o077:
            raise AccessLogConfigError(
                "access_log_permissions_too_open:" + PATH_ENV
                + "（须0600）")
    return {"enabled": True, "path": str(path), "max_bytes": max_bytes}


class AccessLog:
    """线程安全 JSONL 写手；写失败只计数丢弃，不拖垮响应。"""

    def __init__(self, env=None):
        self._lock = threading.Lock()
        self._config = load_config(env)
        self.written = 0
        self.dropped = 0
        self.rotations = 0

    @property
    def enabled(self):
        return self._config["enabled"]

    def _rotate_if_needed(self, path, incoming):
        try:
            size = path.stat().st_size if path.exists() else 0
        except OSError:
            size = 0
        if size and size + incoming > self._config["max_bytes"]:
            rotated = path.with_name(path.name + ".1")
            if rotated.is_symlink():
                raise OSError("access_log_rotation_symlink")
            os.replace(path, rotated)
            os.chmod(rotated, 0o600)
            self.rotations += 1

    def record(self, method, raw_path, status_code, nbytes,
               duration_ms, client_ip, request_id=None):
        if not self.enabled:
            return False
        method = str(method or "").upper()
        entry = {
            "ts": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
            "method": method if method in METHODS else "OTHER",
            "path": sanitize_path(raw_path),
            "status": int(status_code),
            "bytes": max(0, int(nbytes)),
            "duration_ms": max(0, int(duration_ms)),
            "client_ip_hash": hashlib.sha256(
                str(client_ip or "").encode()).hexdigest()[:16],
        }
        if _request_id.is_valid(request_id):
            entry["request_id"] = request_id
        line = (json.dumps(entry, ensure_ascii=False,
                           separators=(",", ":")) + "\n").encode()
        path = pathlib.Path(self._config["path"])
        with self._lock:
            try:
                self._rotate_if_needed(path, len(line))
                fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_APPEND,
                             0o600)
                try:
                    os.fchmod(fd, 0o600)
                    os.write(fd, line)
                finally:
                    os.close(fd)
            except OSError:
                self.dropped += 1
                return False
            self.written += 1
            return True

    def status(self):
        return {"enabled": self.enabled,
                "path_env": PATH_ENV, "max_env": MAX_ENV,
                "default_max_bytes": DEFAULT_MAX_BYTES,
                "max_bytes_bounds": list(MAX_BOUNDS),
                "written": self.written, "dropped": self.dropped,
                "rotations": self.rotations,
                "fields": ["ts", "method", "path", "status", "bytes",
                           "duration_ms", "client_ip_hash", "request_id"],
                "never_logged": ["query_string", "cookie",
                                 "authorization", "user_agent",
                                 "referer", "email", "request_body",
                                 "raw_client_ip"],
                "file_mode": "0600", "rotation": "single_generation",
                "log_is_deployment": False,
                "deployed": False, "online": False,
                "sellable": 0, "charging": False, "purchasable": False,
                "price": None, "true_numbers": "0/118",
                "gates_passed": 0, "gates_total": 6,
                "deploy_allowed": False}


def status():
    """只报定义与默认界，不读环境、不探真实日志文件。"""
    return AccessLog(env={}).status()


if __name__ == "__main__":
    try:
        _cfg = load_config()
    except AccessLogConfigError as exc:
        print(str(exc), file=sys.stderr)
        sys.exit(2)
    print(f"access_log_enabled={_cfg['enabled']} "
          f"max_bytes={_cfg['max_bytes']} "
          "deployed=False sellable=0 charging=False 真数0/118")
