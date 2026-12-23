"""接线收口七 (batch57 第1线): security6 + pricing9/10/11 入总线。

承 batch55 收口六(security5/eco-service3/4 入总线), 清此前
未入总线真器官缺口:
- batch56 security6 保障复核面挂回 security 器官
  (SecurityGuard assurance=收口六同一 SecurityAssurance,
  close/gov/ops/core 同一账本): 偏差处置跟踪、接线复核
  节律、行动项延期治理、渠道切换后复测、守护巡检节律、
  保障复核包、检查点、审计排水。漂移未清不许关偏差的
  判定由器官真跑 watchdog, 总线不另判。
- batch51 pricing9 / batch53 pricing10 / batch55 pricing11
  此前均未入总线(收口三只接 pricing7/8), 本批一并挂
  pricing 器官: SurvivalCloseout(gov8=收口三同一
  SurvivalGovernance) -> SurvivalRhythm(closeout=同一)
  -> SurvivalAssurance(rhythm=同一), ops/gov 一本账:
  交接/换班/SLA 通知/就绪闸/回滚回执/年签 +
  节律/交接双签/SLA 阈值治理/渠道健康/发布闸/回执复核 +
  完成登记/发布回执/切换治理/SLA 复核/行动项/保障包。
- batch55/56 其余件非器官不入总线: semantic-ingest3 施工单、
  govern-exec8 治理登记、cockpit-face7 可见面快照 HTML、
  evidence/regression/dual-ledger 登记底稿, 盘点诚实登记。
身份只来自令牌(认领/处置/提案/批准/登记/复核/签署人一律
令牌 actor, payload 自报剥离; 业务参数 swap_person/
action_owner 改名绕开剥离面, 不动前代); 秘钥扫描/幂等/
熔断/审计链承收口一至六; security 豁免前置策略闸承收口二,
pricing 信封先过前置闸承收口三。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案, 钱永不
AI 终裁。
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch55/wire-close6", "batch56/security6",
          "batch51/pricing9", "batch53/pricing10",
          "batch55/pricing11", "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close6 import WireClose6, GAPS6          # noqa: E402
from mother_wire2 import WireError                 # noqa: E402
from security6 import SecurityGuard                 # noqa: E402
from pricing9 import SurvivalCloseout               # noqa: E402
from pricing10 import SurvivalRhythm                # noqa: E402
from pricing11 import SurvivalAssurance             # noqa: E402

GUARD_ACTIONS = (
    "guard_claim_deviation", "guard_resolve_deviation",
    "guard_open_deviations", "guard_wiring_recheck",
    "guard_propose_extension", "guard_approve_extension",
    "guard_record_postcheck", "guard_record_patrol",
    "guard_patrol_cadence", "guard_report",
    "guard_checkpoint", "guard_audit_drain",
    "closeout7_inventory")
PRICING9_ACTIONS = (
    "p9_handover_pack", "p9_request_swap", "p9_approve_swap",
    "p9_sync_chase_sla", "p9_ack_notice", "p9_fail_notice",
    "p9_close_readiness", "p9_register_rollback_receipt",
    "p9_sign_annual", "p9_capacity_budget",
    "p9_transparency_pack", "p9_checkpoint",
    "p9_audit_drain", "p9_verify")
PRICING10_ACTIONS = (
    "p10_rhythm_plan", "p10_rhythm_status",
    "p10_register_handover", "p10_sign_handover",
    "p10_propose_sla", "p10_approve_sla", "p10_apply_sla",
    "p10_sync_chase_sla", "p10_channel_health",
    "p10_request_publish", "p10_sign_publish",
    "p10_review_receipt", "p10_register_annual_publication",
    "p10_quality_review", "p10_runway_estimate",
    "p10_daily_pack", "p10_checkpoint", "p10_audit_drain",
    "p10_verify")
PRICING11_ACTIONS = (
    "p11_register_completion", "p11_rhythm_status",
    "p11_register_publish_receipt",
    "p11_review_publish_receipt",
    "p11_sign_annual_publication",
    "p11_propose_channel_switch",
    "p11_approve_channel_switch",
    "p11_register_switch_execution",
    "p11_register_sla_review_cycle", "p11_sla_review_status",
    "p11_add_action_item", "p11_accept_action_item",
    "p11_action_status", "p11_assurance_pack",
    "p11_daily_pack", "p11_checkpoint", "p11_audit_drain",
    "p11_verify")
# 任何已鉴权令牌可达(只读盘点面, 不露正文承器官)
USER_OK7 = {("security", "guard_open_deviations"),
            ("security", "guard_wiring_recheck"),
            ("security", "guard_patrol_cadence"),
            ("security", "guard_report"),
            ("security", "closeout7_inventory"),
            ("pricing", "p9_close_readiness"),
            ("pricing", "p9_capacity_budget"),
            ("pricing", "p9_transparency_pack"),
            ("pricing", "p10_rhythm_plan"),
            ("pricing", "p10_rhythm_status"),
            ("pricing", "p10_channel_health"),
            ("pricing", "p10_runway_estimate"),
            ("pricing", "p10_daily_pack"),
            ("pricing", "p11_rhythm_status"),
            ("pricing", "p11_sla_review_status"),
            ("pricing", "p11_action_status"),
            ("pricing", "p11_assurance_pack"),
            ("pricing", "p11_daily_pack")}
GAPS7 = ("政策真值未登记齐 enforce 默认关(承收口二至六)",
         "偏差处置/巡检/复核节律真挂载未接(只出计划)",
         "S/C/费率与三指标真值未登记, 金额建议非定案",
         "真排班表/通知通道/发布真通道/切换真执行未接",
         "语义原文采集入层真卡仍 0, long-en 待裁",
         "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
         "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
         "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose7(WireClose6):
    def __init__(self, **kw):
        super().__init__(**kw)
        # 同账: 保障复核面与收口六共享同一 assurance/close/core
        self.security_guard = SecurityGuard(
            assurance=self.security_assurance)
        # 同账: pricing9/10/11 与收口三 7/8 代共享同一 ops/gov
        self.survival_closeout = SurvivalCloseout(
            gov8=self.survival_governance)
        self.survival_rhythm = SurvivalRhythm(
            closeout=self.survival_closeout)
        self.survival_assurance = SurvivalAssurance(
            rhythm=self.survival_rhythm)

    def health(self):
        h = super().health()
        h["gen_close7_layers"] = ["security6", "pricing9",
                                  "pricing10", "pricing11"]
        h["security_guard_wired"] = True
        h["pricing9_wired"] = True
        h["pricing10_wired"] = True
        h["pricing11_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and action in GUARD_ACTIONS:
                # security 豁免前置闸承收口二; 复用收口三信封面
                return self._handle_close3(envelope, organ, action)
            if organ == "pricing" and action in (
                    PRICING9_ACTIONS + PRICING10_ACTIONS
                    + PRICING11_ACTIONS):
                denied = self._gate(envelope)  # 先过前置策略闸
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security" and action in GUARD_ACTIONS)
                or (organ == "pricing" and action in (
                    PRICING9_ACTIONS + PRICING10_ACTIONS
                    + PRICING11_ACTIONS)))
        if mine:
            if ((organ, action) not in USER_OK7
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                return self._sec_guard(action, p, who["actor"])
            if action in PRICING9_ACTIONS:
                return self._pricing9(action, p, who["actor"])
            if action in PRICING10_ACTIONS:
                return self._pricing10(action, p, who["actor"])
            return self._pricing11(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _sec_guard(self, a, p, actor):
        g = self.security_guard
        if a == "guard_claim_deviation":  # 认领人只来自令牌
            return g.claim_deviation(p["key"], actor)
        if a == "guard_resolve_deviation":  # 处置人只来自令牌, 异于认领人
            return g.resolve_deviation(p["key"], actor,
                                       p["evidence_hash"],
                                       expected=p.get("expected"))
        if a == "guard_open_deviations":
            return g.open_deviations()
        if a == "guard_wiring_recheck":
            return g.wiring_recheck(
                interval_days=p.get("interval_days"),
                now=p.get("now"))
        if a == "guard_propose_extension":  # 提案人只来自令牌
            return g.propose_extension(p["action_id"],
                                       p["new_due_at"], actor,
                                       p["reason_hash"])
        if a == "guard_approve_extension":  # 批准人只来自令牌
            return g.approve_extension(p["extension_id"], actor)
        if a == "guard_record_postcheck":  # 复测人只来自令牌, 异于执行人
            return g.record_postcheck(p["switch_id"], actor,
                                      p["evidence_hash"])
        if a == "guard_record_patrol":  # 巡检人只来自令牌
            return g.record_patrol(actor,
                                   expected=p.get("expected"))
        if a == "guard_patrol_cadence":
            return g.patrol_cadence(
                interval_hours=p.get("interval_hours"),
                now=p.get("now"))
        if a == "guard_report":
            return g.guard_report(
                interval_days=p.get("interval_days"),
                interval_hours=p.get("interval_hours"))
        if a == "guard_checkpoint":
            return {"checkpoint": g.checkpoint()}
        if a == "guard_audit_drain":
            return g.audit_drain(cursor=p.get("cursor", 0))
        if a == "closeout7_inventory":
            h = self.health()
            return {"wired_organs": h.get("wired", []),
                    "missing_organs": h.get("missing", []),
                    "gen_close7_layers": h["gen_close7_layers"],
                    "security_guard_wired": True,
                    "pricing9_wired": True,
                    "pricing10_wired": True,
                    "pricing11_wired": True,
                    "security_enforce": self.security_enforce,
                    "close_enforce_state":
                        self.security_close.enforce["state"],
                    "open_deviations":
                        g.open_deviations()["unresolved"],
                    "pricing_publications": {
                        m: r["status"] for m, r in
                        self.survival_rhythm.publications.items()},
                    "policies": len(self.security.policies),
                    "known_gaps": list(GAPS7) + list(GAPS6),
                    "verdict": "待补",
                    "note": "收口七清 security6 与 pricing9/10/11 "
                            "入总线缺口; 语义施工单/治理登记/"
                            "cockpit 快照/证据回归底稿非器官未入"
                            "总线, 已知待补不因接线消失, 未部署"}
        raise WireError(f"unknown security guard action {a}")

    def _pricing9(self, a, p, actor):
        c = self.survival_closeout
        if a == "p9_handover_pack":
            return c.handover_pack(p["today"], at=p.get("at"))
        if a == "p9_request_swap":
            # 换班双方业务登记(swap_person 改名绕剥离), 批准须第三人
            return c.request_swap(p["swap_person"],
                                  p["replacement"], p["start"],
                                  p["end"], p["reason_hash"])
        if a == "p9_approve_swap":  # 批准人只来自令牌, 双方自批拒
            return c.approve_swap(p["sid"], actor)
        if a == "p9_sync_chase_sla":
            return {"opened": c.sync_chase_sla(
                p["today"], warn_days=p.get("warn_days", 3),
                breach_days=p.get("breach_days", 7))}
        if a == "p9_ack_notice":  # 回执人只来自令牌
            return c.ack_notice(p["nid"], actor)
        if a == "p9_fail_notice":
            return c.fail_notice(p["nid"])
        if a == "p9_close_readiness":
            return c.close_readiness(p["month"], p["today"])
        if a == "p9_register_rollback_receipt":
            # 执行登记人只来自令牌, 异于申请与批准人
            return c.register_rollback_receipt(
                p["rid"], actor, p["receipt_hash"])
        if a == "p9_sign_annual":  # 签署人只来自令牌, 双签异人
            return c.sign_annual(p["year"], actor)
        if a == "p9_capacity_budget":
            return c.capacity_budget(p.get("assumptions"))
        if a == "p9_transparency_pack":
            return c.transparency_pack(p["month"], p["today"])
        if a == "p9_checkpoint":
            return {"checkpoint": c.checkpoint()}
        if a == "p9_audit_drain":
            return c.audit_drain(cursor=p.get("cursor", 0))
        if a == "p9_verify":
            return {"verify": c.verify_audit()}
        raise WireError(f"unknown pricing9 action {a}")

    def _pricing10(self, a, p, actor):
        r = self.survival_rhythm
        if a == "p10_rhythm_plan":
            return r.rhythm_plan(p["month"])
        if a == "p10_rhythm_status":
            return r.rhythm_status(p["month"], p["today"],
                                   completed=p.get("completed", ()))
        if a == "p10_register_handover":  # 登记人只来自令牌
            return r.register_handover(p["pack"], actor)
        if a == "p10_sign_handover":  # 签署人只来自令牌, 双签异人
            return r.sign_handover(p["hid"], actor)
        if a == "p10_propose_sla":  # 提案人只来自令牌
            return r.propose_sla(p["warn_days"], p["breach_days"],
                                 p["reason_hash"], actor)
        if a == "p10_approve_sla":  # 批准人只来自令牌, 自批拒
            return r.approve_sla(p["pid"], actor)
        if a == "p10_apply_sla":
            return r.apply_sla(p["pid"], actor)
        if a == "p10_sync_chase_sla":
            return {"opened": r.sync_chase_sla10(p["today"])}
        if a == "p10_channel_health":
            return r.notice_channel_health(
                fail_line=p.get("fail_line", 0.3))
        if a == "p10_request_publish":  # 申请/签署人只来自令牌
            return r.request_publish(p["month"], p["today"], actor)
        if a == "p10_sign_publish":
            return r.sign_publish(p["month"], p["today"], actor)
        if a == "p10_review_receipt":  # 复核人只来自令牌
            return r.review_receipt(p["rid"], actor, p["outcome"],
                                    p["evidence_hash"])
        if a == "p10_register_annual_publication":
            return r.register_annual_publication(p["year"], actor)
        if a == "p10_quality_review":
            # 评审席位业务登记, 本人令牌须在席
            actors = list(p.get("actors", []))
            if actor not in actors:
                raise WireError("质量评审本人令牌须在席")
            return r.quality_review(actors, p["decision_hash"])
        if a == "p10_runway_estimate":
            return r.runway_estimate(p.get("assumptions"))
        if a == "p10_daily_pack":
            return r.daily_pack10(p["today"], p["month"])
        if a == "p10_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p10_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p10_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing10 action {a}")

    def _pricing11(self, a, p, actor):
        s = self.survival_assurance
        if a == "p11_register_completion":  # 登记人只来自令牌
            return s.register_completion(p["month"], p["task"],
                                         p["today"],
                                         p["evidence_hash"], actor)
        if a == "p11_rhythm_status":
            return s.rhythm_status11(p["month"], p["today"])
        if a == "p11_register_publish_receipt":
            return s.register_publish_receipt(
                p["month"], p["channel"], p["receipt_hash"], actor)
        if a == "p11_review_publish_receipt":  # 复核人只来自令牌
            return s.review_publish_receipt(p["month"], actor,
                                            p["outcome"],
                                            p["evidence_hash"])
        if a == "p11_sign_annual_publication":
            return s.sign_annual_publication(p["year"], actor)
        if a == "p11_propose_channel_switch":  # 提案人只来自令牌
            return s.propose_channel_switch(
                p["to_channel"], p["reason_hash"], actor,
                fail_line=p.get("fail_line", 0.3))
        if a == "p11_approve_channel_switch":  # 自批拒
            return s.approve_channel_switch(p["pid"], actor)
        if a == "p11_register_switch_execution":
            # 执行登记人只来自令牌, 异于提案与批准人
            return s.register_switch_execution(p["pid"], actor,
                                               p["receipt_hash"])
        if a == "p11_register_sla_review_cycle":
            return s.register_sla_review_cycle(
                p["period_days"], p["last_reviewed"], actor)
        if a == "p11_sla_review_status":
            return s.sla_review_status(p["today"])
        if a == "p11_add_action_item":
            # 负责人业务登记(action_owner 改名绕剥离)
            return s.add_action_item(p["action_owner"], p["due"],
                                     p["title_hash"], actor)
        if a == "p11_accept_action_item":  # 验收人只来自令牌
            return s.accept_action_item(p["aid"], actor,
                                        p["evidence_hash"])
        if a == "p11_action_status":
            return s.action_status(p["today"])
        if a == "p11_assurance_pack":
            return s.assurance_pack(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p11_daily_pack":
            return s.daily_pack11(p["today"], p["month"])
        if a == "p11_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "p11_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        if a == "p11_verify":
            return {"verify": s.verify_audit()}
        raise WireError(f"unknown pricing11 action {a}")
