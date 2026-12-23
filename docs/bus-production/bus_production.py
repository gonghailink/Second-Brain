"""总线生产面:20栏目生产接通证据上总线(本地回环,真数据只读)。
缺口:此前总线只通骨架白名单,生产接通20件(live-result+适配器)不在总线路由上。
本件:统一信封 -> 权限闸(fail-closed,复用bus ROLE_COLUMNS) -> production_status/
production_evidence 只读方法 -> 审计哈希链。危险动作永不进总线。
生产 gw 仍 0/20:GwTransport 未注入 endpoint/key(主席亲手),不冒充。"""
import hashlib, importlib.util, json, pathlib, time, uuid

_HERE = pathlib.Path(__file__).resolve().parent
_REALWORK = _HERE.parent

def _load_bus():
    p = _REALWORK / "bus-wiring" / "bus_wiring.py"  # local realwork and repo docs/ share this layout
    spec = importlib.util.spec_from_file_location("bus_wiring_prod", p)
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m

BUS = _load_bus()
ROLE_COLUMNS = BUS.ROLE_COLUMNS
NEVER_ROUTABLE = BUS.NEVER_ROUTABLE

# 生产接通目录 -> 栏目(与总线20栏目同名,逐件实查目录存在才注册)
COLUMN_DIRS = {
    "health": "production-connect-first",
    "collection": "production-connect-second",
    "backup": "production-connect-third",
    "data-sale": "production-connect-fourth",
    "audit": "production-connect-fifth",
    "collab-chat": "production-connect-sixth",
    "brain-article": "production-connect-seventh",
    "chart": "production-connect-eighth",
    "junshi": "production-connect-ninth",
    "user-data-sovereignty": "production-connect-tenth",
    "semantic-column": "production-connect-eleventh",
    "notification": "production-connect-twelfth",
    "guanshi": "production-connect-thirteenth",
    "admin-superset": "production-connect-fourteenth",
    "developer-ecosystem": "production-connect-fifteenth",
    "membership-switch": "production-connect-sixteenth",
    "erp": "production-connect-seventeenth",
    "auth": "production-connect-eighteenth",
    "matrix-social": "production-connect-nineteenth",
    "call-placeholder": "production-connect-twentieth",
}
PRODUCTION_METHODS = ["production_status", "production_evidence"]

def _sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()

