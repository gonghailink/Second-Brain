"""客服风控二 · 处置队列样机（本地未部署）

承接 batch32/service1 风控闸（打分分档）：本件管 high/critical 之后怎么办——
人工队列、SLA、认领锁、人工终裁、双人复核、申诉重开、自动回复冷却、
审计哈希链。口径（2026-12-19 定版）：
- 钱/处罚永不 AI 终裁：认领与裁定 actor 必须 human，AI 一律拒绝。
- 违规处置阶梯：警告 -> 限流/关高级开关 -> 冻结只读 -> 封号；
  critical 的冻结/封号/退款批准须第二人复核（与裁定人不同）。
- 申诉：关案后可申诉一次，须新证据哈希；重复申诉不重开（防刷）。
- 隐私：只存 summary/evidence 哈希与信号名，正文永不入账。
- 风控中用户自动回复冷却：有未结 high/critical 案时停自动动作。
"""
from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass, field

POLICY_VERSION = "service-risk2-v1"
SLA_SEC = {"critical": 1800, "high": 4 * 3600, "medium": 24 * 3600}
LEVEL_RANK = {"low": 0, "medium": 1, "high": 2, "critical": 3}
DECISIONS = {
    "dismiss", "warn", "limit_features", "freeze_readonly",
    "refund_approve", "refund_reject", "ban",
}
MONEY_OR_PENALTY = {"limit_features", "freeze_readonly", "refund_approve",
                    "refund_reject", "ban"}
NEEDS_SECOND = {"freeze_readonly", "refund_approve", "ban"}


def _hash(obj) -> str:
    return hashlib.sha256(
        json.dumps(obj, sort_keys=True, ensure_ascii=False).encode("utf-8")
    ).hexdigest()


@dataclass
class Case:
    case_id: str
    user_id: str
    kind: str
    level: str
    score: int
    signals: list
    summary_hash: str
    created_ts: float
    sla_deadline: float
    status: str = "open"  # open/claimed/closed/reopened
    assignee: str = ""
    merged_events: int = 1
    appeals_used: int = 0
    decision: str = ""
    decided_by: str = ""
    evidence_hashes: list = field(default_factory=list)


