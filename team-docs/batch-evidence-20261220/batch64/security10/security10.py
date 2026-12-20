"""安全底座十 (batch64 第1线): 监督复核闭环收口样机。

承 batch62 security9 监督复核闭环面真器官 import 串联不重写
(supervision/oversight/guard/assurance/close/gov/ops/core
同一账本), 补第十层:
- 再验证监督复核的复核: 已监督复核偏差须异于认领人/
  处置人/原复核人/再验证人/监督复核人的第五真人复核
  + 证据哈希, 复核真跑 watchdog, 漂移再现判不过并重开,
  只报不自动关闸。
- 逾期处置监督的复核: 已监督处置须异于处置登记人/
  复核人/监督人的第四真人复核, 节律仍逾期如实判不过,
  复核不重置节律不冒充复核完成。
- 升级监督的复核: 已监督升级须异于认领人/升级登记人/
  确认人/监督人复核, 跟踪未关闭判不过, 不冒充已修复。
- 交接监督的复核: 已监督交接须异于交出人/接手人/
  监督人复核, 复核不自动认领口径不变。
- 监督复核收口包: 四面一包哈希封存, 不过优先、待补
  次之, payload 不入包; 无任何复核记录判待补。
- 检查点包哈希篡改拒恢复; 审计排水 security10:<seq>。
本地样机未部署; 政策真值/enforce 真接线/真鉴权待补。
"""
import hashlib
import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for _p in ("batch62/security9", "batch60/security8",
           "batch58/security7", "batch56/security6",
           "batch54/security5", "batch52/security4",
           "batch50/security3", "batch48/security2",
           "batch46/security1"):
    sys.path.insert(0, str(ROOT / _p))
from security9 import SecuritySupervisionClosure  # noqa: E402
from security1 import SecurityError  # noqa: E402


def _canon(obj):
    return json.dumps(obj, ensure_ascii=False, sort_keys=True,
                      separators=(",", ":"))


def _hash(obj):
    return hashlib.sha256(_canon(obj).encode("utf-8")).hexdigest()


