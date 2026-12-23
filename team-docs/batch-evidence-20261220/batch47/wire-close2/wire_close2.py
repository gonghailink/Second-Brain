"""接线收口二 (batch47 第1线): 安全底座入总线作前置策略闸。

承 batch44 接线收口一(语义八层入总线, 总线 14 器官+semantic)与
batch46 安全底座一(中央策略判定点 SecurityFoundation, 其待补明写
"各器官政策真值登记与入总线接线")——本片收口此缺口, 不重写器官:
- 新器官名 security: 政策提案/批准/拒绝(双人批, 提案人/批准人只
  来自令牌)、冻结/解冻、手动判定、事件认领/关闭、政策与事件清单、
  健康、检查点、审计排水、收口盘点二。仅 admin/platform 真人面
  (security_health/closeout2_inventory 任何已鉴权令牌)。
- 前置策略闸: enforce 模式开启后, 一切非 security 器官信封先过
  SecurityFoundation.evaluate——无生效政策默认拒绝(fail-closed)、
  角色/scope/第三方最小权限/秘钥深扫/注入/出口/限速逐闸判定,
  deny 不进器官、自动开安全事件并逐项给因; allow 才下放原总线。
  默认 enforce 关(政策真值未登记齐前开闸等于全线停摆, 不冒充已
  全覆盖); 开闸须异人真人确认令牌(confirm_token, 只认令牌解析的
  actor, payload 自报 confirmed_by 一律剥离), 关闸单人可为恢复路。
- security 器官本身豁免前置闸: 否则全局冻结会把解冻动作一并锁死;
  其自身仍有 admin/platform 角色闸+双人批, 不是后门。
- 敏感动作确认同样只认 confirm_token 解析出的异人 actor, 自报无效。
- 幂等: 闸判定幂等键由信封 idempotency_key 派生, 重放不重复
  计数/开事件; security 动作自身幂等承接线一形态。
- actor_type 用总线角色(user/admin/platform, 均在安全底座 ROLES
  内); vendor 令牌总线未有, 第三方最小权限闸在总线面暂不可达,
  如实标待补不冒充。
本地样机未部署, 未接生产总线; 政策真值逐器官登记、真鉴权源、
审计落统一账本/D1 预算、生产时点属掌舵人保留。
"""
import sys
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch44/wire-close1", "batch46/security1",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close1 import WireClose1, KNOWN_GAPS          # noqa: E402
from mother_wire8 import _ser                           # noqa: E402
from mother_wire2 import WireError, _scan_secrets       # noqa: E402
from security1 import SecurityFoundation, SecurityError  # noqa: E402

SECURITY_ACTIONS = (
    "propose_policy", "approve_policy", "reject_policy", "set_freeze",
    "set_enforce", "evaluate", "policies", "incidents",
    "claim_incident", "close_incident", "security_health",
    "security_checkpoint", "security_audit_drain",
    "closeout2_inventory")
USER_ACTIONS = ("security_health", "closeout2_inventory")
IDENTITY_KEYS = ("actor", "role", "user_id", "by", "owner", "reviewer",
                 "proposer", "approver", "applicant", "decider",
                 "chair", "confirmed_by", "claimer", "closer",
                 "rejecter")
