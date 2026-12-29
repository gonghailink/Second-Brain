"""全局请求限流闸：单IP固定窗防洪泛（本地样本，未部署）。

判定：登录/注册/找回各有限流，连接守护限并发，但普通请求无总闸，
单来源可高频刷页面/API占线程与日志。默认每IP每分钟总请求3000、
POST600，健康/就绪探针豁免保探活；超限429+Retry-After关死，
不排队。来源IP走client_ip判定（不可信转发头忽略防绕过），
状态只记IP哈希不记原文，表有界防内存撑爆。环境可调但有界，
坏配置具名拒绝。闸齐不等于已部署：六闸0/6、
deploy_allowed恒False、sellable=0、真数0/118。
"""
import hashlib
import json
import os
import sys
import threading
import time

TOTAL_ENV = "MEMBER_ADMIN_RATE_TOTAL_PER_MINUTE"
POST_ENV = "MEMBER_ADMIN_RATE_POST_PER_MINUTE"
DEFAULT_TOTAL = 3000
DEFAULT_POST = 600
WINDOW_SECONDS = 60
MAX_TRACKED = 10000
EXEMPT_PATHS = ("/health", "/readyz")


class RateConfigError(ValueError):
    """具名限流配置错误，只带变量名与界，不回显配置值。"""


def _bounded(env, name, default, low, high, error):
    raw = (env.get(name) or "").strip()
    if not raw:
        return default
    try:
        value = int(raw, 10)
    except ValueError:
        raise RateConfigError(error + ":" + name)
    if not low <= value <= high:
        raise RateConfigError(error + ":" + name)
    return value


def load_config(env=None):
    env = os.environ if env is None else env
    return {
        "total_per_minute": _bounded(env, TOTAL_ENV, DEFAULT_TOTAL,
                                     60, 100000, "invalid_rate_total"),
        "post_per_minute": _bounded(env, POST_ENV, DEFAULT_POST,
                                    10, 100000, "invalid_rate_post"),
    }


def _key(ip):
    return hashlib.sha256((ip or "unknown").encode()).hexdigest()[:16]


class RateState:
    def __init__(self, config=None):
        self.config = config or load_config()
        self._lock = threading.Lock()
        self._windows = {}
        self.rejected_total = 0

    def check(self, ip, method, path, now=None):
        p = (path or "").split("?", 1)[0]
        if p in EXEMPT_PATHS:
            return {"allowed": True, "exempt": True, "retry_after": 0}
        now = time.monotonic() if now is None else now
        window = int(now // WINDOW_SECONDS)
        key = (_key(ip), window)
        is_post = method == "POST"
        with self._lock:
            if len(self._windows) >= MAX_TRACKED:
                stale = [k for k in self._windows if k[1] < window]
                for k in stale:
                    del self._windows[k]
                if len(self._windows) >= MAX_TRACKED and key not in self._windows:
                    self.rejected_total += 1
                    return {"allowed": False, "exempt": False,
                            "error": "rate_table_full",
                            "retry_after": WINDOW_SECONDS}
            total, posts = self._windows.get(key, (0, 0))
            total += 1
            posts += 1 if is_post else 0
            self._windows[key] = (total, posts)
            over = (total > self.config["total_per_minute"] or
                    (is_post and posts > self.config["post_per_minute"]))
            if over:
                self.rejected_total += 1
                retry = max(1, int(WINDOW_SECONDS - (now % WINDOW_SECONDS)))
                return {"allowed": False, "exempt": False,
                        "error": "rate_limited", "retry_after": retry}
            return {"allowed": True, "exempt": False, "retry_after": 0}

    def snapshot(self):
        with self._lock:
            return {"tracked_windows": len(self._windows),
                    "rejected_total": self.rejected_total,
                    "ip_stored": "sha256_prefix_only"}


STATE = RateState()


def status():
    return {"total_env": TOTAL_ENV, "post_env": POST_ENV,
            "default_total_per_minute": DEFAULT_TOTAL,
            "default_post_per_minute": DEFAULT_POST,
            "window_seconds": WINDOW_SECONDS,
            "exempt_paths": list(EXEMPT_PATHS),
            "over_limit": "429_retry_after_no_queue",
            "source": "client_ip_untrusted_forward_ignored",
            "ip_stored": "sha256_prefix_only",
            "max_tracked_windows": MAX_TRACKED,
            "guard_is_deployment": False,
            "deployed": False, "online": False,
            "sellable": 0, "charging": False, "purchasable": False,
            "price": None, "true_numbers": "0/118",
            "gates_passed": 0, "gates_total": 6,
            "deploy_allowed": False}


if __name__ == "__main__":
    try:
        load_config()
    except RateConfigError as exc:
        print(str(exc), file=sys.stderr)
        sys.exit(2)
    print(json.dumps(status(), ensure_ascii=False))
    sys.exit(2)
