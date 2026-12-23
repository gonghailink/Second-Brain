"""母体接线八: batch42 六代四件入总线, 挂回既有四域器官不另起器官名。
采集 collect6 治理面(源入驻双审/退役/通知发件箱/值班分派/阈值治理/
公开目录面/覆盖补齐计划/交接包)、生态 ecosystem6 治理与公开面
(公开目录/影子评估/政策版本治理/值班交接/透明报告)、
收费 pricing6(月结归档趋势/预警处置队列/改价提案治理)、
客服 service6 运营收口面(排班节律/模板扩充治理/投递渠道健康/
质量评审会/容量预算/运营日报)。
不重写器官。共享状态不分裂账本: Collect6(ops=接线七 collect5)、
EcosystemCommons(gate=接线七同一入口编排面, 其 ops/fed 同一联邦账本)、
SurvivalGov(close=接线七同一月结器官, 四代 inputs/五代指标同账喂六代归档)、
ServiceOps6(gov=接线七同一治理面, 闸/队列/运营/用户面一本账)。
角色闸: 公开面(public_board/public_catalogue/transparency)任何已鉴权
令牌可读且脱敏承器官; 源申请 applicant、提案人、认领人、值班人、
草稿 user_id 只来自令牌, payload 自报身份剥离; 双审/退役/激活/
影子切流裁定/政策批准/改价批准/模板批准/阈值批准/评审会仅
admin/platform 真人面(不同人/自批拒承器官); 恢复不走总线。
信封不带 callable: collect6_run 以 rows_by_source 适配 fetcher。
actor/role 只来自令牌, 秘钥扫描/幂等/熔断/审计哈希链承前。
本地样机未部署, 未接生产总线。"""
import sys, time, uuid
from dataclasses import asdict, is_dataclass
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch41/mother-wire7", "batch31/mother-wire2",
          "batch42/collect6", "batch42/ecosystem6",
          "batch42/pricing6", "batch42/service6"):
    sys.path.insert(0, str(ROOT / p))
from mother_wire7 import MotherWire7                     # noqa: E402
from mother_wire2 import WireError, _scan_secrets        # noqa: E402
from collect6 import Collect6                            # noqa: E402
from ecosystem6 import EcosystemCommons                  # noqa: E402
from pricing6 import SurvivalGov                         # noqa: E402
from service_ops6 import ServiceOps6                     # noqa: E402

GEN6_ACTIONS = {
    "collect": ("apply_source", "review_source", "activate_source",
                "retire_source", "collect6_run", "sync_notifications",
                "claim_notification", "collect_set_duty",
                "assignment_suggestion", "propose_threshold",
                "approve_threshold", "public_board", "coverage_plan",
                "collect_handover", "collect6_checkpoint",
                "collect6_audit_drain", "collect6_verify"),
    "ecosystem": ("public_catalogue", "open_shadow", "record_shadow",
                  "shadow_verdict", "decide_shadow", "propose_policy",
                  "decide_policy", "eco_set_duty", "eco_handover",
                  "transparency_report", "eco6_checkpoint",
                  "eco6_audit_drain", "eco6_verify"),
    "pricing": ("close_and_archive", "latest_close", "close_trend",
                "raise_alert_cases", "open_alert_cases",
                "claim_alert_case", "close_alert_case", "propose_price",
                "approve_price", "pricing6_checkpoint",
                "pricing6_audit_drain", "pricing6_verify"),
    "service_risk": ("add_shift", "on_duty_at", "suggest_at",
                     "coverage_gaps", "propose_template",
                     "approve_template", "ready_langs", "service6_draft",
                     "service6_lang_coverage", "channel_health",
                     "hold_review", "capacity_budget",
                     "service_daily_report", "service6_drain",
                     "service6_checkpoint", "service6_metrics",
                     "service6_verify"),
}
GEN6_LAYERS = ("collect6", "ecosystem6", "pricing6", "service6")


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


