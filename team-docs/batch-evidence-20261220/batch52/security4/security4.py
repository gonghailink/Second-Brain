"""安全底座四 (batch52 第1线): 安全运营收口与 enforce 开闸面样机。

承 batch46 security1 中央判定点 + batch48 security2 运营面 +
batch50 security3 治理面真器官 import 串联不重写, 补第四层:
- enforce 开闸就绪闸: 政策覆盖齐 + 阈值已登记且已 apply +
  冻结演练复核过 + 无全局冻结, 四门齐才判就绪; 开闸须两位
  不同真人 (申请+批准) + 证据哈希, 只登记本层开闸状态,
  不冒充总线 enforce 已接线 (接线面在 wire-close2)。
- 政策到期复核: 逐政策登记复核周期与上次复核时刻, 到期列
  清单; 未登记复核时刻判待补不编造; 复核须异于政策批准人
  的真人 + 证据哈希, 复核不改政策本身。
- 事件复盘: 已关闭事件须异于关闭人的真人复盘 + 证据哈希;
  未关闭/未复盘逐项报缺口, AI 复盘拒绝。
- 通知渠道健康: 发件箱 acked/escalated 实账算失败率, 样本
  <5 判待补不给假分, 超线只报偏差不自动切换渠道。
- 值班交接双签: 交接包哈希须交出/接手两位不同真人签收,
  哈希不符拒绝, 签收不自动认领事件。
- 透明月报: 判定/事件/演练/评审/覆盖一包哈希封存,
  payload 不入包。
- 检查点包哈希篡改拒恢复; 审计排水 security4:<seq> 游标幂等。
本地样机未部署; 政策真值登记/enforce 真接线/真鉴权待补。
"""
import hashlib
import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "batch50/security3"))
sys.path.insert(0, str(ROOT / "batch48/security2"))
sys.path.insert(0, str(ROOT / "batch46/security1"))
from security3 import SecurityGovernance  # noqa: E402
from security1 import SecurityError  # noqa: E402


def _canon(obj):
    return json.dumps(obj, ensure_ascii=False, sort_keys=True,
                      separators=(",", ":"))


def _hash(obj):
    return hashlib.sha256(_canon(obj).encode("utf-8")).hexdigest()


