"""接线收口十 (batch63 第1线): security9/eco7 入总线。

承 batch61 收口九(security8/pricing13/eco6 入总线), 清此后
未入总线真器官缺口:
- batch62 security9 监督复核闭环面挂回 security 器官
  (SecuritySupervisionClosure supervision=收口九同一
  SecuritySupervision, oversight/guard/assurance/close/gov/
  ops/core 同一账本): 再验证监督复核(异于认领/处置/原复核/
  再验证人, 真跑 watchdog)、逾期处置复核监督(第三人, 不重置
  节律)、升级确认后跟踪监督(未确认判待补不登记冒充)、
  交接确认监督(异于交出/接手人)、监督复核包、检查点、排水。
- batch61 eco-service7 保障监督收口面挂 eco_service 器官
  (EcoServiceOversight supervision=收口九同一
  EcoServiceSupervision, assurance/closeout/gov/ops/bridge
  同账): 逾期扫描复核监督(第三人, 不洗白 late)、回执争议
  处置复核(不转已核验)、复测跟踪升级/确认(假设缺失判待补,
  升级不关闭不冒充已修复)、行动项延期复核(was_overdue
  留痕)、金额跟踪复核监督(监督不开通 amount 仍 None)、
  交接处置复核监督、监督闭环包。
- batch61/62 其余件非器官不入总线: semantic-ingest5/
  govern-exec10 登记、cockpit-face10 快照 HTML、evidence/
  regression/dual-ledger 底稿, 盘点诚实登记。
身份只来自令牌(复核/监督/升级/确认人一律令牌 actor, payload
自报剥离); 秘钥扫描/幂等/熔断/审计链承收口一至九; security
豁免前置策略闸承收口二, eco_service 信封先过前置闸承收口三。
恢复不走总线。本地样机未部署, 未接生产总线; 金额建议非定案,
钱/处罚永不 AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch61/wire-close9", "batch62/security9",
          "batch61/eco-service7", "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close9 import WireClose9, GAPS9           # noqa: E402
from mother_wire2 import WireError                 # noqa: E402
from security9 import SecuritySupervisionClosure    # noqa: E402
from eco_service7 import EcoServiceOversight        # noqa: E402

CLOSURE_ACTIONS = (
    "closure_review_reverification",
    "closure_supervise_disposition",
    "closure_supervise_escalation",
    "closure_supervise_handover_ack",
    "closure_report", "closure_checkpoint",
    "closure_audit_drain", "closeout10_inventory")
ECO7_ACTIONS = (
    "eco7_supervise_scan_review",
    "eco7_unsupervised_late_scans",
    "eco7_review_dispute_resolution",
    "eco7_escalate_retest_tracking",
    "eco7_confirm_tracking_escalation",
    "eco7_review_action_extension",
    "eco7_supervise_amount_review",
    "eco7_supervise_handover_review",
    "eco7_capacity_budget", "eco7_oversight_pack",
    "eco7_checkpoint", "eco7_audit_drain", "eco7_verify")
# 任何已鉴权令牌可达(只读盘点面, 不露正文承器官)
USER_OK10 = {("security", "closure_report"),
             ("security", "closeout10_inventory"),
             ("eco_service", "eco7_unsupervised_late_scans"),
             ("eco_service", "eco7_capacity_budget"),
             ("eco_service", "eco7_oversight_pack")}
GAPS10 = ("政策真值未登记齐 enforce 默认关(承收口二至九)",
          "监督复核/升级/交接节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose10(WireClose9):
    def __init__(self, **kw):
        super().__init__(**kw)
        # 同账: 监督复核闭环面与收口九共享同一 supervision/core
        self.security_closure = SecuritySupervisionClosure(
            supervision=self.security_supervision)
        # 同账: eco 七代与收口九六代共享同一 supervision/bridge
        self.eco_oversight = EcoServiceOversight(
            supervision=self.eco_supervision)

    def health(self):
        h = super().health()
        h["gen_close10_layers"] = ["security9", "eco-service7"]
        h["security_closure_wired"] = True
        h["eco_oversight_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and action in CLOSURE_ACTIONS:
                # security 豁免前置闸承收口二; 复用收口三信封面
                return self._handle_close3(envelope, organ, action)
            if organ == "eco_service" and action in ECO7_ACTIONS:
                denied = self._gate(envelope)  # 先过前置策略闸
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security" and action in CLOSURE_ACTIONS)
                or (organ == "eco_service"
                    and action in ECO7_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK10
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                return self._sec_closure(action, p, who["actor"])
            return self._eco7(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _sec_closure(self, a, p, actor):
        s = self.security_closure
        if a == "closure_review_reverification":
            # 复核人只来自令牌, 异于认领/处置/原复核/再验证人
            return s.review_reverification(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "closure_supervise_disposition":
            # 监督人只来自令牌, 异于处置登记人与复核人
            return s.supervise_disposition_review(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "closure_supervise_escalation":
            # 未确认判待补不登记冒充, 器官口径不变
            return s.supervise_escalation(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "closure_supervise_handover_ack":
            # 监督人只来自令牌, 异于交出人与接手人
            return s.supervise_handover_ack(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "closure_report":
            return s.closure_report(
                interval_days=p.get("interval_days"))
        if a == "closure_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "closure_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        if a == "closeout10_inventory":
            h = self.health()
            return {"wired_organs": h.get("wired", []),
                    "missing_organs": h.get("missing", []),
                    "gen_close10_layers": h["gen_close10_layers"],
                    "security_closure_wired": True,
                    "eco_oversight_wired": True,
                    "security_enforce": self.security_enforce,
                    "close_enforce_state":
                        self.security_close.enforce["state"],
                    "open_deviations":
                        self.security_guard
                        .open_deviations()["unresolved"],
                    "handover_supervisions":
                        len(s.handover_supervisions),
                    "eco_unsupervised_late":
                        self.eco_oversight
                        .unsupervised_late_scans(),
                    "policies": len(self.security.policies),
                    "known_gaps": list(GAPS10) + list(GAPS9),
                    "verdict": "待补",
                    "note": "收口十清 security9/eco-service7 "
                            "入总线缺口; 语义/治理登记/cockpit "
                            "快照/证据/回归/双账底稿非器官未入"
                            "总线, 已知待补不因接线消失, 未部署"}
        raise WireError(f"unknown security closure action {a}")

    def _eco7(self, a, p, actor):
        e = self.eco_oversight
        if a == "eco7_supervise_scan_review":
            # 监督人只来自令牌, 异于登记人与复核人, 不洗白
            return e.supervise_scan_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco7_unsupervised_late_scans":
            return {"unsupervised": e.unsupervised_late_scans()}
        if a == "eco7_review_dispute_resolution":
            # 复核人只来自令牌, 复核不转已核验承器官
            return e.review_dispute_resolution(
                p["month"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco7_escalate_retest_tracking":
            # 升级人只来自令牌, 假设缺失判待补承器官
            return e.escalate_retest_tracking(
                p["proposal_id"], actor=actor,
                opened_ts=p.get("opened_ts"),
                threshold_seconds=p.get("threshold_seconds"),
                now=p.get("now"))
        if a == "eco7_confirm_tracking_escalation":
            # 确认人只来自令牌, 异于升级/开案/认领人
            return e.confirm_tracking_escalation(
                p["proposal_id"], actor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco7_review_action_extension":
            # 复核人只来自令牌, was_overdue 留痕承器官
            return e.review_action_extension(
                p["extension_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"],
                now=p.get("now"))
        if a == "eco7_supervise_amount_review":
            # 监督人只来自令牌, 监督不开通 amount 仍 None
            return e.supervise_amount_review(
                p["decision_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco7_supervise_handover_review":
            # 监督人只来自令牌, 监督不改变节律实况
            return e.supervise_handover_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco7_capacity_budget":
            return e.capacity_budget(
                **(p.get("assumptions") or {}))
        if a == "eco7_oversight_pack":
            return e.oversight_pack(
                now=p.get("now"),
                scan_interval_seconds=p.get(
                    "scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco7_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco7_audit_drain":
            rows, cursor = e.drain_audit(
                cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco7_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service7 action {a}")