class SecurityClosureReview:
    def __init__(self, closure=None, clock=time.time):
        self.closure = closure or SecuritySupervisionClosure(
            clock=clock)
        self.supervision = self.closure.supervision
        self.oversight = self.closure.oversight
        self.guard = self.closure.guard
        self.assurance = self.closure.assurance
        self.close = self.closure.close
        self.gov = self.closure.gov
        self.ops = self.closure.ops
        self.core = self.closure.core
        self.clock = clock
        self.reverify_review_reviews = {}
        self.disposition_supervision_reviews = {}
        self.escalation_supervision_reviews = {}
        self.handover_supervision_reviews = {}
        self.audit = []
        self._seq = 0

    def _log(self, action, summary):
        self._seq += 1
        prev = self.audit[-1]["hash"] if self.audit else "0" * 64
        row = {"seq": self._seq,
               "event_id": f"security10:{self._seq}",
               "action": action, "summary_hash": _hash(summary),
               "prev": prev, "ts": self.clock()}
        row["hash"] = _hash({k: row[k] for k in
                             ("seq", "event_id", "action",
                              "summary_hash", "prev", "ts")})
        self.audit.append(row)
        return row

    @staticmethod
    def _human(name, kind, what):
        if kind != "human" or not name:
            raise SecurityError(f"{what}须真人, AI/系统拒绝")

    @staticmethod
    def _evidence(evidence_hash, what):
        if not evidence_hash:
            raise SecurityError(f"{what}须证据哈希")

    # ---------- 再验证监督复核的复核 ----------
    def review_reverify_review(self, key, reviewer, evidence_hash,
                               expected=None,
                               reviewer_type="human"):
        self._human(reviewer, reviewer_type, "监督复核的复核")
        sup_review = self.closure.reverify_reviews.get(key)
        if sup_review is None:
            raise SecurityError("无监督复核记录不可复核")
        if key in self.reverify_review_reviews:
            raise SecurityError("监督复核已复核, 不重复登记")
        rec = self.supervision.reverifications.get(key) or {}
        case = self.guard.deviation_cases.get(key) or {}
        banned = {case.get("claimer"), case.get("resolver"),
                  rec.get("prior_reviewer"), rec.get("verifier"),
                  sup_review["reviewer"]}
        if reviewer in banned:
            raise SecurityError(
                "复核须异于认领人/处置人/原复核人/再验证人/"
                "监督复核人")
        self._evidence(evidence_hash, "监督复核的复核")
        watch = self.assurance.enforce_watchdog(expected)
        verdict = "过" if watch["verdict"] == "过" else "不过"
        review = {"key": key, "reviewer": reviewer,
                  "evidence_hash": evidence_hash,
                  "verdict": verdict,
                  "prior_verdict": sup_review["verdict"],
                  "ts": self.clock(),
                  "note": "漂移再现判不过并重开, 只报不自动关闸"}
        self.reverify_review_reviews[key] = review
        if verdict == "不过" and case.get("status") == "resolved":
            case["status"] = "claimed"
            case["resolver"] = None
            case["evidence_hash"] = None
            case.pop("resolved_at", None)
        self._log("reverify_review_review", key)
        return {"verdict": verdict, "review": dict(review),
                "case_status": case.get("status")}

    # ---------- 逾期处置监督的复核 ----------
    def review_disposition_supervision(self, disposition_id, actor,
                                       evidence_hash,
                                       actor_type="human"):
        self._human(actor, actor_type, "处置监督复核")
        sup = self.closure.disposition_supervisions.get(
            disposition_id)
        if sup is None:
            raise SecurityError("无处置监督记录不可复核")
        if disposition_id in self.disposition_supervision_reviews:
            raise SecurityError("处置监督已复核, 不重复登记")
        review = self.supervision.disposition_reviews.get(
            disposition_id) or {}
        disp = next(
            (d for d in self.supervision.overdue_dispositions
             if d["disposition_id"] == disposition_id), {})
        if actor in (disp.get("actor"), review.get("reviewer"),
                     sup["actor"]):
            raise SecurityError(
                "复核须异于处置登记人/复核人/监督人")
        self._evidence(evidence_hash, "处置监督复核")
        cadence = self.oversight.wiring_recheck_cadence(
            disp.get("interval_days"))
        verdict = cadence["verdict"]
        rec = {"disposition_id": disposition_id, "actor": actor,
               "evidence_hash": evidence_hash, "verdict": verdict,
               "prior_verdict": sup["verdict"],
               "ts": self.clock(),
               "note": "复核不重置节律, 仍逾期如实判不过"}
        self.disposition_supervision_reviews[disposition_id] = rec
        self._log("disposition_supervision_review", disposition_id)
        return {"verdict": verdict, "record": dict(rec)}

    # ---------- 升级监督的复核 ----------
    def review_escalation_supervision(self, followup_id, actor,
                                      evidence_hash,
                                      actor_type="human"):
        self._human(actor, actor_type, "升级监督复核")
        sup = self.closure.escalation_supervisions.get(followup_id)
        if sup is None:
            raise SecurityError("无升级监督记录不可复核")
        if followup_id in self.escalation_supervision_reviews:
            raise SecurityError("升级监督已复核, 不重复登记")
        esc = self.supervision.escalations.get(followup_id) or {}
        followup = self.oversight.followups.get(followup_id) or {}
        banned = {followup.get("claimer"), esc.get("actor"),
                  esc.get("acknowledged_by"), sup["actor"]}
        if actor in banned:
            raise SecurityError(
                "复核须异于认领人/升级登记人/确认人/监督人")
        self._evidence(evidence_hash, "升级监督复核")
        verdict = "过" if followup.get("status") == "closed" \
            else "不过"
        rec = {"followup_id": followup_id, "actor": actor,
               "evidence_hash": evidence_hash, "verdict": verdict,
               "prior_verdict": sup["verdict"],
               "followup_status": followup.get("status"),
               "ts": self.clock(),
               "note": "跟踪未关闭判不过, 不冒充渠道已修复"}
        self.escalation_supervision_reviews[followup_id] = rec
        self._log("escalation_supervision_review", followup_id)
        return {"verdict": verdict, "record": dict(rec)}

    # ---------- 交接监督的复核 ----------
    def review_handover_supervision(self, pack_hash, actor,
                                    evidence_hash,
                                    actor_type="human"):
        self._human(actor, actor_type, "交接监督复核")
        sup = self.closure.handover_supervisions.get(pack_hash)
        if sup is None:
            raise SecurityError("无交接监督记录不可复核")
        if pack_hash in self.handover_supervision_reviews:
            raise SecurityError("交接监督已复核, 不重复登记")
        ack = self.supervision.handover_acks.get(pack_hash) or {}
        handover = next(
            (h for h in self.oversight.patrol_handovers
             if h["pack_hash"] == pack_hash), {})
        if actor in (handover.get("giver"), ack.get("receiver"),
                     sup["actor"]):
            raise SecurityError(
                "复核须异于交出人/接手人/监督人")
        self._evidence(evidence_hash, "交接监督复核")
        rec = {"pack_hash": pack_hash, "actor": actor,
               "evidence_hash": evidence_hash, "verdict": "过",
               "prior_verdict": sup["verdict"],
               "auto_claim": False, "ts": self.clock(),
               "note": "复核不自动认领偏差"}
        self.handover_supervision_reviews[pack_hash] = rec
        self._log("handover_supervision_review", pack_hash)
        return {"verdict": "过", "record": dict(rec)}

    # ---------- 监督复核收口包 ----------
    def closure_review_report(self, interval_days=None):
        cadence = self.supervision.handover_ack_cadence(
            interval_days)
        tables = (self.reverify_review_reviews,
                  self.disposition_supervision_reviews,
                  self.escalation_supervision_reviews,
                  self.handover_supervision_reviews)
        verdicts = []
        for table in tables:
            verdicts += [r["verdict"] for r in table.values()]
        verdicts.append(cadence["verdict"])
        if not any(tables):
            verdicts.append("待补")
        if "不过" in verdicts:
            verdict = "不过"
        elif "待补" in verdicts:
            verdict = "待补"
        else:
            verdict = "过"
        body = {
            "verdict": verdict,
            "reverify_review_reviews": [
                dict(self.reverify_review_reviews[k])
                for k in sorted(self.reverify_review_reviews)],
            "disposition_supervision_reviews": [
                dict(self.disposition_supervision_reviews[k])
                for k in sorted(
                    self.disposition_supervision_reviews)],
            "escalation_supervision_reviews": [
                dict(self.escalation_supervision_reviews[k])
                for k in sorted(
                    self.escalation_supervision_reviews)],
            "handover_supervision_reviews": [
                dict(self.handover_supervision_reviews[k])
                for k in sorted(
                    self.handover_supervision_reviews)],
            "open_deviations": self.guard.open_deviations(),
            "handover_ack_cadence": cadence,
        }
        return {"verdict": verdict, "body": body,
                "hash": _hash(body)}

    # ---------- 检查点 / 排水 ----------
    def checkpoint(self):
        body = {"closure": self.closure.checkpoint(),
                "reverify_review_reviews":
                    self.reverify_review_reviews,
                "disposition_supervision_reviews":
                    self.disposition_supervision_reviews,
                "escalation_supervision_reviews":
                    self.escalation_supervision_reviews,
                "handover_supervision_reviews":
                    self.handover_supervision_reviews,
                "audit_len": len(self.audit)}
        body = json.loads(_canon(body))
        return {"body": body, "hash": _hash(body)}

    def restore(self, cp):
        if _hash(cp["body"]) != cp["hash"]:
            raise SecurityError("检查点哈希不符, 篡改拒恢复")
        body = cp["body"]
        self.closure.restore(body["closure"])
        for name in ("reverify_review_reviews",
                     "disposition_supervision_reviews",
                     "escalation_supervision_reviews",
                     "handover_supervision_reviews"):
            setattr(self, name, {
                k: dict(v) for k, v in body[name].items()})
        return self.core.health()

    def audit_drain(self, cursor=0):
        rows = [dict(r) for r in self.audit if r["seq"] > cursor]
        return {"rows": rows,
                "cursor": rows[-1]["seq"] if rows else cursor}
