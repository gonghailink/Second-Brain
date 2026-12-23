"""接线收口三 (batch49 第1线): batch48 三代层入总线。

承 batch47 收口二(安全底座入总线作前置闸)与 batch48 三件:
- security2 安全运营面挂回 security 器官(SecurityOps core=收口二
  同一 SecurityFoundation, 政策/事件一本账): 覆盖盘点/值班/分派
  建议/SLA 看门狗/通知回执重试/校准/透明报告/检查点/审计排水。
- pricing7+pricing8 挂回 pricing 器官(SurvivalOps gov=接线八同一
  SurvivalGov, SurvivalGovernance ops=同一 SurvivalOps, 四至八代
  一本账): 值班/通知/改价生效/节律/季度/新鲜度 + 班次/催办/
  双签/复核回滚/年度/日报。收费只算数不裁定承前。
- eco-service1+2 跨域桥新器官 eco_service(EcoServiceBridge
  commons=接线八同一 EcosystemCommons, service=同一 ServiceOps6;
  EcoServiceOps bridge=同一桥): 工单/争议/申诉/同步/认领/关闭/
  主人状态 + 扫描/SLA/通知/分派/校准/SLA 提案/交接日报。
身份只来自令牌, payload 自报剥离; 秘钥扫描/幂等/熔断/审计链
承收口一二; pricing/eco_service 信封先过收口二前置策略闸
(enforce 默认关), security 器官豁免防冻结锁死承收口二。
恢复不走总线。本地样机未部署, 未接生产总线。
"""
import sys
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch47/wire-close2", "batch48/security2",
          "batch45/pricing7", "batch48/pricing8",
          "batch45/eco-service1", "batch48/eco-service2",
          "batch31/mother-wire2", "batch43/mother-wire8"):
    sys.path.insert(0, str(ROOT / p))
from wire_close2 import WireClose2, IDENTITY_KEYS, GAPS2   # noqa: E402
from mother_wire8 import _ser                             # noqa: E402
from mother_wire2 import WireError, _scan_secrets         # noqa: E402
from security2 import SecurityOps                         # noqa: E402
from pricing7 import SurvivalOps                          # noqa: E402
from pricing8 import SurvivalGovernance                   # noqa: E402
from eco_service1 import EcoServiceBridge                 # noqa: E402
from eco_service2 import EcoServiceOps                    # noqa: E402

SEC_OPS_ACTIONS = ("coverage", "sec_add_human", "sec_add_shift",
                   "sec_on_duty", "sec_suggest", "sec_watchdog",
                   "sec_ack_notice", "sec_retry_notice", "calibration",
                   "transparency_report", "sec_ops_checkpoint",
                   "sec_ops_audit_drain", "closeout3_inventory")
PRICING78_ACTIONS = (
    "register_duty", "suggest_assignee", "sync_notices", "ack_notice",
    "fail_notice", "plan_price_effect", "execute_price_effect",
    "close_schedule", "quarter_rollup", "freshness_board",
    "pricing7_checkpoint", "pricing7_audit_drain", "pricing7_verify",
    "add_shift", "on_duty", "suggest_on_duty", "coverage_gaps",
    "sync_chase", "claim_chase", "close_chase", "sign_close",
    "review_effect", "approve_rollback", "annual_rollup", "daily_pack",
    "pricing8_checkpoint", "pricing8_audit_drain", "pricing8_verify")
ECO_ACTIONS = (
    "submit_ticket", "open_statement_dispute",
    "open_discipline_appeal", "sync_eco_events", "suggest_assignee",
    "claim", "close_ticket", "status_for_owner", "daily_report",
    "capacity_budget", "eco_checkpoint", "eco_audit_drain",
    "run_sync", "sync_schedule_plan", "ack_notice", "fail_notice",
    "watchdog", "assign", "record_calibration", "calibration_report",
    "propose_sla", "approve_sla", "handover_pack", "ops_report",
    "eco_ops_checkpoint", "eco_ops_audit_drain")