class SecurityClose:
    def __init__(self, gov=None, clock=time.time):
        self.gov = gov or SecurityGovernance(clock=clock)
        self.ops = self.gov.ops
        self.core = self.gov.core
        self.clock = clock
        self.enforce = {"state": "off", "requested_by": None,
                        "approved_by": None, "evidence_hash": None}
        self.policy_reviews = {}   # "organ:action" -> review record
        self.postmortems = {}      # incident_id -> record
        self.handovers = []        # signed handover records
        self.audit = []
        self._seq = 0

    def _log(self, action, summary):
        self._seq += 1
        prev = self.audit[-1]["hash"] if self.audit else "0" * 64
        row = {"seq": self._seq, "event_id": f"security4:{self._seq}",
               "action": action, "summary_hash": _hash(summary),
               "prev": prev, "ts": self.clock()}
        row["hash"] = _hash({k: row[k] for k in
                             ("seq", "event_id", "action", "summary_hash",
                              "prev", "ts")})
        self.audit.append(row)
        return row

    @staticmethod
    def _human(name, kind, what):
        if kind != "human" or not name:
            raise SecurityError(f"{what}须真人, AI/系统拒绝")

    # ---------- enforce 开闸就绪闸 ----------
    def enforce_readiness(self, expected=None):
        cov = self.ops.coverage(expected)
        reg = self.gov.threshold_registered
        applied = bool(reg) and (
            self.ops.sla_warn == reg["sla_warn"]
            and self.ops.sla_breach == reg["sla_breach"])
        drill_ok = any(d["status"] == "reviewed" and d["result"] == "过"
                       for d in self.gov.drills.values())
        gates = {
            "coverage": cov["verdict"] == "过",
            "threshold_applied": applied,
            "drill_passed": drill_ok,
            "not_frozen": not self.core.frozen["global"],
        }
        missing = [k for k, v in gates.items() if not v]
        return {"verdict": "过" if not missing else "待补",
                "gates": gates, "missing_gates": missing,
                "coverage_missing": cov["missing"],
                "enforce_state": self.enforce["state"],
                "note": "就绪不等于已开闸, 开闸须双人批"}

    def request_enforce(self, requester, evidence_hash, expected=None,
                        requester_type="human"):
        self._human(requester, requester_type, "enforce 开闸申请")
        if not evidence_hash:
            raise SecurityError("enforce 开闸须证据哈希")
        ready = self.enforce_readiness(expected)
        if ready["verdict"] != "过":
            return {"verdict": "待补", "state": self.enforce["state"],
                    "missing_gates": ready["missing_gates"],
                    "note": "就绪门未齐不开闸, 不冒充全覆盖"}
        self.enforce = {"state": "requested",
                        "requested_by": requester,
                        "approved_by": None,
                        "evidence_hash": evidence_hash}
        self._log("enforce_request", requester)
        return {"verdict": "待补", "state": "requested",
                "note": "待另一真人批准才登记开闸"}

    def approve_enforce(self, approver, approver_type="human"):
        self._human(approver, approver_type, "enforce 开闸批准")
        if self.enforce["state"] != "requested":
            raise SecurityError("无待批开闸申请")
        if approver == self.enforce["requested_by"]:
            raise SecurityError("自批拒绝: 批准人须异于申请人")
        self.enforce["state"] = "on"
        self.enforce["approved_by"] = approver
        self._log("enforce_approve", approver)
        return {"verdict": "过", "state": "on",
                "note": "只登记本层开闸状态, 总线接线另行验收"}

    def close_enforce(self, actor, actor_type="human"):
        self._human(actor, actor_type, "enforce 关闸")
        self.enforce = {"state": "off", "requested_by": None,
                        "approved_by": None, "evidence_hash": None}
        self._log("enforce_close", actor)
        return {"verdict": "过", "state": "off",
                "note": "关闸单人恢复路, 不锁死解冻面"}

    # ---------- 政策到期复核 ----------
    def register_policy_review(self, organ, action, interval_days,
                               last_reviewed_at, registrar,
                               registrar_type="human"):
        self._human(registrar, registrar_type, "政策复核登记")
        if (organ, action) not in self.core.policies:
            raise SecurityError("政策不存在不可登记复核")
        if interval_days <= 0 or last_reviewed_at is None:
            raise SecurityError("复核周期须为正且须上次复核时刻")
        key = f"{organ}:{action}"
        self.policy_reviews[key] = {
            "policy": key, "interval_days": interval_days,
            "last_reviewed_at": last_reviewed_at,
            "registrar": registrar}
        self._log("policy_review_register", key)
        return dict(self.policy_reviews[key])

    def policy_review_due(self, now=None):
        now = self.clock() if now is None else now
        due, unknown = [], []
        for (organ, action) in sorted(self.core.policies):
            key = f"{organ}:{action}"
            rec = self.policy_reviews.get(key)
            if rec is None:
                unknown.append(key)
                continue
            deadline = (rec["last_reviewed_at"]
                        + rec["interval_days"] * 86400)
            if now >= deadline:
                due.append({"policy": key, "deadline": deadline,
                            "overdue_days": round(
                                (now - deadline) / 86400, 2)})
        verdict = "过" if not due and not unknown else "待补"
        return {"verdict": verdict, "due": due, "unknown": unknown,
                "note": "未登记复核时刻判待补不编造"}

    def review_policy(self, organ, action, reviewer, evidence_hash,
                      reviewer_type="human", now=None):
        self._human(reviewer, reviewer_type, "政策复核")
        policy = self.core.policies.get((organ, action))
        if policy is None:
            raise SecurityError("政策不存在")
        if reviewer == policy["approver"]:
            raise SecurityError("政策复核须异于批准人")
        if not evidence_hash:
            raise SecurityError("政策复核须证据哈希")
        key = f"{organ}:{action}"
        rec = self.policy_reviews.get(key)
        if rec is None:
            raise SecurityError("未登记复核周期, 先登记再复核")
        rec["last_reviewed_at"] = self.clock() if now is None else now
        rec["reviewer"] = reviewer
        rec["evidence_hash"] = evidence_hash
        self._log("policy_review", key)
        return {"verdict": "过", "policy": key,
                "policy_version": policy["version"],
                "note": "复核不改政策, 改政策走双人批新版本"}

    # ---------- 事件复盘 ----------
    def postmortem(self, incident_id, reviewer, evidence_hash,
                   reviewer_type="human"):
        self._human(reviewer, reviewer_type, "事件复盘")
        inc = self.core.incidents.get(incident_id)
        if inc is None:
            raise SecurityError("事件不存在")
        if inc["status"] != "closed":
            raise SecurityError("未关闭事件不可复盘")
        if reviewer == inc.get("claimed_by"):
            raise SecurityError("复盘须异于关闭人")
        if not evidence_hash:
            raise SecurityError("复盘须证据哈希")
        if incident_id in self.postmortems:
            raise SecurityError("已复盘不重复")
        rec = {"incident_id": incident_id, "reviewer": reviewer,
               "evidence_hash": evidence_hash, "ts": self.clock()}
        self.postmortems[incident_id] = rec
        self._log("postmortem", incident_id)
        return dict(rec)

    def postmortem_gaps(self):
        closed = sorted(i["incident_id"]
                        for i in self.core.incidents.values()
                        if i["status"] == "closed")
        missing = [i for i in closed if i not in self.postmortems]
        return {"verdict": "过" if not missing else "待补",
                "closed": closed, "missing_postmortem": missing}

    # ---------- 通知渠道健康 ----------
    def channel_health(self, min_sample=5, fail_line=0.5):
        acked = sum(1 for n in self.ops.outbox.values()
                    if n["status"] == "acked")
        escalated = sum(1 for n in self.ops.outbox.values()
                        if n["status"] == "escalated")
        sample = acked + escalated
        if sample < min_sample:
            return {"verdict": "待补", "sample": sample,
                    "acked": acked, "escalated": escalated,
                    "note": "样本不足不给假分"}
        rate = escalated / sample
        return {"verdict": "不过" if rate > fail_line else "过",
                "sample": sample, "acked": acked,
                "escalated": escalated,
                "failure_rate": round(rate, 4),
                "auto_switch": False,
                "note": "超线只报偏差不自动切换渠道"}

    # ---------- 值班交接双签 ----------
    def sign_handover(self, pack, outgoing, incoming,
                      outgoing_type="human", incoming_type="human"):
        self._human(outgoing, outgoing_type, "交接交出")
        self._human(incoming, incoming_type, "交接接手")
        if outgoing == incoming:
            raise SecurityError("交接双签须两位不同真人")
        if not pack or _hash(pack.get("body")) != pack.get("hash"):
            raise SecurityError("交接包哈希不符拒绝签收")
        rec = {"hash": pack["hash"], "outgoing": outgoing,
               "incoming": incoming, "ts": self.clock(),
               "auto_claim": False}
        self.handovers.append(rec)
        self._log("handover_sign", pack["hash"])
        return dict(rec)

    # ---------- 透明月报 ----------
    def monthly_report(self, expected=None):
        body = {
            "counts": dict(self.core.counts),
            "policies": len(self.core.policies),
            "open_incidents": sum(
                1 for i in self.core.incidents.values()
                if i["status"] in ("open", "claimed")),
            "postmortem_gaps": self.postmortem_gaps(),
            "drills": len(self.gov.drills),
            "reviews": len(self.gov.reviews),
            "enforce_state": self.enforce["state"],
            "readiness": self.enforce_readiness(expected),
            "channel_health": self.channel_health(),
            "policy_review_due": self.policy_review_due(),
            "handovers": len(self.handovers),
        }
        return {"body": body, "hash": _hash(body)}

    # ---------- 检查点 / 排水 ----------
    def checkpoint(self):
        body = {"gov": self.gov.checkpoint(),
                "enforce": dict(self.enforce),
                "policy_reviews": self.policy_reviews,
                "postmortems": self.postmortems,
                "handovers": self.handovers,
                "audit_len": len(self.audit)}
        return {"body": body, "hash": _hash(body)}

    def restore(self, cp):
        if _hash(cp["body"]) != cp["hash"]:
            raise SecurityError("检查点哈希不符, 篡改拒恢复")
        body = cp["body"]
        self.gov.restore(body["gov"])
        self.enforce = dict(body["enforce"])
        self.policy_reviews = {
            k: dict(v) for k, v in body["policy_reviews"].items()}
        self.postmortems = {
            k: dict(v) for k, v in body["postmortems"].items()}
        self.handovers = [dict(h) for h in body["handovers"]]
        return self.core.health()

    def audit_drain(self, cursor=0):
        rows = [dict(r) for r in self.audit if r["seq"] > cursor]
        return {"rows": rows,
                "cursor": rows[-1]["seq"] if rows else cursor}
