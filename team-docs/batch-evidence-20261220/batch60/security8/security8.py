"""安全底座八 (batch60 第1线): 保障监督闭环收口样机。

承 batch58 security7 保障监督面真器官 import 串联不重写
(guard/assurance/close/gov/ops/core 同一账本), 补第八层:
- 偏差复核不过再验证: 复核判不过重开的偏差, 重新处置后
  须异于认领人/处置人/原复核人的真人再验证 + 证据哈希,
  再验证真跑 watchdog, 漂移仍在判不过不冒充闭环。
- 接线复核逾期处置: 节律判不过才可登记处置 (真人+证据),
  处置不重置节律、不冒充复核完成; 处置复核须异人。
- 复测跟踪升级: 在办跟踪超龄 (阈值假设显式传入, 缺失
  判待补) 可升级登记, 升级确认须异于认领人真人, 升级
  不关闭跟踪、不冒充渠道已修复。
- 巡检交接确认节律: 交接后接手确认登记 (接手人本人+
  证据), 确认间隔假设显式才判定, 超期只报不自动认领。
- 监督闭环包: 再验证/逾期处置/跟踪升级/交接确认一包
  哈希封存, 不过优先、待补次之, payload 不入包。
- 检查点包哈希篡改拒恢复; 审计排水 security8:<seq>。
本地样机未部署; 政策真值/enforce 真接线/真鉴权待补。
"""
import hashlib
import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for _p in ("batch58/security7", "batch56/security6",
           "batch54/security5", "batch52/security4",
           "batch50/security3", "batch48/security2",
           "batch46/security1"):
    sys.path.insert(0, str(ROOT / _p))
from security7 import SecurityOversight  # noqa: E402
from security1 import SecurityError  # noqa: E402


def _canon(obj):
    return json.dumps(obj, ensure_ascii=False, sort_keys=True,
                      separators=(",", ":"))


def _hash(obj):
    return hashlib.sha256(_canon(obj).encode("utf-8")).hexdigest()


