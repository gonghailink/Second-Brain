"""安全底座十二 (batch68 逐线补位线): 监督复核闭环收口复核再收口样机。

承 batch66 security11 监督复核闭环收口复核面真器官 import 串联
不重写 (closure/supervision/oversight/guard/assurance/
close/gov/ops/core 同一账本), 补第十二层:
- 再验证收口复核的再复核: 已再复核偏差须异于认领人/
  处置人/原复核人/再验证人/监督复核人/收口复核人/
  收口再复核人的第七真人复核 + 证据哈希, 复核真跑 watchdog, 漂移再现
  判不过并重开, 只报不自动关闸。
- 逾期处置收口再复核的再复核: 已再复核处置须异于处置登记人/
  复核人/监督人/收口复核人/收口再复核人的第六真人复核, 节律仍逾期
  如实判不过, 复核不重置节律不冒充复核完成。
- 升级收口再复核的再复核: 已再复核升级须异于认领人/升级登记人/
  确认人/监督人/收口复核人/收口再复核人复核, 跟踪未关闭判不过,
  不冒充渠道已修复。
- 交接收口再复核的再复核: 已再复核交接须异于交出人/接手人/
  监督人/收口复核人/收口再复核人复核, 复核不自动认领口径不变。
- 监督复核收口再复核包: 四面一包哈希封存, 不过优先、待补
  次之, payload 不入包; 无任何复核记录判待补。
- 检查点包哈希篡改拒恢复; 审计排水 security12:<seq>。
本地样机未部署; 政策真值/enforce 真接线/真鉴权待补。
"""
import hashlib
import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for _p in ("batch66/security11", "batch64/security10", "batch62/security9",
           "batch60/security8", "batch58/security7",
           "batch56/security6", "batch54/security5",
           "batch52/security4", "batch50/security3",
           "batch48/security2", "batch46/security1"):
    sys.path.insert(0, str(ROOT / _p))
from security11 import SecurityReviewClosure  # noqa: E402
from security1 import SecurityError  # noqa: E402


def _canon(obj):
    return json.dumps(obj, ensure_ascii=False, sort_keys=True,
                      separators=(",", ":"))


def _hash(obj):
    return hashlib.sha256(_canon(obj).encode("utf-8")).hexdigest()


