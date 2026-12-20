"""母体接线五: batch36 三代四件入总线, 挂回既有四域器官不另起器官名。
采集 collect3(到期/补采/全链跑批/健康分/隔离复核/目录卡/D1 预算估算)、
生态 ecosystem3 联邦面(目录发现/版本生命周期/委托衰减/心跳/协商/配额计量)、
收费 pricing3(续费流失/MRR/LTV/催缴节律/老用户保护/生存预测)、
客服 service3 运营面(真串联/通知发件箱/SLA 看门狗/校准回路/审计排水/检查点)。
不重写器官。关键接线口径: 三代件与接线四共享同一状态不分裂账本——
Collect3(engine=collect, lake2=collect2)、ServiceOps(gate, queue)、
联邦层 sock 指向接线四同一 EcosystemSocket(平台开关/节点/授权一本账)。
角色闸: 采集写面与隔离复核仅 platform/admin 人工面(AI 不终裁承器官);
客服看门狗/校准/发件箱/排水/检查点仅 admin/platform, 检查点恢复不走总线
(整状态替换属人工运维面); 生态委托须节点主人亲发、撤销须主人或管理面;
收费只算数不裁定, S/C 未实数诚实待补承器官。actor/role 只来自令牌,
秘钥嵌套扫描/幂等/熔断/审计哈希链承接线二三四。本地样机未部署。"""
import sys, time, uuid
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch35/mother-wire4", "batch31/mother-wire2",
          "batch36/collect3", "batch34/collect2", "batch36/ecosystem3",
          "batch36/pricing3", "batch36/service3", "batch32/service1"):
    sys.path.insert(0, str(ROOT / p))
from mother_wire4 import MotherWire4, NEW_ORGANS, _now   # noqa: E402
from mother_wire2 import WireError, _scan_secrets        # noqa: E402
from collect3 import Collect3                            # noqa: E402
from collect2 import Point                               # noqa: E402
from ecosystem3 import EcosystemFederation               # noqa: E402
import pricing3                                          # noqa: E402
from service_ops3 import ServiceOps                      # noqa: E402
from service_risk import TicketEvent                     # noqa: E402

GEN3_ACTIONS = {
    "collect": ("due", "backfill", "run_slot", "source_health",
                "review_quarantine", "catalogue", "d1_budget",
                "collect_audit_ok"),
    "ecosystem": ("fed_register", "discover", "upgrade", "deprecate",
                  "heartbeat", "freshness", "negotiate", "delegate",
                  "revoke_delegation", "delegation_ok", "fed_call",
                  "usage", "fed_audit_ok"),
    "pricing": ("mrr", "churn", "ltv", "retention", "dunning",
                "grandfather", "months_to_line", "sensitivity", "forecast"),
    "service_risk": ("ops_handle", "watchdog", "outbox", "calibration",
                     "ops_decide", "drain_audit", "checkpoint",
                     "ops_metrics"),
}
GEN3_LAYERS = ("collect3", "ecosystem3", "pricing3", "service3")


