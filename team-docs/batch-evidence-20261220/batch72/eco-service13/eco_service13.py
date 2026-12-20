"""生态客服十三 · 跨域桥保障监督复核闭环收口复核监督复核监督样机（本地未部署）。

承 batch71 eco-service12 收口复核监督复核层真器官 import 串联，不重写：
十二代管扫描监督复核/争议复核监督/升级复核监督/延期复核监督/
金额监督复核/交接监督复核；本层补第十三层监督，逐项对十二代面——
- 扫描复核监督：已复核 late 须第九真人（异于登记/复核/监督/八代
  复核/九代监督/十代复核/十一代监督/十二代复核人）监督+证据哈希，
  未监督逐项报偏差判不过，监督不改 late 不洗白。
- 争议监督复核：已监督争议处置须异于开案/处置/回执登记/回执复核/
  处置复核/监督/九代复核/十代监督/十一代复核/十二代监督人复核，
  复核不转已核验、amount None。
- 升级监督复核：已监督升级须异于升级/确认/开案/认领/监督/九代
  复核/十代监督/十一代复核/十二代监督人复核，跟踪未关闭如实判
  不过，不冒充已修复、只报不切换。
- 延期监督复核：已监督延期须异于提案/批准/负责人/复核/监督/九代
  复核/十代监督/十一代复核/十二代监督人复核，was_overdue 留痕，
  仍逾期如实判不过。
- 金额复核监督：已复核金额跟踪须异于登记/关闭/复核/监督/八代复核/
  九代监督/十代复核/十一代监督/十二代复核人监督，监督不开通
  amount 仍 None、不接支付。
- 交接复核监督：已复核处置须异于登记/复核/监督/八代复核/九代监督/
  十代复核/十一代监督/十二代复核人监督，监督不改变节律实况、
  不自动排班/认领。
- 收口复核监督复核监督包哈希封存正文不入包，不过优先、待补次之、
  缺真值不填零；检查点含十二代全状态（深拷贝防活引用污染）、篡改
  拒恢复；审计哈希链排水 eco-service13:<seq> 游标幂等。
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
for _p in ("../../batch71/eco-service12",
           "../../batch70/eco-service11",
           "../../batch68/eco-service10",
           "../../batch66/eco-service9", "../../batch63/eco-service8",
           "../../batch61/eco-service7", "../../batch59/eco-service6",
           "../../batch57/eco-service5", "../../batch54/eco-service4",
           "../../batch51/eco-service3", "../../batch48/eco-service2",
           "../../batch45/eco-service1"):
    sys.path.insert(0, os.path.normpath(os.path.join(_HERE, _p)))

from eco_service12 import (  # noqa: E402
    EcoServiceClosureSupervisionReviewSupervision)

POLICY_VERSION = "eco-service13-v1"


def _h(obj) -> str:
    return hashlib.sha256(
        json.dumps(obj, sort_keys=True, ensure_ascii=False,
                   default=str).encode("utf-8")).hexdigest()


class EcoServiceClosureSupervisionReviewSupervisionReview:
    """桥保障监督复核闭环收口复核监督复核监督层。生产须换真鉴权、真
    值班表/通知通道、节律真挂载，并先算 D1 读写预算。"""

    def __init__(self, closure_supervision_review_supervision=None,
                 clock=None):
        self.clock = clock or time.time
        self.closure_supervision_review_supervision = \
            closure_supervision_review_supervision or \
            EcoServiceClosureSupervisionReviewSupervision(
                clock=self.clock)
        csrs = self.closure_supervision_review_supervision
        self.closure_supervision_review = \
            csrs.closure_supervision_review
        self.closure_supervision = csrs.closure_supervision
        self.closure_review = csrs.closure_review
        self.oversight_review = csrs.oversight_review
        self.oversight = csrs.oversight
        self.supervision = csrs.supervision
        self.assurance = csrs.assurance
        self.closeout = csrs.closeout
        self.gov = csrs.gov
        self.ops = csrs.ops
        self.bridge = csrs.bridge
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

    # ---------- 扫描复核监督（监督不洗白 late） ----------
    def supervise_scan_review(self, index, *, supervisor,
                              evidence_hash, actor_kind="human"):
        self._require_human(supervisor, actor_kind)
        rev12 = self.closure_supervision_review_supervision. \
            scan_reviews.get(index)
        if rev12 is None:
            raise ValueError("supervise only reviewed late scan")
        comp = self.assurance.scan_completions[index]
        review = self.supervision.scan_reviews[index]
        sup = self.oversight.scan_supervisions[index]
        rev8 = self.oversight_review.scan_reviews[index]
        sup9 = self.closure_review.scan_supervisions[index]
        rev10 = self.closure_supervision.scan_reviews[index]
        sup11 = self.closure_supervision_review. \
            scan_supervisions[index]
        if supervisor in (comp["actor"], review["reviewer"],
                          sup["supervisor"], rev8["reviewer"],
                          sup9["supervisor"], rev10["reviewer"],
                          sup11["supervisor"], rev12["reviewer"]):
            raise PermissionError(
                "supervisor must differ from registrar/reviewer/"
                "supervisor/closure-reviewer/closure-supervisor/"
                "closure-review-reviewer/closure-review-"
                "supervisor/closure-supervision-reviewer")
        self._require_evidence(evidence_hash)
        if index in self.scan_supervisions:
            raise ValueError("scan review already supervised")
        row = {"index": index, "supervisor": supervisor,
               "evidence_hash": evidence_hash, "late": True,
               "late_seconds": comp["late_seconds"],
               "note": "监督不改逾期记录"}
        self.scan_supervisions[index] = row
        self._log("scan_review_supervision", str(index),
                  supervisor, evidence_hash)
        return dict(row)

    def unsupervised_scan_reviews(self):
        return [{"index": i, "reviewer": r["reviewer"],
                 "late_seconds": r["late_seconds"]}
                for i, r in self.
                closure_supervision_review_supervision.
                scan_reviews.items()
                if i not in self.scan_supervisions]

    # ---------- 争议监督复核（复核不转已核验） ----------
    def review_dispute_supervision(self, month, *, reviewer,
                                   evidence_hash,
                                   actor_kind="human"):
        self._require_human(reviewer, actor_kind)
        sup12 = self.closure_supervision_review_supervision. \
            dispute_supervisions.get(month)
        if sup12 is None:
            raise ValueError("review only supervised dispute")
        dispute = self.supervision.receipt_disputes[month]
        receipt = self.assurance.publish_receipts[month]
        review = self.oversight.dispute_reviews[month]
        sup = self.oversight_review.dispute_supervisions[month]
        rev9 = self.closure_review.dispute_reviews[month]
        sup10 = self.closure_supervision.dispute_supervisions[month]
        rev11 = self.closure_supervision_review. \
            dispute_reviews[month]
        if reviewer in (dispute["actor"], dispute["resolver"],
                        receipt["actor"], receipt["reviewer"],
                        review["reviewer"], sup["supervisor"],
                        rev9["reviewer"], sup10["supervisor"],
                        rev11["reviewer"], sup12["supervisor"]):
            raise PermissionError(
                "reviewer must differ from opener/resolver/"
                "registrar/receipt-reviewer/reviewer/supervisor/"
                "closure-reviewer/closure-supervisor/"
                "closure-supervision-reviewer/"
                "closure-supervision-supervisor")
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
    def review_escalation_supervision(self, proposal_id, *,
                                      reviewer, evidence_hash,
                                      actor_kind="human"):
        self._require_human(reviewer, actor_kind)
        sup12 = self.closure_supervision_review_supervision. \
            escalation_supervisions.get(proposal_id)
        if sup12 is None:
            raise ValueError("review only supervised escalation")
        esc = self.oversight.tracking_escalations[proposal_id]
        tracking = self.supervision.retest_trackings[proposal_id]
        sup = self.oversight_review.escalation_supervisions[
            proposal_id]
        rev9 = self.closure_review.escalation_reviews[proposal_id]
        sup10 = self.closure_supervision.escalation_supervisions[
            proposal_id]
        rev11 = self.closure_supervision_review. \
            escalation_reviews[proposal_id]
        if reviewer in (esc["actor"], esc["confirmer"],
                        tracking["opener"], tracking["claimer"],
                        sup["supervisor"], rev9["reviewer"],
                        sup10["supervisor"], rev11["reviewer"],
                        sup12["supervisor"]):
            raise PermissionError(
                "reviewer must differ from escalator/confirmer/"
                "opener/claimer/supervisor/closure-reviewer/"
                "closure-supervisor/closure-supervision-"
                "reviewer/closure-supervision-supervisor")
        self._require_evidence(evidence_hash)
        if proposal_id in self.escalation_reviews:
            raise ValueError("escalation supervision already reviewed")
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
        sup12 = self.closure_supervision_review_supervision. \
            extension_supervisions.get(extension_id)
        if sup12 is None:
            raise ValueError("review only supervised extension")
        ext = self.supervision.action_extensions[extension_id]
        action = self.assurance.review_actions[ext["action_id"]]
        review = self.oversight.extension_reviews[extension_id]
        sup = self.oversight_review.extension_supervisions[
            extension_id]
        rev9 = self.closure_review.extension_reviews[extension_id]
        sup10 = self.closure_supervision.extension_supervisions[
            extension_id]
        rev11 = self.closure_supervision_review. \
            extension_reviews[extension_id]
        if reviewer in (ext["proposer"], ext["approver"],
                        action["owner"], review["reviewer"],
                        sup["supervisor"], rev9["reviewer"],
                        sup10["supervisor"], rev11["reviewer"],
                        sup12["supervisor"]):
            raise PermissionError(
                "reviewer must differ from proposer/approver/"
                "owner/reviewer/supervisor/closure-reviewer/"
                "closure-supervisor/closure-supervision-"
                "reviewer/closure-supervision-supervisor")
        self._require_evidence(evidence_hash)
        if extension_id in self.extension_reviews:
            raise ValueError("extension supervision already reviewed")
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

    # ---------- 金额复核监督（监督不开通） ----------
    def supervise_amount_review(self, decision_id, *, supervisor,
                                evidence_hash,
                                actor_kind="human"):
        self._require_human(supervisor, actor_kind)
        rev12 = self.closure_supervision_review_supervision. \
            amount_reviews.get(decision_id)
        if rev12 is None:
            raise ValueError("supervise only reviewed followup")
        followup = self.assurance.amount_followups[decision_id]
        review = self.supervision.amount_followup_reviews[
            decision_id]
        sup = self.oversight.amount_supervisions[decision_id]
        rev8 = self.oversight_review.amount_reviews[decision_id]
        sup9 = self.closure_review.amount_supervisions[decision_id]
        rev10 = self.closure_supervision.amount_reviews[decision_id]
        sup11 = self.closure_supervision_review. \
            amount_supervisions[decision_id]
        if supervisor in (followup["actor"], followup["closer"],
                          review["reviewer"], sup["supervisor"],
                          rev8["reviewer"], sup9["supervisor"],
                          rev10["reviewer"], sup11["supervisor"],
                          rev12["reviewer"]):
            raise PermissionError(
                "supervisor must differ from registrar/closer/"
                "reviewer/supervisor/closure-reviewer/"
                "closure-supervisor/closure-review-reviewer/"
                "closure-review-supervisor/"
                "closure-supervision-reviewer")
        self._require_evidence(evidence_hash)
        if decision_id in self.amount_supervisions:
            raise ValueError("amount review already supervised")
        row = {"decision_id": decision_id, "supervisor": supervisor,
               "evidence_hash": evidence_hash, "amount": None,
               "applied": False,
               "note": "监督登记不等于开通，支付施工属保留域"}
        self.amount_supervisions[decision_id] = row
        self._log("amount_review_supervision", decision_id,
                  supervisor, evidence_hash)
        return dict(row)

    # ---------- 交接复核监督（监督不改节律） ----------
    def supervise_handover_review(self, index, *, supervisor,
                                  evidence_hash,
                                  actor_kind="human"):
        self._require_human(supervisor, actor_kind)
        rev12 = self.closure_supervision_review_supervision. \
            handover_reviews.get(index)
        if rev12 is None:
            raise ValueError("supervise only reviewed disposition")
        disp = self.supervision.handover_dispositions[index]
        sup = self.oversight.handover_supervisions[index]
        rev8 = self.oversight_review.handover_reviews[index]
        sup9 = self.closure_review.handover_supervisions[index]
        rev10 = self.closure_supervision.handover_reviews[index]
        sup11 = self.closure_supervision_review. \
            handover_supervisions[index]
        if supervisor in (disp["actor"], disp["reviewer"],
                          sup["supervisor"], rev8["reviewer"],
                          sup9["supervisor"], rev10["reviewer"],
                          sup11["supervisor"], rev12["reviewer"]):
            raise PermissionError(
                "supervisor must differ from registrar/reviewer/"
                "supervisor/closure-reviewer/closure-supervisor/"
                "closure-review-reviewer/closure-review-"
                "supervisor/closure-supervision-reviewer")
        self._require_evidence(evidence_hash)
        if index in self.handover_supervisions:
            raise ValueError("handover review already supervised")
        row = {"index": index, "supervisor": supervisor,
               "evidence_hash": evidence_hash,
               "overdue_seconds": disp["overdue_seconds"],
               "auto_schedule": False, "auto_claim": False,
               "note": "监督不改变节律实况"}
        self.handover_supervisions[index] = row
        self._log("handover_review_supervision", str(index),
                  supervisor, evidence_hash)
        return dict(row)

    # ---------- 容量 / 收口复核监督复核监督包 / 检查点 / 排水 ----------
    def capacity_budget(self, **kw):
        return self.closure_supervision_review_supervision. \
            capacity_budget(**kw)

    def closure_supervision_review_supervision_review_pack(
            self, now=None, *, scan_interval_seconds=None,
            handover_interval_seconds=None):
        now = self.clock() if now is None else now
        base = self.closure_supervision_review_supervision. \
            closure_supervision_review_supervision_pack(
                now, scan_interval_seconds=scan_interval_seconds,
                handover_interval_seconds=handover_interval_seconds)
        unsupervised_scans = self.unsupervised_scan_reviews()
        unreviewed_disputes = [
            m for m in self.
            closure_supervision_review_supervision.
            dispute_supervisions
            if m not in self.dispute_reviews]
        unclosed_escalations = [
            pid for pid, r in self.escalation_reviews.items()
            if r["tracking_unclosed"]]
        items = {"closure_supervision_review_supervision":
                     base["verdict"],
                 "unsupervised_scan_reviews":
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
                "closure_supervision_review_supervision": base,
                "unsupervised_scan_reviews": unsupervised_scans,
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
        state = {"closure_supervision_review_supervision":
                     self.closure_supervision_review_supervision.
                     checkpoint(),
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
        csrs = EcoServiceClosureSupervisionReviewSupervision. \
            restore(
                s["closure_supervision_review_supervision"],
                commons=commons, service=service, clock=clock)
        out = cls(
            closure_supervision_review_supervision=csrs,
            clock=clock)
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
        rows = [{"event_id": f"eco-service13:{r['seq']}",
                 "organ": "eco-service13", "action": r["action"],
                 "ref": r["ref"], "actor": r["actor"],
                 "detail_hash": r["detail_hash"], "hash": r["hash"]}
                for r in self._audit if r["seq"] > cursor]
        new_cursor = self._audit[-1]["seq"] if self._audit else cursor
        return rows, new_cursor
