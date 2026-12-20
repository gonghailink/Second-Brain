"""生态客服五 · 跨域桥保障收口样机（本地未部署，未接生产总线）。

承 batch54 eco-service4 运营收口层真器官 import 串联，不重写：
四代管扫描节律计划/交接双签/失败线治理/评审跟踪/金额复核/
月报发布闸；本层补第五层保障收口，逐项对四代待补——
- 扫描完成登记：真人+证据哈希登记实际扫描，逾期完成记
  late/late_seconds 不洗白，只登记不自动执行、不挂 cron。
- 月报发布回执：published 后才可登记外部回执，blocked
  拒绝冒充，复核须异于登记人，channel_verified_by_prototype
  恒 False 不冒充真通道已核验。
- 渠道切换提案治理：渠道健康判不过才可提案，双人批只登记
  不自动切换，执行回执须异于提案/批准人，切换后复测按
  channel_health4 实账判定，仍不过如实报。
- 评审行动项：已跟踪评审才可挂行动项，负责人真人+期限+
  标题哈希，验收须异于负责人+证据哈希，逾期只报不自动验收。
- 金额复核后跟踪：已复核定案才可登记后续跟踪，登记不等于
  开通——amount 仍 None、不接支付，关闭跟踪须异人+证据。
- 交接节律：间隔假设显式才判定，无交接记录判待补，
  超间隔只报偏差不自动排班/认领。
- 保障包哈希封存正文不入包，不过优先、待补次之、缺真值
  不填零；检查点含四代全状态、篡改拒恢复；审计哈希链排水
  event_id 确定性、游标幂等。
钱/处罚永不 AI 终裁、正文不入账口径不变。
"""
from __future__ import annotations

import hashlib
import json
import os
import sys
import time

_HERE = os.path.dirname(os.path.abspath(__file__))
for _p in ("../../batch54/eco-service4", "../../batch51/eco-service3",
           "../../batch48/eco-service2", "../../batch45/eco-service1"):
    sys.path.insert(0, os.path.normpath(os.path.join(_HERE, _p)))

from eco_service4 import EcoServiceCloseout  # noqa: E402

POLICY_VERSION = "eco-service5-v1"


def _h(obj) -> str:
    return hashlib.sha256(
        json.dumps(obj, sort_keys=True, ensure_ascii=False,
                   default=str).encode("utf-8")).hexdigest()