class MotherWire5(MotherWire4):
    def __init__(self, **kw):
        super().__init__(**kw)
        # 共享状态: 三代层不另开账本
        self.collect3 = Collect3(engine=self.collect, lake2=self.collect2)
        self.fed = EcosystemFederation()
        self.fed.sock = self.eco          # 同一插座: 开关/节点/授权一本账
        self.ops = ServiceOps(gate=self.gate, queue=self.queue)
        self._idem5 = {}

    def health(self):
        h = super().health()
        h["gen3_layers"] = list(GEN3_LAYERS)
        return h

    # --- 信封门: 三代动作走本层, 其余承接线四/三/二 ---
    def handle(self, envelope):
        if (not isinstance(envelope, dict)
                or envelope.get("action")
                not in GEN3_ACTIONS.get(envelope.get("organ"), ())):
            return super().handle(envelope)
        rid, t0 = uuid.uuid4().hex[:12], self.clock()
        organ, action = envelope["organ"], envelope["action"]
        try:
            who = self._auth(envelope.get("token"))
            payload = dict(envelope.get("payload") or {})
            payload.pop("actor", None); payload.pop("role", None)
            _scan_secrets(payload)
            idem = envelope.get("idempotency_key")
            if idem and idem in self._idem5:
                self.bus._audit("idem_hit", organ, who["actor"],
                                {"action": action})
                out = {"request_id": rid, "ok": True,
                       "result": self._idem5[idem]}
            else:
                self._breaker_gate(organ)
                try:
                    result = self._dispatch5(organ, action, payload, who)
                except WireError:
                    raise
                except Exception as e:  # 器官炸隔离, 计熔断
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
                    self._idem5[idem] = result
                out = {"request_id": rid, "ok": True, "result": result}
        except WireError as e:
            out = {"request_id": rid, "ok": False, "error": str(e)}
        elapsed = int((self.clock() - t0) * 1000)
        out.update(elapsed_ms=elapsed, over_budget=elapsed > self.budget_ms)
        self._flush_audit()
        return out

    def _dispatch5(self, organ, action, p, who):
        actor, role = who["actor"], who["role"]
        if organ == "collect":
            c3 = self.collect3
            for name in self.collect.sources:   # 接线四登记的源补健康账
                c3.stats.setdefault(
                    name, {"ok": 0, "failed": 0,
                           "quarantined": 0, "revised": 0})
            if action == "due":
                return {"due": c3.due_sources(_now(p))}
            if action == "catalogue":
                return {"cards": c3.catalogue_cards(_now(p))}
            if action == "source_health":
                return c3.health(p["source"])
            if action == "d1_budget":
                return c3.d1_budget_estimate(
                    p["points_per_day"], p.get("reads_per_point", 2),
                    p.get("index_writes_per_point", 1))
            if action == "collect_audit_ok":
                return {"audit_ok": c3.verify_audit()}
            self._require(who, ("platform", "admin"))  # 写面/复核非公共面
            if action == "backfill":
                return c3.backfill_plan(
                    p["source"], datetime.fromisoformat(p["start"]),
                    datetime.fromisoformat(p["end"]), _now(p),
                    max_slots=p.get("max_slots", 14))
            if action == "run_slot":
                # 信封不带 callable: 点数据适配成 fetcher, 真源 fetcher 待补
                fetchers = {
                    name: (lambda pts=pts: [Point(**x) for x in pts])
                    for name, pts in p["points_by_source"].items()}
                return c3.run_slot(fetchers, _now(p),
                                   trigger=p.get("trigger", "primary"))
            if action == "review_quarantine":  # 人工终裁, actor 来自令牌
                return c3.review_quarantine(p["index"], p["approve"],
                                            reviewer=actor)
        if organ == "ecosystem":
            fed = self.fed
            if action == "discover":   # 平台关时器官诚实回空目录
                return {"nodes": fed.discover(
                    capability=p.get("capability"),
                    category=p.get("category"),
                    language=p.get("language"),
                    node_type=p.get("node_type"))}
            if action == "freshness":
                return {"freshness": fed.freshness(p["node_id"])}
            if action == "negotiate":
                return fed.negotiate(p["node_id"], p["protocols"],
                                     p["schema_versions"])
            if action == "delegation_ok":
                ok, why = fed.delegation_ok(p["deleg_id"], p["scope"])
                return {"ok": ok, "why": why}
            if action == "usage":
                return {"usage_today": fed.usage_units(p["node_id"]),
                        "amount": None}   # 金额待团队定案不编造
            if action == "fed_audit_ok":
                return {"audit_ok": fed.verify_audit()}
            if action == "heartbeat":
                self._require_owner(p["node_id"], actor, role)
                return {"freshness": fed.heartbeat(p["node_id"])}
            if role != "admin" and not self.new_switches["ecosystem"]:
                raise WireError("switch off: ecosystem")
            if action == "fed_register":   # owner 只来自令牌
                return {"node_id": fed.register(
                    p["node_id"], actor, p["node_type"], p["name"],
                    p["protocols"], p["endpoint_label"], p["key_ref"],
                    scopes=tuple(p.get("scopes", ("read",))),
                    capabilities=tuple(p.get("capabilities", ())),
                    categories=tuple(p.get("categories", ())),
                    languages=tuple(p.get("languages", ())),
                    version=p.get("version", "1.0.0"),
                    schema_versions=tuple(p.get("schema_versions", ("1",))))}
            if action == "upgrade":
                return fed.upgrade(p["node_id"], actor, p["new_version"],
                                   p["new_scopes"])
            if action == "deprecate":
                return {"sunset_until": fed.deprecate(
                    p["node_id"], actor, p["sunset_s"])}
            if action == "delegate":   # 委托须源节点主人亲发
                self._require_owner(p["from_node"], actor, role,
                                    admin_ok=False)
                return {"deleg_id": fed.delegate(
                    p["deleg_id"], p["from_node"], p["to_node"],
                    p["scopes"], p["ttl_s"], depth=p.get("depth", 1),
                    parent=p.get("parent"))}
            if action == "revoke_delegation":
                d = fed.delegations.get(p["deleg_id"])
                if d is None:
                    raise WireError("unknown delegation")
                self._require_owner(d["from"], actor, role)
                return {"revoked": fed.revoke_delegation(p["deleg_id"],
                                                         actor)}
            if action == "fed_call":
                return fed.call(p["node_id"], p.get("scope", "read"),
                                units=p.get("units", 1),
                                irreversible=p.get("irreversible", False),
                                actor=actor)
        if organ == "pricing":   # 只算数不裁定, 无实数待补承器官
            if action == "mrr":
                return pricing3.mrr(p["subs"], p.get("fee_rate", 0.0))
            if action == "churn":
                return {"churn": pricing3.churn_rate(p["start"],
                                                     p["churned"])}
            if action == "ltv":
                return {"ltv": pricing3.ltv(p["price"], p.get("churn"),
                                            p.get("fee_rate", 0.0))}
            if action == "retention":
                return {"curve": pricing3.retention_curve(
                    p["start"], p.get("churn"), p["months"])}
            if action == "dunning":
                return pricing3.dunning_schedule(p.get("fail_day", 0))
            if action == "grandfather":
                return {"price": pricing3.grandfather(
                    p["old_price"], p["new_price"],
                    p["subscribed_before_change"])}
            if action == "months_to_line":
                return {"months": pricing3.months_to_line(
                    p["start_paying"], p["monthly_new"], p.get("churn"),
                    price=p.get("price", 29.0),
                    fee_rate=p.get("fee_rate", 0.0),
                    line=p.get("line", 300.0))}
            if action == "sensitivity":
                return {"table": pricing3.sensitivity(
                    p.get("start_paying", 0), p.get("price", 29.0),
                    p.get("fee_rate", 0.0), p.get("line", 300.0))}
            if action == "forecast":
                return pricing3.survival_forecast(
                    p["subs"], p.get("fee_rate", 0.0), S=p.get("S"))
        if organ == "service_risk":
            ops = self.ops
            if action == "ops_handle":   # 闸->队列->冷却->通知真串联
                ev = TicketEvent(
                    event_id=p["event_id"], user_id=p.get("user_id", actor),
                    email=p["email"], text=p.get("text", ""),
                    ts=p.get("ts", time.time()),
                    kind=p.get("kind", "general"),
                    account_ids_for_email=tuple(p.get("account_ids", ())),
                    prior_refund_count=p.get("prior_refund_count", 0),
                    prior_final_appeals=p.get("prior_final_appeals", 0))
                r = ops.handle(ev)
                v = r["verdict"]
                return {"level": v.level, "score": v.score,
                        "signals": v.signals,
                        "auto_reply_allowed": r["auto_reply_allowed"],
                        "ai_final_money": r["ai_final_money"],
                        "ai_final_penalty": r["ai_final_penalty"],
                        "notified": r["notified"], **r["intake"]}
            self._require(who, ("admin", "platform"))  # 运营面人工
            if action == "watchdog":
                return {"fresh": ops.watchdog(p.get("now", time.time()))}
            if action == "outbox":
                return {"outbox": list(ops.outbox)}   # 正文永不入箱承器官
            if action == "calibration":   # 只建议永不自动改政策承器官
                return ops.calibration()
            if action == "ops_decide":    # 裁定回填校准, 人工终裁
                c = ops.decide(
                    p["case_id"], p["decision"], actor,
                    reason_hash=p.get("reason_hash", ""),
                    evidence_hash=p.get("evidence_hash", ""),
                    second_approver=p.get("second_approver", ""))
                return {"case_id": c.case_id, "status": c.status,
                        "decision": c.decision}
            if action == "drain_audit":
                return {"rows": ops.drain_audit()}
            if action == "checkpoint":    # 恢复不走总线, 人工运维面
                return {"checkpoint": ops.checkpoint()}
            if action == "ops_metrics":
                return ops.metrics(p.get("now", time.time()))
        raise WireError(f"unknown action {organ}.{action}")

    def _require_owner(self, node_id, actor, role, admin_ok=True):
        n = self.eco.nodes.get(node_id)
        if n is None:
            raise WireError("unknown node")
        if n["owner"] != actor and not (admin_ok and role in
                                        ("admin", "platform")):
            raise WireError("not the node owner")
