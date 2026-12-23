"""生态客服七 · 跨域桥保障监督复核闭环收口样机（本地未部署）。

承 batch59 eco-service6 监督层真器官 import 串联，不重写：
六代管逾期扫描复核/回执争议/复测跟踪/行动项延期/金额
跟踪复核/交接处置；本层补第七层监督收口，逐项对六代
待补——
- 逾期扫描复核监督：已复核 late 完成须第三真人（异于登记
  人与复核人）监督+证据哈希，未监督逐项报偏差判不过，
  监督不改 late 记录不洗白。
- 回执争议处置复核：已处置争议须异于开案/处置/回执登记/
  回执复核人复核，复核不等于回执转已核验、原账不动，
  channel_verified_by_prototype 仍 False。
- 复测跟踪升级：未关跟踪超龄升级，年龄/阈值假设显式传入
  缺失判待补不编造，升级确认异于开案人与认领人，升级
  不关闭跟踪、不冒充已修复、只报不自动切换。
- 行动项延期复核：已批准延期须异于提案/批准/负责人复核，
  was_overdue 留痕，复核时仍逾期如实判不过不洗白。
- 金额跟踪复核监督：已复核金额跟踪须异于登记/关闭/复核
  人监督，监督不开通 amount 仍 None、不接支付。
- 交接处置复核监督：已复核处置须异于登记人与复核人
  监督，监督不改变节律实况、不自动排班/认领。
- 监督闭环包哈希封存正文不入包，不过优先、待补次之、缺
  真值不填零；检查点含六代全状态（深拷贝防活引用污染）、
  篡改拒恢复；审计哈希链排水 eco-service7:<seq> 游标幂等。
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
for _p in ("../../batch59/eco-service6", "../../batch57/eco-service5",
           "../../batch54/eco-service4", "../../batch51/eco-service3",
           "../../batch48/eco-service2", "../../batch45/eco-service1"):
    sys.path.insert(0, os.path.normpath(os.path.join(_HERE, _p)))

from eco_service6 import EcoServiceSupervision  # noqa: E402

POLICY_VERSION = "eco-service7-v1"


def _h(obj) -> str:
    return hashlib.sha256(
        json.dumps(obj, sort_keys=True, ensure_ascii=False,
                   default=str).encode("utf-8")).hexdigest()


class EcoServiceOversight:
    """桥保障监督收口层。生产须换真鉴权、真值班表/通知通道、
    节律真挂载，并先算 D1 读写预算。"""

    def __init__(self, supervision=None, clock=None):
        self.clock = clock or time.time
        self.supervision = supervision or EcoServiceSupervision(
            clock=self.clock)
        self.assurance = self.supervision.assurance
        self.closeout = self.supervision.closeout
        self.gov = self.supervision.gov
        self.ops = self.supervision.ops
        self.bridge = self.supervision.bridge
        self.scan_supervisions = {}
        self.dispute_reviews = {}
        self.tracking_escalations = {}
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

    # ---------- 逾期扫描复核监督（监督不洗白 late） ----------
    def supervise_scan_review(self, index, *, supervisor,
                              evidence_hash, actor_kind="human"):
        self._require_human(supervisor, actor_kind)
        review = self.supervision.scan_reviews.get(index)
        if review is None or not review["late"]:
            raise ValueError("supervise only reviewed late scan")
        comp = self.assurance.scan_completions[index]
        if supervisor in (comp["actor"], review["reviewer"]):
            raise PermissionError(
                "supervisor must differ from registrar/reviewer")
        if not evidence_hash:
            raise ValueError("evidence hash required")
        if index in self.scan_supervisions:
            raise ValueError("scan review already supervised")
        row = {"index": index, "supervisor": supervisor,
               "evidence_hash": evidence_hash, "late": True,
               "late_seconds": comp["late_seconds"],
               "note": "监督不改逾期记录"}
        self.scan_supervisions[index] = row
        self._log("scan_review_supervision", str(index), supervisor,
                  evidence_hash)
        return dict(row)

    def unsupervised_late_scans(self):
        return [{"index": i, "reviewer": r["reviewer"],
                 "late_seconds": r["late_seconds"]}
                for i, r in self.supervision.scan_reviews.items()
                if r["late"] and i not in self.scan_supervisions]

    # ---------- 回执争议处置复核（复核不转已核验） ----------
    def review_dispute_resolution(self, month, *, reviewer,
                                  evidence_hash,
                                  actor_kind="human"):
        self._require_human(reviewer, actor_kind)
        dispute = self.supervision.receipt_disputes.get(month)
        if dispute is None or \
                dispute["status"] != "resolved_registered":
            raise ValueError("review only resolved dispute")
        receipt = self.assurance.publish_receipts[month]
        if reviewer in (dispute["actor"], dispute["resolver"],
                        receipt["actor"], receipt["reviewer"]):
            raise PermissionError(
                "reviewer must differ from opener/resolver/"
                "registrar/receipt-reviewer")
        if not evidence_hash:
            raise ValueError("evidence hash required")
        if month in self.dispute_reviews:
            raise ValueError("dispute resolution already reviewed")
        row = {"month": month, "reviewer": reviewer,
               "evidence_hash": evidence_hash,
               "channel_verified_by_prototype": False,
               "amount": None,
               "note": "复核登记不等于回执转已核验"}
        self.dispute_reviews[month] = row
        self._log("dispute_resolution_review", month, reviewer,
                  evidence_hash)
        return dict(row)

    # ---------- 复测跟踪升级（假设显式，升级不关闭） ----------
    def escalate_retest_tracking(self, proposal_id, *, actor,
                                 opened_ts=None,
                                 threshold_seconds=None, now=None,
                                 actor_kind="human"):
        self._require_human(actor, actor_kind)
        tracking = self.supervision.retest_trackings.get(proposal_id)
        if tracking is None or tracking["status"] == "closed":
            raise ValueError("escalate only unclosed tracking")
        if opened_ts is None or threshold_seconds is None:
            return {"proposal_id": proposal_id, "verdict": "待补",
                    "escalated": False, "fixed_claimed": False,
                    "note": "开案时刻/超龄阈值假设缺失不编造"}
        now = self.clock() if now is None else now
        age = now - opened_ts
        if age <= threshold_seconds:
            return {"proposal_id": proposal_id, "verdict": "过",
                    "escalated": False, "age_seconds": age,
                    "fixed_claimed": False}
        if proposal_id in self.tracking_escalations and \
                self.tracking_escalations[proposal_id]["status"] \
                != "confirmed":
            raise ValueError("escalation already pending")
        row = {"proposal_id": proposal_id, "actor": actor,
               "age_seconds": age,
               "threshold_seconds": threshold_seconds,
               "status": "pending", "confirmer": None,
               "fixed_claimed": False, "auto_switch": False,
               "note": "升级只报，不关闭跟踪不冒充已修复"}
        self.tracking_escalations[proposal_id] = row
        self._log("retest_tracking_escalation", proposal_id, actor)
        return {"proposal_id": proposal_id, "verdict": "不过",
                "escalated": True, "age_seconds": age,
                "fixed_claimed": False, "auto_switch": False}

    def confirm_tracking_escalation(self, proposal_id, *, actor,
                                    evidence_hash,
                                    actor_kind="human"):
        self._require_human(actor, actor_kind)
        row = self.tracking_escalations.get(proposal_id)
        if row is None or row["status"] != "pending":
            raise ValueError("only pending escalation can confirm")
        tracking = self.supervision.retest_trackings[proposal_id]
        if actor in (row["actor"], tracking["opener"],
                     tracking["claimer"]):
            raise PermissionError(
                "confirmer must differ from escalator/opener/claimer")
        if not evidence_hash:
            raise ValueError("evidence hash required")
        row["status"] = "confirmed"
        row["confirmer"] = actor
        row["evidence_hash"] = evidence_hash
        self._log("retest_tracking_escalation_confirm", proposal_id,
                  actor, evidence_hash)
        return dict(row)

    # ---------- 行动项延期复核（was_overdue 留痕） ----------
    def review_action_extension(self, extension_id, *, reviewer,
                                evidence_hash, now=None,
                                actor_kind="human"):
        self._require_human(reviewer, actor_kind)
        ext = self.supervision.action_extensions.get(extension_id)
        if ext is None or ext["status"] != "approved_applied":
            raise ValueError("review only approved extension")
        action = self.assurance.review_actions[ext["action_id"]]
        if reviewer in (ext["proposer"], ext["approver"],
                        action["owner"]):
            raise PermissionError(
                "reviewer must differ from proposer/approver/owner")
        if not evidence_hash:
            raise ValueError("evidence hash required")
        if extension_id in self.extension_reviews:
            raise ValueError("extension already reviewed")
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
        self._log("action_extension_review", extension_id, reviewer,
                  evidence_hash)
        return dict(row)

    # ---------- 金额跟踪复核监督（监督不开通） ----------
    def supervise_amount_review(self, decision_id, *, supervisor,
                                evidence_hash,
                                actor_kind="human"):
        self._require_human(supervisor, actor_kind)
        review = self.supervision.amount_followup_reviews.get(
            decision_id)
        if review is None:
            raise ValueError("supervise only reviewed followup")
        followup = self.assurance.amount_followups[decision_id]
        if supervisor in (followup["actor"], followup["closer"],
                          review["reviewer"]):
            raise PermissionError(
                "supervisor must differ from registrar/closer/"
                "reviewer")
        if not evidence_hash:
            raise ValueError("evidence hash required")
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

    # ---------- 交接处置复核监督（监督不改节律） ----------
    def supervise_handover_review(self, index, *, supervisor,
                                  evidence_hash,
                                  actor_kind="human"):
        self._require_human(supervisor, actor_kind)
        disps = self.supervision.handover_dispositions
        if not (0 <= index < len(disps)) or not disps[index]["reviewer"]:
            raise ValueError("supervise only reviewed disposition")
        disp = disps[index]
        if supervisor in (disp["actor"], disp["reviewer"]):
            raise PermissionError(
                "supervisor must differ from registrar/reviewer")
        if not evidence_hash:
            raise ValueError("evidence hash required")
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

    # ---------- 容量 / 监督闭环包 / 检查点 / 排水 ----------
    def capacity_budget(self, **kw):
        return self.supervision.capacity_budget(**kw)

    def oversight_pack(self, now=None, *,
                       scan_interval_seconds=None,
                       handover_interval_seconds=None):
        now = self.clock() if now is None else now
        supervision = self.supervision.supervision_pack(
            now, scan_interval_seconds=scan_interval_seconds,
            handover_interval_seconds=handover_interval_seconds)
        unsupervised = self.unsupervised_late_scans()
        pending_esc = [pid for pid, r in
                       self.tracking_escalations.items()
                       if r["status"] == "pending"]
        unreviewed_disputes = [
            m for m, r in self.supervision.receipt_disputes.items()
            if r["status"] == "resolved_registered"
            and m not in self.dispute_reviews]
        items = {"supervision": supervision["verdict"],
                 "unsupervised_late_scans":
                     "不过" if unsupervised else "过",
                 "pending_escalations":
                     "不过" if pending_esc else "过",
                 "unreviewed_dispute_resolutions":
                     "不过" if unreviewed_disputes else "过"}
        if "不过" in items.values():
            verdict = "不过"
        elif "待补" in items.values():
            verdict = "待补"
        else:
            verdict = "过"
        pack = {"ts": int(now), "verdict": verdict, "items": items,
                "supervision": supervision,
                "unsupervised_late_scans": unsupervised,
                "pending_escalations": pending_esc,
                "unreviewed_dispute_resolutions":
                    unreviewed_disputes,
                "amount": None, "ai_final_money": False,
                "ai_final_penalty": False,
                "policy_version": POLICY_VERSION}
        pack["hash"] = _h({k: pack[k] for k in
                           ("ts", "verdict", "items")})
        return pack

    def checkpoint(self) -> str:
        state = {"supervision": self.supervision.checkpoint(),
                 "scan_supervisions":
                     copy.deepcopy(self.scan_supervisions),
                 "dispute_reviews":
                     copy.deepcopy(self.dispute_reviews),
                 "tracking_escalations":
                     copy.deepcopy(self.tracking_escalations),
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
    def restore(cls, blob, *, commons=None, service=None, clock=None):
        snap = json.loads(blob)
        if _h(snap["state"]) != snap["hash"]:
            raise ValueError("checkpoint tampered")
        s = snap["state"]
        supervision = EcoServiceSupervision.restore(
            s["supervision"], commons=commons, service=service,
            clock=clock)
        out = cls(supervision=supervision, clock=clock)
        out.scan_supervisions = {int(k): v for k, v in
                                 s["scan_supervisions"].items()}
        out.dispute_reviews = s["dispute_reviews"]
        out.tracking_escalations = s["tracking_escalations"]
        out.extension_reviews = s["extension_reviews"]
        out.amount_supervisions = s["amount_supervisions"]
        out.handover_supervisions = {
            int(k): v for k, v in s["handover_supervisions"].items()}
        out._audit = s["audit"]
        out._seq = s["seq"]
        if not out.verify_audit():
            raise ValueError("audit chain broken after restore")
        return out

    def drain_audit(self, cursor=0):
        rows = [{"event_id": f"eco-service7:{r['seq']}",
                 "organ": "eco-service7", "action": r["action"],
                 "ref": r["ref"], "actor": r["actor"],
                 "detail_hash": r["detail_hash"], "hash": r["hash"]}
                for r in self._audit if r["seq"] > cursor]
        new_cursor = self._audit[-1]["seq"] if self._audit else cursor
        return rows, new_cursor
