"""优雅排空闸（生产闸准备，本地推进，未部署）。

判定：启动闸与就绪探针已在，但 SIGTERM 直接 shutdown 掐断在途
请求，就绪面也不翻 draining，负载均衡来不及摘流量。排空顺序：
收到停机信号先翻 draining（/readyz 立即 503 具名、业务新请求
503 具名拒绝、/health 与 /readyz 仍可探），等在途请求清零或
有界超时，再 shutdown。排空秒数环境有界可调，坏配置具名拒绝
不回显、启动退出2。闸齐不等于已部署，六闸恒0/6。
硬闸：deployed=False sellable=0 charging=False 真数0/118。
"""
import json
import os
import sys
import threading
import time

DEFAULT_DRAIN_SECONDS = 5
MAX_DRAIN_SECONDS = 30
PROBE_PATHS = ("/health", "/readyz")


class DrainConfigError(ValueError):
    """具名排空配置错误，只带变量名与原因，不带值。"""


def parse_drain_seconds(env=None):
    env = os.environ if env is None else env
    raw = (env.get("MEMBER_ADMIN_DRAIN_SECONDS")
           or str(DEFAULT_DRAIN_SECONDS)).strip()
    try:
        seconds = int(raw)
    except ValueError:
        raise DrainConfigError(
            "invalid_drain_seconds:MEMBER_ADMIN_DRAIN_SECONDS"
            "（须0-30整数）")
    if not 0 <= seconds <= MAX_DRAIN_SECONDS:
        raise DrainConfigError(
            "invalid_drain_seconds:MEMBER_ADMIN_DRAIN_SECONDS"
            "（须0-30整数）")
    return seconds


def load_config(env=None):
    return {"drain_seconds": parse_drain_seconds(env),
            "probe_paths": list(PROBE_PATHS),
            "deployed": False, "online": False, "sellable": 0,
            "charging": False, "purchasable": False, "price": None,
            "true_numbers": "0/118", "gates_passed": 0,
            "gates_total": 6, "deploy_allowed": False}


class DrainState:
    """线程安全排空状态：在途计数 + draining 闩，幂等开启。"""

    def __init__(self):
        self._lock = threading.Lock()
        self._draining = False
        self._in_flight = 0
        self._rejected = 0

    def request_started(self):
        with self._lock:
            self._in_flight += 1

    def request_finished(self):
        with self._lock:
            self._in_flight = max(0, self._in_flight - 1)

    def begin_drain(self):
        """幂等：首次返回 True，重复返回 False 不重置。"""
        with self._lock:
            if self._draining:
                return False
            self._draining = True
            return True

    def accepts(self, path):
        """排空期只放探针路径，业务新请求具名拒绝并计数。"""
        with self._lock:
            if not self._draining or path in PROBE_PATHS:
                return True
            self._rejected += 1
            return False

    def wait_drained(self, timeout_seconds):
        deadline = time.monotonic() + max(0, timeout_seconds)
        while True:
            with self._lock:
                if self._in_flight == 0:
                    return True
            if time.monotonic() >= deadline:
                return False
            time.sleep(0.01)

    def snapshot(self):
        with self._lock:
            return {"draining": self._draining,
                    "in_flight": self._in_flight,
                    "rejected_during_drain": self._rejected}


STATE = DrainState()


def status(state=None):
    snap = (state or STATE).snapshot()
    return {"draining": snap["draining"],
            "in_flight": snap["in_flight"],
            "rejected_during_drain": snap["rejected_during_drain"],
            "probe_paths": list(PROBE_PATHS),
            "default_drain_seconds": DEFAULT_DRAIN_SECONDS,
            "max_drain_seconds": MAX_DRAIN_SECONDS,
            "drain_order": ["flip_readyz_503", "reject_new_business_503",
                            "wait_in_flight_zero_or_timeout", "shutdown"],
            "deploy_allowed": False, "deployed": False, "online": False,
            "sellable": 0, "charging": False, "purchasable": False,
            "price": None, "true_numbers": "0/118",
            "gates_passed": 0, "gates_total": 6,
            "note": "排空闸齐不等于已部署，部署等掌舵人放行"}


def main(argv=None):
    try:
        cfg = load_config()
    except DrainConfigError as exc:
        print(str(exc), file=sys.stderr)
        return 2
    out = status()
    out["drain_seconds"] = cfg["drain_seconds"]
    print(json.dumps(out, ensure_ascii=False, indent=2))
    return 2


if __name__ == "__main__":
    sys.exit(main())