class SecurityFinalClosureReview:
    def __init__(self, review=None, clock=time.time):
        self.review = review or SecurityReviewClosure(clock=clock)
        self.closure = self.review.closure
        self.supervision = self.review.supervision
        self.oversight = self.review.oversight
        self.guard = self.review.guard
        self.assurance = self.review.assurance
        self.close = self.review.close
        self.gov = self.review.gov
        self.ops = self.review.ops
        self.core = self.review.core
        self.clock = clock
        self.reverify_final_reviews = {}
        self.disposition_final_reviews = {}
        self.escalation_final_reviews = {}
        self.handover_final_reviews = {}
        self.audit = []
        self._seq = 0

    def _log(self, action, summary):
        self._seq += 1
        prev = self.audit[-1]["hash"] if self.audit else "0" * 64
        row = {"seq": self._seq,
               "event_id": f"security12:{self._seq}",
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

    # ---------- 再验证收口再复核的复核 ----------
    def review_reverify_final(self, key, reviewer, evidence_hash,
                                expected=None,
                                reviewer_type="human"):
        self._human(reviewer, reviewer_type, "收口再复核的复核")
        prior = self.review.reverify_closure_reviews.get(key)
        if prior is None:
            raise SecurityError("无收口再复核记录不可复核")
        if key in self.reverify_final_reviews:
            raise SecurityError("收口再复核已复核, 不重复登记")
        rec = self.supervision.reverifications.get(key) or {}
        case = self.guard.deviation_cases.get(key) or {}
        sup_review = self.closure.reverify_reviews.get(key) or {}
        closure_review = self.review.review.\
            reverify_review_reviews.get(key) or {}
        banned = {case.get("claimer"), case.get("resolver"),
                  rec.get("prior_reviewer"), rec.get("verifier"),
                  sup_review.get("reviewer"),
                  closure_review.get("reviewer"),
                  prior["reviewer"]}
        if reviewer in banned:
            raise SecurityError(
                "复核须异于认领人/处置人/原复核人/再验证人/"
                "监督复核人/收口复核人/收口再复核人")
        self._evidence(evidence_hash, "收口再复核的复核")
        watch = self.assurance.enforce_watchdog(expected)
        verdict = "过" if watch["verdict"] == "过" else "不过"
        review = {"key": key, "reviewer": reviewer,
                  "evidence_hash": evidence_hash,
                  "verdict": verdict,
                  "prior_verdict": prior["verdict"],
                  "ts": self.clock(),
                  "note": "漂移再现判不过并重开, 只报不自动关闸"}
        self.reverify_final_reviews[key] = review
        if verdict == "不过" and case.get("status") == "resolved":
            case["status"] = "claimed"
            case["resolver"] = None
            case["evidence_hash"] = None
            case.pop("resolved_at", None)
        self._log("reverify_final_review", key)
        return {"verdict": verdict, "review": dict(review),
                "case_status": case.get("status")}

    # ---------- 逾期处置收口再复核的复核 ----------
    def review_disposition_final(self, disposition_id, actor,
                                   evidence_hash,
                                   actor_type="human"):
        self._human(actor, actor_type, "处置收口再复核")
        prior = self.review.disposition_closure_reviews.get(
            disposition_id)
        if prior is None:
            raise SecurityError("无处置收口再复核记录不可复核")
        if disposition_id in self.disposition_final_reviews:
            raise SecurityError("处置收口再复核已复核, 不重复登记")
        sup = self.closure.disposition_supervisions.get(
            disposition_id) or {}
        review = self.supervision.disposition_reviews.get(
            disposition_id) or {}
        disp = next(
            (d for d in self.supervision.overdue_dispositions
             if d["disposition_id"] == disposition_id), {})
        closure_review = self.review.review.\
            disposition_supervision_reviews.get(
                disposition_id) or {}
        if actor in (disp.get("actor"), review.get("reviewer"),
                     sup.get("actor"),
                     closure_review.get("actor"),
                     prior["actor"]):
            raise SecurityError(
                "复核须异于处置登记人/复核人/监督人/收口复核人/收口再复核人")
        self._evidence(evidence_hash, "处置收口再复核")
        cadence = self.oversight.wiring_recheck_cadence(
            disp.get("interval_days"))
        verdict = cadence["verdict"]
        rec = {"disposition_id": disposition_id, "actor": actor,
               "evidence_hash": evidence_hash, "verdict": verdict,
               "prior_verdict": prior["verdict"],
               "ts": self.clock(),
               "note": "复核不重置节律, 仍逾期如实判不过"}
        self.disposition_final_reviews[disposition_id] = rec
        self._log("disposition_final_review", disposition_id)
        return {"verdict": verdict, "record": dict(rec)}

    # ---------- 升级收口再复核的复核 ----------
    def review_escalation_final(self, followup_id, actor,
                                  evidence_hash,
                                  actor_type="human"):
        self._human(actor, actor_type, "升级收口再复核")
        prior = self.review.escalation_closure_reviews.get(
            followup_id)
        if prior is None:
            raise SecurityError("无升级收口再复核记录不可复核")
        if followup_id in self.escalation_final_reviews:
            raise SecurityError("升级收口再复核已复核, 不重复登记")
        sup = self.closure.escalation_supervisions.get(
            followup_id) or {}
        esc = self.supervision.escalations.get(followup_id) or {}
        followup = self.oversight.followups.get(followup_id) or {}
        closure_review = self.review.review.\
            escalation_supervision_reviews.get(followup_id) or {}
        banned = {followup.get("claimer"), esc.get("actor"),
                  esc.get("acknowledged_by"), sup.get("actor"),
                  closure_review.get("actor"), prior["actor"]}
        if actor in banned:
            raise SecurityError(
                "复核须异于认领人/升级登记人/确认人/监督人/"
                "收口复核人/收口再复核人")
        self._evidence(evidence_hash, "升级收口再复核")
        verdict = "过" if followup.get("status") == "closed" \
            else "不过"
        rec = {"followup_id": followup_id, "actor": actor,
               "evidence_hash": evidence_hash, "verdict": verdict,
               "prior_verdict": prior["verdict"],
               "followup_status": followup.get("status"),
               "ts": self.clock(),
               "note": "跟踪未关闭判不过, 不冒充渠道已修复"}
        self.escalation_final_reviews[followup_id] = rec
        self._log("escalation_final_review", followup_id)
        return {"verdict": verdict, "record": dict(rec)}

    # ---------- 交接收口再复核的复核 ----------
    def review_handover_final(self, pack_hash, actor,
                                evidence_hash,
                                actor_type="human"):
        self._human(actor, actor_type, "交接收口再复核")
        prior = self.review.handover_closure_reviews.get(
            pack_hash)
        if prior is None:
            raise SecurityError("无交接收口再复核记录不可复核")
        if pack_hash in self.handover_final_reviews:
            raise SecurityError("交接收口再复核已复核, 不重复登记")
        sup = self.closure.handover_supervisions.get(
            pack_hash) or {}
        ack = self.supervision.handover_acks.get(pack_hash) or {}
        handover = next(
            (h for h in self.oversight.patrol_handovers
             if h["pack_hash"] == pack_hash), {})
        closure_review = self.review.review.\
            handover_supervision_reviews.get(pack_hash) or {}
        if actor in (handover.get("giver"), ack.get("receiver"),
                     sup.get("actor"),
                     closure_review.get("actor"),
                     prior["actor"]):
            raise SecurityError(
                "复核须异于交出人/接手人/监督人/收口复核人/收口再复核人")
        self._evidence(evidence_hash, "交接收口再复核")
        rec = {"pack_hash": pack_hash, "actor": actor,
               "evidence_hash": evidence_hash, "verdict": "过",
               "prior_verdict": prior["verdict"],
               "auto_claim": False, "ts": self.clock(),
               "note": "复核不自动认领偏差"}
        self.handover_final_reviews[pack_hash] = rec
        self._log("handover_final_review", pack_hash)
        return {"verdict": "过", "record": dict(rec)}

    # ---------- 监督复核收口再复核包 ----------
    def final_closure_report(self, interval_days=None):
        cadence = self.supervision.handover_ack_cadence(
            interval_days)
        tables = (self.reverify_final_reviews,
                  self.disposition_final_reviews,
                  self.escalation_final_reviews,
                  self.handover_final_reviews)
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
            "reverify_final_reviews": [
                dict(self.reverify_final_reviews[k])
                for k in sorted(self.reverify_final_reviews)],
            "disposition_final_reviews": [
                dict(self.disposition_final_reviews[k])
                for k in sorted(
                    self.disposition_final_reviews)],
            "escalation_final_reviews": [
                dict(self.escalation_final_reviews[k])
                for k in sorted(
                    self.escalation_final_reviews)],
            "handover_final_reviews": [
                dict(self.handover_final_reviews[k])
                for k in sorted(
                    self.handover_final_reviews)],
            "open_deviations": self.guard.open_deviations(),
            "handover_ack_cadence": cadence,
        }
        return {"verdict": verdict, "body": body,
                "hash": _hash(body)}

    # ---------- 检查点 / 排水 ----------
    def checkpoint(self):
        body = {"review": self.review.checkpoint(),
                "reverify_final_reviews":
                    self.reverify_final_reviews,
                "disposition_final_reviews":
                    self.disposition_final_reviews,
                "escalation_final_reviews":
                    self.escalation_final_reviews,
                "handover_final_reviews":
                    self.handover_final_reviews,
                "audit_len": len(self.audit)}
        body = json.loads(_canon(body))
        return {"body": body, "hash": _hash(body)}

    def restore(self, cp):
        if _hash(cp["body"]) != cp["hash"]:
            raise SecurityError("检查点哈希不符, 篡改拒恢复")
        body = cp["body"]
        self.review.restore(body["review"])
        for name in ("reverify_final_reviews",
                     "disposition_final_reviews",
                     "escalation_final_reviews",
                     "handover_final_reviews"):
            setattr(self, name, {
                k: dict(v) for k, v in body[name].items()})
        return self.core.health()

    def audit_drain(self, cursor=0):
        rows = [dict(r) for r in self.audit if r["seq"] > cursor]
        return {"rows": rows,
                "cursor": rows[-1]["seq"] if rows else cursor}
