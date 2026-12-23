"""生态客服六 · 跨域桥保障监督与复核闭环样机（本地未部署）。

承 batch57 eco-service5 保障收口层真器官 import 串联，不重写：
五代管扫描完成登记/月报回执/渠道切换治理/评审行动项/金额
跟踪/交接节律；本层补第六层监督复核，逐项对五代待补——
- 逾期扫描复核：late 完成须异于登记人真人复核+证据哈希，
  未复核逾期逐项报偏差判不过，复核不改 late 记录不洗白。
- 发布回执争议：已复核回执才可开争议案，处置须异于登记/
  复核/开案人+证据，处置不等于回执转已核验、原账不动，
  channel_verified_by_prototype 仍 False。
- 切换复测跟踪：复测仍不过才可开跟踪，真人认领（AI/抢认领
  拒），关闭须渠道健康实账转过+异于认领人+证据，未转过
  不许关、不冒充已修复，只报不自动切换。
- 评审行动项延期治理：提案+异于提案人与负责人批准才改
  期限，was_overdue 留痕不洗白，已验收不可延期。
- 金额跟踪复核：已关闭跟踪须异于登记/关闭人第三人复核，
  复核不开通 amount 仍 None、不接支付。
- 交接逾期处置：节律判不过才可登记处置，复核异人，
  处置登记不改变节律实况、不自动排班/认领。
- 监督包哈希封存正文不入包，不过优先、待补次之、缺真值
  不填零；检查点含五代全状态（深拷贝防活引用污染）、篡改
  拒恢复；审计哈希链排水 eco-service6:<seq> 游标幂等。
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
for _p in ("../../batch57/eco-service5", "../../batch54/eco-service4",
           "../../batch51/eco-service3", "../../batch48/eco-service2",
           "../../batch45/eco-service1"):
    sys.path.insert(0, os.path.normpath(os.path.join(_HERE, _p)))

from eco_service5 import EcoServiceAssurance  # noqa: E402

POLICY_VERSION = "eco-service6-v1"


def _h(obj) -> str:
    return hashlib.sha256(
        json.dumps(obj, sort_keys=True, ensure_ascii=False,
                   default=str).encode("utf-8")).hexdigest()


class EcoServiceSupervision:
    """桥保障监督层。生产须换真鉴权、真值班表/通知通道、
    节律真挂载，并先算 D1 读写预算。"""

    def __init__(self, assurance=None, clock=None):
        self.clock = clock or time.time
        self.assurance = assurance or EcoServiceAssurance(
            clock=self.clock)
        self.closeout = self.assurance.closeout
        self.gov = self.assurance.gov
        self.ops = self.assurance.ops
        self.bridge = self.assurance.bridge
        self.scan_reviews = {}
        self.receipt_disputes = {}
        self.retest_trackings = {}
        self.action_extensions = {}
        self.amount_followup_reviews = {}
        self.handover_dispositions = []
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

    # ---------- 逾期扫描复核（复核不洗白 late） ----------
    def review_scan_completion(self, index, *, reviewer,
                               evidence_hash, actor_kind="human"):
        self._require_human(reviewer, actor_kind)
        comps = self.assurance.scan_completions
        if not (0 <= index < len(comps)):
            raise ValueError("scan completion not found")
        comp = comps[index]
        if reviewer == comp["actor"]:
            raise PermissionError(
                "reviewer must differ from registrar")
        if not evidence_hash:
            raise ValueError("evidence hash required")
        if index in self.scan_reviews:
            raise ValueError("scan completion already reviewed")
        row = {"index": index, "reviewer": reviewer,
               "evidence_hash": evidence_hash,
               "late": comp["late"],
               "late_seconds": comp["late_seconds"],
               "note": "复核不改逾期记录"}
        self.scan_reviews[index] = row
        self._log("scan_completion_review", str(index), reviewer,
                  evidence_hash)
        return dict(row)

    def unreviewed_late_scans(self):
        return [{"index": i, "actor": c["actor"],
                 "late_seconds": c["late_seconds"]}
                for i, c in enumerate(
                    self.assurance.scan_completions)
                if c["late"] and i not in self.scan_reviews]

    # ---------- 发布回执争议（处置不转已核验） ----------
    def dispute_publish_receipt(self, month, *, actor, reason_hash,
                                actor_kind="human"):
        self._require_human(actor, actor_kind)
        receipt = self.assurance.publish_receipts.get(month)
        if receipt is None or not receipt.get("reviewer"):
            raise ValueError("dispute only for reviewed receipt")
        if not reason_hash:
            raise ValueError("reason hash required")
        if month in self.receipt_disputes and \
                self.receipt_disputes[month]["status"] == "open":
            raise ValueError("receipt dispute already open")
        row = {"month": month, "actor": actor,
               "reason_hash": reason_hash, "status": "open",
               "channel_verified_by_prototype": False,
               "amount": None}
        self.receipt_disputes[month] = row
        self._log("publish_receipt_dispute", month, actor,
                  reason_hash)
        return dict(row)

    def resolve_receipt_dispute(self, month, *, actor,
                                evidence_hash,
                                actor_kind="human"):
        self._require_human(actor, actor_kind)
        row = self.receipt_disputes.get(month)
        if row is None or row["status"] != "open":
            raise ValueError("only open dispute can resolve")
        receipt = self.assurance.publish_receipts[month]
        if actor in (row["actor"], receipt["actor"],
                     receipt["reviewer"]):
            raise PermissionError(
                "resolver must differ from opener/registrar/reviewer")
        if not evidence_hash:
            raise ValueError("evidence hash required")
        row["status"] = "resolved_registered"
        row["resolver"] = actor
        row["evidence_hash"] = evidence_hash
        row["channel_verified_by_prototype"] = False
        row["amount"] = None
        self._log("publish_receipt_dispute_resolve", month, actor,
                  evidence_hash)
        return dict(row)

    # ---------- 切换复测跟踪（实账转过才可关） ----------
    def open_retest_tracking(self, proposal_id, *, actor,
                             actor_kind="human"):
        self._require_human(actor, actor_kind)
        prop = self.assurance.switch_proposals.get(proposal_id)
        if prop is None or prop.get("retest_verdict") != "不过":
            raise ValueError("tracking only when retest still fails")
        if proposal_id in self.retest_trackings and \
                self.retest_trackings[proposal_id]["status"] != \
                "closed":
            raise ValueError("retest tracking already open")
        row = {"proposal_id": proposal_id, "opener": actor,
               "status": "open", "claimer": None,
               "fixed_claimed": False, "auto_switch": False}
        self.retest_trackings[proposal_id] = row
        self._log("retest_tracking_open", proposal_id, actor)
        return dict(row)

    def claim_retest_tracking(self, proposal_id, *, actor,
                              actor_kind="human"):
        self._require_human(actor, actor_kind)
        row = self.retest_trackings.get(proposal_id)
        if row is None or row["status"] != "open":
            raise ValueError("only open tracking can claim")
        row["status"] = "claimed"
        row["claimer"] = actor
        self._log("retest_tracking_claim", proposal_id, actor)
        return dict(row)

    def close_retest_tracking(self, proposal_id, *, actor,
                              evidence_hash, actor_kind="human"):
        self._require_human(actor, actor_kind)
        row = self.retest_trackings.get(proposal_id)
        if row is None or row["status"] != "claimed":
            raise ValueError("only claimed tracking can close")
        if actor == row["claimer"]:
            raise PermissionError("closer must differ from claimer")
        if not evidence_hash:
            raise ValueError("evidence hash required")
        health = self.closeout.channel_health4()
        if health["verdict"] != "过":
            return {"proposal_id": proposal_id, "closed": False,
                    "verdict": health["verdict"],
                    "fail_rate": health.get("fail_rate"),
                    "fixed_claimed": False,
                    "note": "实账未转过不许关，不冒充已修复"}
        row["status"] = "closed"
        row["closer"] = actor
        row["evidence_hash"] = evidence_hash
        row["fixed_claimed"] = True
        self._log("retest_tracking_close", proposal_id, actor,
                  evidence_hash)
        return {"proposal_id": proposal_id, "closed": True,
                "verdict": "过", "fixed_claimed": True,
                "auto_switch": False}

    # ---------- 评审行动项延期治理（was_overdue 留痕） ----------
    def propose_action_extension(self, extension_id, action_id, *,
                                 proposer, new_due_ts, reason_hash,
                                 actor_kind="human"):
        self._require_human(proposer, actor_kind)
        action = self.assurance.review_actions.get(action_id)
        if action is None or action["status"] != "open":
            raise ValueError("extension only for open action")
        if new_due_ts is None or int(new_due_ts) <= action["due_ts"]:
            raise ValueError("new due must extend current due")
        if not reason_hash:
            raise ValueError("reason hash required")
        if extension_id in self.action_extensions:
            raise ValueError("extension already registered")
        row = {"extension_id": extension_id, "action_id": action_id,
               "proposer": proposer, "new_due_ts": int(new_due_ts),
               "old_due_ts": action["due_ts"],
               "reason_hash": reason_hash, "status": "pending",
               "was_overdue": self.clock() > action["due_ts"]}
        self.action_extensions[extension_id] = row
        self._log("action_extension_propose", extension_id,
                  proposer, reason_hash)
        return dict(row)

    def approve_action_extension(self, extension_id, *, approver,
                                 actor_kind="human"):
        self._require_human(approver, actor_kind)
        row = self.action_extensions.get(extension_id)
        if row is None or row["status"] != "pending":
            raise ValueError("only pending extension can approve")
        action = self.assurance.review_actions[row["action_id"]]
        if approver in (row["proposer"], action["owner"]):
            raise PermissionError(
                "approver must differ from proposer/owner")
        if action["status"] != "open":
            raise ValueError("action no longer open")
        action["due_ts"] = row["new_due_ts"]
        row["status"] = "approved_applied"
        row["approver"] = approver
        self._log("action_extension_approve", extension_id, approver)
        return dict(row)

    # ---------- 金额跟踪复核（复核不开通） ----------
    def review_amount_followup(self, decision_id, *, reviewer,
                               evidence_hash, actor_kind="human"):
        self._require_human(reviewer, actor_kind)
        followup = self.assurance.amount_followups.get(decision_id)
        if followup is None or followup["status"] != "closed":
            raise ValueError("review only for closed followup")
        if reviewer in (followup["actor"], followup["closer"]):
            raise PermissionError(
                "reviewer must differ from registrar/closer")
        if not evidence_hash:
            raise ValueError("evidence hash required")
        if decision_id in self.amount_followup_reviews:
            raise ValueError("followup already reviewed")
        row = {"decision_id": decision_id, "reviewer": reviewer,
               "evidence_hash": evidence_hash, "amount": None,
               "applied": False,
               "note": "复核登记不等于开通，支付施工属保留域"}
        self.amount_followup_reviews[decision_id] = row
        self._log("amount_followup_review", decision_id, reviewer,
                  evidence_hash)
        return dict(row)

    # ---------- 交接逾期处置（处置不改节律实况） ----------
    def register_handover_disposition(self, *, actor, evidence_hash,
                                      interval_seconds=None, now=None,
                                      actor_kind="human"):
        self._require_human(actor, actor_kind)
        rhythm = self.assurance.handover_rhythm(
            interval_seconds=interval_seconds, now=now)
        if rhythm["verdict"] != "不过":
            raise ValueError(
                f"disposition only when rhythm fails; "
                f"verdict={rhythm['verdict']}")
        if not evidence_hash:
            raise ValueError("evidence hash required")
        row = {"actor": actor, "evidence_hash": evidence_hash,
               "overdue_seconds": rhythm["overdue_seconds"],
               "reviewer": None, "auto_schedule": False,
               "auto_claim": False,
               "note": "处置登记不改变节律实况"}
        self.handover_dispositions.append(row)
        self._log("handover_disposition",
                  str(len(self.handover_dispositions)), actor,
                  evidence_hash)
        return dict(row)

    def review_handover_disposition(self, index, *, reviewer,
                                    evidence_hash,
                                    actor_kind="human"):
        self._require_human(reviewer, actor_kind)
        if not (0 <= index < len(self.handover_dispositions)):
            raise ValueError("disposition not found")
        row = self.handover_dispositions[index]
        if reviewer == row["actor"]:
            raise PermissionError(
                "reviewer must differ from registrar")
        if not evidence_hash:
            raise ValueError("evidence hash required")
        if row["reviewer"]:
            raise ValueError("disposition already reviewed")
        row["reviewer"] = reviewer
        row["review_evidence_hash"] = evidence_hash
        self._log("handover_disposition_review", str(index),
                  reviewer, evidence_hash)
        return dict(row)

    # ---------- 容量 / 监督包 / 检查点 / 排水 ----------
    def capacity_budget(self, **kw):
        return self.assurance.capacity_budget(**kw)

    def supervision_pack(self, now=None, *,
                         scan_interval_seconds=None,
                         handover_interval_seconds=None):
        now = self.clock() if now is None else now
        assurance = self.assurance.assurance_pack(
            now, scan_interval_seconds=scan_interval_seconds,
            handover_interval_seconds=handover_interval_seconds)
        unreviewed = self.unreviewed_late_scans()
        open_tracking = [pid for pid, r in
                         self.retest_trackings.items()
                         if r["status"] != "closed"]
        open_disputes = [m for m, r in
                         self.receipt_disputes.items()
                         if r["status"] == "open"]
        items = {"assurance": assurance["verdict"],
                 "unreviewed_late_scans":
                     "不过" if unreviewed else "过",
                 "open_retest_trackings":
                     "不过" if open_tracking else "过",
                 "open_receipt_disputes":
                     "不过" if open_disputes else "过"}
        if "不过" in items.values():
            verdict = "不过"
        elif "待补" in items.values():
            verdict = "待补"
        else:
            verdict = "过"
        pack = {"ts": int(now), "verdict": verdict, "items": items,
                "assurance": assurance,
                "unreviewed_late_scans": unreviewed,
                "open_retest_trackings": open_tracking,
                "open_receipt_disputes": open_disputes,
                "action_extensions": {
                    eid: r["status"] for eid, r in
                    self.action_extensions.items()},
                "amount": None, "ai_final_money": False,
                "ai_final_penalty": False,
                "policy_version": POLICY_VERSION}
        pack["hash"] = _h({k: pack[k] for k in
                           ("ts", "verdict", "items")})
        return pack

    def checkpoint(self) -> str:
        state = {"assurance": self.assurance.checkpoint(),
                 "scan_reviews": copy.deepcopy(self.scan_reviews),
                 "receipt_disputes":
                     copy.deepcopy(self.receipt_disputes),
                 "retest_trackings":
                     copy.deepcopy(self.retest_trackings),
                 "action_extensions":
                     copy.deepcopy(self.action_extensions),
                 "amount_followup_reviews":
                     copy.deepcopy(self.amount_followup_reviews),
                 "handover_dispositions":
                     copy.deepcopy(self.handover_dispositions),
                 "audit": copy.deepcopy(self._audit),
                 "seq": self._seq}
        # JSON 键统一为字符串，恢复时 scan_reviews 键转回 int
        return json.dumps({"state": state, "hash": _h(state)},
                          ensure_ascii=False, sort_keys=True)

    @classmethod
    def restore(cls, blob, *, commons=None, service=None, clock=None):
        snap = json.loads(blob)
        if _h(snap["state"]) != snap["hash"]:
            raise ValueError("checkpoint tampered")
        s = snap["state"]
        assurance = EcoServiceAssurance.restore(
            s["assurance"], commons=commons, service=service,
            clock=clock)
        out = cls(assurance=assurance, clock=clock)
        out.scan_reviews = {int(k): v for k, v in
                            s["scan_reviews"].items()}
        out.receipt_disputes = s["receipt_disputes"]
        out.retest_trackings = s["retest_trackings"]
        out.action_extensions = s["action_extensions"]
        out.amount_followup_reviews = s["amount_followup_reviews"]
        out.handover_dispositions = s["handover_dispositions"]
        out._audit = s["audit"]
        out._seq = s["seq"]
        if not out.verify_audit():
            raise ValueError("audit chain broken after restore")
        return out

    def drain_audit(self, cursor=0):
        rows = [{"event_id": f"eco-service6:{r['seq']}",
                 "organ": "eco-service6", "action": r["action"],
                 "ref": r["ref"], "actor": r["actor"],
                 "detail_hash": r["detail_hash"], "hash": r["hash"]}
                for r in self._audit if r["seq"] > cursor]
        new_cursor = self._audit[-1]["seq"] if self._audit else cursor
        return rows, new_cursor
