"""安全底座七 (batch58 第1线): 保障监督与复核闭环样机。

承 batch56 security6 保障复核面真器官 import 串联不重写
(assurance/close/gov/ops/core 同一账本), 补第七层:
- 偏差处置复核: 已处置偏差须异于认领人与处置人的真人
  复核 + 证据哈希; 复核时真跑 watchdog, 漂移再现判不过
  并重开认领面, 只报不自动关闸口径不变。
- 接线复核完成登记: 复核须异于接线登记人, 总线状态以
  调用方回读为准 (off 判待补不登记冒充), 登记后节律
  以最近复核时刻计, 无假设判待补。
- 延期复核: 已批准延期须异于提案人与批准人复核, 行动
  项仍逾期如实判不过, 复核不改期限不洗白逾期史。
- 复测跟踪: 切换复测不过开跟踪项, 关闭须渠道健康实账
  转过 + 异于跟踪认领人真人 + 证据, 未转过不许关。
- 巡检交接双签: 最近巡检包哈希对账, 交出/接手两位不同
  真人签收, 签收不自动认领偏差。
- 监督包: 偏差复核/接线复核/延期复核/复测跟踪/巡检
  交接一包哈希封存, payload 不入包。
- 检查点包哈希篡改拒恢复; 审计排水 security7:<seq>。
本地样机未部署; 政策真值/enforce 真接线/真鉴权待补。
"""
import hashlib
import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "batch56/security6"))
sys.path.insert(0, str(ROOT / "batch54/security5"))
sys.path.insert(0, str(ROOT / "batch52/security4"))
sys.path.insert(0, str(ROOT / "batch50/security3"))
sys.path.insert(0, str(ROOT / "batch48/security2"))
sys.path.insert(0, str(ROOT / "batch46/security1"))
from security6 import SecurityGuard  # noqa: E402
from security1 import SecurityError  # noqa: E402


def _canon(obj):
    return json.dumps(obj, ensure_ascii=False, sort_keys=True,
                      separators=(",", ":"))


def _hash(obj):
    return hashlib.sha256(_canon(obj).encode("utf-8")).hexdigest()


