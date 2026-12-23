"""母体接线七: batch40 五代四件入总线, 挂回既有四域器官不另起器官名。
采集 collect5 运营面(SLO 看板/事件队列/跑批记账/覆盖/恢复计划/预算守卫)、
生态 ecosystem5 入口编排(入驻双审/故障转移/退役迁移/告警/运营日报)、
收费 pricing5(实测指标登记/月度生存结账包/预警闸)、
客服 service5 治理面(值班分派/交接包/投递账/语言坐标/词表治理/质量串联)。
不重写器官。共享状态不分裂账本: Collect5(core=接线六 collect4)、
EcosystemGate(ops=接线六同一运营面, 其 fed/sock 同一联邦插座)、
ServiceGov(face=接线六同一用户面, 闸/队列/运营一本账)、
SurvivalClose(inputs=接线六同一 S/C/费率登记面, 四代登记喂五代结账);
指标登记面为新账, 登记人 by 只来自令牌且仅 admin/platform。
角色闸: 采集扫描/认领/结案/跑批仅 platform/admin 人工面, 看板/覆盖只读;
生态申请 owner 只来自令牌, 双审/退役关闭/告警认领仅 admin/platform 真人面
(双审不同人/自审拒承器官), 日报/待审队列管理面; 客服值班/词表/投递
仅 admin/platform, 语言坐标与草稿 user_id 只来自令牌, 恢复不走总线。
信封不带 callable: call_chain 以 results_by_node 适配 executor,
run_and_record 以 rows_by_source 适配 fetcher。actor/role 只来自令牌,
秘钥扫描/幂等/熔断/审计哈希链承前。本地样机未部署。"""
import sys, time, uuid
from dataclasses import asdict, is_dataclass
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch39/mother-wire6", "batch31/mother-wire2",
          "batch40/collect5", "batch40/ecosystem5",
          "batch40/pricing5", "batch40/service5"):
    sys.path.insert(0, str(ROOT / p))
from mother_wire6 import MotherWire6                     # noqa: E402
from mother_wire2 import WireError, _scan_secrets        # noqa: E402
from collect5 import Collect5                            # noqa: E402
from ecosystem5 import EcosystemGate                     # noqa: E402
from pricing5 import MetricLedger, SurvivalClose         # noqa: E402
from service_gov5 import ServiceGov                      # noqa: E402

GEN5_ACTIONS = {
    "collect": ("slo_board", "scan_incidents", "claim_incident",
                "resolve_incident", "collect_watchdog", "run_and_record",
                "coverage", "recovery_plan", "budget_guard",
                "collect5_checkpoint", "collect5_audit_drain"),
    "ecosystem": ("submit_application", "review_application",
                  "pending_applications", "call_chain", "retirement_plan",
                  "close_retirement", "evaluate_alerts", "ack_alert",
                  "daily_report", "eco5_d1_budget", "eco5_checkpoint",
                  "eco5_audit_drain"),
    "pricing": ("metric_register", "metric_status", "metric_verify",
                "close_month", "close_alerts", "pricing5_audit_drain",
                "pricing5_verify"),
    "service_risk": ("register_operator", "set_duty", "suggest_assignee",
                     "handover_pack", "sync_deliveries", "ack_delivery",
                     "register_lang", "draft_for_user", "lang_coverage",
                     "propose_forbidden", "approve_forbidden",
                     "quality_report", "gov_drain", "gov_checkpoint",
                     "gov_metrics"),
}
GEN5_LAYERS = ("collect5", "ecosystem5", "pricing5", "service5")


def _ser(obj):
    if is_dataclass(obj):
        return asdict(obj)
    if isinstance(obj, dict):
        return {k: _ser(v) for k, v in obj.items()}
    if isinstance(obj, (list, tuple)):
        return [_ser(v) for v in obj]
    return obj


def _dt(p, key="now"):
    v = p.get(key)
    if v is None:
        raise WireError(f"{key} required (ISO datetime)")
    return datetime.fromisoformat(v)


