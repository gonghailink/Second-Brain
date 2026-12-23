"""总线接线:20栏目骨架统一接上总线神经(本地回环版)。
一根神经:统一信封 -> 路由(column.method) -> 权限闸(fail-closed) -> 骨架白名单接口 -> 审计哈希链。
传输层抽象:LoopbackTransport 本地直达;GwTransport 须显式 endpoint+key_provider 才许发,
缺一即拒绝(fail-closed),不冒充生产接通。危险管理动作永不进总线白名单。
tools/list 同尺:list_routes 只露 actor 有权调的路由,看不见就不能调。"""
import hashlib, importlib.util, json, pathlib, time, uuid

_HERE = pathlib.Path(__file__).resolve().parent
_UI_CANDIDATES = [
    _HERE.parent/"ui-unified/ui_adapter20.py",
    pathlib.Path.home()/"workspace/repos/second-brain/docs/ui-unified/ui_adapter20.py",
    _HERE.parent/"ui-unified-20/ui_adapter20.py",
]
def _load_ui():
    for p in _UI_CANDIDATES:
        if p.is_file():
            spec = importlib.util.spec_from_file_location("ui_adapter20_bus", p)
            m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m
    raise FileNotFoundError("ui_adapter20.py not found")

# 永不进总线的危险管理动作(与 UI 层同口径)
NEVER_ROUTABLE = {"set_tier","freeze","approve_delete","trade","delete","grant",
                  "set_price","deploy","rotate_key","purge"}
# 角色 -> 可达栏目集(None=全部20);public 只给只读面,无规则=关
ROLE_COLUMNS = {
    "admin": None,
    "team": None,
    "user": {"chart","collab-chat","data-sale","matrix-social","membership-switch",
             "notification","semantic-column","user-data-sovereignty","call-placeholder"},
    "public": {"data-sale","semantic-column","call-placeholder"},
}

class BusError(Exception):
    def __init__(self, code, msg):
        super().__init__(msg); self.code = code

def _json_safe(v):
    try:
        json.dumps(v); return v
    except (TypeError, ValueError):
        return repr(v)

class LoopbackTransport:
    """本地回环:信封直达总线 dispatch,不出进程。"""
    name = "loopback"
    def __init__(self, bus): self.bus = bus
    def send(self, envelope): return self.bus.dispatch(envelope)

class GwTransport:
    """gw 总线传输:须 endpoint + key_provider 显式注入才许发;缺一拒绝。
    本件不持有任何钥匙值,key_provider 由主席亲手接线时注入。"""
    name = "gw"
    def __init__(self, endpoint=None, key_provider=None, sender=None):
        self.endpoint, self.key_provider, self.sender = endpoint, key_provider, sender
    def send(self, envelope):
        if not self.endpoint or not self.key_provider or not self.sender:
            raise BusError("gw_not_wired", "gw传输未接线:endpoint/key_provider/sender 缺一即拒(fail-closed)")
        key = self.key_provider()
        if not key:
            raise BusError("gw_no_key", "gw钥匙为空,拒绝发送")
        return self.sender(self.endpoint, key, envelope)

class Bus:
    def __init__(self, ui=None, budget_per_actor=1000):
        ui_mod = _load_ui()
        self.ui = ui or ui_mod.UnifiedUI20()
        self.whitelist = self.ui.whitelist()   # column -> [methods]
        self.audit = []
        self._prev = "0"*64
        self.budget_per_actor = budget_per_actor
        self._spent = {}
        self.loopback = LoopbackTransport(self)

    # ---- 路由表(tools/list 同尺) ----
    def list_routes(self, actor):
        cols = ROLE_COLUMNS.get((actor or {}).get("role"))
        if cols is None and (actor or {}).get("role") not in ROLE_COLUMNS:
            return {}  # 无规则=关
        return {c: ms for c, ms in self.whitelist.items() if cols is None or c in cols}

    def columns(self): return self.ui.columns()

    # ---- 信封 ----
    @staticmethod
    def envelope(actor, column, method, *args, **kwargs):
        return {"id": uuid.uuid4().hex, "ts": time.time(), "actor": actor,
                "column": column, "method": method,
                "args": list(args), "kwargs": kwargs, "trace_id": uuid.uuid4().hex}

    def call(self, actor, column, method, *args, **kwargs):
        return self.loopback.send(self.envelope(actor, column, method, *args, **kwargs))

    # ---- 审计哈希链 ----
    def _audit(self, env, ok, code):
        rec = {"id": env.get("id"), "actor": (env.get("actor") or {}).get("id"),
               "role": (env.get("actor") or {}).get("role"),
               "column": env.get("column"), "method": env.get("method"),
               "ok": ok, "code": code, "ts": time.time(), "prev": self._prev}
        rec["hash"] = hashlib.sha256(
            json.dumps(rec, sort_keys=True, ensure_ascii=False).encode()).hexdigest()
        self._prev = rec["hash"]; self.audit.append(rec); return rec

    def verify_audit(self):
        prev = "0"*64
        for rec in self.audit:
            body = {k: v for k, v in rec.items() if k != "hash"}
            if body["prev"] != prev: return False
            if hashlib.sha256(json.dumps(body, sort_keys=True, ensure_ascii=False).encode()).hexdigest() != rec["hash"]:
                return False
            prev = rec["hash"]
        return True

    # ---- dispatch:权限闸 -> 预算 -> 白名单 -> 骨架 ----
    def dispatch(self, env):
        def fail(code, msg):
            self._audit(env, False, code)
            return {"id": env.get("id"), "ok": False, "code": code, "error": msg,
                    "column": env.get("column"), "method": env.get("method")}
        if not isinstance(env, dict) or not env.get("column") or not env.get("method"):
            return fail("bad_envelope", "信封缺 column/method")
        actor = env.get("actor") or {}
        role = actor.get("role")
        if role not in ROLE_COLUMNS:
            return fail("no_actor", "无 actor/未知角色,默认关(fail-closed)")
        column, method = env["column"], env["method"]
        if method in NEVER_ROUTABLE:
            return fail("never_routable", f"{method} 永不进总线")
        routes = self.list_routes(actor)
        if column not in routes:
            return fail("column_denied", f"角色 {role} 不可达栏目 {column}")
        if method not in routes[column]:
            return fail("method_denied", f"{column}.{method} 不在总线白名单")
        aid = actor.get("id") or role
        if self._spent.get(aid, 0) >= self.budget_per_actor:
            return fail("budget_exceeded", f"actor {aid} 总线预算耗尽")
        self._spent[aid] = self._spent.get(aid, 0) + 1
        try:
            result = self.ui.call(column, method, *(env.get("args") or []), **(env.get("kwargs") or {}))
        except Exception as e:  # 骨架自身闸拒绝也如实回,带类型
            return fail("skeleton_denied", f"{type(e).__name__}: {e}")
        self._audit(env, True, "ok")
        return {"id": env.get("id"), "ok": True, "code": "ok",
                "column": column, "method": method, "result": _json_safe(result)}