class SecurityOversight:
    def __init__(self, guard=None, clock=time.time):
        self.guard = guard or SecurityGuard(clock=clock)
        self.assurance = self.guard.assurance
        self.close = self.guard.close
        self.gov = self.guard.gov
        self.ops = self.guard.ops
        self.core = self.guard.core
        self.clock = clock
        self.deviation_reviews = {}
        self.wiring_rechecks = []
        self.extension_reviews = {}
        self.followups = {}
        self._followup_seq = 0
        self.patrol_handovers = []
        self.audit = []
        self._seq = 0

    def _log(self, action, summary):
        self._seq += 1
        prev = self.audit[-1]["hash"] if self.audit else "0" * 64
        row = {"seq": self._seq, "event_id": f"security7:{self._seq}",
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

    # ---------- 偏差处置复核 ----------
    def review_deviation(self, key, reviewer, evidence_hash,
                         expected=None, reviewer_type="human"):
        self._human(reviewer, reviewer_type, "偏差处置复核")
        case = self.guard.deviation_cases.get(key)
        if not case or case["status"] != "resolved":
            raise SecurityError("偏差未处置不可复核")
        if reviewer in (case["claimer"], case["resolver"]):
            raise SecurityError("偏差复核须异于认领人与处置人")
        if not evidence_hash:
            raise SecurityError("偏差复核须证据哈希")
        watch = self.assurance.enforce_watchdog(expected)
        verdict = "过" if watch["verdict"] == "过" else "不过"
        rec = {"key": key, "reviewer": reviewer,
               "evidence_hash": evidence_hash, "verdict": verdict,
               "ts": self.clock(),
               "note": "漂移再现判不过并重开, 只报不自动关闸"}
        self.deviation_reviews[key] = rec
        if verdict == "不过":
            case["status"] = "claimed"
            case["resolver"] = None
            case["evidence_hash"] = None
            case.pop("resolved_at", None)
        self._log("deviation_review", key)
        return {"verdict": verdict, "review": dict(rec),
                "case_status": case["status"]}

    # ---------- 接线复核完成登记 ----------
    def record_wiring_recheck(self, reviewer, evidence_hash,
                              bus_state, reviewer_type="human"):
        self._human(reviewer, reviewer_type, "接线复核登记")
        if not self.assurance.wiring:
            raise SecurityError("无接线验收登记不可复核")
        if reviewer == self.assurance.wiring[-1]["registrar"]:
            raise SecurityError("接线复核须异于接线登记人")
        if not evidence_hash:
            raise SecurityError("接线复核须证据哈希")
        if bus_state != "on":
            return {"verdict": "待补", "bus_state": bus_state,
                    "note": "总线回读非 on 不登记冒充复核完成"}
        rec = {"reviewer": reviewer, "evidence_hash": evidence_hash,
               "bus_state": bus_state, "ts": self.clock(),
               "note": "真状态以总线回读为准, 本层只登记"}
        self.wiring_rechecks.append(rec)
        self._log("wiring_recheck", evidence_hash)
        return {"verdict": "过", "record": dict(rec)}

    def wiring_recheck_cadence(self, interval_days=None, now=None):
        if not interval_days:
            return {"verdict": "待补",
                    "note": "接线复核间隔假设缺失不编造"}
        stamps = [w["ts"] for w in self.assurance.wiring]
        stamps += [r["ts"] for r in self.wiring_rechecks]
        if not stamps:
            return {"verdict": "待补", "records": 0,
                    "note": "无接线登记/复核记录判待补"}
        now = self.clock() if now is None else now
        deadline = max(stamps) + interval_days * 86400
        return {"verdict": "不过" if now >= deadline else "过",
                "rechecks": len(self.wiring_rechecks),
                "deadline": deadline,
                "days_left": round((deadline - now) / 86400, 2),
                "auto_recheck": False,
                "note": "只出计划不挂 cron"}

    # ---------- 延期复核 ----------
    def review_extension(self, extension_id, reviewer,
                         evidence_hash, reviewer_type="human"):
        self._human(reviewer, reviewer_type, "延期复核")
        ext = self.guard.extensions.get(extension_id)
        if ext is None or ext["status"] != "approved":
            raise SecurityError("无已批准延期可复核")
        if reviewer in (ext["proposer"], ext["approver"]):
            raise SecurityError("延期复核须异于提案人与批准人")
        if not evidence_hash:
            raise SecurityError("延期复核须证据哈希")
        rec = self.assurance.actions[ext["action_id"]]
        overdue = rec["status"] == "open" and self.clock() > rec["due_at"]
        verdict = "不过" if overdue else "过"
        review = {"extension_id": extension_id, "reviewer": reviewer,
                  "evidence_hash": evidence_hash, "verdict": verdict,
                  "was_overdue": ext["was_overdue"],
                  "ts": self.clock(),
                  "note": "复核不改期限, 逾期史不洗白"}
        self.extension_reviews[extension_id] = review
        self._log("extension_review", extension_id)
        return {"verdict": verdict, "review": dict(review)}

    # ---------- 复测跟踪 ----------
    def open_followup(self, switch_id, claimer,
                      claimer_type="human"):
        self._human(claimer, claimer_type, "复测跟踪认领")
        post = self.guard.postchecks.get(switch_id)
        if post is None:
            raise SecurityError("无切换复测记录不可开跟踪")
        if post["channel_verdict"] == "过":
            raise SecurityError("复测已过不需跟踪")
        for f in self.followups.values():
            if f["switch_id"] == switch_id and f["status"] == "open":
                raise SecurityError("该切换已有在办跟踪项")
        self._followup_seq += 1
        fid = f"fu-{self._followup_seq}"
        rec = {"followup_id": fid, "switch_id": switch_id,
               "claimer": claimer, "status": "open",
               "closer": None, "evidence_hash": None,
               "opened_at": self.clock()}
        self.followups[fid] = rec
        self._log("followup_open", fid)
        return dict(rec)

    def close_followup(self, followup_id, closer, evidence_hash,
                       closer_type="human"):
        self._human(closer, closer_type, "复测跟踪关闭")
        rec = self.followups.get(followup_id)
        if rec is None or rec["status"] != "open":
            raise SecurityError("无在办复测跟踪项")
        if closer == rec["claimer"]:
            raise SecurityError("跟踪关闭须异于认领人")
        if not evidence_hash:
            raise SecurityError("跟踪关闭须证据哈希")
        health = self.close.channel_health()
        if health["verdict"] != "过":
            return {"verdict": health["verdict"],
                    "channel_health": health,
                    "note": "渠道未转过不许关跟踪, 不冒充已修复"}
        rec["status"] = "closed"
        rec["closer"] = closer
        rec["evidence_hash"] = evidence_hash
        rec["closed_at"] = self.clock()
        self._log("followup_close", followup_id)
        return {"verdict": "过", "followup": dict(rec)}

    # ---------- 巡检交接双签 ----------
    def patrol_handover_pack(self):
        if not self.guard.patrols:
            return {"verdict": "待补", "patrols": 0,
                    "note": "无巡检记录判待补"}
        body = {"patrols": len(self.guard.patrols),
                "last_patrol": dict(self.guard.patrols[-1]),
                "open_deviations": self.guard.open_deviations(),
                "open_followups": sum(
                    1 for f in self.followups.values()
                    if f["status"] == "open")}
        return {"verdict": "过", "body": body, "hash": _hash(body)}

    def sign_patrol_handover(self, pack_hash, giver, receiver,
                             giver_type="human",
                             receiver_type="human"):
        self._human(giver, giver_type, "巡检交接交出")
        self._human(receiver, receiver_type, "巡检交接接手")
        if giver == receiver:
            raise SecurityError("巡检交接须两位不同真人")
        pack = self.patrol_handover_pack()
        if pack["verdict"] != "过":
            raise SecurityError("无巡检交接包可签")
        if pack_hash != pack["hash"]:
            raise SecurityError("巡检交接包哈希不符, 篡改拒签")
        rec = {"pack_hash": pack_hash, "giver": giver,
               "receiver": receiver, "ts": self.clock(),
               "auto_claim": False,
               "note": "签收不自动认领偏差"}
        self.patrol_handovers.append(rec)
        self._log("patrol_handover", pack_hash)
        return {"verdict": "过", "handover": dict(rec)}

    # ---------- 监督包 ----------
    def oversight_report(self, interval_days=None):
        body = {
            "deviation_reviews": [
                dict(self.deviation_reviews[k])
                for k in sorted(self.deviation_reviews)],
            "open_deviations": self.guard.open_deviations(),
            "wiring_recheck_cadence":
                self.wiring_recheck_cadence(interval_days),
            "extension_reviews": [
                dict(self.extension_reviews[k])
                for k in sorted(self.extension_reviews)],
            "followups": [dict(self.followups[k])
                          for k in sorted(self.followups)],
            "patrol_handovers": [dict(h)
                                 for h in self.patrol_handovers],
        }
        return {"body": body, "hash": _hash(body)}

    # ---------- 检查点 / 排水 ----------
    def checkpoint(self):
        body = {"guard": self.guard.checkpoint(),
                "deviation_reviews": self.deviation_reviews,
                "wiring_rechecks": self.wiring_rechecks,
                "extension_reviews": self.extension_reviews,
                "followups": self.followups,
                "patrol_handovers": self.patrol_handovers,
                "audit_len": len(self.audit)}
        body = json.loads(_canon(body))  # 深拷贝防活引用污染包体
        return {"body": body, "hash": _hash(body)}

    def restore(self, cp):
        if _hash(cp["body"]) != cp["hash"]:
            raise SecurityError("检查点哈希不符, 篡改拒恢复")
        body = cp["body"]
        self.guard.restore(body["guard"])
        self.deviation_reviews = {
            k: dict(v) for k, v in body["deviation_reviews"].items()}
        self.wiring_rechecks = [dict(r)
                                for r in body["wiring_rechecks"]]
        self.extension_reviews = {
            k: dict(v) for k, v in body["extension_reviews"].items()}
        self.followups = {
            k: dict(v) for k, v in body["followups"].items()}
        self._followup_seq = len(self.followups)
        self.patrol_handovers = [dict(h)
                                 for h in body["patrol_handovers"]]
        return self.core.health()

    def audit_drain(self, cursor=0):
        rows = [dict(r) for r in self.audit if r["seq"] > cursor]
        return {"rows": rows,
                "cursor": rows[-1]["seq"] if rows else cursor}