class MotherWire7(MotherWire6):
    def __init__(self, **kw):
        super().__init__(**kw)
        # 共享状态: 五代层不另开账本
        self.collect5 = Collect5(core=self.collect4)
        self.eco_gate = EcosystemGate(ops=self.eco_ops)
        self.gov = ServiceGov(face=self.face)
        self.metrics_ledger = MetricLedger()
        self.close = SurvivalClose(inputs=self.inputs,
                                   metrics=self.metrics_ledger)
        self._idem7 = {}

    def health(self):
        h = super().health()
        h["gen5_layers"] = list(GEN5_LAYERS)
        return h

    def handle(self, envelope):
        if (not isinstance(envelope, dict)
                or envelope.get("action")
                not in GEN5_ACTIONS.get(envelope.get("organ"), ())):
            return super().handle(envelope)
        rid, t0 = uuid.uuid4().hex[:12], self.clock()
        organ, action = envelope["organ"], envelope["action"]
        try:
            who = self._auth(envelope.get("token"))
            payload = dict(envelope.get("payload") or {})
            for k in ("actor", "role", "user_id", "by", "owner",
                      "reviewer", "proposer", "approver"):
                payload.pop(k, None)
            _scan_secrets(payload)
            idem = envelope.get("idempotency_key")
            if idem and idem in self._idem7:
                self.bus._audit("idem_hit", organ, who["actor"],
                                {"action": action})
                out = {"request_id": rid, "ok": True,
                       "result": self._idem7[idem]}
            else:
                self._breaker_gate(organ)
                try:
                    result = _ser(self._dispatch7(organ, action,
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
                    self._idem7[idem] = result
                out = {"request_id": rid, "ok": True, "result": result}
        except WireError as e:
            out = {"request_id": rid, "ok": False, "error": str(e)}
        elapsed = int((self.clock() - t0) * 1000)
        out.update(elapsed_ms=elapsed, over_budget=elapsed > self.budget_ms)
        self._flush_audit()
        return out

    def _dispatch7(self, organ, action, p, who):
        actor, role = who["actor"], who["role"]
        if organ == "collect":
            c5 = self.collect5
            for name in self.collect.sources:  # 补健康账承接线五/六
                self.collect3.stats.setdefault(
                    name, {"ok": 0, "failed": 0,
                           "quarantined": 0, "revised": 0})
            if action == "slo_board":  # never 待补不冒充故障承器官
                return c5.slo_board(_dt(p))
            if action == "coverage":  # 十七类空位待补不编类名承器官
                return c5.coverage(_dt(p))
            if action == "recovery_plan":  # 只出计划防风暴承器官
                return c5.recovery_plan(
                    _dt(p), _dt(p, "start"),
                    max_total=p.get("max_total", 14))
            if action == "budget_guard":
                return c5.budget_guard(p["est_points"])
            self._require(who, ("platform", "admin"))  # 运营人工面
            if action == "scan_incidents":
                return c5.scan_incidents(_dt(p))
            if action == "claim_incident":  # 认领人只来自令牌
                return c5.claim_incident(p["case_id"], actor)
            if action == "resolve_incident":  # 人工终裁+证据承器官
                return c5.resolve_incident(p["case_id"], actor,
                                           p.get("evidence", ""))
            if action == "collect_watchdog":
                return c5.watchdog(_dt(p))
            if action == "run_and_record":  # 信封不带 callable: 原始行
                raw = {name: (lambda rows=rows: rows)
                       for name, rows in p["rows_by_source"].items()}
                return c5.run_and_record(
                    raw, _dt(p), trigger=p.get("trigger", "primary"))
            if action == "collect5_checkpoint":  # 恢复不走总线
                return {"checkpoint": c5.checkpoint()}
            if action == "collect5_audit_drain":
                return c5.audit_drain(p.get("cursor"))
        if organ == "ecosystem":
            gate = self.eco_gate
            if action == "submit_application":  # owner 只来自令牌
                return {"app_id": gate.submit_application(
                    p["app_id"], p["node_id"], actor, p["node_type"],
                    p["name"], p["protocols"], p["endpoint_label"],
                    p["key_ref"], scopes=tuple(p.get("scopes", ("read",))),
                    capabilities=tuple(p.get("capabilities", ())),
                    categories=tuple(p.get("categories", ())),
                    languages=tuple(p.get("languages", ())),
                    version=p.get("version", "1.0.0"),
                    schema_versions=tuple(p.get("schema_versions", ("1",))))}
            if action == "call_chain":
                # 信封不带 callable: results_by_node 适配 executor,
                # {"error": ...} 记失败转移下一候选承器官
                results = p.get("results_by_node", {})

                def executor(nid):
                    r = results.get(nid)
                    if isinstance(r, dict) and r.get("error"):
                        raise RuntimeError(str(r["error"]))
                    return r
                return gate.call_chain(
                    p["capability"], executor,
                    scope=p.get("scope", "read"),
                    units=p.get("units", 1),
                    language=p.get("language"), category=p.get("category"),
                    max_attempts=p.get("max_attempts", 3),
                    budget_units=p.get("budget_units"),
                    idempotency_key=p.get("chain_key"), actor=actor)
            if action == "retirement_plan":  # 主人或管理面, 无替代待补
                self._require_owner(p["node_id"], actor, role)
                return gate.retirement_plan(p["node_id"])
            if action == "eco5_d1_budget":  # 缺输入待补不编造承器官
                return gate.d1_budget(p.get("nodes"),
                                      p.get("calls_per_node_day"),
                                      p.get("reviews_per_day"))
            self._require(who, ("admin", "platform"))  # 入口/运营人工面
            if action == "review_application":
                # 双审真人面: reviewer 只来自令牌, 不同人/自审拒承器官
                return gate.review_application(
                    p["app_id"], actor, True, p["lane"], p["approve"],
                    reason_hash=p.get("reason_hash", ""))
            if action == "pending_applications":
                return {"pending": gate.pending_applications()}
            if action == "close_retirement":  # 双证明+真人承器官
                return gate.close_retirement(
                    p["node_id"], actor, True, p.get("return_proof_hash", ""),
                    p.get("deletion_proof_hash", ""))
            if action == "evaluate_alerts":
                return {"alerts": gate.evaluate_alerts()}
            if action == "ack_alert":
                return gate.ack_alert(p["key"], actor, True)
            if action == "daily_report":  # 金额待定案承器官, 管理面
                return gate.daily_report(day=p.get("day"))
            if action == "eco5_checkpoint":  # 恢复不走总线
                return {"checkpoint": gate.checkpoint()}
            if action == "eco5_audit_drain":
                rows, cursor = gate.drain_audit(p.get("cursor", 0))
                return {"rows": rows, "cursor": cursor}
        if organ == "pricing":  # 只算数不裁定, 无实数待补承器官
            today = p.get("today", "2026-12-20")
            if action == "metric_register":  # 实测登记人工面, by=令牌
                self._require(who, ("admin", "platform"))
                return self.metrics_ledger.register(
                    p["name"], p["value"], p["sample"], p["source"],
                    p["on"], actor)
            if action == "metric_status":
                return {"metrics": self.metrics_ledger.status(today)}
            if action == "metric_verify":
                return {"verify": self.metrics_ledger.verify()}
            if action == "close_month":  # 四代 inputs 同账喂结账包
                return self.close.close_month(
                    p["subs"], today, cash=p.get("cash"),
                    monthly_new=p.get("monthly_new"))
            if action == "close_alerts":  # 只报偏差不自动改价承器官
                return {"alerts": self.close.alerts(p["pack"])}
            if action == "pricing5_verify":
                return {"verify": self.close.verify_audit()}
            self._require(who, ("admin", "platform"))
            if action == "pricing5_audit_drain":
                return self.close.audit_drain(p.get("cursor", 0))
        if organ == "service_risk":
            gov = self.gov
            if action == "register_lang":  # 语言坐标只登记本人不推断
                return gov.register_lang(actor, p["lang"])
            if action == "draft_for_user":  # user_id 只来自令牌
                return gov.draft_for_user(p["receipt"], actor,
                                          extra_text=p.get("extra_text", ""))
            if action == "quality_report":  # 样本不足待补承器官
                return gov.quality_report()
            if action == "set_duty":  # 本人或管理面改值班
                if p["operator"] != actor:
                    self._require(who, ("admin", "platform"))
                return gov.set_duty(p["operator"], p["on_duty"])
            self._require(who, ("admin", "platform"))  # 治理人工面
            if action == "register_operator":  # 值班只登记 human 承器官
                return gov.register_operator(
                    p["operator"], langs=tuple(p.get("langs", ("zh",))),
                    on_duty=p.get("on_duty", True))
            if action == "suggest_assignee":  # 只建议不自动认领承器官
                return gov.suggest_assignee(p["case_id"])
            if action == "handover_pack":  # 正文信号不入包承器官
                return gov.handover_pack(p.get("now", time.time()))
            if action == "sync_deliveries":
                return gov.sync_deliveries(p.get("channel", "ledger"))
            if action == "ack_delivery":  # 回执人只来自令牌
                return gov.ack_delivery(p["case_id"], p["kind"], actor,
                                        ok=p.get("ok", True))
            if action == "lang_coverage":
                return gov.lang_coverage()
            if action == "propose_forbidden":  # 提案人只来自令牌
                return gov.propose_forbidden(
                    p["phrase"], actor,
                    example_text=p.get("example_text", ""))
            if action == "approve_forbidden":  # 自批拒承器官
                return gov.approve_forbidden(p["proposal"], actor)
            if action == "gov_drain":
                return {"rows": gov.drain_audit()}
            if action == "gov_checkpoint":  # 恢复不走总线
                return {"checkpoint": gov.checkpoint()}
            if action == "gov_metrics":
                return gov.metrics(p.get("now", time.time()))
        raise WireError(f"unknown action {organ}.{action}")