class EcoServiceAssurance:
    """桥保障收口层。生产须换真鉴权、真值班表/通知通道、
    扫描/交接节律真挂载，并先算 D1 读写预算。"""

    def __init__(self, closeout=None, clock=None):
        self.clock = clock or time.time
        self.closeout = closeout or EcoServiceCloseout(clock=self.clock)
        self.gov = self.closeout.gov
        self.ops = self.closeout.ops
        self.bridge = self.closeout.bridge
        self.scan_completions = []
        self.publish_receipts = {}
        self.switch_proposals = {}
        self.review_actions = {}
        self.amount_followups = {}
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

    # ---------- 扫描完成登记（逾期不洗白，只登记不执行） ----------
    def record_scan_completion(self, *, actor, evidence_hash,
                               interval_seconds=None,
                               last_scan_ts=None, scanned_ts=None,
                               actor_kind="human"):
        self._require_human(actor, actor_kind)
        if not evidence_hash:
            raise ValueError("evidence hash required")
        scanned_ts = self.clock() if scanned_ts is None else scanned_ts
        late_seconds = None
        if interval_seconds and last_scan_ts is not None:
            late_seconds = max(
                0, int(scanned_ts - last_scan_ts - interval_seconds))
        row = {"actor": actor, "evidence_hash": evidence_hash,
               "scanned_ts": int(scanned_ts),
               "late": bool(late_seconds) if late_seconds is not None
               else None,
               "late_seconds": late_seconds,
               "cron_mounted": False, "auto_execute": False}
        self.scan_completions.append(row)
        self._log("scan_completion", str(len(self.scan_completions)),
                  actor, evidence_hash)
        return dict(row)

    # ---------- 月报发布回执（published 后才可登记） ----------
    def record_publish_receipt(self, month, *, actor, receipt_hash,
                               actor_kind="human"):
        self._require_human(actor, actor_kind)
        report = self.closeout.monthly_reports.get(month)
        if report is None or report["status"] != "published":
            raise ValueError("only published month can register "
                             "receipt; blocked is not published")
        if not receipt_hash:
            raise ValueError("receipt hash required")
        if month in self.publish_receipts:
            raise ValueError("receipt already registered")
        row = {"month": month, "actor": actor,
               "receipt_hash": receipt_hash, "reviewer": None,
               "channel_verified_by_prototype": False,
               "amount": None,
               "note": "回执登记不冒充真通道已核验"}
        self.publish_receipts[month] = row
        self._log("publish_receipt", month, actor, receipt_hash)
        return dict(row)

    def review_publish_receipt(self, month, *, reviewer,
                               evidence_hash, actor_kind="human"):
        self._require_human(reviewer, actor_kind)
        row = self.publish_receipts.get(month)
        if row is None:
            raise ValueError("publish receipt not found")
        if reviewer == row["actor"]:
            raise PermissionError("reviewer must differ from registrar")
        if not evidence_hash:
            raise ValueError("evidence hash required")
        row["reviewer"] = reviewer
        row["review_evidence_hash"] = evidence_hash
        self._log("publish_receipt_review", month, reviewer,
                  evidence_hash)
        return dict(row)

    # ---------- 渠道切换提案治理（只登记不自动切换） ----------
    def propose_channel_switch(self, proposal_id, *, proposer,
                               reason_hash, actor_kind="human"):
        self._require_human(proposer, actor_kind)
        health = self.closeout.channel_health4()
        if health["verdict"] != "不过":
            raise ValueError("channel switch only when health fails; "
                             f"verdict={health['verdict']}")
        if not reason_hash:
            raise ValueError("reason hash required")
        if proposal_id in self.switch_proposals:
            raise ValueError("proposal already registered")
        row = {"proposal_id": proposal_id, "proposer": proposer,
               "reason_hash": reason_hash, "status": "pending",
               "auto_switch": False}
        self.switch_proposals[proposal_id] = row
        self._log("channel_switch_propose", proposal_id, proposer,
                  reason_hash)
        return dict(row)

    def approve_channel_switch(self, proposal_id, *, approver,
                               actor_kind="human"):
        self._require_human(approver, actor_kind)
        prop = self.switch_proposals.get(proposal_id)
        if prop is None or prop["status"] != "pending":
            raise ValueError("only pending proposal can approve")
        if approver == prop["proposer"]:
            raise PermissionError("self-approval refused")
        prop["status"] = "approved"
        prop["approver"] = approver
        self._log("channel_switch_approve", proposal_id, approver)
        return dict(prop)

    def record_switch_execution(self, proposal_id, *, executor,
                                evidence_hash, actor_kind="human"):
        self._require_human(executor, actor_kind)
        prop = self.switch_proposals.get(proposal_id)
        if prop is None or prop["status"] != "approved":
            raise ValueError("only approved proposal can record "
                             "execution")
        if executor in (prop["proposer"], prop["approver"]):
            raise PermissionError(
                "executor must differ from proposer/approver")
        if not evidence_hash:
            raise ValueError("evidence hash required")
        prop["status"] = "executed_registered"
        prop["executor"] = executor
        prop["execution_evidence_hash"] = evidence_hash
        prop["auto_switch"] = False
        self._log("channel_switch_execution", proposal_id, executor,
                  evidence_hash)
        return dict(prop)

    def retest_channel_after_switch(self, proposal_id, *, actor,
                                    actor_kind="human"):
        self._require_human(actor, actor_kind)
        prop = self.switch_proposals.get(proposal_id)
        if prop is None or prop["status"] != "executed_registered":
            raise ValueError("retest only after execution registered")
        if actor == prop["executor"]:
            raise PermissionError("retester must differ from executor")
        health = self.closeout.channel_health4()
        prop["retest_verdict"] = health["verdict"]
        prop["retester"] = actor
        self._log("channel_switch_retest", proposal_id, actor)
        return {"proposal_id": proposal_id,
                "verdict": health["verdict"],
                "fail_rate": health.get("fail_rate"),
                "auto_switch": False,
                "note": "仍不过如实报，不冒充已修复"
                if health["verdict"] == "不过" else "复测按实账判定"}

    # ---------- 评审行动项（已跟踪才可挂，验收异人） ----------
    def add_review_action(self, action_id, review_index, *, owner,
                          due_ts, title_hash, actor_kind="human"):
        self._require_human(owner, actor_kind)
        if review_index in self.closeout.untracked_reviews() or \
                not (0 <= review_index < len(self.gov.reviews)):
            raise ValueError("action only for tracked review")
        if not title_hash or due_ts is None:
            raise ValueError("title hash and due_ts required")
        if action_id in self.review_actions:
            raise ValueError("action already registered")
        row = {"action_id": action_id, "review_index": review_index,
               "owner": owner, "due_ts": int(due_ts),
               "title_hash": title_hash, "status": "open",
               "auto_adjust": False}
        self.review_actions[action_id] = row
        self._log("review_action_add", action_id, owner, title_hash)
        return dict(row)

    def accept_review_action(self, action_id, *, actor,
                             evidence_hash, actor_kind="human"):
        self._require_human(actor, actor_kind)
        row = self.review_actions.get(action_id)
        if row is None or row["status"] != "open":
            raise ValueError("only open action can accept")
        if actor == row["owner"]:
            raise PermissionError("acceptor must differ from owner")
        if not evidence_hash:
            raise ValueError("evidence hash required")
        row["status"] = "accepted"
        row["acceptor"] = actor
        row["evidence_hash"] = evidence_hash
        self._log("review_action_accept", action_id, actor,
                  evidence_hash)
        return dict(row)

    def overdue_review_actions(self, now=None):
        now = self.clock() if now is None else now
        return [{"action_id": r["action_id"], "owner": r["owner"],
                 "overdue_seconds": int(now - r["due_ts"])}
                for r in self.review_actions.values()
                if r["status"] == "open" and now > r["due_ts"]]

    # ---------- 金额复核后跟踪（跟踪不开通） ----------
    def add_amount_followup(self, decision_id, *, actor, title_hash,
                            actor_kind="human"):
        self._require_human(actor, actor_kind)
        if decision_id not in self.closeout.amount_reviews:
            raise ValueError("followup only after amount review")
        if not title_hash:
            raise ValueError("title hash required")
        if decision_id in self.amount_followups:
            raise ValueError("followup already registered")
        row = {"decision_id": decision_id, "actor": actor,
               "title_hash": title_hash, "status": "open",
               "amount": None, "applied": False,
               "note": "跟踪登记不等于开通，支付施工属保留域"}
        self.amount_followups[decision_id] = row
        self._log("amount_followup_add", decision_id, actor,
                  title_hash)
        return dict(row)

    def close_amount_followup(self, decision_id, *, actor,
                              evidence_hash, actor_kind="human"):
        self._require_human(actor, actor_kind)
        row = self.amount_followups.get(decision_id)
        if row is None or row["status"] != "open":
            raise ValueError("only open followup can close")
        if actor == row["actor"]:
            raise PermissionError("closer must differ from registrar")
        if not evidence_hash:
            raise ValueError("evidence hash required")
        row["status"] = "closed"
        row["closer"] = actor
        row["evidence_hash"] = evidence_hash
        row["amount"] = None
        row["applied"] = False
        self._log("amount_followup_close", decision_id, actor,
                  evidence_hash)
        return dict(row)

    # ---------- 交接节律（假设显式，只报不自动排班） ----------
    def handover_rhythm(self, *, interval_seconds=None, now=None):
        now = self.clock() if now is None else now
        if not interval_seconds or interval_seconds <= 0:
            return {"verdict": "待补",
                    "reason": "interval assumption required",
                    "auto_schedule": False, "auto_claim": False}
        if not self.closeout.handovers:
            return {"verdict": "待补",
                    "reason": "no handover registered",
                    "interval_seconds": interval_seconds,
                    "auto_schedule": False, "auto_claim": False}
        last = max(h["ts"] for h in self.closeout.handovers)
        overdue = max(0, int(now - last - interval_seconds))
        return {"verdict": "不过" if overdue else "过",
                "interval_seconds": interval_seconds,
                "last_handover_ts": last,
                "overdue_seconds": overdue,
                "auto_schedule": False, "auto_claim": False}

    # ---------- 容量 / 保障包 / 检查点 / 排水 ----------
    def capacity_budget(self, **kw):
        return self.closeout.capacity_budget(**kw)

    def assurance_pack(self, now=None, *, scan_interval_seconds=None,
                       handover_interval_seconds=None):
        now = self.clock() if now is None else now
        channel = self.closeout.channel_health4()
        overdue = self.overdue_review_actions(now)
        rhythm = self.handover_rhythm(
            interval_seconds=handover_interval_seconds, now=now)
        scan_plan = self.closeout.scan_rhythm_plan(
            interval_seconds=scan_interval_seconds,
            last_scan_ts=(self.scan_completions[-1]["scanned_ts"]
                          if self.scan_completions else None),
            now=now)
        items = {"channel": channel["verdict"],
                 "scan_rhythm": scan_plan["verdict"],
                 "handover_rhythm": rhythm["verdict"],
                 "overdue_actions": "不过" if overdue else "过",
                 "untracked_reviews":
                     "不过" if self.closeout.untracked_reviews()
                     else "过"}
        if "不过" in items.values():
            verdict = "不过"
        elif "待补" in items.values():
            verdict = "待补"
        else:
            verdict = "过"
        pack = {"ts": int(now), "verdict": verdict, "items": items,
                "closeout": self.closeout.closeout_report(now),
                "scan_completions": len(self.scan_completions),
                "publish_receipts": len(self.publish_receipts),
                "switch_proposals": {
                    pid: p["status"]
                    for pid, p in self.switch_proposals.items()},
                "overdue_actions": overdue,
                "amount_followups": {
                    did: r["status"]
                    for did, r in self.amount_followups.items()},
                "amount": None, "ai_final_money": False,
                "ai_final_penalty": False,
                "policy_version": POLICY_VERSION}
        pack["hash"] = _h({k: pack[k] for k in
                           ("ts", "verdict", "items",
                            "scan_completions")})
        return pack

    def checkpoint(self) -> str:
        state = {"closeout": self.closeout.checkpoint(),
                 "scan_completions": self.scan_completions,
                 "publish_receipts": self.publish_receipts,
                 "switch_proposals": self.switch_proposals,
                 "review_actions": self.review_actions,
                 "amount_followups": self.amount_followups,
                 "audit": self._audit, "seq": self._seq}
        return json.dumps({"state": state, "hash": _h(state)},
                          ensure_ascii=False, sort_keys=True)

    @classmethod
    def restore(cls, blob, *, commons=None, service=None, clock=None):
        snap = json.loads(blob)
        if _h(snap["state"]) != snap["hash"]:
            raise ValueError("checkpoint tampered")
        s = snap["state"]
        closeout = EcoServiceCloseout.restore(
            s["closeout"], commons=commons, service=service,
            clock=clock)
        out = cls(closeout=closeout, clock=clock)
        out.scan_completions = s["scan_completions"]
        out.publish_receipts = s["publish_receipts"]
        out.switch_proposals = s["switch_proposals"]
        out.review_actions = s["review_actions"]
        out.amount_followups = s["amount_followups"]
        out._audit = s["audit"]
        out._seq = s["seq"]
        if not out.verify_audit():
            raise ValueError("audit chain broken after restore")
        return out

    def drain_audit(self, cursor=0):
        rows = [{"event_id": f"eco-service5:{r['seq']}",
                 "organ": "eco-service5", "action": r["action"],
                 "ref": r["ref"], "actor": r["actor"],
                 "detail_hash": r["detail_hash"], "hash": r["hash"]}
                for r in self._audit if r["seq"] > cursor]
        new_cursor = self._audit[-1]["seq"] if self._audit else cursor
        return rows, new_cursor