class MotherWire8(MotherWire7):
    def __init__(self, **kw):
        super().__init__(**kw)
        # 共享状态: 六代层不另开账本
        self.collect6 = Collect6(ops=self.collect5)
        self.eco_commons = EcosystemCommons(gate=self.eco_gate)
        self.survival_gov = SurvivalGov(close=self.close)
        self.ops6 = ServiceOps6(gov=self.gov)
        self._idem8 = {}

    def health(self):
        h = super().health()
        h["gen6_layers"] = list(GEN6_LAYERS)
        return h

    def handle(self, envelope):
        if (not isinstance(envelope, dict)
                or envelope.get("action")
                not in GEN6_ACTIONS.get(envelope.get("organ"), ())):
            return super().handle(envelope)
        rid, t0 = uuid.uuid4().hex[:12], self.clock()
        organ, action = envelope["organ"], envelope["action"]
        try:
            who = self._auth(envelope.get("token"))
            payload = dict(envelope.get("payload") or {})
            for k in ("actor", "role", "user_id", "by", "owner",
                      "reviewer", "proposer", "approver", "applicant",
                      "decider", "chair"):
                payload.pop(k, None)
            _scan_secrets(payload)
            idem = envelope.get("idempotency_key")
            if idem and idem in self._idem8:
                self.bus._audit("idem_hit", organ, who["actor"],
                                {"action": action})
                out = {"request_id": rid, "ok": True,
                       "result": self._idem8[idem]}
            else:
                self._breaker_gate(organ)
                try:
                    result = _ser(self._dispatch8(organ, action,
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
                    self._idem8[idem] = result
                out = {"request_id": rid, "ok": True, "result": result}
        except WireError as e:
            out = {"request_id": rid, "ok": False, "error": str(e)}
        elapsed = int((self.clock() - t0) * 1000)
        out.update(elapsed_ms=elapsed, over_budget=elapsed > self.budget_ms)
        self._flush_audit()
        return out

    def _dispatch8(self, organ, action, p, who):
        actor, role = who["actor"], who["role"]
        if organ == "collect":
            c6 = self.collect6
            for name in self.collect.sources:  # 补健康账承接线五/六/七
                self.collect3.stats.setdefault(
                    name, {"ok": 0, "failed": 0,
                           "quarantined": 0, "revised": 0})
            if action == "apply_source":  # applicant 只来自令牌
                return c6.apply_source(actor, p["spec"], _dt(p))
            if action == "public_board":  # 公开面脱敏限速承器官
                return c6.public_board(actor, _dt(p),
                                       lang=p.get("lang", "zh"))
            if action == "coverage_plan":  # 只出计划不编类名承器官
                return c6.coverage_plan(_dt(p))
            if action == "assignment_suggestion":  # 只建议不自动认领
                return c6.assignment_suggestion()
            if action == "collect_set_duty":  # 本人或管理面改值班
                if p["name"] != actor:
                    self._require(who, ("admin", "platform"))
                return c6.set_duty(p["name"], p["on_duty"])
            self._require(who, ("platform", "admin"))  # 治理人工面
            if action == "review_source":
                # 双审真人面: reviewer 只来自令牌, 不同人/自审拒承器官
                return c6.review_source(p["app_id"], actor, p["aspect"],
                                        p["approve"],
                                        reason=p.get("reason", ""))
            if action == "activate_source":  # 登记不等于开通承器官
                return c6.activate_source(p["name"], actor)
            if action == "retire_source":  # 替代或接受缺口承器官
                return c6.retire_source(
                    p["name"], actor,
                    replacement=p.get("replacement", ""),
                    accept_gap_evidence=p.get("accept_gap_evidence", ""))
            if action == "collect6_run":  # 信封不带 callable: 原始行
                raw = {name: (lambda rows=rows: rows)
                       for name, rows in p["rows_by_source"].items()}
                return c6.run_and_record(
                    raw, _dt(p), trigger=p.get("trigger", "primary"))
            if action == "sync_notifications":
                return c6.sync_notifications(_dt(p))
            if action == "claim_notification":  # 认领人只来自令牌
                return c6.claim_notification(p["note_id"], actor)
            if action == "propose_threshold":  # 提案人只来自令牌
                return c6.propose_threshold(actor, p["key"], p["value"])
            if action == "approve_threshold":  # 自批拒承器官
                return c6.approve_threshold(p["prop_id"], actor)
            if action == "collect_handover":
                return c6.handover_pack(_dt(p))
            if action == "collect6_checkpoint":  # 恢复不走总线
                return {"checkpoint": c6.checkpoint()}
            if action == "collect6_audit_drain":
                return c6.audit_drain(p.get("cursor"))
            if action == "collect6_verify":
                return {"verify": c6.verify_audit()}
        if organ == "ecosystem":
            eco = self.eco_commons
            if action == "public_catalogue":  # 公开面脱敏承器官
                return eco.public_catalogue(
                    capability=p.get("capability"),
                    language=p.get("language"),
                    category=p.get("category"))
            if action == "transparency_report":  # 金额待定案承器官
                return eco.transparency_report(day=p.get("day"))
            if action == "shadow_verdict":  # 样本不足待补承器官
                return eco.shadow_verdict(p["shadow_id"])
            if action == "eco_set_duty":  # 本人值班登记
                return {"on_duty": eco.set_duty(
                    actor, True, on_duty=p.get("on_duty", True))}
            self._require(who, ("admin", "platform"))  # 治理人工面
            if action == "open_shadow":
                return {"shadow_id": eco.open_shadow(
                    p["shadow_id"], p["incumbent"], p["candidate"],
                    p["capability"])}
            if action == "record_shadow":  # 只记账不切流承器官
                return eco.record_shadow(p["shadow_id"], p["side"],
                                         p["outcome"])
            if action == "decide_shadow":
                # 切流裁定真人面: decider 只来自令牌, 须证据承器官
                return eco.decide_shadow(p["shadow_id"], actor, True,
                                         p["promote"],
                                         p.get("evidence_hash", ""))
            if action == "propose_policy":  # 提案人只来自令牌
                return {"policy_id": eco.propose_policy(
                    p["policy_id"], p["kind"], actor, True,
                    p.get("change_hash", ""))}
            if action == "decide_policy":  # 自批拒承器官
                return eco.decide_policy(p["policy_id"], actor, True,
                                         p["approve"])
            if action == "eco_handover":
                return eco.handover_pack()
            if action == "eco6_checkpoint":  # 恢复不走总线
                return {"checkpoint": eco.checkpoint()}
            if action == "eco6_audit_drain":
                rows, cursor = eco.drain_audit(p.get("cursor", 0))
                return {"rows": rows, "cursor": cursor}
            if action == "eco6_verify":
                return {"verify": eco.verify_audit()}
        if organ == "pricing":  # 只算数不裁定, 无实数待补承器官
            gov = self.survival_gov
            today = p.get("today", "2026-12-20")
            if action == "latest_close":
                return {"pack": gov.latest(p["month"])}
            if action == "close_trend":  # 归档月<2 待补承器官
                return gov.trend()
            if action == "open_alert_cases":
                return {"cases": gov.open_alerts()}
            self._require(who, ("admin", "platform"))  # 治理人工面
            if action == "close_and_archive":
                # 四代 inputs/五代指标同账喂六代归档, 旧版不覆盖承器官
                return gov.close_and_archive(
                    p["month"], p["subs"], today, cash=p.get("cash"),
                    monthly_new=p.get("monthly_new"))
            if action == "raise_alert_cases":  # 同 item 未结去重承器官
                return {"opened": gov.raise_alerts(p["pack"])}
            if action == "claim_alert_case":  # 认领人只来自令牌
                return gov.claim_alert(p["case_id"], actor)
            if action == "close_alert_case":
                # 只有认领人凭证据哈希关闭承器官, 钱永不 AI 终裁
                return gov.close_alert(p["case_id"], actor,
                                       p.get("evidence_hash", ""))
            if action == "propose_price":  # 提案人只来自令牌
                return gov.propose_price(
                    p["plan"], p["new_price"],
                    p.get("reason_hash", ""), actor,
                    grandfather=p.get("grandfather", True))
            if action == "approve_price":  # 自批拒, 不自动改价承器官
                return gov.approve_price(p["pid"], actor)
            if action == "pricing6_checkpoint":  # 恢复不走总线
                return {"checkpoint": gov.checkpoint()}
            if action == "pricing6_audit_drain":
                return gov.audit_drain(p.get("cursor", 0))
            if action == "pricing6_verify":
                return {"verify": gov.verify_audit()}
        if organ == "service_risk":
            ops = self.ops6
            now = p.get("now", time.time())
            if action == "service6_draft":  # user_id 只来自令牌
                return ops.draft_for_user(p["receipt"], actor,
                                          extra_text=p.get("extra_text", ""))
            if action == "ready_langs":
                return {"ready_langs": ops.ready_langs()}
            if action == "service6_lang_coverage":
                return ops.lang_coverage()
            if action == "channel_health":  # 样本不足待补承器官
                return ops.channel_health()
            if action == "on_duty_at":
                return {"on_shift": ops.on_duty_at(now)}
            if action == "capacity_budget":  # 缺假设待补不编造承器官
                return ops.capacity_budget(
                    daily_tickets=p.get("daily_tickets"),
                    audit_rows_per_ticket=p.get("audit_rows_per_ticket"),
                    deliveries_per_ticket=p.get("deliveries_per_ticket"),
                    status_queries_per_ticket=p.get(
                        "status_queries_per_ticket"))
            self._require(who, ("admin", "platform"))  # 运营人工面
            if action == "add_shift":  # 班次只登记值班表 human 承器官
                return ops.add_shift(p["operator"], p["start"], p["end"])
            if action == "suggest_at":  # 只建议不自动认领承器官
                return ops.suggest_at(p["case_id"], now)
            if action == "coverage_gaps":  # 只出计划不自动排班承器官
                return ops.coverage_gaps(p["window_start"],
                                         p["window_end"])
            if action == "propose_template":  # 提案人只来自令牌
                return ops.propose_template(
                    p["lang"], p["received_text"],
                    p["human_review_text"], actor)
            if action == "approve_template":  # 自批拒承器官
                return ops.approve_template(p["proposal"], actor)
            if action == "hold_review":
                # chair 只来自令牌, second 须另一真人承器官
                return ops.hold_review(p["decision"], actor, p["second"],
                                       ts=now)
            if action == "service_daily_report":  # 正文信号不入承器官
                return ops.daily_report(now)
            if action == "service6_drain":
                return {"rows": ops.drain_audit()}
            if action == "service6_checkpoint":  # 恢复不走总线
                return {"checkpoint": ops.checkpoint()}
            if action == "service6_metrics":
                return ops.metrics(now)
            if action == "service6_verify":
                return {"verify": ops.verify_audit()}
        raise WireError(f"unknown action {organ}.{action}")
