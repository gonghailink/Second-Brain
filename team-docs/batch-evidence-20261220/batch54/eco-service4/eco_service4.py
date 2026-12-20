"""生态客服四 · 跨域桥运营收口样机（本地未部署，未接生产总线）。

承 batch51 eco-service3 治理层真器官 import 串联，不重写：
三代管排班登记/SLA apply/评审会/渠道健康/金额定案登记；
本层补第四层运营收口，逐项对三代待补——
- 同步扫描节律计划：只出计划不挂 cron，假设缺失判待补，
  逾期扫描逐项报（last_scan 由调用方登记，不编造）。
- 值班交接双签：交接包哈希对账、篡改拒、两位不同真人，
  不自动认领工单。
- 渠道失败线治理：提案理由哈希+另一真人批+显式 apply
  版本对账，登记/批准不偷改在跑线，channel_health4 按
  生效线判定，只报偏差不自动切换。
- 评审决议跟踪：决议须异于主席真人登记执行回执，
  未跟踪逐项报，永不自动改阈值。
- 金额定案复核：异于提案/批准人真人复核登记，
  复核不等于开通——amount 仍 None、不接支付。
- 透明月报发布闸：渠道健康/评审/交接三门齐才 published，
  缺一 blocked 只登记不冒充发布，双人签。
- 容量预算承三代；检查点含三代全状态、篡改拒恢复；
  审计哈希链排水 event_id 确定性、游标幂等。
钱/处罚永不 AI 终裁、正文不入账口径不变。
"""
from __future__ import annotations

import hashlib
import json
import os
import sys
import time

_HERE = os.path.dirname(os.path.abspath(__file__))
for _p in ("../../batch51/eco-service3", "../../batch48/eco-service2",
           "../../batch45/eco-service1"):
    sys.path.insert(0, os.path.normpath(os.path.join(_HERE, _p)))

from eco_service3 import (  # noqa: E402
    EcoServiceGov, CHANNEL_FAIL_LINE, MIN_CHANNEL_SAMPLES)

POLICY_VERSION = "eco-service4-v1"


def _h(obj) -> str:
    return hashlib.sha256(
        json.dumps(obj, sort_keys=True, ensure_ascii=False,
                   default=str).encode("utf-8")).hexdigest()


