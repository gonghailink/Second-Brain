"""地基波样机串联 (batch26, 2026-12-20): wave1七检预检门 -> 开关族 -> 双认证令牌面 -> 母体MCP守卫,
统一审计哈希链。承 batch23/foundation-wire.md 接线稿。样机串联, 未部署未接生产总线。"""
import hashlib, importlib.util, json, pathlib, time
BASE = pathlib.Path(__file__).resolve().parents[2]
def _load(name, rel):
    spec = importlib.util.spec_from_file_location(name, BASE / rel)
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m
sec = _load("wave1", "batch20/wave1-security/wave1_security.py")
sw  = _load("switch", "batch13/switch-family/switch_family.py")
auth_m = _load("auth", "batch15/dual-auth-token/dual_auth_token.py")
guard_m = _load("guard", "batch15/mother-mcp-guard/mother_mcp_guard.py")

class ChainError(Exception): pass

class FoundationChain:
    def __init__(self):
        self.switches = sw.SwitchFamily()
        self.auth = auth_m.DualAuthTokenFace()
        self.guard = guard_m.MotherMcpGuard()
        self.audit = []
    def _log(self, piece, actor, action, verdict):
        prev = self.audit[-1]["hash"] if self.audit else "0"*16
        ev = {"ts_cst": time.strftime("%Y-%m-%dT%H:%M:%S+08:00", time.gmtime(time.time()+28800)),
              "piece": piece, "actor": actor, "action": action, "verdict": verdict, "prev_hash": prev}
        ev["hash"] = hashlib.sha256(json.dumps(ev, sort_keys=True).encode()).hexdigest()[:16]
        self.audit.append(ev); return ev
    def verify_chain(self):
        prev = "0"*16
        for ev in self.audit:
            if ev["prev_hash"] != prev: return False
            body = {k: v for k, v in ev.items() if k != "hash"}
            if hashlib.sha256(json.dumps(body, sort_keys=True).encode()).hexdigest()[:16] != ev["hash"]:
                return False
            prev = ev["hash"]
        return True
    def precheck(self, bundle):
        r = sec.run_audit(bundle)
        self._log("wave1-security", "platform", "precheck", r["verdict"])
        if r["verdict"] != "过":
            raise ChainError(f"precheck gate: {r['verdict']}")
        return r
    def open_public(self, actor_circle="platform", tier="readonly"):
        # 接线序: 开关族先行 -> 令牌面 -> 守卫公共面
        self.switches.set_switch("public_mcp", True, actor_circle)
        self.auth.set_public_open("platform", True)
        self.guard.set_public("platform", True)
        if tier != "readonly": self.guard.set_tier("platform", tier, shadow_days=7)  # 分档须影子审计7天
        self._log("switch-family", actor_circle, "open_public_mcp", "pass")
    def request(self, token_plain, namespace, name, circle="user", user_id="u1",
                confirmed=False, approved=False):
        # public_mcp 为平台档开关: 档位管谁能拨, 开态即公共面开放给用户圈; kill 阻断一切
        usable = self.switches.state["public_mcp"] and "public_mcp" not in self.switches.platform_kill
        if circle == "admin": usable = True  # 管理员超集直通, 审计照留
        if not usable:
            self._log("switch-family", user_id, "request", "fail")
            raise ChainError("switch gate: public_mcp not usable")
        try:
            ident = self.auth.verify(token_plain, required_scope="mcp:read")
        except auth_m.AuthError as e:
            self._log("dual-auth", user_id, "verify", "fail"); raise ChainError(str(e))
        try:
            out = self.guard.call(ident["owner"], circle, namespace, name,
                                  confirmed=confirmed, approved=approved)
        except guard_m.GuardError as e:
            self._log("mcp-guard", ident["owner"], "call", "fail"); raise ChainError(str(e))
        self._log("mcp-guard", ident["owner"], f"call:{namespace}/{name}", "pass")
        return {"actor": ident["owner"], "circle": circle, "scope": ident["scopes"],
                "verdict": "pass", "tool": out["tool"], "level": out["level"]}
