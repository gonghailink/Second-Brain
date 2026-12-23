"""安全底座九 (batch62 第1线): 监督复核闭环样机。

承 batch60 security8 监督闭环面真器官 import 串联不重写
(oversight/guard/assurance/close/gov/ops/core 同一账本),
补第九层:
- 再验证监督复核: 已再验证偏差须异于认领人/处置人/
  原复核人/再验证人的真人监督 + 证据哈希, 复核真跑
  watchdog, 漂移再现判不过并重开, 只报不自动关闸。
- 逾期处置复核监督: 已复核处置须第三真人监督, 节律
  仍逾期如实判不过, 监督不重置节律不冒充复核完成。
- 升级确认后跟踪监督: 已确认升级须异于认领人/升级
  登记人/确认人监督, 跟踪未关闭判不过, 不冒充已修复。
- 交接确认监督: 已确认交接须异于交出人/接手人监督,
  确认不自动认领口径不变。
- 监督复核包: 四面一包哈希封存, 不过优先、待补次之,
  payload 不入包。
- 检查点包哈希篡改拒恢复; 审计排水 security9:<seq>。
本地样机未部署; 政策真值/enforce 真接线/真鉴权待补。
"""
import hashlib
import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for _p in ("batch60/security8", "batch58/security7",
           "batch56/security6", "batch54/security5",
           "batch52/security4", "batch50/security3",
           "batch48/security2", "batch46/security1"):
    sys.path.insert(0, str(ROOT / _p))
from security8 import SecuritySupervision  # noqa: E402
from security1 import SecurityError  # noqa: E402


def _canon(obj):
    return json.dumps(obj, ensure_ascii=False, sort_keys=True,
                      separators=(",", ":"))


def _hash(obj):
    return hashlib.sha256(_canon(obj).encode("utf-8")).hexdigest()


