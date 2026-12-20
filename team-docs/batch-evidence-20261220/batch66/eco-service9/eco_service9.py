"""生态客服九 · 跨域桥保障监督复核闭环再收口样机（本地未部署）。

承 batch63 eco-service8 监督复核收口层真器官 import 串联，不重写：
八代管扫描监督复核/争议复核监督/升级确认监督/延期复核监督/
金额监督复核/交接监督复核；本层补第九层闭环再收口，逐项对
八代收口面——
- 扫描闭环监督：已复核 late 须第五真人（异于登记/复核/监督/
  八代复核人）监督+证据哈希，未监督逐项报偏差判不过，监督
  不改 late 不洗白。
- 争议监督复核：已监督争议处置须异于开案/处置/回执登记/回执
  复核/处置复核/监督人复核，复核不转已核验、amount 仍 None。
- 升级监督复核：已监督升级确认须异于升级/确认/开案/认领/监督
  人复核，跟踪未关闭如实判不过，不冒充已修复、只报不自动切换。
- 延期监督复核：已监督延期须异于提案/批准/负责人/复核/监督人
  复核，was_overdue 留痕，复核时仍逾期如实判不过。
- 金额闭环监督：已复核金额跟踪须异于登记/关闭/复核/监督/八代
  复核人监督，监督不开通 amount 仍 None、不接支付。
- 交接闭环监督：已复核处置须异于登记/复核/监督/八代复核人
  监督，监督不改变节律实况、不自动排班/认领。
- 闭环复核包哈希封存正文不入包，不过优先、待补次之、缺真值
  不填零；检查点含八代全状态（深拷贝防活引用污染）、篡改拒
  恢复；审计哈希链排水 eco-service9:<seq> 游标幂等。
钱/处罚永不 AI 终裁、正文不入账口径不变。
"""
from __future__ import annotations

import copy
import hashlib
import json
import os
import sys
import time

_HERE = os.path.dirname(os.path.abspath(__file__))
for _p in ("../../batch63/eco-service8", "../../batch61/eco-service7",
           "../../batch59/eco-service6", "../../batch57/eco-service5",
           "../../batch54/eco-service4", "../../batch51/eco-service3",
           "../../batch48/eco-service2", "../../batch45/eco-service1"):
    sys.path.insert(0, os.path.normpath(os.path.join(_HERE, _p)))

from eco_service8 import EcoServiceOversightReview  # noqa: E402

POLICY_VERSION = "eco-service9-v1"


def _h(obj) -> str:
    return hashlib.sha256(
        json.dumps(obj, sort_keys=True, ensure_ascii=False,
                   default=str).encode("utf-8")).hexdigest()