# 任何已鉴权令牌可达(主人面/公开面承器官自身防枚举)
USER_OK = {("security", "coverage"),
           ("security", "transparency_report"),
           ("security", "closeout3_inventory"),
           ("eco_service", "submit_ticket"),
           ("eco_service", "open_statement_dispute"),
           ("eco_service", "open_discipline_appeal"),
           ("eco_service", "status_for_owner")}
GAPS3 = ("政策真值未登记齐 enforce 默认关(承收口二)",
         "真值班表/排班/通知通道未接", "S/C/费率与三指标真值未登记",
         "生态真节点联调与争议金额团队定案",
         "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
         "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose3(WireClose2):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.security_ops = SecurityOps(core=self.security)
        self.survival_ops = SurvivalOps(gov=self.survival_gov)
        self.survival_governance = SurvivalGovernance(
            ops=self.survival_ops)
        self.eco_bridge = EcoServiceBridge(commons=self.eco_commons,
                                           service=self.ops6)
        self.eco_service_ops = EcoServiceOps(bridge=self.eco_bridge)
        self._idem_close3 = {}

    def health(self):
        h = super().health()
        h["gen_close3_layers"] = ["security2", "pricing7", "pricing8",
                                  "eco-service1", "eco-service2"]
        h["eco_service_wired"] = True
        return h

    def handle(self, envelope):
        if not isinstance(envelope, dict):
            return super().handle(envelope)
        organ, action = envelope.get("organ"), envelope.get("action")
        mine = ((organ == "security" and action in SEC_OPS_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING78_ACTIONS)
                or (organ == "eco_service" and action in ECO_ACTIONS))
        if not mine:
            return super().handle(envelope)
        if organ != "security":  # 先过收口二前置策略闸
            denied = self._gate(envelope)
            if denied is not None:
                return denied
        return self._handle_close3(envelope, organ, action)

    def _handle_close3(self, envelope, organ, action):
        rid, t0 = uuid.uuid4().hex[:12], self.clock()
        try:
            who = self._auth(envelope.get("token"))
            payload = dict(envelope.get("payload") or {})
            for k in IDENTITY_KEYS + ("person", "human", "assignee",
                                      "approver_id"):
                payload.pop(k, None)
            _scan_secrets(payload)
            idem = envelope.get("idempotency_key")
            if idem and idem in self._idem_close3:
                self.bus._audit("idem_hit", organ, who["actor"],
                                {"action": action})
                out = {"request_id": rid, "ok": True,
                       "result": self._idem_close3[idem]}
            else:
                self._breaker_gate(organ)
                try:
                    result = _ser(self._dispatch3(organ, action,
                                                  payload, who))
                except WireError:
                    raise
                except Exception as e:
                    self._breaker_record(organ, False)
                    self.bus._audit("organ_error", organ, who["actor"],
                                    {"action": action,
                                     "error": type(e).__name__})
                    raise WireError(
                        f"organ error {organ}.{action}: {e}") from e
                self._breaker_record(organ, True)
                self.bus._audit("call", organ, who["actor"],
                                {"action": action, "role": who["role"]})
                if idem:
                    self._idem_close3[idem] = result
                out = {"request_id": rid, "ok": True, "result": result}
        except WireError as e:
            out = {"request_id": rid, "ok": False, "error": str(e)}
        elapsed = int((self.clock() - t0) * 1000)
        out.update(elapsed_ms=elapsed,
                   over_budget=elapsed > self.budget_ms)
        self._flush_audit()
        return out

    def _dispatch3(self, organ, action, p, who):
        actor, role = who["actor"], who["role"]
        if ((organ, action) not in USER_OK
                and role not in ("admin", "platform")):
            raise WireError(f"{organ}.{action} 仅 admin/platform 真人面")
        if organ == "security":
            return self._sec_ops(action, p, actor)
        if organ == "pricing":
            return self._pricing78(action, p, actor)
        return self._eco(action, p, actor)

    def _sec_ops(self, a, p, actor):
        o = self.security_ops
        if a == "coverage":
            return o.coverage(p.get("expected"))
        if a == "sec_add_human":  # 本人登记, 身份只来自令牌
            return o.add_human(actor)
        if a == "sec_add_shift":
            return o.add_shift(actor, p["start"], p["end"])
        if a == "sec_on_duty":
            return {"on_duty": o.on_duty(p.get("now"))}
        if a == "sec_suggest":
            return o.suggest_assignee(p.get("now"))
        if a == "sec_watchdog":
            return o.watchdog(p.get("now"))
        if a == "sec_ack_notice":
            return o.ack_notice(p["key"], actor)
        if a == "sec_retry_notice":
            return o.retry_notice(p["key"])
        if a == "calibration":
            return o.calibration(p.get("min_sample", 30))
        if a == "transparency_report":
            return o.transparency_report(p.get("expected"))
        if a == "sec_ops_checkpoint":
            return {"checkpoint": o.checkpoint()}
        if a == "sec_ops_audit_drain":
            return o.audit_drain(cursor=p.get("cursor", 0))
        if a == "closeout3_inventory":
            h = self.health()
            return {"wired_organs": h.get("wired", []),
                    "missing_organs": h.get("missing", []),
                    "gen_close3_layers": h["gen_close3_layers"],
                    "eco_service_wired": True,
                    "security_enforce": self.security_enforce,
                    "policies": len(self.security.policies),
                    "known_gaps": list(GAPS3) + list(GAPS2),
                    "verdict": "待补",
                    "note": "收口三只清 batch48 三代层入总线缺口; "
                            "已知待补不因接线消失, 未部署"}
        raise WireError(f"unknown security action {a}")

    def _pricing78(self, a, p, actor):
        o, g = self.survival_ops, self.survival_governance
        if a == "register_duty":
            return o.register_duty(actor)
        if a == "suggest_assignee":
            return o.suggest_assignee()
        if a == "sync_notices":
            return o.sync_notices()
        if a == "ack_notice":
            return o.ack_notice(p["nid"], actor)
        if a == "fail_notice":
            return o.fail_notice(p["nid"])
        if a == "plan_price_effect":
            return o.plan_price_effect(p["pid"], p["effective_month"],
                                       p["cohort_hash"], actor)
        if a == "execute_price_effect":
            return o.execute_price_effect(p["eid"], actor,
                                          p["evidence_hash"], p["today"])
        if a == "close_schedule":
            return o.close_schedule(p["today"])
        if a == "quarter_rollup":
            return o.quarter_rollup(p["months"])
        if a == "freshness_board":
            return o.freshness_board(p["today"])
        if a == "pricing7_checkpoint":
            return {"checkpoint": o.checkpoint()}
        if a == "pricing7_audit_drain":
            return o.audit_drain(cursor=p.get("cursor", 0))
        if a == "pricing7_verify":
            return {"verify": o.verify_audit()}
        if a == "add_shift":
            return g.add_shift(actor, p["start"], p["end"])
        if a == "on_duty":
            return {"on_duty": g.on_duty(p["at"])}
        if a == "suggest_on_duty":
            return g.suggest_on_duty(p["at"])
        if a == "coverage_gaps":
            return g.coverage_gaps(p["day"])
        if a == "sync_chase":
            return g.sync_chase(p["today"])
        if a == "claim_chase":
            return g.claim_chase(p["cid"], actor)
        if a == "close_chase":
            return g.close_chase(p["cid"], actor, p["evidence_hash"],
                                 p["today"])
        if a == "sign_close":
            return g.sign_close(p["month"], actor)
        if a == "review_effect":
            return g.review_effect(p["eid"], actor, p["evidence_hash"],
                                   p["outcome"])
        if a == "approve_rollback":
            return g.approve_rollback(p["rid"], actor)
        if a == "annual_rollup":
            return g.annual_rollup(p["year"])
        if a == "daily_pack":
            return g.daily_pack(p["today"], at=p.get("at"))
        if a == "pricing8_checkpoint":
            return {"checkpoint": g.checkpoint()}
        if a == "pricing8_audit_drain":
            return g.audit_drain(cursor=p.get("cursor", 0))
        if a == "pricing8_verify":
            return {"verify": g.verify_audit()}
        raise WireError(f"unknown pricing action {a}")

    def _eco(self, a, p, actor):
        b, o = self.eco_bridge, self.eco_service_ops
        if a == "submit_ticket":  # owner 只来自令牌
            return b.submit_ticket(
                event_id=p["event_id"], owner=actor, email=p["email"],
                eco_kind=p["eco_kind"], text=p["text"],
                node_id=p.get("node_id"), app_id=p.get("app_id"),
                lang=p.get("lang", "zh"), ts=p.get("ts"),
                ref_id=p.get("ref_id"))
        if a == "open_statement_dispute":
            return b.open_statement_dispute(
                dispute_id=p["dispute_id"], owner=actor,
                email=p["email"], node_id=p["node_id"],
                reason_text=p["reason_text"], ts=p.get("ts"))
        if a == "open_discipline_appeal":
            return b.open_discipline_appeal(
                appeal_id=p["appeal_id"], owner=actor, email=p["email"],
                node_id=p["node_id"], reason_text=p["reason_text"],
                ts=p.get("ts"))
        if a == "sync_eco_events":
            return b.sync_eco_events(
                email_by_owner=p.get("email_by_owner"), ts=p.get("ts"))
        if a == "suggest_assignee":
            return b.suggest_assignee(p["link_id"], p["now"])
        if a == "claim":
            return b.claim(p["link_id"], actor)
        if a == "close_ticket":
            return b.close_ticket(p["link_id"], actor,
                                  evidence_hash=p["evidence_hash"],
                                  resolution=p.get("resolution", ""))
        if a == "status_for_owner":  # 主人只来自令牌, 防枚举承器官
            return b.status_for_owner(actor, p["link_id"])
        if a == "daily_report":
            return b.daily_report(now=p.get("now"))
        if a == "capacity_budget":
            return b.capacity_budget(
                tickets_per_day=p.get("tickets_per_day"))
        if a == "eco_checkpoint":
            return {"checkpoint": b.checkpoint()}
        if a == "eco_audit_drain":
            return b.drain_audit(cursor=p.get("cursor", 0))
        if a == "run_sync":
            return o.run_sync(p["scan_id"], actor=actor,
                              email_by_owner=p.get("email_by_owner"),
                              ts=p.get("ts"))
        if a == "sync_schedule_plan":
            return o.sync_schedule_plan(
                scans_per_day=p.get("scans_per_day"))
        if a == "ack_notice":
            return o.ack_notice(p["notice_id"], actor)
        if a == "fail_notice":
            return o.fail_notice(p["notice_id"], actor)
        if a == "watchdog":
            return o.watchdog(now=p.get("now"))
        if a == "assign":  # 被派者须在班承器官, assignee 为业务参数
            return o.assign(p["link_id"], p["assignee_id"], p["now"],
                            actor=actor)
        if a == "record_calibration":
            return o.record_calibration(p["link_id"],
                                        verdict=p["verdict"],
                                        actor=actor)
        if a == "calibration_report":
            return o.calibration_report()
        if a == "propose_sla":
            return o.propose_sla(p["proposal_id"], p["priority"],
                                 p["seconds"], proposer=actor,
                                 reason_hash=p["reason_hash"])
        if a == "approve_sla":  # 批准人只来自令牌, 自批器官拒
            return o.approve_sla(p["proposal_id"], actor)
        if a == "handover_pack":
            return o.handover_pack(now=p.get("now"))
        if a == "ops_report":
            return o.ops_report(now=p.get("now"))
        if a == "eco_ops_checkpoint":
            return {"checkpoint": o.checkpoint()}
        if a == "eco_ops_audit_drain":
            return o.drain_audit(cursor=p.get("cursor", 0))
        raise WireError(f"unknown eco_service action {a}")
