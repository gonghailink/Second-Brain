"""母体接线六: batch38 四代四件入总线, 挂回既有四域器官不另起器官名。
采集 collect4(逐源对账/fetcher 适配/修值复核/健康校准/自点火计划/按源预算)、
生态 ecosystem4 运营面(质量账/选路/违规梯队/申诉/对账单/争议/健康总览)、
收费 pricing4(S/C/费率登记面/团队判定/算力报价/试用漏斗/折扣/准备金/跑道)、
客服 service4 用户面(公开回执/本人状态/回复护栏/申诉入口/CSAT)。
不重写器官。共享状态不分裂账本: Collect4(core=接线五 collect3)、
EcosystemOps(fed=接线五同一联邦, 其 sock 即接线四同一插座)、
ServiceFace(ops=接线五同一运营面, 闸/队列一本账); 收费登记面为新账,
登记人 by 只来自令牌且仅 admin/platform 可登记(实账登记非公共面)。
角色闸: 采集写面/修值复核/点火计划仅 platform/admin, reviewer 只来自令牌;
生态违规登记/申诉裁定仅 admin/platform 人工面(处罚永不 AI 终裁承器官),
申诉/争议须节点主人亲提, 对账单主人或管理面; 客服用户面 user_id 只来自
令牌(自报剥离), 排水/检查点/指标仅 admin/platform, 恢复不走总线。
actor/role 只来自令牌, 秘钥扫描/幂等/熔断/审计哈希链承前。本地样机未部署。"""
import sys, time, uuid
from dataclasses import asdict, is_dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch37/mother-wire5", "batch31/mother-wire2",
          "batch38/collect4", "batch38/ecosystem4",
          "batch38/pricing4", "batch38/service4", "batch32/service1"):
    sys.path.insert(0, str(ROOT / p))
from mother_wire5 import MotherWire5, _now                # noqa: E402
from mother_wire2 import WireError, _scan_secrets        # noqa: E402
from collect4 import Collect4                            # noqa: E402
from ecosystem4 import EcosystemOps                      # noqa: E402
import pricing4                                          # noqa: E402
from service_face4 import ServiceFace                    # noqa: E402
from service_risk import TicketEvent                     # noqa: E402

GEN4_ACTIONS = {
    "collect": ("registry_reconcile", "adapt_rows", "run_adapted",
                "review_fixed", "health_calibration", "ignition_plan",
                "d1_budget_by_source", "collect4_checkpoint",
                "collect4_audit_drain"),
    "ecosystem": ("ops_call", "quality", "route", "record_outcome",
                  "report_violation", "eco_appeal", "decide_appeal",
                  "statement", "dispute", "eco_health",
                  "eco_checkpoint", "eco_audit_drain"),
    "pricing": ("input_register", "input_status", "input_verify",
                "team_verdict", "compute_quote", "trials_needed",
                "discount_guard", "refund_reserve", "cash_runway"),
    "service_risk": ("face_submit", "face_status", "draft_reply",
                     "face_appeal", "csat", "csat_metrics",
                     "face_drain", "face_checkpoint", "face_metrics"),
}
GEN4_LAYERS = ("collect4", "ecosystem4", "pricing4", "service4")


def _ser(obj):
    if is_dataclass(obj):
        return asdict(obj)
    if isinstance(obj, dict):
        return {k: _ser(v) for k, v in obj.items()}
    if isinstance(obj, (list, tuple)):
        return [_ser(v) for v in obj]
    return obj