class SecuritySupervision:
    def __init__(self, oversight=None, clock=time.time):
        self.oversight = oversight or SecurityOversight(clock=clock)
        self.guard = self.oversight.guard
        self.assurance = self.oversight.assurance
        self.close = self.oversight.close
        self.gov = self.oversight.gov
        self.ops = self.oversight.ops
        self.core = self.oversight.core
        self.clock = clock
        self.reverifications = {}
        self.overdue_dispositions = []
        self.disposition_reviews = {}
        self.escalations = {}
        self.handover_acks = {}
        self.audit = []
        self._seq = 0

    def _log(self, action, summary):
        self._seq += 1
        prev = self.audit[-1]["hash"] if self.audit else "0" * 64
        row = {"seq": self._seq, "event_id": f"security8:{self._seq}",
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

    # ---------- 偏差复核不过再验证 ----------
    def reverify_deviation(self, key, verifier, evidence_hash,
                           expected=None, verifier_type="human"):
        self._human(verifier, verifier_type, "偏差再验证")
        review = self.oversight.deviation_reviews.get(key)
        if review is None or review["verdict"] != "不过":
            raise SecurityError("无复核不过记录不可再验证")
        case = self.guard.deviation_cases.get(key)
        if not case or case["status"] != "resolved":
            raise SecurityError("偏差未重新处置不可再验证")
        if verifier in (case["claimer"], case["resolver"],
                        review["reviewer"]):
            raise SecurityError(
                "再验证须异于认领人/处置人/原复核人")
        if not evidence_hash:
            raise SecurityError("再验证须证据哈希")
        watch = self.assurance.enforce_watchdog(expected)
        verdict = "过" if watch["verdict"] == "过" else "不过"
        rec = {"key": key, "verifier": verifier,
               "evidence_hash": evidence_hash, "verdict": verdict,
               "prior_reviewer": review["reviewer"],
               "ts": self.clock(),
               "note": "漂移仍在判不过, 只报不自动关闸"}
        self.reverifications[key] = rec
        if verdict == "不过":
            case["status"] = "claimed"
            case["resolver"] = None
            case["evidence_hash"] = None
            case.pop("resolved_at", None)
        self._log("deviation_reverify", key)
        return {"verdict": verdict, "record": dict(rec),
                "case_status": case["status"]}

    # ---------- 接线复核逾期处置 ----------
    def record_overdue_disposition(self, actor, evidence_hash,
                                   interval_days=None,
                                   actor_type="human"):
        self._human(actor, actor_type, "逾期处置登记")
        cadence = self.oversight.wiring_recheck_cadence(
            interval_days)
        if cadence["verdict"] == "待补":
            return {"verdict": "待补", "cadence": cadence,
                    "note": "节律待补不登记处置冒充"}
        if cadence["verdict"] != "不过":
            raise SecurityError("接线复核未逾期不需处置登记")
        if not evidence_hash:
            raise SecurityError("逾期处置须证据哈希")
        rec = {"disposition_id":
               f"od-{len(self.overdue_dispositions) + 1}",
               "actor": actor, "evidence_hash": evidence_hash,
               "interval_days": interval_days,
               "deadline": cadence["deadline"],
               "ts": self.clock(),
               "note": "处置不重置节律, 不冒充复核完成"}
        self.overdue_dispositions.append(rec)
        self._log("overdue_disposition", rec["disposition_id"])
        return {"verdict": "过", "record": dict(rec),
                "cadence_still": self.oversight
                .wiring_recheck_cadence(interval_days)["verdict"]}

    def review_overdue_disposition(self, disposition_id, reviewer,
                                   evidence_hash,
                                   reviewer_type="human"):
        self._human(reviewer, reviewer_type, "逾期处置复核")
        rec = next((d for d in self.overdue_dispositions
                    if d["disposition_id"] == disposition_id), None)
        if rec is None:
            raise SecurityError("无逾期处置记录可复核")
        if reviewer == rec["actor"]:
            raise SecurityError("处置复核须异于登记人")
        if not evidence_hash:
            raise SecurityError("处置复核须证据哈希")
        cadence = self.oversight.wiring_recheck_cadence(
            rec["interval_days"])
        verdict = "不过" if cadence["verdict"] == "不过" else "过"
        review = {"disposition_id": disposition_id,
                  "reviewer": reviewer,
                  "evidence_hash": evidence_hash,
                  "verdict": verdict, "ts": self.clock(),
                  "note": "复核不改节律实况, 仍逾期如实判不过"}
        self.disposition_reviews[disposition_id] = review
        self._log("overdue_disposition_review", disposition_id)
        return {"verdict": verdict, "review": dict(review)}

    # ---------- 复测跟踪升级 ----------
    def escalate_followup(self, followup_id, actor, evidence_hash,
                          max_age_days=None, actor_type="human"):
        self._human(actor, actor_type, "跟踪升级登记")
        rec = self.oversight.followups.get(followup_id)
        if rec is None or rec["status"] != "open":
            raise SecurityError("无在办复测跟踪项可升级")
        if not max_age_days:
            return {"verdict": "待补",
                    "note": "跟踪超龄阈值假设缺失不编造"}
        age_days = (self.clock() - rec["opened_at"]) / 86400
        if age_days < max_age_days:
            raise SecurityError("跟踪未超龄不需升级")
        if followup_id in self.escalations:
            raise SecurityError("该跟踪已升级, 不重复登记")
        if not evidence_hash:
            raise SecurityError("跟踪升级须证据哈希")
        esc = {"followup_id": followup_id, "actor": actor,
               "evidence_hash": evidence_hash,
               "age_days": round(age_days, 2),
               "max_age_days": max_age_days,
               "acknowledged_by": None, "ts": self.clock(),
               "note": "升级不关闭跟踪, 不冒充渠道已修复"}
        self.escalations[followup_id] = esc
        self._log("followup_escalate", followup_id)
        return {"verdict": "过", "escalation": dict(esc),
                "followup_status": rec["status"]}

    def acknowledge_escalation(self, followup_id, actor,
                               evidence_hash, actor_type="human"):
        self._human(actor, actor_type, "升级确认")
        esc = self.escalations.get(followup_id)
        if esc is None:
            raise SecurityError("无升级记录可确认")
        if esc["acknowledged_by"]:
            raise SecurityError("升级已确认, 不重复确认")
        claimer = self.oversight.followups[followup_id]["claimer"]
        if actor in (claimer, esc["actor"]):
            raise SecurityError("升级确认须异于认领人与升级登记人")
        if not evidence_hash:
            raise SecurityError("升级确认须证据哈希")
        esc["acknowledged_by"] = actor
        esc["ack_evidence_hash"] = evidence_hash
        esc["ack_ts"] = self.clock()
        self._log("escalation_ack", followup_id)
        return {"verdict": "过", "escalation": dict(esc)}

    # ---------- 巡检交接确认节律 ----------
    def acknowledge_handover(self, pack_hash, receiver,
                             evidence_hash, receiver_type="human"):
        self._human(receiver, receiver_type, "交接确认")
        rec = next((h for h in self.oversight.patrol_handovers
                    if h["pack_hash"] == pack_hash), None)
        if rec is None:
            raise SecurityError("无巡检交接记录可确认")
        if receiver != rec["receiver"]:
            raise SecurityError("交接确认须接手人本人")
        if pack_hash in self.handover_acks:
            raise SecurityError("交接已确认, 不重复确认")
        if not evidence_hash:
            raise SecurityError("交接确认须证据哈希")
        ack = {"pack_hash": pack_hash, "receiver": receiver,
               "evidence_hash": evidence_hash, "ts": self.clock(),
               "auto_claim": False,
               "note": "确认不自动认领偏差"}
        self.handover_acks[pack_hash] = ack
        self._log("handover_ack", pack_hash)
        return {"verdict": "过", "ack": dict(ack)}

    def handover_ack_cadence(self, interval_days=None, now=None):
        if not interval_days:
            return {"verdict": "待补",
                    "note": "交接确认间隔假设缺失不编造"}
        if not self.oversight.patrol_handovers:
            return {"verdict": "待补", "handovers": 0,
                    "note": "无巡检交接记录判待补"}
        now = self.clock() if now is None else now
        overdue = []
        for h in self.oversight.patrol_handovers:
            ack = self.handover_acks.get(h["pack_hash"])
            stamp = ack["ts"] if ack else h["ts"]
            if now >= stamp + interval_days * 86400:
                overdue.append(h["pack_hash"])
        return {"verdict": "不过" if overdue else "过",
                "handovers": len(self.oversight.patrol_handovers),
                "acked": len(self.handover_acks),
                "overdue": overdue, "auto_claim": False,
                "note": "超期只报不自动认领/排班"}

    # ---------- 监督闭环包 ----------
    def supervision_report(self, interval_days=None):
        cadence = self.handover_ack_cadence(interval_days)
        verdicts = [r["verdict"]
                    for r in self.reverifications.values()]
        verdicts += [r["verdict"]
                     for r in self.disposition_reviews.values()]
        verdicts.append(cadence["verdict"])
        if "不过" in verdicts:
            verdict = "不过"
        elif "待补" in verdicts:
            verdict = "待补"
        else:
            verdict = "过"
        body = {
            "verdict": verdict,
            "reverifications": [
                dict(self.reverifications[k])
                for k in sorted(self.reverifications)],
            "open_deviations": self.guard.open_deviations(),
            "overdue_dispositions":
                [dict(d) for d in self.overdue_dispositions],
            "disposition_reviews": [
                dict(self.disposition_reviews[k])
                for k in sorted(self.disposition_reviews)],
            "escalations": [dict(self.escalations[k])
                            for k in sorted(self.escalations)],
            "handover_ack_cadence": cadence,
        }
        return {"verdict": verdict, "body": body,
                "hash": _hash(body)}

    # ---------- 检查点 / 排水 ----------
    def checkpoint(self):
        body = {"oversight": self.oversight.checkpoint(),
                "reverifications": self.reverifications,
                "overdue_dispositions": self.overdue_dispositions,
                "disposition_reviews": self.disposition_reviews,
                "escalations": self.escalations,
                "handover_acks": self.handover_acks,
                "audit_len": len(self.audit)}
        body = json.loads(_canon(body))
        return {"body": body, "hash": _hash(body)}

    def restore(self, cp):
        if _hash(cp["body"]) != cp["hash"]:
            raise SecurityError("检查点哈希不符, 篡改拒恢复")
        body = cp["body"]
        self.oversight.restore(body["oversight"])
        self.reverifications = {
            k: dict(v) for k, v in body["reverifications"].items()}
        self.overdue_dispositions = [
            dict(d) for d in body["overdue_dispositions"]]
        self.disposition_reviews = {
            k: dict(v)
            for k, v in body["disposition_reviews"].items()}
        self.escalations = {
            k: dict(v) for k, v in body["escalations"].items()}
        self.handover_acks = {
            k: dict(v) for k, v in body["handover_acks"].items()}
        return self.core.health()

    def audit_drain(self, cursor=0):
        rows = [dict(r) for r in self.audit if r["seq"] > cursor]
        return {"rows": rows,
                "cursor": rows[-1]["seq"] if rows else cursor}
