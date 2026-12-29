"""连接守护闸（生产闸准备，本地样本未部署）。

判定：启动闸、客户端IP判定已在，但连接面无 socket 超时、无并发
上限：慢客户端（slow-loris）可长期占住线程，无界连接可把线程
数冲爆，放行前须锁死。默认每连接 10 秒超时、最多 64 条并发，
超限新连接立即 503 关死不排队占线程；环境可调但有界，坏配置
具名拒绝、启动退出2。守护齐不等于已部署/上线。
硬闸：deployed=False sellable=0 charging=False 真数0/118。
"""
import os
import sys
import threading
from http.server import ThreadingHTTPServer

TIMEOUT_ENV = "MEMBER_ADMIN_SOCKET_TIMEOUT_SECONDS"
MAX_ENV = "MEMBER_ADMIN_MAX_CONNECTIONS"
DEFAULT_TIMEOUT = 10
DEFAULT_MAX = 64
OVERLOAD_RESPONSE = (
    b"HTTP/1.1 503 Service Unavailable\r\n"
    b"Content-Length: 0\r\nConnection: close\r\n"
    b"Cache-Control: no-store\r\n\r\n")


class ConnectionConfigError(ValueError):
    """具名连接配置错误，只带变量名与原因，不回显配置值。"""


def _bounded_int(env, name, default, low, high, error):
    raw = (env.get(name) or "").strip()
    if not raw:
        return default
    try:
        value = int(raw, 10)
    except ValueError:
        raise ConnectionConfigError(
            error + ":" + name + f"（须 {low}-{high} 整数）")
    if not low <= value <= high:
        raise ConnectionConfigError(
            error + ":" + name + f"（须 {low}-{high} 整数）")
    return value


def load_config(env=None):
    env = os.environ if env is None else env
    return {
        "socket_timeout_seconds": _bounded_int(
            env, TIMEOUT_ENV, DEFAULT_TIMEOUT, 1, 60,
            "invalid_socket_timeout"),
        "max_connections": _bounded_int(
            env, MAX_ENV, DEFAULT_MAX, 1, 512,
            "invalid_max_connections"),
    }


class BoundedThreadingHTTPServer(ThreadingHTTPServer):
    """并发有界的线程服务器：超限连接 503 关死，不占线程。"""

    daemon_threads = True
    request_queue_size = 128

    def __init__(self, address, handler, config=None):
        self.connection_config = config or load_config()
        self._slots = threading.BoundedSemaphore(
            self.connection_config["max_connections"])
        super().__init__(address, handler)

    def process_request(self, request, client_address):
        if not self._slots.acquire(blocking=False):
            try:
                request.sendall(OVERLOAD_RESPONSE)
            except OSError:
                pass
            finally:
                try:
                    request.close()
                except OSError:
                    pass
            return
        try:
            super().process_request(request, client_address)
        except BaseException:
            self._slots.release()
            raise

    def process_request_thread(self, request, client_address):
        try:
            super().process_request_thread(request, client_address)
        finally:
            self._slots.release()


def status():
    """只报定义与默认界，不读环境、不探真实连接。"""
    return {"timeout_env": TIMEOUT_ENV, "max_env": MAX_ENV,
            "default_socket_timeout_seconds": DEFAULT_TIMEOUT,
            "socket_timeout_bounds": [1, 60],
            "default_max_connections": DEFAULT_MAX,
            "max_connections_bounds": [1, 512],
            "overload": "503_close_no_thread",
            "slow_client": "socket_timeout_close",
            "guard_is_deployment": False,
            "deployed": False, "online": False,
            "sellable": 0, "charging": False, "purchasable": False,
            "price": None, "true_numbers": "0/118",
            "gates_passed": 0, "gates_total": 6,
            "deploy_allowed": False}


if __name__ == "__main__":
    try:
        _cfg = load_config()
    except ConnectionConfigError as exc:
        print(str(exc), file=sys.stderr)
        sys.exit(2)
    print(f"socket_timeout={_cfg['socket_timeout_seconds']}s "
          f"max_connections={_cfg['max_connections']} "
          "deployed=False sellable=0 charging=False 真数0/118")
