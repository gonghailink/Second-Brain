"""未捕获异常闸：通用500不泄栈（本地样本，未部署）。

处理函数抛错时只回具名 internal_error + 请求关联ID，异常消息、
堆栈、路径、秘密永不进响应；计数只记净化后的异常类型名。
闸齐不等于已部署：六闸0/6、deploy_allowed恒False、sellable=0。
"""
import json
import re
import threading

_TYPE_RE = re.compile(r"^[A-Za-z][A-Za-z0-9_.]{0,63}$")
MAX_TYPES = 64


def safe_type_name(exc):
    name = type(exc).__name__ if exc is not None else ""
    return name if _TYPE_RE.match(name or "") else "UnknownError"


class ErrorState:
    def __init__(self):
        self._lock = threading.Lock()
        self.total = 0
        self.by_type = {}

    def record(self, exc):
        name = safe_type_name(exc)
        with self._lock:
            self.total += 1
            if name not in self.by_type and len(self.by_type) >= MAX_TYPES:
                name = "OtherError"
            self.by_type[name] = self.by_type.get(name, 0) + 1
        return name

    def snapshot(self):
        with self._lock:
            return {"total": self.total, "by_type": dict(self.by_type)}


STATE = ErrorState()


def generic_body(request_id=None):
    body = {"error": "internal_error"}
    if request_id:
        body["request_id"] = request_id
    return json.dumps(body, separators=(",", ":")).encode()


def status():
    snap = STATE.snapshot()
    return {"deployed": False, "deploy_allowed": False, "sellable": 0,
            "charging": False, "purchasable": False, "price": None,
            "true_numbers": "0/118", "gates_passed": 0, "gates_total": 6,
            "generic_500": True, "stack_never_exposed": True,
            "message_never_echoed": True,
            "errors_total": snap["total"], "errors_by_type": snap["by_type"]}


if __name__ == "__main__":
    print(json.dumps(status(), ensure_ascii=False, sort_keys=True))
    raise SystemExit(2)