class ProductionBus:
    """总线生产面:骨架路由委托原 Bus,生产方法本层处理,共用权限口径。"""
    def __init__(self, budget_per_actor=1000):
        self.bus = BUS.Bus()
        self.budget_per_actor = budget_per_actor
        self._spent = {}
        self.audit = []
        self._prev = "0" * 64
        self.registry = {}
        for column, dirname in COLUMN_DIRS.items():
            d = _REALWORK / dirname
            if not d.is_dir():  # repo layout: docs/production-connect/<dirname>
                d = _REALWORK / "production-connect" / dirname
            live = d / "live-result.json"
            adapters = sorted(d.glob("*_production_adapter.py"))
            mds = sorted(d.glob("PRODUCTION-CONNECT-*.md"))
            if live.is_file() and adapters and mds:
                self.registry[column] = {"dir": dirname, "live": live,
                                         "adapter": adapters[0], "md": mds[0]}

    def columns(self):
        return sorted(self.registry)

    def list_production_routes(self, actor):
        cols = ROLE_COLUMNS.get((actor or {}).get("role"))
        if cols is None and (actor or {}).get("role") not in ROLE_COLUMNS:
            return {}
        return {c: list(PRODUCTION_METHODS) for c in self.registry
                if cols is None or c in cols}

    @staticmethod
    def envelope(actor, column, method, *args, **kwargs):
        return {"id": uuid.uuid4().hex, "ts": time.time(), "actor": actor,
                "column": column, "method": method,
                "args": list(args), "kwargs": kwargs, "trace_id": uuid.uuid4().hex}

    def call(self, actor, column, method, *args, **kwargs):
        return self.dispatch(self.envelope(actor, column, method, *args, **kwargs))

    def _audit(self, env, ok, code):
        rec = {"id": env.get("id"), "actor": (env.get("actor") or {}).get("id"),
               "role": (env.get("actor") or {}).get("role"),
               "column": env.get("column"), "method": env.get("method"),
               "ok": ok, "code": code, "ts": time.time(), "prev": self._prev}
        rec["hash"] = hashlib.sha256(
            json.dumps(rec, sort_keys=True, ensure_ascii=False).encode()).hexdigest()
        self._prev = rec["hash"]; self.audit.append(rec); return rec

    def verify_audit(self):
        prev = "0" * 64
        for rec in self.audit:
            body = {k: v for k, v in rec.items() if k != "hash"}
            if body["prev"] != prev:
                return False
            if hashlib.sha256(json.dumps(body, sort_keys=True, ensure_ascii=False).encode()).hexdigest() != rec["hash"]:
                return False
            prev = rec["hash"]
        return True

    def dispatch(self, env):
        def fail(code, msg):
            self._audit(env if isinstance(env, dict) else {}, False, code)
            return {"id": (env or {}).get("id") if isinstance(env, dict) else None,
                    "ok": False, "code": code, "error": msg,
                    "column": (env or {}).get("column") if isinstance(env, dict) else None,
                    "method": (env or {}).get("method") if isinstance(env, dict) else None}
        if not isinstance(env, dict) or not env.get("column") or not env.get("method"):
            return fail("bad_envelope", "信封缺 column/method")
        column, method = env["column"], env["method"]
        if method not in PRODUCTION_METHODS:
            return self.bus.dispatch(env)  # 骨架路由原路,权限/审计在原 Bus
        actor = env.get("actor") or {}
        role = actor.get("role")
        if role not in ROLE_COLUMNS:
            return fail("no_actor", "无 actor/未知角色,默认关(fail-closed)")
        if method in NEVER_ROUTABLE:
            return fail("never_routable", f"{method} 永不进总线")
        routes = self.list_production_routes(actor)
        if column not in routes:
            return fail("column_denied", f"角色 {role} 不可达栏目 {column} 生产面")
        aid = actor.get("id") or role
        if self._spent.get(aid, 0) >= self.budget_per_actor:
            return fail("budget_exceeded", f"actor {aid} 总线生产面预算耗尽")
        self._spent[aid] = self._spent.get(aid, 0) + 1
        entry = self.registry[column]
        try:
            live = json.loads(entry["live"].read_text())
        except Exception as e:
            return fail("evidence_broken", f"live-result 解析失败: {type(e).__name__}: {e}")
        if method == "production_status":
            result = {"column": column, "dir": entry["dir"],
                      "production_connected": True, "deployed": False,
                      "production_gw": False, "live_keys": sorted(live) if isinstance(live, dict) else [],
                      "live_result": live}
        else:
            result = {"column": column, "dir": entry["dir"],
                      "files": {k: {"name": entry[k].name, "bytes": entry[k].stat().st_size,
                                    "sha256": _sha(entry[k])}
                                for k in ("live", "adapter", "md")}}
        self._audit(env, True, "ok")
        return {"id": env.get("id"), "ok": True, "code": "ok",
                "column": column, "method": method, "result": result}

def live_run():
    pb = ProductionBus()
    admin = {"id": "chair", "role": "admin"}
    user = {"id": "u1", "role": "user"}
    public = {"id": "p1", "role": "public"}
    status = {c: pb.call(admin, c, "production_status")["ok"] for c in pb.columns()}
    evidence = {c: pb.call(admin, c, "production_evidence")["ok"] for c in pb.columns()}
    gw = BUS.GwTransport()
    try:
        gw.send(pb.envelope(admin, "health", "production_status"))
        gw_code = "sent_unexpectedly"
    except BUS.BusError as e:
        gw_code = e.code
    return {
        "registered_columns": len(pb.registry),
        "columns": pb.columns(),
        "admin_status_ok": sum(status.values()),
        "admin_evidence_ok": sum(evidence.values()),
        "user_routes": len(pb.list_production_routes(user)),
        "public_routes": len(pb.list_production_routes(public)),
        "public_health_denied": not pb.call(public, "health", "production_status")["ok"],
        "unknown_role_denied": not pb.call({"id": "x", "role": "root"}, "health", "production_status")["ok"],
        "no_actor_denied": not pb.call(None, "health", "production_status")["ok"],
        "dangerous_denied": not pb.call(admin, "health", "deploy")["ok"],
        "audit_entries": len(pb.audit),
        "audit_verify": pb.verify_audit(),
        "gw_transport_code": gw_code,
        "production_bus_face": f"{sum(status.values())}/20",
        "production_gw": "0/20",
        "deployed": 0, "sellable": 0,
    }

if __name__ == "__main__":
    print(json.dumps(live_run(), ensure_ascii=False, indent=2))