class EcoServiceCloseout:
    """桥运营收口层。生产须换真鉴权、真值班表/通知通道、
    扫描 cron 真挂载，并先算 D1 读写预算。"""

    def __init__(self, gov=None, clock=None):
        self.clock = clock or time.time
        self.gov = gov or EcoServiceGov(clock=self.clock)
        self.ops = self.gov.ops
        self.bridge = self.gov.bridge
        self.effective_fail_line = CHANNEL_FAIL_LINE
        self.fail_line_version = 1
        self.applied_fail_line_version = 1
        self.fail_line_proposals = {}
        self.handovers = []
        self.review_followups = {}
        self.amount_reviews = {}
        self.monthly_reports = {}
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

    # ---------- 同步扫描节律计划（只出计划不挂 cron） ----------
    def scan_rhythm_plan(self, *, interval_seconds=None,
                         last_scan_ts=None, now=None):
        now = self.clock() if now is None else now
        if not interval_seconds or interval_seconds <= 0:
            return {"verdict": "待补",
                    "reason": "interval assumption required",
                    "cron_mounted": False, "auto_execute": False}
        if last_scan_ts is None:
            return {"verdict": "待补",
                    "reason": "last_scan_ts not registered",
                    "interval_seconds": interval_seconds,
                    "cron_mounted": False, "auto_execute": False}
        overdue = max(0, int(now - last_scan_ts - interval_seconds))
        return {"verdict": "不过" if overdue else "过",
                "interval_seconds": interval_seconds,
                "last_scan_ts": last_scan_ts,
                "next_due_ts": last_scan_ts + interval_seconds,
                "overdue_seconds": overdue,
                "cron_mounted": False, "auto_execute": False,
                "note": "节律只出计划，真挂载属施工"}

    # ---------- 值班交接双签（哈希对账，不自动认领） ----------
    def handover_pack(self, now=None):
        now = self.clock() if now is None else now
        open_links = sorted(
            lid for lid, l in self.bridge.links.items()
            if l["status"] in ("open", "claimed"))
        pack = {"ts": int(now), "open_links": open_links,
                "open_count": len(open_links),
                "pending_notices": sum(
                    1 for n in self.ops.notices.values()
                    if n["status"] == "pending"),
                "amount": None, "auto_claim": False}
        pack["hash"] = _h({k: pack[k] for k in
                           ("ts", "open_links", "pending_notices")})
        return pack

    def sign_handover(self, pack, *, from_op, to_op, pack_hash,
                      actor_kind="human"):
        self._require_human(from_op, actor_kind)
        self._require_human(to_op, actor_kind)
        if from_op == to_op:
            raise PermissionError("handover needs two distinct humans")
        expect = _h({k: pack[k] for k in
                     ("ts", "open_links", "pending_notices")})
        if pack_hash != expect or pack.get("hash") != expect:
            raise ValueError("handover pack hash mismatch, refused")
        row = {"from_op": from_op, "to_op": to_op,
               "pack_hash": pack_hash, "open_count": pack["open_count"],
               "ts": int(self.clock()), "auto_claim": False}
        self.handovers.append(row)
        self._log("handover_sign", to_op, from_op, pack_hash)
        return dict(row)

    # ---------- 渠道失败线治理（双人批+显式 apply） ----------
    def propose_fail_line(self, proposal_id, line, *, proposer,
                          reason_hash, actor_kind="human"):
        self._require_human(proposer, actor_kind)
        if not (0 < line < 1) or not reason_hash:
            raise ValueError("line in (0,1) and reason hash required")
        if proposal_id in self.fail_line_proposals:
            raise ValueError("proposal already registered")
        row = {"proposal_id": proposal_id, "line": line,
               "proposer": proposer, "reason_hash": reason_hash,
               "status": "pending", "version": None}
        self.fail_line_proposals[proposal_id] = row
        self._log("fail_line_propose", proposal_id, proposer,
                  reason_hash)
        return dict(row)

    def approve_fail_line(self, proposal_id, *, approver,
                          actor_kind="human"):
        self._require_human(approver, actor_kind)
        prop = self.fail_line_proposals.get(proposal_id)
        if prop is None or prop["status"] != "pending":
            raise ValueError("only pending proposal can approve")
        if approver == prop["proposer"]:
            raise PermissionError("self-approval refused")
        self.fail_line_version += 1
        prop["status"] = "approved"
        prop["approver"] = approver
        prop["version"] = self.fail_line_version
        self._log("fail_line_approve", proposal_id, approver)
        return dict(prop)

    def apply_fail_line(self, proposal_id, *, actor,
                        actor_kind="human", expect_version=None):
        self._require_human(actor, actor_kind)
        prop = self.fail_line_proposals.get(proposal_id)
        if prop is None or prop["status"] != "approved":
            raise ValueError("only approved proposal can apply")
        if expect_version is not None and \
                expect_version != prop["version"]:
            return {"applied": False, "verdict": "待补",
                    "reason": "version mismatch, stale params",
                    "proposal_version": prop["version"],
                    "applied_version": self.applied_fail_line_version}
        self.effective_fail_line = prop["line"]
        self.applied_fail_line_version = prop["version"]
        self._log("fail_line_apply", proposal_id, actor)
        return {"applied": True, "line": prop["line"],
                "applied_version": self.applied_fail_line_version,
                "module_default_unchanged": CHANNEL_FAIL_LINE}

    def channel_health4(self):
        base = self.gov.channel_health()
        if base["verdict"] == "待补":
            return {**base, "effective_fail_line":
                    self.effective_fail_line}
        verdict = ("不过" if base["fail_rate"] >
                   self.effective_fail_line else "过")
        return {**base, "verdict": verdict,
                "effective_fail_line": self.effective_fail_line,
                "auto_switch": False}

    # ---------- 评审决议跟踪（异于主席登记，不自动改阈值） ----------
    def record_review_followup(self, review_index, *, actor,
                               evidence_hash, actor_kind="human"):
        self._require_human(actor, actor_kind)
        if not (0 <= review_index < len(self.gov.reviews)):
            raise ValueError("review not found")
        if not evidence_hash:
            raise ValueError("evidence hash required")
        review = self.gov.reviews[review_index]
        if actor == review["chair"]:
            raise PermissionError(
                "followup must differ from review chair")
        row = {"review_index": review_index, "actor": actor,
               "evidence_hash": evidence_hash,
               "ts": int(self.clock()), "auto_adjust": False}
        self.review_followups[review_index] = row
        self._log("review_followup", str(review_index), actor,
                  evidence_hash)
        return dict(row)

    def untracked_reviews(self):
        return [i for i in range(len(self.gov.reviews))
                if i not in self.review_followups]

    # ---------- 金额定案复核（异人复核，复核不开通） ----------
    def review_amount_decision(self, decision_id, *, reviewer,
                               evidence_hash, actor_kind="human"):
        self._require_human(reviewer, actor_kind)
        decision = self.gov.amount_decisions.get(decision_id)
        if decision is None:
            raise ValueError("amount decision not found")
        if reviewer in (decision["proposer"], decision["approver"]):
            raise PermissionError(
                "reviewer must differ from proposer/approver")
        if not evidence_hash:
            raise ValueError("evidence hash required")
        row = {"decision_id": decision_id, "reviewer": reviewer,
               "evidence_hash": evidence_hash, "amount": None,
               "applied": False,
               "note": "复核登记不等于开通，支付施工属保留域"}
        self.amount_reviews[decision_id] = row
        self._log("amount_review", decision_id, reviewer,
                  evidence_hash)
        return dict(row)

    # ---------- 透明月报发布闸（三门齐+双人签才 published） ----------
    def publish_monthly(self, month, *, signer, second,
                        actor_kind="human", now=None):
        self._require_human(signer, actor_kind)
        self._require_human(second, actor_kind)
        if signer == second:
            raise PermissionError("publish needs two distinct humans")
        if month in self.monthly_reports and \
                self.monthly_reports[month]["status"] == "published":
            raise ValueError("month already published")
        channel = self.channel_health4()
        gates = {"channel_settled":
                 channel["verdict"] != "待补",
                 "reviews_tracked": not self.untracked_reviews()
                 and bool(self.gov.reviews),
                 "handover_signed": bool(self.handovers)}
        status = "published" if all(gates.values()) else "blocked"
        row = {"month": month, "status": status, "gates": gates,
               "signer": signer, "second": second,
               "channel_verdict": channel["verdict"],
               "amount": None, "ts": int(self.clock())}
        row["hash"] = _h({k: row[k] for k in
                          ("month", "status", "gates", "signer")})
        self.monthly_reports[month] = row
        self._log("monthly_publish", month, signer, row["hash"])
        return dict(row)

    # ---------- 容量 / 日报 / 检查点 / 排水 ----------
    def capacity_budget(self, **kw):
        return self.gov.capacity_budget(**kw)

    def closeout_report(self, now=None):
        now = self.clock() if now is None else now
        report = {"ts": int(now), "gov": self.gov.gov_report(now),
                  "channel4": self.channel_health4(),
                  "handovers": len(self.handovers),
                  "untracked_reviews": self.untracked_reviews(),
                  "amount_reviews": len(self.amount_reviews),
                  "monthly": {m: r["status"] for m, r in
                              self.monthly_reports.items()},
                  "amount": None, "ai_final_money": False,
                  "ai_final_penalty": False,
                  "policy_version": POLICY_VERSION}
        report["hash"] = _h({k: report[k] for k in
                             ("ts", "handovers", "amount_reviews")})
        return report

    def checkpoint(self) -> str:
        state = {"gov": self.gov.checkpoint(),
                 "effective_fail_line": self.effective_fail_line,
                 "fail_line_version": self.fail_line_version,
                 "applied_fail_line_version":
                     self.applied_fail_line_version,
                 "fail_line_proposals": self.fail_line_proposals,
                 "handovers": self.handovers,
                 "review_followups": {str(k): v for k, v in
                                      self.review_followups.items()},
                 "amount_reviews": self.amount_reviews,
                 "monthly_reports": self.monthly_reports,
                 "audit": self._audit, "seq": self._seq}
        return json.dumps({"state": state, "hash": _h(state)},
                          ensure_ascii=False, sort_keys=True)

    @classmethod
    def restore(cls, blob, *, commons=None, service=None, clock=None):
        snap = json.loads(blob)
        if _h(snap["state"]) != snap["hash"]:
            raise ValueError("checkpoint tampered")
        s = snap["state"]
        gov = EcoServiceGov.restore(
            s["gov"], commons=commons, service=service, clock=clock)
        out = cls(gov=gov, clock=clock)
        out.effective_fail_line = s["effective_fail_line"]
        out.fail_line_version = s["fail_line_version"]
        out.applied_fail_line_version = \
            s["applied_fail_line_version"]
        out.fail_line_proposals = s["fail_line_proposals"]
        out.handovers = s["handovers"]
        out.review_followups = {int(k): v for k, v in
                                s["review_followups"].items()}
        out.amount_reviews = s["amount_reviews"]
        out.monthly_reports = s["monthly_reports"]
        out._audit = s["audit"]
        out._seq = s["seq"]
        if not out.verify_audit():
            raise ValueError("audit chain broken after restore")
        return out

    def drain_audit(self, cursor=0):
        rows = [{"event_id": f"eco-service4:{r['seq']}",
                 "organ": "eco-service4", "action": r["action"],
                 "ref": r["ref"], "actor": r["actor"],
                 "detail_hash": r["detail_hash"], "hash": r["hash"]}
                for r in self._audit if r["seq"] > cursor]
        new_cursor = self._audit[-1]["seq"] if self._audit else cursor
        return rows, new_cursor