class EcoServiceClosureReview:
    """桥保障监督复核闭环再收口层。生产须换真鉴权、真值班表/
    通知通道、节律真挂载，并先算 D1 读写预算。"""

    def __init__(self, oversight_review=None, clock=None):
        self.clock = clock or time.time
        self.oversight_review = oversight_review or \
            EcoServiceOversightReview(clock=self.clock)
        self.oversight = self.oversight_review.oversight
        self.supervision = self.oversight_review.supervision
        self.assurance = self.oversight_review.assurance
        self.closeout = self.oversight_review.closeout
        self.gov = self.oversight_review.gov
        self.ops = self.oversight_review.ops
        self.bridge = self.oversight_review.bridge
        self.scan_supervisions = {}
        self.dispute_reviews = {}
        self.escalation_reviews = {}
        self.extension_reviews = {}
        self.amount_supervisions = {}
        self.handover_supervisions = {}
        self._audit = []
        self._seq = 0

    def _log(self, action, ref, actor, detail_hash=""):
        self._seq += 1
        prev = self._audit[-1]["hash"] if self._audit else "genesis"
        row = {"seq": self._seq, "ts": int(self.clock()),
               "action": action, "ref": ref, "actor": actor,
               "detail_hash": detail_hash, "prev": prev}
        row["hash"] = _h(row)
        self._audit.append(row)
        return row

    def verify_audit(self) -> bool:
        prev = "genesis"
        for row in self._audit:
            body = {k: row[k] for k in
                    ("seq", "ts", "action", "ref", "actor",
                     "detail_hash", "prev")}
            if row["prev"] != prev or _h(body) != row["hash"]:
                return False
            prev = row["hash"]
        return True

    @staticmethod
    def _require_human(actor, actor_kind):
        if actor_kind != "human" or not actor:
            raise PermissionError("human-only; money/penalty "
                                  "never AI-final")

    @staticmethod
    def _require_evidence(evidence_hash):
        if not evidence_hash:
            raise ValueError("evidence hash required")

    # ---------- 扫描闭环监督（监督不洗白 late） ----------
    def supervise_scan_closure(self, index, *, supervisor,
                               evidence_hash, actor_kind="human"):
        self._require_human(supervisor, actor_kind)
        rev8 = self.oversight_review.scan_reviews.get(index)
        if rev8 is None:
            raise ValueError("supervise only reviewed late scan")
        comp = self.assurance.scan_completions[index]
        review = self.supervision.scan_reviews[index]
        sup = self.oversight.scan_supervisions[index]
        if supervisor in (comp["actor"], review["reviewer"],
                          sup["supervisor"], rev8["reviewer"]):
            raise PermissionError(
                "supervisor must differ from registrar/reviewer/"
                "supervisor/closure-reviewer")
        self._require_evidence(evidence_hash)
        if index in self.scan_supervisions:
            raise ValueError("scan closure already supervised")
        row = {"index": index, "supervisor": supervisor,
               "evidence_hash": evidence_hash, "late": True,
               "late_seconds": comp["late_seconds"],
               "note": "监督不改逾期记录"}
        self.scan_supervisions[index] = row
        self._log("scan_closure_supervision", str(index), supervisor,
                  evidence_hash)
        return dict(row)

    def unsupervised_scan_closures(self):
        return [{"index": i, "reviewer": r["reviewer"],
                 "late_seconds": r["late_seconds"]}
                for i, r in
                self.oversight_review.scan_reviews.items()
                if i not in self.scan_supervisions]

    # ---------- 争议监督复核（复核不转已核验） ----------
    def review_dispute_supervision(self, month, *, reviewer,
                                   evidence_hash,
                                   actor_kind="human"):
        self._require_human(reviewer, actor_kind)
        sup = self.oversight_review.dispute_supervisions.get(month)
        if sup is None:
            raise ValueError("review only supervised dispute")
        dispute = self.supervision.receipt_disputes[month]
        receipt = self.assurance.publish_receipts[month]
        review = self.oversight.dispute_reviews[month]
        if reviewer in (dispute["actor"], dispute["resolver"],
                        receipt["actor"], receipt["reviewer"],
                        review["reviewer"], sup["supervisor"]):
            raise PermissionError(
                "reviewer must differ from opener/resolver/"
                "registrar/receipt-reviewer/reviewer/supervisor")
        self._require_evidence(evidence_hash)
        if month in self.dispute_reviews:
            raise ValueError("dispute supervision already reviewed")
        row = {"month": month, "reviewer": reviewer,
               "evidence_hash": evidence_hash,
               "channel_verified_by_prototype": False,
               "amount": None,
               "note": "复核登记不等于回执转已核验"}
        self.dispute_reviews[month] = row
        self._log("dispute_supervision_review", month, reviewer,
                  evidence_hash)
        return dict(row)

    # ---------- 升级监督复核（未关闭如实不过） ----------
    def review_escalation_supervision(
            self, proposal_id, *, reviewer, evidence_hash,
            actor_kind="human"):
        self._require_human(reviewer, actor_kind)
        sup = self.oversight_review.escalation_supervisions.get(
            proposal_id)
        if sup is None:
            raise ValueError("review only supervised escalation")
        esc = self.oversight.tracking_escalations[proposal_id]
        tracking = self.supervision.retest_trackings[proposal_id]
        if reviewer in (esc["actor"], esc["confirmer"],
                        tracking["opener"], tracking["claimer"],
                        sup["supervisor"]):
            raise PermissionError(
                "reviewer must differ from escalator/confirmer/"
                "opener/claimer/supervisor")
        self._require_evidence(evidence_hash)
        if proposal_id in self.escalation_reviews:
            raise ValueError("escalation supervision already "
                             "reviewed")
        unclosed = tracking["status"] != "closed"
        row = {"proposal_id": proposal_id, "reviewer": reviewer,
               "evidence_hash": evidence_hash,
               "tracking_unclosed": unclosed,
               "verdict": "不过" if unclosed else "过",
               "fixed_claimed": False, "auto_switch": False,
               "note": "复核只报，不关闭跟踪不冒充已修复"}
        self.escalation_reviews[proposal_id] = row
        self._log("escalation_supervision_review", proposal_id,
                  reviewer, evidence_hash)
        return dict(row)

    # ---------- 延期监督复核（was_overdue 留痕） ----------
    def review_extension_supervision(self, extension_id, *,
                                     reviewer, evidence_hash,
                                     now=None, actor_kind="human"):
        self._require_human(reviewer, actor_kind)
        sup = self.oversight_review.extension_supervisions.get(
            extension_id)
        if sup is None:
            raise ValueError("review only supervised extension")
        ext = self.supervision.action_extensions[extension_id]
        action = self.assurance.review_actions[ext["action_id"]]
        review = self.oversight.extension_reviews[extension_id]
        if reviewer in (ext["proposer"], ext["approver"],
                        action["owner"], review["reviewer"],
                        sup["supervisor"]):
            raise PermissionError(
                "reviewer must differ from proposer/approver/"
                "owner/reviewer/supervisor")
        self._require_evidence(evidence_hash)
        if extension_id in self.extension_reviews:
            raise ValueError("extension supervision already "
                             "reviewed")
        now = self.clock() if now is None else now
        still_overdue = action["status"] == "open" and \
            now > action["due_ts"]
        row = {"extension_id": extension_id, "reviewer": reviewer,
               "evidence_hash": evidence_hash,
               "was_overdue": ext["was_overdue"],
               "still_overdue": still_overdue,
               "verdict": "不过" if still_overdue else "过",
               "note": "复核不改延期与逾期记录"}
        self.extension_reviews[extension_id] = row
        self._log("extension_supervision_review", extension_id,
                  reviewer, evidence_hash)
        return dict(row)

    # ---------- 金额闭环监督（监督不开通） ----------
    def supervise_amount_closure(self, decision_id, *, supervisor,
                                 evidence_hash,
                                 actor_kind="human"):
        self._require_human(supervisor, actor_kind)
        rev8 = self.oversight_review.amount_reviews.get(decision_id)
        if rev8 is None:
            raise ValueError("supervise only reviewed followup")
        followup = self.assurance.amount_followups[decision_id]
        review = self.supervision.amount_followup_reviews[
            decision_id]
        sup = self.oversight.amount_supervisions[decision_id]
        if supervisor in (followup["actor"], followup["closer"],
                          review["reviewer"], sup["supervisor"],
                          rev8["reviewer"]):
            raise PermissionError(
                "supervisor must differ from registrar/closer/"
                "reviewer/supervisor/closure-reviewer")
        self._require_evidence(evidence_hash)
        if decision_id in self.amount_supervisions:
            raise ValueError("amount closure already supervised")
        row = {"decision_id": decision_id, "supervisor": supervisor,
               "evidence_hash": evidence_hash, "amount": None,
               "applied": False,
               "note": "监督登记不等于开通，支付施工属保留域"}
        self.amount_supervisions[decision_id] = row
        self._log("amount_closure_supervision", decision_id,
                  supervisor, evidence_hash)
        return dict(row)

    # ---------- 交接闭环监督（监督不改节律） ----------
    def supervise_handover_closure(self, index, *, supervisor,
                                   evidence_hash,
                                   actor_kind="human"):
        self._require_human(supervisor, actor_kind)
        rev8 = self.oversight_review.handover_reviews.get(index)
        if rev8 is None:
            raise ValueError("supervise only reviewed disposition")
        disp = self.supervision.handover_dispositions[index]
        sup = self.oversight.handover_supervisions[index]
        if supervisor in (disp["actor"], disp["reviewer"],
                          sup["supervisor"], rev8["reviewer"]):
            raise PermissionError(
                "supervisor must differ from registrar/reviewer/"
                "supervisor/closure-reviewer")
        self._require_evidence(evidence_hash)
        if index in self.handover_supervisions:
            raise ValueError("handover closure already supervised")
        row = {"index": index, "supervisor": supervisor,
               "evidence_hash": evidence_hash,
               "overdue_seconds": disp["overdue_seconds"],
               "auto_schedule": False, "auto_claim": False,
               "note": "监督不改变节律实况"}
        self.handover_supervisions[index] = row
        self._log("handover_closure_supervision", str(index),
                  supervisor, evidence_hash)
        return dict(row)

    # ---------- 容量 / 闭环复核包 / 检查点 / 排水 ----------
    def capacity_budget(self, **kw):
        return self.oversight_review.capacity_budget(**kw)

    def closure_review_pack(self, now=None, *,
                            scan_interval_seconds=None,
                            handover_interval_seconds=None):
        now = self.clock() if now is None else now
        base = self.oversight_review.oversight_review_pack(
            now, scan_interval_seconds=scan_interval_seconds,
            handover_interval_seconds=handover_interval_seconds)
        unsupervised_scans = self.unsupervised_scan_closures()
        unreviewed_disputes = [
            m for m in
            self.oversight_review.dispute_supervisions
            if m not in self.dispute_reviews]
        unclosed_escalations = [
            pid for pid, r in self.escalation_reviews.items()
            if r["tracking_unclosed"]]
        items = {"oversight_review": base["verdict"],
                 "unsupervised_scan_closures":
                     "不过" if unsupervised_scans else "过",
                 "unreviewed_dispute_supervisions":
                     "不过" if unreviewed_disputes else "过",
                 "unclosed_reviewed_escalations":
                     "不过" if unclosed_escalations else "过"}
        if "不过" in items.values():
            verdict = "不过"
        elif "待补" in items.values():
            verdict = "待补"
        else:
            verdict = "过"
        pack = {"ts": int(now), "verdict": verdict, "items": items,
                "oversight_review": base,
                "unsupervised_scan_closures": unsupervised_scans,
                "unreviewed_dispute_supervisions":
                    unreviewed_disputes,
                "unclosed_reviewed_escalations":
                    unclosed_escalations,
                "amount": None, "ai_final_money": False,
                "ai_final_penalty": False,
                "policy_version": POLICY_VERSION}
        pack["hash"] = _h({k: pack[k] for k in
                           ("ts", "verdict", "items")})
        return pack

    def checkpoint(self) -> str:
        state = {"oversight_review":
                     self.oversight_review.checkpoint(),
                 "scan_supervisions":
                     copy.deepcopy(self.scan_supervisions),
                 "dispute_reviews":
                     copy.deepcopy(self.dispute_reviews),
                 "escalation_reviews":
                     copy.deepcopy(self.escalation_reviews),
                 "extension_reviews":
                     copy.deepcopy(self.extension_reviews),
                 "amount_supervisions":
                     copy.deepcopy(self.amount_supervisions),
                 "handover_supervisions":
                     copy.deepcopy(self.handover_supervisions),
                 "audit": copy.deepcopy(self._audit),
                 "seq": self._seq}
        return json.dumps({"state": state, "hash": _h(state)},
                          ensure_ascii=False, sort_keys=True)

    @classmethod
    def restore(cls, blob, *, commons=None, service=None,
                clock=None):
        snap = json.loads(blob)
        if _h(snap["state"]) != snap["hash"]:
            raise ValueError("checkpoint tampered")
        s = snap["state"]
        oversight_review = EcoServiceOversightReview.restore(
            s["oversight_review"], commons=commons,
            service=service, clock=clock)
        out = cls(oversight_review=oversight_review, clock=clock)
        out.scan_supervisions = {int(k): v for k, v in
                                 s["scan_supervisions"].items()}
        out.dispute_reviews = s["dispute_reviews"]
        out.escalation_reviews = s["escalation_reviews"]
        out.extension_reviews = s["extension_reviews"]
        out.amount_supervisions = s["amount_supervisions"]
        out.handover_supervisions = {
            int(k): v for k, v in
            s["handover_supervisions"].items()}
        out._audit = s["audit"]
        out._seq = s["seq"]
        if not out.verify_audit():
            raise ValueError("audit chain broken after restore")
        return out

    def drain_audit(self, cursor=0):
        rows = [{"event_id": f"eco-service9:{r['seq']}",
                 "organ": "eco-service9", "action": r["action"],
                 "ref": r["ref"], "actor": r["actor"],
                 "detail_hash": r["detail_hash"], "hash": r["hash"]}
                for r in self._audit if r["seq"] > cursor]
        new_cursor = self._audit[-1]["seq"] if self._audit else cursor
        return rows, new_cursor