class MotherWire6(MotherWire5):
    def __init__(self, **kw):
        super().__init__(**kw)
        # 共享状态: 四代层不另开账本
        self.collect4 = Collect4(core=self.collect3)
        self.eco_ops = EcosystemOps(fed=self.fed)
        self.face = ServiceFace(ops=self.ops)
        self.inputs = pricing4.InputLedger()
        self._idem6 = {}

    def health(self):
        h = super().health()
        h["gen4_layers"] = list(GEN4_LAYERS)
        return h

    def handle(self, envelope):
        if (not isinstance(envelope, dict)
                or envelope.get("action")
                not in GEN4_ACTIONS.get(envelope.get("organ"), ())):
            return super().handle(envelope)
        rid, t0 = uuid.uuid4().hex[:12], self.clock()
        organ, action = envelope["organ"], envelope["action"]
        try:
            who = self._auth(envelope.get("token"))
            payload = dict(envelope.get("payload") or {})
            payload.pop("actor", None); payload.pop("role", None)
            payload.pop("user_id", None); payload.pop("by", None)
            _scan_secrets(payload)
            idem = envelope.get("idempotency_key")
            if idem and idem in self._idem6:
                self.bus._audit("idem_hit", organ, who["actor"],
                                {"action": action})
                out = {"request_id": rid, "ok": True,
                       "result": self._idem6[idem]}
            else:
                self._breaker_gate(organ)
                try:
                    result = _ser(self._dispatch6(organ, action,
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
                    self._idem6[idem] = result
                out = {"request_id": rid, "ok": True, "result": result}
        except WireError as e:
            out = {"request_id": rid, "ok": False, "error": str(e)}
        elapsed = int((self.clock() - t0) * 1000)
        out.update(elapsed_ms=elapsed, over_budget=elapsed > self.budget_ms)
        self._flush_audit()
        return out

    def _dispatch6(self, organ, action, p, who):
        actor, role = who["actor"], who["role"]
        if organ == "collect":
            c4 = self.collect4
            for name in self.collect.sources:  # 接线四登记源补健康账承接线五
                self.collect3.stats.setdefault(
                    name, {"ok": 0, "failed": 0,
                           "quarantined": 0, "revised": 0})
            if action == "registry_reconcile":  # 无清单待补承器官不编造
                return c4.registry_reconcile(p.get("expected"))
            if action == "health_calibration":  # 只建议不自动改承器官
                return c4.health_calibration(p.get("labeled", []))
            if action == "d1_budget_by_source":
                return c4.d1_budget_by_source(p["est_points"])
            self._require(who, ("platform", "admin"))  # 写面/复核/点火
            if action == "adapt_rows":
                return c4.adapt_rows(p["source"], p["rows"])
            if action == "run_adapted":  # 信封不带 callable: 原始行适配
                raw = {name: (lambda rows=rows: rows)
                       for name, rows in p["rows_by_source"].items()}
                return c4.run_adapted(raw, _now(p),
                                      trigger=p.get("trigger", "primary"))
            if action == "review_fixed":  # 人工修值复核, reviewer=令牌
                return c4.review_quarantine_fixed(
                    p["index"], p["fixed"], reviewer=actor,
                    is_human=role in ("admin", "platform"))
            if action == "ignition_plan":  # 只出计划不真挂 cron 承器官
                return c4.ignition_plan(_now(p),
                                        trigger=p.get("trigger", "primary"))
            if action == "collect4_checkpoint":  # 恢复不走总线
                return {"checkpoint": c4.checkpoint()}
            if action == "collect4_audit_drain":
                return c4.audit_drain(p.get("cursor", 0))
        if organ == "ecosystem":
            ops = self.eco_ops
            if action == "quality":  # 样本不足待补承器官
                return ops.quality_of(p["node_id"])
            if action == "route":  # 无候选待补不编造节点承器官
                return ops.route(capability=p.get("capability"),
                                 language=p.get("language"),
                                 category=p.get("category"),
                                 scope=p.get("scope", "read"))
            if action == "eco_health":
                return ops.health()
            if action == "ops_call":  # 处置闸+质量账承器官
                return ops.call(p["node_id"], p.get("scope", "read"),
                                units=p.get("units", 1), actor=actor)
            if action == "eco_appeal":  # 申诉须节点主人亲提
                self._require_owner(p["node_id"], actor, role,
                                    admin_ok=False)
                return {"appeal_id": ops.appeal(
                    p["appeal_id"], p["node_id"], actor,
                    p["new_evidence_hash"])}
            if action == "statement":  # 金额待定案承器官, 主人/管理面
                self._require_owner(p["node_id"], actor, role)
                return ops.statement(p["node_id"], day=p.get("day"))
            if action == "dispute":  # 争议仅账主可提承器官
                self._require_owner(p["node_id"], actor, role,
                                    admin_ok=False)
                return {"dispute_id": ops.dispute(
                    p["dispute_id"], p["statement_id"], actor,
                    p["reason_hash"])}
            self._require(who, ("admin", "platform"))  # 运营处置人工面
            if action == "record_outcome":  # 联调实测回填, 非自报分数
                return ops.record_outcome(p["node_id"], p["outcome"])
            if action == "report_violation":  # 须证据哈希逐级升承器官
                return ops.report_violation(p["node_id"], actor,
                                            p["evidence_hash"], p["kind"])
            if action == "decide_appeal":  # 处罚终裁人工, is_human 真人面
                return ops.decide_appeal(p["appeal_id"], actor, True,
                                         p["uphold"])
            if action == "eco_checkpoint":
                return {"checkpoint": ops.checkpoint()}
            if action == "eco_audit_drain":
                return {"rows": ops.drain_audit(p.get("cursor", 0))}
        if organ == "pricing":  # 只算数不裁定, 无实数待补承器官
            today = p.get("today", "2026-12-20")
            if action == "input_register":  # 实账登记人工面, by=令牌
                self._require(who, ("admin", "platform"))
                return self.inputs.register(p["name"], p["value"],
                                            p["source"], p["on"], actor)
            if action == "input_status":
                return {"inputs": self.inputs.status(today)}
            if action == "input_verify":
                return {"verify": self.inputs.verify()}
            if action == "team_verdict":
                return pricing4.team_verdict(self.inputs, p["subs"], today)
            if action == "compute_quote":  # 任一待补返回空禁先卖后算
                return {"quote": pricing4.compute_quote(self.inputs, today)}
            if action == "trials_needed":
                return {"trials": pricing4.trials_needed(
                    p["line"], p["price"], p.get("conv"),
                    p.get("fee_rate", 0.0))}
            if action == "discount_guard":
                return pricing4.discount_guard(p["price"], p["discount"],
                                               p.get("fee_rate", 0.0))
            if action == "refund_reserve":  # 只计提不裁定承器官
                return {"reserve": pricing4.refund_reserve(
                    p["mrr_net"], p.get("refund_rate"))}
            if action == "cash_runway":
                return {"months": pricing4.cash_runway(p["cash"],
                                                       p["monthly_net"])}
        if organ == "service_risk":
            face = self.face
            if action == "face_submit":  # user_id 只来自令牌, 回执公开面
                ev = TicketEvent(
                    event_id=p["event_id"], user_id=actor,
                    email=p["email"], text=p.get("text", ""),
                    ts=p.get("ts", time.time()),
                    kind=p.get("kind", "general"),
                    account_ids_for_email=tuple(p.get("account_ids", ())),
                    prior_refund_count=p.get("prior_refund_count", 0),
                    prior_final_appeals=p.get("prior_final_appeals", 0))
                return face.submit(ev, lang=p.get("lang", "zh"))
            if action == "face_status":  # 只查本人, 他人同答 not_found
                return face.status(actor, p["case_id"],
                                   p.get("now", time.time()))
            if action == "draft_reply":  # 护栏拦承诺/索凭证承器官
                return face.draft_reply(p["receipt"],
                                        lang=p.get("lang", "zh"),
                                        extra_text=p.get("extra_text", ""))
            if action == "face_appeal":
                return face.appeal_entry(actor, p["case_id"],
                                         p["evidence_text"],
                                         p.get("now", time.time()))
            if action == "csat":
                return face.csat(actor, p["case_id"], p["score"],
                                 comment=p.get("comment", ""))
            if action == "csat_metrics":  # 样本不足待补承器官
                return face.csat_metrics()
            self._require(who, ("admin", "platform"))  # 运营面人工
            if action == "face_drain":
                return {"rows": face.drain_audit()}
            if action == "face_checkpoint":  # 恢复不走总线
                return {"checkpoint": face.checkpoint()}
            if action == "face_metrics":
                return face.metrics(p.get("now", time.time()))
        raise WireError(f"unknown action {organ}.{action}")