class SecuritySupervisionClosure:
    def __init__(self, supervision=None, clock=time.time):
        self.supervision = supervision or SecuritySupervision(
            clock=clock)
        self.oversight = self.supervision.oversight
        self.guard = self.supervision.guard
        self.assurance = self.supervision.assurance
        self.close = self.supervision.close
        self.gov = self.supervision.gov
        self.ops = self.supervision.ops
        self.core = self.supervision.core
        self.clock = clock
        self.reverify_reviews = {}
        self.disposition_supervisions = {}
        self.escalation_supervisions = {}
        self.handover_supervisions = {}
        self.audit = []
        self._seq = 0

    def _log(self, action, summary):
        self._seq += 1
        prev = self.audit[-1]["hash"] if self.audit else "0" * 64
        row = {"seq": self._seq, "event_id": f"security9:{self._seq}",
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

    # ---------- 再验证监督复核 ----------
    def review_reverification(self, key, reviewer, evidence_hash,
                              expected=None, reviewer_type="human"):
        self._human(reviewer, reviewer_type, "再验证监督复核")
        rec = self.supervision.reverifications.get(key)
        if rec is None:
            raise SecurityError("无再验证记录不可监督复核")
        if key in self.reverify_reviews:
            raise SecurityError("再验证已监督复核, 不重复登记")
        case = self.guard.deviation_cases.get(key) or {}
        banned = {case.get("claimer"), case.get("resolver"),
                  rec["prior_reviewer"], rec["verifier"]}
        if reviewer in banned:
            raise SecurityError(
                "监督复核须异于认领人/处置人/原复核人/再验证人")
        self._evidence(evidence_hash, "再验证监督复核")
        watch = self.assurance.enforce_watchdog(expected)
        verdict = "过" if watch["verdict"] == "过" else "不过"
        review = {"key": key, "reviewer": reviewer,
                  "evidence_hash": evidence_hash,
                  "verdict": verdict,
                  "prior_verdict": rec["verdict"],
                  "ts": self.clock(),
                  "note": "漂移再现判不过并重开, 只报不自动关闸"}
        self.reverify_reviews[key] = review
        if verdict == "不过" and case.get("status") == "resolved":
            case["status"] = "claimed"
            case["resolver"] = None
            case["evidence_hash"] = None
            case.pop("resolved_at", None)
        self._log("reverify_review", key)
        return {"verdict": verdict, "review": dict(review),
                "case_status": case.get("status")}

    # ---------- 逾期处置复核监督 ----------
    def supervise_disposition_review(self, disposition_id, actor,
                                     evidence_hash,
                                     actor_type="human"):
        self._human(actor, actor_type, "处置复核监督")
        review = self.supervision.disposition_reviews.get(
            disposition_id)
        if review is None:
            raise SecurityError("无处置复核记录不可监督")
        if disposition_id in self.disposition_supervisions:
            raise SecurityError("处置复核已监督, 不重复登记")
        disp = next(
            (d for d in self.supervision.overdue_dispositions
             if d["disposition_id"] == disposition_id), {})
        if actor in (disp.get("actor"), review["reviewer"]):
            raise SecurityError("监督须异于处置登记人与复核人")
        self._evidence(evidence_hash, "处置复核监督")
        cadence = self.oversight.wiring_recheck_cadence(
            disp.get("interval_days"))
        verdict = cadence["verdict"]
        rec = {"disposition_id": disposition_id, "actor": actor,
               "evidence_hash": evidence_hash, "verdict": verdict,
               "ts": self.clock(),
               "note": "监督不重置节律, 仍逾期如实判不过"}
        self.disposition_supervisions[disposition_id] = rec
        self._log("disposition_supervision", disposition_id)
        return {"verdict": verdict, "record": dict(rec)}

    # ---------- 升级确认后跟踪监督 ----------
    def supervise_escalation(self, followup_id, actor,
                             evidence_hash, actor_type="human"):
        self._human(actor, actor_type, "升级跟踪监督")
        esc = self.supervision.escalations.get(followup_id)
        if esc is None:
            raise SecurityError("无升级记录不可监督")
        if not esc.get("acknowledged_by"):
            return {"verdict": "待补",
                    "note": "升级未确认不登记监督冒充闭环"}
        if followup_id in self.escalation_supervisions:
            raise SecurityError("升级已监督, 不重复登记")
        followup = self.oversight.followups.get(followup_id) or {}
        banned = {followup.get("claimer"), esc["actor"],
                  esc["acknowledged_by"]}
        if actor in banned:
            raise SecurityError(
                "监督须异于认领人/升级登记人/确认人")
        self._evidence(evidence_hash, "升级跟踪监督")
        verdict = "过" if followup.get("status") == "closed" \
            else "不过"
        rec = {"followup_id": followup_id, "actor": actor,
               "evidence_hash": evidence_hash, "verdict": verdict,
               "followup_status": followup.get("status"),
               "ts": self.clock(),
               "note": "跟踪未关闭判不过, 不冒充渠道已修复"}
        self.escalation_supervisions[followup_id] = rec
        self._log("escalation_supervision", followup_id)
        return {"verdict": verdict, "record": dict(rec)}

    # ---------- 交接确认监督 ----------
    def supervise_handover_ack(self, pack_hash, actor,
                               evidence_hash, actor_type="human"):
        self._human(actor, actor_type, "交接确认监督")
        ack = self.supervision.handover_acks.get(pack_hash)
        if ack is None:
            raise SecurityError("无交接确认记录不可监督")
        if pack_hash in self.handover_supervisions:
            raise SecurityError("交接确认已监督, 不重复登记")
        handover = next(
            (h for h in self.oversight.patrol_handovers
             if h["pack_hash"] == pack_hash), {})
        if actor in (handover.get("giver"), ack["receiver"]):
            raise SecurityError("监督须异于交出人与接手人")
        self._evidence(evidence_hash, "交接确认监督")
        rec = {"pack_hash": pack_hash, "actor": actor,
               "evidence_hash": evidence_hash, "verdict": "过",
               "auto_claim": False, "ts": self.clock(),
               "note": "监督不自动认领偏差"}
        self.handover_supervisions[pack_hash] = rec
        self._log("handover_supervision", pack_hash)
        return {"verdict": "过", "record": dict(rec)}

    # ---------- 监督复核包 ----------
    def closure_report(self, interval_days=None):
        cadence = self.supervision.handover_ack_cadence(
            interval_days)
        verdicts = []
        for table in (self.reverify_reviews,
                      self.disposition_supervisions,
                      self.escalation_supervisions,
                      self.handover_supervisions):
            verdicts += [r["verdict"] for r in table.values()]
        verdicts.append(cadence["verdict"])
        if not any((self.reverify_reviews,
                    self.disposition_supervisions,
                    self.escalation_supervisions,
                    self.handover_supervisions)):
            verdicts.append("待补")
        if "不过" in verdicts:
            verdict = "不过"
        elif "待补" in verdicts:
            verdict = "待补"
        else:
            verdict = "过"
        body = {
            "verdict": verdict,
            "reverify_reviews": [
                dict(self.reverify_reviews[k])
                for k in sorted(self.reverify_reviews)],
            "disposition_supervisions": [
                dict(self.disposition_supervisions[k])
                for k in sorted(self.disposition_supervisions)],
            "escalation_supervisions": [
                dict(self.escalation_supervisions[k])
                for k in sorted(self.escalation_supervisions)],
            "handover_supervisions": [
                dict(self.handover_supervisions[k])
                for k in sorted(self.handover_supervisions)],
            "open_deviations": self.guard.open_deviations(),
            "handover_ack_cadence": cadence,
        }
        return {"verdict": verdict, "body": body,
                "hash": _hash(body)}

    # ---------- 检查点 / 排水 ----------
    def checkpoint(self):
        body = {"supervision": self.supervision.checkpoint(),
                "reverify_reviews": self.reverify_reviews,
                "disposition_supervisions":
                    self.disposition_supervisions,
                "escalation_supervisions":
                    self.escalation_supervisions,
                "handover_supervisions":
                    self.handover_supervisions,
                "audit_len": len(self.audit)}
        body = json.loads(_canon(body))
        return {"body": body, "hash": _hash(body)}

    def restore(self, cp):
        if _hash(cp["body"]) != cp["hash"]:
            raise SecurityError("检查点哈希不符, 篡改拒恢复")
        body = cp["body"]
        self.supervision.restore(body["supervision"])
        for name in ("reverify_reviews",
                     "disposition_supervisions",
                     "escalation_supervisions",
                     "handover_supervisions"):
            setattr(self, name, {
                k: dict(v) for k, v in body[name].items()})
        return self.core.health()

    def audit_drain(self, cursor=0):
        rows = [dict(r) for r in self.audit if r["seq"] > cursor]
        return {"rows": rows,
                "cursor": rows[-1]["seq"] if rows else cursor}