GAPS2 = ("各器官政策真值逐项登记未齐(enforce 默认关, 不冒充全覆盖)",
         "vendor 第三方令牌总线未有, 最小权限闸总线面不可达",
         "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
         "限速/事件阈值真数据校准", "冻结通知面与值班表",
         "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose2(WireClose1):
    def __init__(self, security_enforce=False, **kw):
        super().__init__(**kw)
        self.security = SecurityFoundation()
        self.security_enforce = bool(security_enforce)
        self._idem_close2 = {}

    def health(self):
        h = super().health()
        h["security_wired"] = True
        h["security_enforce"] = self.security_enforce
        h["security_policies"] = len(self.security.policies)
        h["security_frozen_global"] = self.security.frozen["global"]
        h["security_frozen_organs"] = sorted(
            self.security.frozen["organs"])
        return h

    # ---------- 前置策略闸 ----------
    def _confirm_actor(self, envelope, who):
        tok = envelope.get("confirm_token")
        if not tok:
            return None
        try:
            c = self._auth(tok)
        except WireError:
            return None
        if c["actor"] == who["actor"] or c["role"] not in (
                "admin", "platform"):
            return None
        return c["actor"]

    def _gate(self, envelope):
        """enforce 开时判定; 返回 deny 信封或 None(放行/不判定)。"""
        if not self.security_enforce or not isinstance(envelope, dict):
            return None
        organ, action = envelope.get("organ"), envelope.get("action")
        if not organ or not action or organ == "security":
            return None
        try:
            who = self._auth(envelope.get("token"))
        except WireError:
            return None  # 鉴权失败交原总线回标准错误, 不匿名判定
        payload = dict(envelope.get("payload") or {})
        for k in IDENTITY_KEYS:
            payload.pop(k, None)
        idem = envelope.get("idempotency_key")
        try:
            d = self.security.evaluate(
                who["actor"], who["role"], organ, action,
                scopes=envelope.get("scopes") or [],
                payload=payload,
                egress_host=payload.get("egress_host"),
                secret_ref=payload.get("secret_ref"),
                confirmed_by=self._confirm_actor(envelope, who),
                confirmed_type="human",
                idempotency_key=f"gate:{idem}" if idem else None)
        except SecurityError as e:
            return {"request_id": uuid.uuid4().hex[:12], "ok": False,
                    "error": f"security gate: {e}",
                    "security": {"decision": "deny",
                                 "failed_gates": ["idempotency"]}}
        if d["decision"] == "allow":
            return None
        self.bus._audit("security_deny", organ, who["actor"],
                        {"action": action,
                         "failed_gates": d["failed_gates"]})
        self._flush_audit()
        return {"request_id": uuid.uuid4().hex[:12], "ok": False,
                "error": "security deny: "
                         + ",".join(d["failed_gates"]),
                "security": {"decision": "deny", "verdict": d["verdict"],
                             "failed_gates": d["failed_gates"],
                             "incident": d["incident"],
                             "policy_version": d["policy_version"]}}

    def handle(self, envelope):
        if (isinstance(envelope, dict)
                and envelope.get("organ") == "security"
                and envelope.get("action") in SECURITY_ACTIONS):
            return self._handle_security(envelope)
        denied = self._gate(envelope)
        if denied is not None:
            return denied
        return super().handle(envelope)

    # ---------- security 器官面 ----------
    def _handle_security(self, envelope):
        rid, t0 = uuid.uuid4().hex[:12], self.clock()
        action = envelope["action"]
        try:
            who = self._auth(envelope.get("token"))
            payload = dict(envelope.get("payload") or {})
            for k in IDENTITY_KEYS:
                payload.pop(k, None)
            _scan_secrets(payload)
            idem = envelope.get("idempotency_key")
            if idem and idem in self._idem_close2:
                self.bus._audit("idem_hit", "security", who["actor"],
                                {"action": action})
                out = {"request_id": rid, "ok": True,
                       "result": self._idem_close2[idem]}
            else:
                self._breaker_gate("security")
                try:
                    result = _ser(self._dispatch_security(
                        action, payload, who, envelope))
                except WireError:
                    raise
                except Exception as e:
                    self._breaker_record("security", False)
                    self.bus._audit("organ_error", "security",
                                    who["actor"],
                                    {"action": action,
                                     "error": type(e).__name__})
                    raise WireError(
                        f"organ error security.{action}: {e}") from e
                self._breaker_record("security", True)
                self.bus._audit("call", "security", who["actor"],
                                {"action": action, "role": who["role"]})
                if idem:
                    self._idem_close2[idem] = result
                out = {"request_id": rid, "ok": True, "result": result}
        except WireError as e:
            out = {"request_id": rid, "ok": False, "error": str(e)}
        elapsed = int((self.clock() - t0) * 1000)
        out.update(elapsed_ms=elapsed,
                   over_budget=elapsed > self.budget_ms)
        self._flush_audit()
        return out

    def _dispatch_security(self, action, p, who, envelope):
        actor, role = who["actor"], who["role"]
        if action not in USER_ACTIONS and role not in ("admin",
                                                       "platform"):
            raise WireError(f"security.{action} 仅 admin/platform 真人面")
        s = self.security
        if action == "propose_policy":  # 提案人只来自令牌
            return s.propose_policy(
                p["organ"], p["target_action"], p["roles"],
                p.get("scopes") or [], proposer=actor,
                proposer_type="human", sensitive=p.get("sensitive"),
                reason_hash=p.get("reason_hash", ""))
        if action == "approve_policy":  # 批准人只来自令牌, 自批器官拒
            return s.approve_policy(p["proposal_id"], actor,
                                    approver_type="human")
        if action == "reject_policy":
            return s.reject_policy(p["proposal_id"], actor,
                                   p["reason_hash"],
                                   rejecter_type="human")
        if action == "set_freeze":
            return s.set_freeze(actor, role, bool(p["frozen"]),
                                organ=p.get("organ"))
        if action == "set_enforce":
            on = bool(p["on"])
            if on and not self.security_enforce:
                if not self._confirm_actor(envelope, who):
                    raise WireError(
                        "开闸须异人真人确认令牌 confirm_token")
            self.security_enforce = on
            s._audit(actor, role,
                     "security.enforce_on" if on
                     else "security.enforce_off", "bus", "ok", "")
            return {"security_enforce": on,
                    "policies": len(s.policies),
                    "note": "开闸后无生效政策动作默认拒绝"
                            if on else "关闸为恢复路, 政策与事件保留"}
        if action == "evaluate":  # 手动判定, actor 只来自令牌
            return s.evaluate(
                actor, role, p["organ"], p["target_action"],
                scopes=p.get("scopes") or [],
                payload=p.get("payload") or {},
                egress_host=p.get("egress_host"),
                secret_ref=p.get("secret_ref"),
                confirmed_by=self._confirm_actor(envelope, who),
                confirmed_type="human",
                idempotency_key=p.get("eval_idempotency_key"))
        if action == "policies":
            return {"policies": [dict(v) for v in
                                 s.policies.values()],
                    "proposals": [dict(v) for v in
                                  s.proposals.values()],
                    "enforce": self.security_enforce}
        if action == "incidents":
            return {"incidents": [dict(v) for v in
                                  s.incidents.values()]}
        if action == "claim_incident":
            return s.claim_incident(p["incident_id"], actor,
                                    claimer_type="human")
        if action == "close_incident":
            return s.close_incident(p["incident_id"], actor,
                                    p["evidence_hash"],
                                    closer_type="human")
        if action == "security_health":
            h = s.health()
            h["enforce"] = self.security_enforce
            return h
        if action == "security_checkpoint":
            return s.checkpoint()
        if action == "security_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        if action == "closeout2_inventory":
            h = self.health()
            covered = sorted({o for (o, _a) in s.policies})
            return {"wired_organs": h.get("wired", []),
                    "missing_organs": h.get("missing", []),
                    "semantic_wired": h.get("semantic_wired"),
                    "security_wired": True,
                    "security_actions": len(SECURITY_ACTIONS),
                    "enforce": self.security_enforce,
                    "policies": len(s.policies),
                    "policy_covered_organs": covered,
                    "known_gaps": list(GAPS2) + list(KNOWN_GAPS),
                    "verdict": "待补",
                    "note": "接线收口二只清安全底座入总线缺口; "
                            "政策真值未登记齐前 enforce 默认关, "
                            "已知待补不因接线消失, 未部署"}
        raise WireError(f"unknown security action {action}")