class ServiceRiskQueue:
    """有状态处置队列。生产须换共享存储、真鉴权并算读写预算。"""

    def __init__(self):
        self.cases: dict = {}
        self._seen_events: set = set()
        self._audit: list = []
        self._seq = 0

    # ---------- 审计 ----------
    def _log(self, action, case_id, actor, detail_hash=""):
        prev = self._audit[-1]["hash"] if self._audit else "GENESIS"
        row = {"seq": len(self._audit) + 1, "action": action,
               "case_id": case_id, "actor": actor,
               "detail_hash": detail_hash, "prev": prev}
        row["hash"] = _hash(row)
        self._audit.append(row)
        return row

    def verify_audit(self) -> bool:
        prev = "GENESIS"
        for row in self._audit:
            body = {k: row[k] for k in
                    ("seq", "action", "case_id", "actor", "detail_hash", "prev")}
            if row["prev"] != prev or _hash(body) != row["hash"]:
                return False
            prev = row["hash"]
        return True

    # ---------- 入队 ----------
    def intake(self, *, event_id, user_id, kind, level, score, signals,
               summary_hash, ts):
        """low 不入队；medium 只观察不开案；high/critical 开案/合并。"""
        if event_id in self._seen_events:
            return {"duplicate": True, "case_id": ""}
        self._seen_events.add(event_id)
        if level in ("low", "medium"):
            self._log("watch" if level == "medium" else "pass", "", "system",
                      summary_hash)
            return {"duplicate": False, "case_id": "", "queued": False}
        for case in self.cases.values():
            if (case.user_id == user_id and case.kind == kind
                    and case.status in ("open", "claimed", "reopened")):
                case.merged_events += 1
                case.score = max(case.score, score)
                if LEVEL_RANK[level] > LEVEL_RANK[case.level]:
                    case.level = level
                    case.sla_deadline = min(
                        case.sla_deadline, ts + SLA_SEC[level])
                case.signals = sorted(set(case.signals) | set(signals))
                self._log("merge", case.case_id, "system", summary_hash)
                return {"duplicate": False, "case_id": case.case_id,
                        "queued": True, "merged": True}
        self._seq += 1
        case_id = f"SR2-{self._seq:04d}"
        case = Case(case_id, user_id, kind, level, score, sorted(set(signals)),
                    summary_hash, ts, ts + SLA_SEC[level])
        self.cases[case_id] = case
        self._log("intake", case_id, "system", summary_hash)
        return {"duplicate": False, "case_id": case_id, "queued": True,
                "merged": False}

    # ---------- 队列视图 ----------
    def queue(self):
        open_cases = [c for c in self.cases.values()
                      if c.status in ("open", "reopened")]
        return sorted(open_cases,
                      key=lambda c: (-LEVEL_RANK[c.level], -c.score,
                                     c.sla_deadline))

    def sla_breaches(self, now):
        return [c.case_id for c in self.cases.values()
                if c.status in ("open", "claimed", "reopened")
                and now > c.sla_deadline]

    def auto_reply_allowed(self, user_id) -> bool:
        """有未结 high/critical 案：停自动动作（冷却），只转人工。"""
        return not any(c.user_id == user_id
                       and c.status in ("open", "claimed", "reopened")
                       for c in self.cases.values())

    # ---------- 人工处置 ----------
    @staticmethod
    def _require_human(actor, actor_kind):
        if actor_kind != "human" or not actor:
            raise PermissionError("money/penalty and case handling: human only")

    def claim(self, case_id, actor, actor_kind="human"):
        self._require_human(actor, actor_kind)
        case = self.cases[case_id]
        if case.status == "claimed" and case.assignee != actor:
            raise PermissionError(f"already claimed by {case.assignee}")
        if case.status not in ("open", "reopened", "claimed"):
            raise ValueError(f"cannot claim status={case.status}")
        case.status, case.assignee = "claimed", actor
        self._log("claim", case_id, actor)
        return case

    def decide(self, case_id, decision, actor, *, actor_kind="human",
               reason_hash="", evidence_hash="", second_approver=""):
        self._require_human(actor, actor_kind)
        if decision not in DECISIONS:
            raise ValueError(f"unknown decision: {decision}")
        case = self.cases[case_id]
        if case.status != "claimed":
            raise ValueError("must claim before decide")
        if case.assignee != actor:
            raise PermissionError("only assignee may decide")
        if decision in MONEY_OR_PENALTY and not (reason_hash and evidence_hash):
            raise ValueError("money/penalty needs reason+evidence hash")
        if (case.level == "critical" and decision in NEEDS_SECOND
                and (not second_approver or second_approver == actor)):
            raise PermissionError("critical needs distinct second approver")
        case.status, case.decision, case.decided_by = "closed", decision, actor
        if evidence_hash:
            case.evidence_hashes.append(evidence_hash)
        self._log("decide:" + decision, case_id, actor,
                  _hash({"r": reason_hash, "e": evidence_hash,
                         "second": second_approver}))
        return case

    def appeal(self, case_id, *, new_evidence_hash, ts):
        case = self.cases[case_id]
        if case.status != "closed":
            raise ValueError("only closed case can appeal")
        if case.appeals_used >= 1:
            raise PermissionError("appeal already used; final stands")
        if not new_evidence_hash or new_evidence_hash in case.evidence_hashes:
            raise ValueError("appeal needs new evidence hash")
        case.appeals_used += 1
        case.status, case.assignee = "reopened", ""
        case.evidence_hashes.append(new_evidence_hash)
        case.sla_deadline = ts + SLA_SEC[case.level]
        self._log("appeal_reopen", case_id, case.user_id, new_evidence_hash)
        return case

    def metrics(self, now):
        by_status, by_level = {}, {}
        for c in self.cases.values():
            by_status[c.status] = by_status.get(c.status, 0) + 1
            by_level[c.level] = by_level.get(c.level, 0) + 1
        return {"cases": len(self.cases), "by_status": by_status,
                "by_level": by_level, "sla_breaches": len(self.sla_breaches(now)),
                "audit_rows": len(self._audit),
                "policy_version": POLICY_VERSION}


if __name__ == "__main__":
    q = ServiceRiskQueue()
    print(q.intake(event_id="e1", user_id="u1", kind="refund", level="critical",
                   score=85, signals=["refund_repeat", "chargeback_threat"],
                   summary_hash=_hash("demo"), ts=1000.0))
    print([c.case_id for c in q.queue()], q.metrics(1000.0))
