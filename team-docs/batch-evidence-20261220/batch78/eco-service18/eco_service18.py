"""生态客服十八 · 跨域桥保障监督复核闭环收口复核样机（本地未部署）。

承 batch77 eco-service18 真器官 import 串联，不重写，补第十八层：
扫描监督复核（第十四真人、late 不洗白）、争议复核监督（不转已核验、
amount=None）、升级复核监督（未关闭如实不过、不冒充已修复）、
延期复核监督（was_overdue 留痕）、金额监督复核（不开通、不接支付）、
交接监督复核（不改节律、不自动排班/认领）、收口包哈希封存
（不过优先、待补次之、缺真值不填零）、检查点含十七代全状态
深拷贝、篡改拒恢复、审计排水 eco-service18:<seq> 游标幂等。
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
for _p in ("../../batch77/eco-service17",
           "../../batch75/eco-service16",
           "../../batch74/eco-service15",
           "../../batch73/eco-service14",
           "../../batch72/eco-service13",
           "../../batch71/eco-service12",
           "../../batch70/eco-service11",
           "../../batch68/eco-service10",
           "../../batch66/eco-service9", "../../batch63/eco-service8",
           "../../batch61/eco-service7", "../../batch59/eco-service6",
           "../../batch57/eco-service5", "../../batch54/eco-service4",
           "../../batch51/eco-service3", "../../batch48/eco-service2",
           "../../batch45/eco-service1"):
    sys.path.insert(0, os.path.normpath(os.path.join(_HERE, _p)))

from eco_service17 import (  # noqa: E402
    EcoServiceClosureSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReview)

POLICY_VERSION = "eco-service18-v1"
_BASE = "closure_supervision_review_supervision_review_supervision_review_supervision_review"


def _h(obj) -> str:
    return hashlib.sha256(
        json.dumps(obj, sort_keys=True, ensure_ascii=False,
                   default=str).encode("utf-8")).hexdigest()


class EcoServiceClosureSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervision:
    """桥保障第十八层。生产须换真鉴权、真值班表/通知通道、
    节律真挂载，并先算 D1 读写预算。"""

    def __init__(self, base=None, clock=None, **kw):
        if base is None:
            base = kw.pop(_BASE, None)
        if kw:
            raise TypeError(f"unexpected kwargs {list(kw)}")
        self.clock = clock or time.time
        self.base = base or \
            EcoServiceClosureSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReview(
                clock=self.clock)
        setattr(self, _BASE, self.base)
        b = self.base
        self.closure_supervision_review_supervision_review_supervision_review = \
            b.closure_supervision_review_supervision_review_supervision_review
        self.closure_supervision_review_supervision_review_supervision = \
            b.closure_supervision_review_supervision_review_supervision
        self.closure_supervision_review_supervision_review = \
            b.closure_supervision_review_supervision_review
        self.closure_supervision_review_supervision = \
            b.closure_supervision_review_supervision
        self.closure_supervision_review = b.closure_supervision_review
        self.closure_supervision = b.closure_supervision
        self.closure_review = b.closure_review
        self.oversight_review = b.oversight_review
        self.oversight = b.oversight
        self.supervision = b.supervision
        self.assurance = b.assurance
        self.closeout = b.closeout
        self.gov = b.gov
        self.ops = b.ops
        self.bridge = b.bridge
        self.scan_reviews = {}
        self.dispute_supervisions = {}
        self.escalation_supervisions = {}
        self.extension_supervisions = {}
        self.amount_reviews = {}
        self.handover_reviews = {}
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

    def _gate(self, actor, actor_kind, prior, evidence_hash,
              store, key, dup_msg):
        self._require_human(actor, actor_kind)
        if actor in prior:
            raise PermissionError("actor must differ from all "
                                  "prior actors")
        self._require_evidence(evidence_hash)
        if key in store:
            raise ValueError(dup_msg)

    def review_scan_supervision(self, index, *, reviewer,
                              evidence_hash, actor_kind="human"):
        sup17 = self.base.scan_supervisions.get(index)
        if sup17 is None:
            raise ValueError("review only supervised late scan")
        comp = self.assurance.scan_completions[index]
        b = self.base
        prior = (comp["actor"],
                 self.supervision.scan_reviews[index]["reviewer"],
                 self.oversight.scan_supervisions[index]["supervisor"],
                 self.oversight_review.scan_reviews[index]["reviewer"],
                 self.closure_review.scan_supervisions[index]["supervisor"],
                 self.closure_supervision.scan_reviews[index]["reviewer"],
                 self.closure_supervision_review.scan_supervisions[index]["supervisor"],
                 self.closure_supervision_review_supervision.scan_reviews[index]["reviewer"],
                 self.closure_supervision_review_supervision_review.scan_supervisions[index]["supervisor"],
                 b.closure_supervision_review_supervision_review_supervision.scan_reviews[index]["reviewer"],
                 b.base.base.scan_supervisions[index]["supervisor"],
                 b.base.scan_reviews[index]["reviewer"],
                 sup17["supervisor"])
        self._gate(reviewer, actor_kind, prior, evidence_hash,
                   self.scan_reviews, index,
                   "scan supervision already reviewed")
        row = {"index": index, "reviewer": reviewer,
               "evidence_hash": evidence_hash, "late": True,
               "late_seconds": comp["late_seconds"],
               "note": "复核不改逾期记录"}
        self.scan_reviews[index] = row
        self._log("scan_supervision_review", str(index),
                  reviewer, evidence_hash)
        return dict(row)

    def unreviewed_scan_supervisions(self):
        return [{"index": i, "supervisor": r["supervisor"],
                 "late_seconds": r["late_seconds"]}
                for i, r in self.base.scan_supervisions.items()
                if i not in self.scan_reviews]

    def supervise_dispute_review(self, month, *, supervisor,
                                   evidence_hash, actor_kind="human"):
        rev17 = self.base.dispute_reviews.get(month)
        if rev17 is None:
            raise ValueError("supervise only reviewed dispute")
        dispute = self.supervision.receipt_disputes[month]
        receipt = self.assurance.publish_receipts[month]
        b = self.base
        prior = (dispute["actor"], dispute["resolver"],
                 receipt["actor"], receipt["reviewer"],
                 self.oversight.dispute_reviews[month]["reviewer"],
                 self.oversight_review.dispute_supervisions[month]["supervisor"],
                 self.closure_review.dispute_reviews[month]["reviewer"],
                 self.closure_supervision.dispute_supervisions[month]["supervisor"],
                 self.closure_supervision_review.dispute_reviews[month]["reviewer"],
                 self.closure_supervision_review_supervision.dispute_supervisions[month]["supervisor"],
                 self.closure_supervision_review_supervision_review.dispute_reviews[month]["reviewer"],
                 b.closure_supervision_review_supervision_review_supervision.dispute_supervisions[month]["supervisor"],
                 b.base.base.dispute_reviews[month]["reviewer"],
                 b.base.dispute_supervisions[month]["supervisor"],
                 rev17["reviewer"])
        self._gate(supervisor, actor_kind, prior, evidence_hash,
                   self.dispute_supervisions, month,
                   "dispute review already supervised")
        row = {"month": month, "supervisor": supervisor,
               "evidence_hash": evidence_hash,
               "channel_verified_by_prototype": False,
               "amount": None,
               "note": "监督登记不等于回执转已核验"}
        self.dispute_supervisions[month] = row
        self._log("dispute_review_supervision", month, supervisor,
                  evidence_hash)
        return dict(row)

    def supervise_escalation_review(self, proposal_id, *,
                                      supervisor, evidence_hash,
                                      actor_kind="human"):
        rev17 = self.base.escalation_reviews.get(proposal_id)
        if rev17 is None:
            raise ValueError("supervise only reviewed escalation")
        esc = self.oversight.tracking_escalations[proposal_id]
        tracking = self.supervision.retest_trackings[proposal_id]
        b = self.base
        prior = (esc["actor"], esc["confirmer"],
                 tracking["opener"], tracking["claimer"],
                 self.oversight_review.escalation_supervisions[proposal_id]["supervisor"],
                 self.closure_review.escalation_reviews[proposal_id]["reviewer"],
                 self.closure_supervision.escalation_supervisions[proposal_id]["supervisor"],
                 self.closure_supervision_review.escalation_reviews[proposal_id]["reviewer"],
                 self.closure_supervision_review_supervision.escalation_supervisions[proposal_id]["supervisor"],
                 self.closure_supervision_review_supervision_review.escalation_reviews[proposal_id]["reviewer"],
                 b.closure_supervision_review_supervision_review_supervision.escalation_supervisions[proposal_id]["supervisor"],
                 b.base.base.escalation_reviews[proposal_id]["reviewer"],
                 b.base.escalation_supervisions[proposal_id]["supervisor"],
                 rev17["reviewer"])
        self._gate(supervisor, actor_kind, prior, evidence_hash,
                   self.escalation_supervisions, proposal_id,
                   "escalation review already supervised")
        unclosed = tracking["status"] != "closed"
        row = {"proposal_id": proposal_id, "supervisor": supervisor,
               "evidence_hash": evidence_hash,
               "tracking_unclosed": unclosed,
               "verdict": "不过" if unclosed else "过",
               "fixed_claimed": False, "auto_switch": False,
               "note": "监督只报，不关闭跟踪不冒充已修复"}
        self.escalation_supervisions[proposal_id] = row
        self._log("escalation_review_supervision", proposal_id,
                  supervisor, evidence_hash)
        return dict(row)

    def supervise_extension_review(self, extension_id, *,
                                     supervisor, evidence_hash,
                                     now=None, actor_kind="human"):
        rev17 = self.base.extension_reviews.get(extension_id)
        if rev17 is None:
            raise ValueError("supervise only reviewed extension")
        ext = self.supervision.action_extensions[extension_id]
        action = self.assurance.review_actions[ext["action_id"]]
        b = self.base
        prior = (ext["proposer"], ext["approver"], action["owner"],
                 self.oversight.extension_reviews[extension_id]["reviewer"],
                 self.oversight_review.extension_supervisions[extension_id]["supervisor"],
                 self.closure_review.extension_reviews[extension_id]["reviewer"],
                 self.closure_supervision.extension_supervisions[extension_id]["supervisor"],
                 self.closure_supervision_review.extension_reviews[extension_id]["reviewer"],
                 self.closure_supervision_review_supervision.extension_supervisions[extension_id]["supervisor"],
                 self.closure_supervision_review_supervision_review.extension_reviews[extension_id]["reviewer"],
                 b.closure_supervision_review_supervision_review_supervision.extension_supervisions[extension_id]["supervisor"],
                 b.base.base.extension_reviews[extension_id]["reviewer"],
                 b.base.extension_supervisions[extension_id]["supervisor"],
                 rev17["reviewer"])
        self._gate(supervisor, actor_kind, prior, evidence_hash,
                   self.extension_supervisions, extension_id,
                   "extension review already supervised")
        now = self.clock() if now is None else now
        still_overdue = action["status"] == "open" and \
            now > action["due_ts"]
        row = {"extension_id": extension_id, "supervisor": supervisor,
               "evidence_hash": evidence_hash,
               "was_overdue": ext["was_overdue"],
               "still_overdue": still_overdue,
               "verdict": "不过" if still_overdue else "过",
               "note": "监督不改延期与逾期记录"}
        self.extension_supervisions[extension_id] = row
        self._log("extension_review_supervision", extension_id,
                  supervisor, evidence_hash)
        return dict(row)

    def review_amount_supervision(self, decision_id, *, reviewer,
                                evidence_hash, actor_kind="human"):
        sup17 = self.base.amount_supervisions.get(decision_id)
        if sup17 is None:
            raise ValueError("review only supervised followup")
        followup = self.assurance.amount_followups[decision_id]
        b = self.base
        prior = (followup["actor"], followup["closer"],
                 self.supervision.amount_followup_reviews[decision_id]["reviewer"],
                 self.oversight.amount_supervisions[decision_id]["supervisor"],
                 self.oversight_review.amount_reviews[decision_id]["reviewer"],
                 self.closure_review.amount_supervisions[decision_id]["supervisor"],
                 self.closure_supervision.amount_reviews[decision_id]["reviewer"],
                 self.closure_supervision_review.amount_supervisions[decision_id]["supervisor"],
                 self.closure_supervision_review_supervision.amount_reviews[decision_id]["reviewer"],
                 self.closure_supervision_review_supervision_review.amount_supervisions[decision_id]["supervisor"],
                 b.closure_supervision_review_supervision_review_supervision.amount_reviews[decision_id]["reviewer"],
                 b.base.base.amount_supervisions[decision_id]["supervisor"],
                 b.base.amount_reviews[decision_id]["reviewer"],
                 sup17["supervisor"])
        self._gate(reviewer, actor_kind, prior, evidence_hash,
                   self.amount_reviews, decision_id,
                   "amount supervision already reviewed")
        row = {"decision_id": decision_id, "reviewer": reviewer,
               "evidence_hash": evidence_hash, "amount": None,
               "applied": False,
               "note": "复核登记不等于开通，支付施工属保留域"}
        self.amount_reviews[decision_id] = row
        self._log("amount_supervision_review", decision_id,
                  reviewer, evidence_hash)
        return dict(row)

    def review_handover_supervision(self, index, *, reviewer,
                                  evidence_hash,
                                  actor_kind="human"):
        sup17 = self.base.handover_supervisions.get(index)
        if sup17 is None:
            raise ValueError("review only supervised disposition")
        disp = self.supervision.handover_dispositions[index]
        b = self.base
        prior = (disp["actor"], disp["reviewer"],
                 self.oversight.handover_supervisions[index]["supervisor"],
                 self.oversight_review.handover_reviews[index]["reviewer"],
                 self.closure_review.handover_supervisions[index]["supervisor"],
                 self.closure_supervision.handover_reviews[index]["reviewer"],
                 self.closure_supervision_review.handover_supervisions[index]["supervisor"],
                 self.closure_supervision_review_supervision.handover_reviews[index]["reviewer"],
                 self.closure_supervision_review_supervision_review.handover_supervisions[index]["supervisor"],
                 b.closure_supervision_review_supervision_review_supervision.handover_reviews[index]["reviewer"],
                 b.base.base.handover_supervisions[index]["supervisor"],
                 b.base.handover_reviews[index]["reviewer"],
                 sup17["supervisor"])
        self._gate(reviewer, actor_kind, prior, evidence_hash,
                   self.handover_reviews, index,
                   "handover supervision already reviewed")
        row = {"index": index, "reviewer": reviewer,
               "evidence_hash": evidence_hash,
               "overdue_seconds": disp["overdue_seconds"],
               "auto_schedule": False, "auto_claim": False,
               "note": "复核不改变节律实况"}
        self.handover_reviews[index] = row
        self._log("handover_supervision_review", str(index),
                  reviewer, evidence_hash)
        return dict(row)

    def capacity_budget(self, **kw):
        return self.base.capacity_budget(**kw)

    def closure_supervision_review_supervision_review_supervision_review_supervision_review_supervision_pack(
            self, now=None, *, scan_interval_seconds=None,
            handover_interval_seconds=None):
        now = self.clock() if now is None else now
        base = self.base. \
            closure_supervision_review_supervision_review_supervision_review_supervision_review_pack(
                now, scan_interval_seconds=scan_interval_seconds,
                handover_interval_seconds=handover_interval_seconds)
        unreviewed_scans = self.unreviewed_scan_supervisions()
        unsupervised_disputes = [
            m for m in self.base.dispute_reviews
            if m not in self.dispute_supervisions]
        unclosed_escalations = [
            pid for pid, r in self.escalation_supervisions.items()
            if r["tracking_unclosed"]]
        items = {_BASE: base["verdict"],
                 "unreviewed_scan_supervisions":
                     "不过" if unreviewed_scans else "过",
                 "unsupervised_dispute_reviews":
                     "不过" if unsupervised_disputes else "过",
                 "unclosed_supervised_escalations":
                     "不过" if unclosed_escalations else "过"}
        if "不过" in items.values():
            verdict = "不过"
        elif "待补" in items.values():
            verdict = "待补"
        else:
            verdict = "过"
        pack = {"ts": int(now), "verdict": verdict, "items": items,
                _BASE: base,
                "unreviewed_scan_supervisions": unreviewed_scans,
                "unsupervised_dispute_reviews": unsupervised_disputes,
                "unclosed_supervised_escalations": unclosed_escalations,
                "amount": None, "ai_final_money": False,
                "ai_final_penalty": False,
                "policy_version": POLICY_VERSION}
        pack["hash"] = _h({k: pack[k] for k in
                           ("ts", "verdict", "items")})
        return pack

    def checkpoint(self) -> str:
        state = {_BASE: self.base.checkpoint(),
                 "scan_reviews":
                     copy.deepcopy(self.scan_reviews),
                 "dispute_supervisions": copy.deepcopy(self.dispute_supervisions),
                 "escalation_supervisions":
                     copy.deepcopy(self.escalation_supervisions),
                 "extension_supervisions":
                     copy.deepcopy(self.extension_supervisions),
                 "amount_reviews":
                     copy.deepcopy(self.amount_reviews),
                 "handover_reviews":
                     copy.deepcopy(self.handover_reviews),
                 "audit": copy.deepcopy(self._audit),
                 "seq": self._seq}
        return json.dumps({"state": state, "hash": _h(state)},
                          ensure_ascii=False, sort_keys=True)

    @classmethod
    def restore(cls, blob, *, commons=None, service=None, clock=None):
        snap = json.loads(blob)
        if _h(snap["state"]) != snap["hash"]:
            raise ValueError("checkpoint tampered")
        s = snap["state"]
        base = EcoServiceClosureSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReview. \
            restore(s[_BASE], commons=commons, service=service,
                    clock=clock)
        out = cls(base=base, clock=clock)
        out.scan_reviews = {int(k): v for k, v in
                                 s["scan_reviews"].items()}
        out.dispute_supervisions = s["dispute_supervisions"]
        out.escalation_supervisions = s["escalation_supervisions"]
        out.extension_supervisions = s["extension_supervisions"]
        out.amount_reviews = s["amount_reviews"]
        out.handover_reviews = {int(k): v for k, v in
                                     s["handover_reviews"].items()}
        out._audit = s["audit"]
        out._seq = s["seq"]
        if not out.verify_audit():
            raise ValueError("audit chain broken after restore")
        return out

    def drain_audit(self, cursor=0):
        rows = [{"event_id": f"eco-service18:{r['seq']}",
                 "organ": "eco-service18", "action": r["action"],
                 "ref": r["ref"], "actor": r["actor"],
                 "detail_hash": r["detail_hash"], "hash": r["hash"]}
                for r in self._audit if r["seq"] > cursor]
        new_cursor = self._audit[-1]["seq"] if self._audit else cursor
        return rows, new_cursor
