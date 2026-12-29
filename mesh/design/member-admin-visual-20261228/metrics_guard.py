"""聚合指标闸：低基数计数防标签泄漏（本地样本，未部署）。

只按闭集路由组/方法/状态类/耗时桶聚合，原始路径、查询串、邮箱、
用户、IP、会话、令牌永不作标签，防高基数撑爆与隐私外泄；
指标面仅管理员可读。闸齐不等于已部署：六闸0/6、
deploy_allowed恒False、sellable=0、真数0/118。
"""
import json
import threading

ROUTE_GROUPS = ("health", "auth", "users", "cockpit", "api",
                "teaching", "data", "audit", "other")
METHODS = ("GET", "POST", "OTHER")
STATUS_CLASSES = ("2xx", "3xx", "4xx", "5xx", "other")
LATENCY_BUCKETS_MS = (10, 50, 200, 1000, 5000)


def route_group(path):
    p = (path or "").split("?", 1)[0]
    if p in ("/health", "/readyz"):
        return "health"
    if p.startswith(("/login", "/logout", "/register", "/forgot",
                     "/verify-email")):
        return "auth"
    if p == "/users" or p.startswith("/users/"):
        return "users"
    if p.startswith("/api/"):
        return "api"
    if p.startswith("/cockpit"):
        return "cockpit"
    if p.startswith("/teaching"):
        return "teaching"
    if p.startswith(("/data-types", "/export")):
        return "data"
    if p.startswith("/audit"):
        return "audit"
    return "other"


def _bucket(ms):
    try:
        v = float(ms)
    except (TypeError, ValueError):
        v = 0.0
    for b in LATENCY_BUCKETS_MS:
        if v <= b:
            return "le_%dms" % b
    return "gt_5000ms"


class MetricsState:
    def __init__(self):
        self._lock = threading.Lock()
        self.total = 0
        self.bytes_total = 0
        self.by_group = {}
        self.by_method = {}
        self.by_status = {}
        self.by_latency = {}

    @staticmethod
    def _inc(table, key):
        table[key] = table.get(key, 0) + 1

    def record(self, method, path, code, nbytes, latency_ms):
        m = method if method in ("GET", "POST") else "OTHER"
        try:
            c = int(code)
        except (TypeError, ValueError):
            c = 0
        sc = "%dxx" % (c // 100) if 200 <= c < 600 else "other"
        try:
            nb = max(0, int(nbytes))
        except (TypeError, ValueError):
            nb = 0
        with self._lock:
            self.total += 1
            self.bytes_total += nb
            self._inc(self.by_group, route_group(path))
            self._inc(self.by_method, m)
            self._inc(self.by_status, sc)
            self._inc(self.by_latency, _bucket(latency_ms))

    def snapshot(self):
        with self._lock:
            return {"requests_total": self.total,
                    "response_bytes_total": self.bytes_total,
                    "by_route_group": dict(self.by_group),
                    "by_method": dict(self.by_method),
                    "by_status_class": dict(self.by_status),
                    "by_latency_bucket": dict(self.by_latency)}


STATE = MetricsState()


def status():
    return {"deployed": False, "deploy_allowed": False, "sellable": 0,
            "charging": False, "purchasable": False, "price": None,
            "true_numbers": "0/118", "gates_passed": 0, "gates_total": 6,
            "admin_only": True, "low_cardinality_closed_labels": True,
            "raw_path_never_label": True, "user_ip_never_label": True,
            "route_groups": list(ROUTE_GROUPS),
            "metrics": STATE.snapshot()}


if __name__ == "__main__":
    print(json.dumps(status(), ensure_ascii=False))
    raise SystemExit(2)
