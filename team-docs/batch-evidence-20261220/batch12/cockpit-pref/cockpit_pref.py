"""驾驶舱偏好服务端样机 (batch12, 2026-12-20).

定版口径: 线图两类 (mother_basic 母体基础 / my_data 我的数据),
十二图自选, 偏好服务端记忆 (替代 localStorage 占位),
管理员亲用同路 (同接口同流程, 不走后门), 数据主权
(管理员亦不可读他人原始偏好), 用户钥匙不进偏好存储.

本地样机: stdlib only, JSON 文件落盘 + 原子写.
生产化待补: 真鉴权 (现为 X-User-Id 占位校验), D1 存储须先算读写预算,
与母体 MCP 生产时点一并排 (cockpit-acceptance 施工单第5件).
"""
import json
import os
import re
import tempfile
import time

SCHEMA_VERSION = 1
CHARTS = ("line", "bar", "donut", "scatter", "heatmap", "kline",
          "radar", "sankey", "map", "network", "calendar", "funnel")
ZONES = ("mother_basic", "my_data")
THEMES = ("auto", "light", "dark")
MAX_METRICS_PER_ZONE = 200
_ID_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_.\-]{0,127}$")
_SECRET_RE = re.compile(r"(sk-|api[_-]?key|secret|password|token\s*[:=])", re.I)


class PrefError(ValueError):
    pass


class ConflictError(PrefError):
    """乐观锁冲突: 客户端 revision 已过期, 须重读再写."""
    pass


def _check_id(value, field):
    if not isinstance(value, str) or not _ID_RE.match(value):
        raise PrefError(f"invalid {field}: {value!r}")
    return value


def _reject_secret(value, field):
    if isinstance(value, str) and _SECRET_RE.search(value):
        raise PrefError(f"secret-like value refused in {field}")


def default_prefs():
    return {
        "schema": SCHEMA_VERSION,
        "revision": 0,
        "theme": "auto",
        "zones": {z: {"charts": {}, "order": []} for z in ZONES},
        "updated_at": None,
    }


def validate_prefs(p):
    if not isinstance(p, dict):
        raise PrefError("prefs must be object")
    if p.get("schema") != SCHEMA_VERSION:
        raise PrefError(f"unsupported schema: {p.get('schema')!r}")
    if p.get("theme") not in THEMES:
        raise PrefError(f"invalid theme: {p.get('theme')!r}")
    zones = p.get("zones")
    if not isinstance(zones, dict) or set(zones) != set(ZONES):
        raise PrefError(f"zones must be exactly {ZONES}")
    for zone, z in zones.items():
        if not isinstance(z, dict) or set(z) != {"charts", "order"}:
            raise PrefError(f"zone {zone} must have charts+order")
        charts, order = z["charts"], z["order"]
        if not isinstance(charts, dict) or not isinstance(order, list):
            raise PrefError(f"zone {zone} charts/order type error")
        if len(charts) > MAX_METRICS_PER_ZONE:
            raise PrefError(f"zone {zone} too many metrics")
        for metric, chart in charts.items():
            _check_id(metric, "metric")
            _reject_secret(metric, "metric")
            if chart not in CHARTS:
                raise PrefError(f"invalid chart {chart!r} for {metric}")
        if len(order) != len(set(order)):
            raise PrefError(f"zone {zone} order has duplicates")
        for metric in order:
            _check_id(metric, "order metric")
    return p


class PrefStore:
    """服务端偏好存储: 按 user_id 隔离, revision 乐观锁, 原子落盘."""

    def __init__(self, path, clock=time.time):
        self.path = path
        self.clock = clock
        self._data = {}
        if path and os.path.exists(path):
            with open(path, encoding="utf-8") as f:
                raw = json.load(f)
            if not isinstance(raw, dict):
                raise PrefError("store file corrupt: not object")
            for user, prefs in raw.items():
                _check_id(user, "user_id")
                self._data[user] = validate_prefs(prefs)

    def _save(self):
        if not self.path:
            return
        d = os.path.dirname(os.path.abspath(self.path))
        os.makedirs(d, exist_ok=True)
        fd, tmp = tempfile.mkstemp(dir=d, suffix=".tmp")
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as f:
                json.dump(self._data, f, ensure_ascii=False, sort_keys=True)
            os.replace(tmp, self.path)
        except BaseException:
            if os.path.exists(tmp):
                os.unlink(tmp)
            raise

    def get(self, user_id):
        _check_id(user_id, "user_id")
        prefs = self._data.get(user_id)
        return json.loads(json.dumps(prefs)) if prefs else default_prefs()

    def put(self, user_id, prefs, expected_revision):
        _check_id(user_id, "user_id")
        validate_prefs(prefs)
        current = self._data.get(user_id, default_prefs())
        if expected_revision != current["revision"]:
            raise ConflictError(
                f"revision conflict: expected {expected_revision}, "
                f"current {current['revision']}")
        stored = json.loads(json.dumps(prefs))
        stored["revision"] = current["revision"] + 1
        stored["updated_at"] = int(self.clock())
        self._data[user_id] = stored
        self._save()
        return json.loads(json.dumps(stored))

    def set_chart(self, user_id, zone, metric, chart, expected_revision):
        if zone not in ZONES:
            raise PrefError(f"invalid zone: {zone!r}")
        prefs = self.get(user_id)
        prefs["zones"][zone]["charts"][metric] = chart
        if metric not in prefs["zones"][zone]["order"]:
            prefs["zones"][zone]["order"].append(metric)
        return self.put(user_id, prefs, expected_revision)

    def reset_zone(self, user_id, zone, expected_revision):
        if zone not in ZONES:
            raise PrefError(f"invalid zone: {zone!r}")
        prefs = self.get(user_id)
        prefs["zones"][zone] = {"charts": {}, "order": []}
        return self.put(user_id, prefs, expected_revision)


def handle_request(store, method, path, headers, body=b""):
    """服务端路由样机: 返回 (status, dict). 不开 socket 便于测试.

    权限过滤: X-User-Id 必须与路径 user 一致; 管理员 (X-Role: admin)
    走同一路径读自己的偏好 (亲用同路), 读他人一律 403 (数据主权).
    真鉴权待生产化, 此处仅占位校验身份头存在与一致性.
    """
    headers = {k.lower(): v for k, v in (headers or {}).items()}
    parts = [p for p in path.split("/") if p]
    if len(parts) != 2 or parts[0] != "prefs":
        return 404, {"error": "not_found"}
    user_id = parts[1]
    caller = headers.get("x-user-id")
    if not caller:
        return 401, {"error": "missing_identity"}
    if caller != user_id:
        return 403, {"error": "forbidden_other_user"}
    try:
        if method == "GET":
            return 200, store.get(user_id)
        if method == "PUT":
            payload = json.loads(body.decode("utf-8") or "{}")
            if not isinstance(payload, dict) or "prefs" not in payload \
                    or "expected_revision" not in payload:
                return 400, {"error": "need prefs+expected_revision"}
            return 200, store.put(user_id, payload["prefs"],
                                  payload["expected_revision"])
        return 405, {"error": "method_not_allowed"}
    except ConflictError as e:
        return 409, {"error": "conflict", "detail": str(e)}
    except (PrefError, ValueError) as e:
        return 400, {"error": "invalid", "detail": str(e)}
