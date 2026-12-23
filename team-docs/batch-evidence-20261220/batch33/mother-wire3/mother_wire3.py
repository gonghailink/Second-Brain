"""母体接线三: wire2 十器官总线之上补传输面。
信封协议(JSON进出,类MCP tool call)/令牌指纹鉴权(actor由令牌定,
payload自报actor不认,防冒充)/器官熔断(连败开路+冷却半开)/
审计落盘JSONL+重载验链/请求id追踪/耗时预算标记。
本地样机未部署,不碰生产总线与真凭证(令牌只存指纹哈希)。"""
import hashlib, json, sys, time, uuid
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "batch31/mother-wire2"))
from mother_wire2 import MotherWire2, WireError  # noqa: E402


def _fp(token):
    return hashlib.sha256(str(token).encode()).hexdigest()[:16]


class MotherWire3:
    def __init__(self, audit_path=None, fail_threshold=3, cooldown_s=30,
                 budget_ms=1000, clock=time.time):
        self.bus = MotherWire2()
        self.tokens = {}          # fingerprint -> {actor, role}
        self.audit_path = Path(audit_path) if audit_path else None
        self.fail_threshold, self.cooldown_s = fail_threshold, cooldown_s
        self.budget_ms, self.clock = budget_ms, clock
        self.breakers = {}        # organ -> {fails, open_until}
        self._audit_cursor = 0
        if self.audit_path and self.audit_path.exists():
            self._reload_audit()

    # --- 鉴权: 注册只存指纹, 明文令牌不落盘不入账 ---
    def register_token(self, token, actor, role="user"):
        if role not in ("user", "admin", "platform"):
            raise WireError("unknown role")
        self.tokens[_fp(token)] = {"actor": actor, "role": role}
        return _fp(token)

    def revoke_token(self, token):
        return self.tokens.pop(_fp(token), None) is not None

    def _auth(self, token):
        who = self.tokens.get(_fp(token)) if token else None
        if not who:
            raise WireError("unauthorized")
        return who

    # --- 审计落盘: 增量追加 wire2 哈希链行, 重载验链 ---
    def _flush_audit(self):
        if not self.audit_path:
            return
        new = self.bus.audit[self._audit_cursor:]
        if new:
            with self.audit_path.open("a", encoding="utf-8") as f:
                for row in new:
                    f.write(json.dumps(row, ensure_ascii=False) + "\n")
            self._audit_cursor = len(self.bus.audit)

    def _reload_audit(self):
        rows = [json.loads(x) for x in
                self.audit_path.read_text(encoding="utf-8").splitlines() if x.strip()]
        self.bus.audit = rows
        self._audit_cursor = len(rows)
        if not self.bus.verify_audit():
            raise WireError("audit chain broken on reload")

    # --- 熔断: 连败开路, 冷却后半开试一发 ---
    def _breaker_gate(self, organ):
        b = self.breakers.get(organ)
        if b and b["fails"] >= self.fail_threshold and self.clock() < b["open_until"]:
            raise WireError(f"circuit open: {organ}")

    def _breaker_record(self, organ, ok):
        b = self.breakers.setdefault(organ, {"fails": 0, "open_until": 0})
        if ok:
            b["fails"] = 0
        else:
            b["fails"] += 1
            if b["fails"] >= self.fail_threshold:
                b["open_until"] = self.clock() + self.cooldown_s

    # --- 信封入口: 唯一对外门, 总线不外露 ---
    def handle(self, envelope):
        """envelope: {token, organ, action, payload?, idempotency_key?}
        返回 {request_id, ok, result|error, elapsed_ms, over_budget}"""
        rid = uuid.uuid4().hex[:12]
        t0 = self.clock()
        try:
            if not isinstance(envelope, dict):
                raise WireError("envelope must be object")
            who = self._auth(envelope.get("token"))
            organ, action = envelope.get("organ"), envelope.get("action")
            if not organ or not action:
                raise WireError("organ/action required")
            payload = dict(envelope.get("payload") or {})
            payload.pop("actor", None)   # 自报身份不认, actor 只来自令牌
            payload.pop("role", None)
            self._breaker_gate(organ)
            try:
                result = self.bus.call(
                    organ, action, payload, actor=who["actor"], role=who["role"],
                    idempotency_key=envelope.get("idempotency_key"))
            except WireError as e:
                if str(e).startswith("organ error"):
                    self._breaker_record(organ, False)
                raise
            self._breaker_record(organ, True)
            out = {"request_id": rid, "ok": True, "result": result}
        except WireError as e:
            out = {"request_id": rid, "ok": False, "error": str(e)}
        elapsed = int((self.clock() - t0) * 1000)
        out["elapsed_ms"] = elapsed
        out["over_budget"] = elapsed > self.budget_ms
        self._flush_audit()
        return out

    def set_switch(self, token, name, on):
        who = self._auth(token)
        self.bus.set_switch(name, on, who["role"])  # platform 独握, wire2 内闸
        self._flush_audit()
        return {"ok": True, "switch": name, "on": bool(on)}

    def health(self):
        h = self.bus.health()
        h["breakers"] = {k: dict(v) for k, v in self.breakers.items()
                         if v["fails"] >= self.fail_threshold}
        h["tokens"] = len(self.tokens)
        return h
