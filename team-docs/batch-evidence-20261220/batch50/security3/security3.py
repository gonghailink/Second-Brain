"""安全底座三 (batch50 第1线): 安全治理面样机。

承 batch46 security1 中央策略判定点 + batch48 security2 运营面
真器官 import 串联不重写, 补第三层治理面:
- 覆盖补齐计划: 期望清单缺口按器官分组只出计划, 无清单判待补
  不编造器官名; 计划不自动登记政策 (登记仍走双人批)。
- 阈值提案治理: SLA 预警/超时阈值提案须理由哈希 + 另一真人
  批准才升登记版本, 自批/AI 拒绝; 登记不偷改在跑 ops 阈值,
  生效须真人显式 apply 且版本对账。
- 冻结演练登记: 只登记演练计划/结果哈希, 不真冻结生产面;
  演练须真人发起、另一真人复核, 结果不过开跟踪项。
- 安全评审会: 样本 (判定数) 不足判待补不开会; 两位不同真人
  决议只存哈希, 永不自动改政策/阈值。
- 值班交接包: 未结事件/通知/覆盖缺口/待批提案一包哈希封存,
  payload 不入包。
- 容量预算: 假设显式传入才估算 D1 读写, 对处置一档
  (读 3.5M/写 70k) 判定, 缺失判待补不编造。
- 检查点包哈希篡改拒恢复; 审计排水确定性 event_id 游标幂等。
本地样机未部署; 政策真值登记/enforce 开闸/真鉴权待补。
"""
import hashlib
import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "batch48/security2"))
sys.path.insert(0, str(ROOT / "batch46/security1"))
from security2 import SecurityOps  # noqa: E402
from security1 import SecurityError  # noqa: E402

READ_TIER1 = 3_500_000
WRITE_TIER1 = 70_000


def _canon(obj):
    return json.dumps(obj, ensure_ascii=False, sort_keys=True,
                      separators=(",", ":"))


def _hash(obj):
    return hashlib.sha256(_canon(obj).encode("utf-8")).hexdigest()


class SecurityGovernance:
    def __init__(self, ops=None, clock=time.time):
        self.ops = ops or SecurityOps(clock=clock)
        self.core = self.ops.core
        self.clock = clock
        self.threshold_version = 0
        self.threshold_registered = None   # 已批准登记值, 未必生效
        self.threshold_proposals = {}
        self._tp_seq = 0
        self.drills = {}
        self._drill_seq = 0
        self.reviews = []
        self.audit = []
        self._seq = 0

    def _log(self, action, summary):
        self._seq += 1
        prev = self.audit[-1]["hash"] if self.audit else "0" * 64
        row = {"seq": self._seq, "event_id": f"security3:{self._seq}",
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

    # ---------- 覆盖补齐计划 ----------
    def coverage_plan(self, expected=None):
        cov = self.ops.coverage(expected)
        if cov["missing"] is None:
            return {"verdict": "待补", "plan": None,
                    "note": "无期望清单不编造器官名, 先盘点再出计划"}
        by_organ = {}
        for item in cov["missing"]:
            organ = item.split(":", 1)[0]
            by_organ.setdefault(organ, []).append(item)
        plan = [{"organ": o, "missing": sorted(v),
                 "step": "真人提案+另一真人批准登记, 登记不等于开通"}
                for o, v in sorted(by_organ.items())]
        return {"verdict": cov["verdict"], "missing": cov["missing"],
                "enforce_ready": cov["enforce_ready"], "plan": plan,
                "auto_register": False}

    # ---------- 阈值提案治理 ----------
    def propose_threshold(self, sla_warn, sla_breach, proposer,
                          reason_hash, proposer_type="human"):
        self._human(proposer, proposer_type, "阈值提案")
        if not reason_hash:
            raise SecurityError("阈值提案须理由哈希")
        if sla_warn <= 0 or sla_breach <= sla_warn:
            raise SecurityError("须 0 < sla_warn < sla_breach")
        self._tp_seq += 1
        pid = f"thr-{self._tp_seq}"
        self.threshold_proposals[pid] = {
            "proposal_id": pid, "sla_warn": sla_warn,
            "sla_breach": sla_breach, "proposer": proposer,
            "reason_hash": reason_hash, "status": "pending",
            "approver": None}
        self._log("threshold_propose", pid)
        return dict(self.threshold_proposals[pid])

    def approve_threshold(self, proposal_id, approver,
                          approver_type="human"):
        self._human(approver, approver_type, "阈值批准")
        p = self.threshold_proposals.get(proposal_id)
        if p is None or p["status"] != "pending":
            raise SecurityError("阈值提案不存在或已终局")
        if approver == p["proposer"]:
            raise SecurityError("自批拒绝: 批准人须异于提案人")
        p["status"] = "approved"
        p["approver"] = approver
        self.threshold_version += 1
        self.threshold_registered = {
            "sla_warn": p["sla_warn"], "sla_breach": p["sla_breach"],
            "version": self.threshold_version}
        self._log("threshold_approve", proposal_id)
        return {"registered": dict(self.threshold_registered),
                "applied": False,
                "note": "登记不偷改在跑阈值, 生效须显式 apply"}

    def apply_threshold(self, version, actor, actor_type="human"):
        self._human(actor, actor_type, "阈值生效")
        reg = self.threshold_registered
        if reg is None:
            return {"verdict": "待补", "note": "无已批准登记阈值"}
        if version != reg["version"]:
            return {"verdict": "待补",
                    "note": "版本不符防旧参数冒充",
                    "registered_version": reg["version"]}
        self.ops.sla_warn = reg["sla_warn"]
        self.ops.sla_breach = reg["sla_breach"]
        self._log("threshold_apply", str(version))
        return {"verdict": "过", "applied_version": version,
                "sla_warn": reg["sla_warn"],
                "sla_breach": reg["sla_breach"]}

    # ---------- 冻结演练登记 ----------
    def register_drill(self, scope, initiator, plan_hash,
                       initiator_type="human"):
        self._human(initiator, initiator_type, "冻结演练发起")
        if scope not in ("global", "organ") or not plan_hash:
            raise SecurityError("演练 scope 须 global/organ 且须计划哈希")
        self._drill_seq += 1
        did = f"drill-{self._drill_seq}"
        self.drills[did] = {"drill_id": did, "scope": scope,
                            "initiator": initiator,
                            "plan_hash": plan_hash, "status": "planned",
                            "reviewer": None, "result": None}
        self._log("drill_register", did)
        return dict(self.drills[did])

    def review_drill(self, drill_id, reviewer, result, evidence_hash,
                     reviewer_type="human"):
        self._human(reviewer, reviewer_type, "冻结演练复核")
        d = self.drills.get(drill_id)
        if d is None or d["status"] != "planned":
            raise SecurityError("演练不存在或已复核")
        if reviewer == d["initiator"]:
            raise SecurityError("演练复核须异于发起人")
        if result not in ("过", "不过") or not evidence_hash:
            raise SecurityError("演练结果须过/不过且须证据哈希")
        d["status"] = "reviewed"
        d["reviewer"] = reviewer
        d["result"] = result
        d["evidence_hash"] = evidence_hash
        self._log("drill_review", drill_id)
        return {"drill": dict(d),
                "follow_up": ("开跟踪项整改后重演" if result == "不过"
                              else None),
                "froze_production": False}

    # ---------- 安全评审会 ----------
    def review_meeting(self, humans, decision_hash, min_sample=30):
        total = self.core.counts["allow"] + self.core.counts["deny"]
        if total < min_sample:
            return {"verdict": "待补", "sample": total,
                    "note": "判定样本不足不开评审会不给假结论"}
        uniq = sorted(set(humans or []))
        if len(uniq) < 2 or not decision_hash:
            raise SecurityError("评审会须两位不同真人 + 决议哈希")
        rec = {"humans": uniq, "decision_hash": decision_hash,
               "sample": total, "ts": self.clock(),
               "auto_apply": False}
        self.reviews.append(rec)
        self._log("review_meeting", decision_hash)
        return {"verdict": "过", "review": dict(rec),
                "note": "决议只存哈希, 永不自动改政策/阈值"}

    # ---------- 交接包 / 容量预算 / 日报 ----------
    def handover_pack(self, expected=None, now=None):
        body = {
            "open_incidents": sorted(
                i["incident_id"] for i in self.core.incidents.values()
                if i["status"] in ("open", "claimed")),
            "pending_notices": sorted(
                k for k, n in self.ops.outbox.items()
                if n["status"] != "acked"),
            "coverage": self.coverage_plan(expected),
            "pending_policy_proposals": sorted(
                pid for pid, p in self.core.proposals.items()
                if p["status"] == "pending"),
            "pending_threshold_proposals": sorted(
                pid for pid, p in self.threshold_proposals.items()
                if p["status"] == "pending"),
            "on_duty": self.ops.on_duty(now),
            "threshold_version": self.threshold_version,
            "frozen_global": self.core.frozen["global"],
        }
        return {"body": body, "hash": _hash(body)}

    def capacity_budget(self, assumptions=None):
        if not assumptions:
            return {"verdict": "待补",
                    "note": "假设缺失不编造, 须显式给日判定数/事件数"}
        evals = assumptions.get("evals_per_day")
        incidents = assumptions.get("incidents_per_day")
        if evals is None or incidents is None:
            return {"verdict": "待补",
                    "note": "须 evals_per_day 与 incidents_per_day"}
        # 样机假设: 每判定 1 写(审计)+2 读(政策/限速), 每事件 3 写 5 读
        writes = evals + incidents * 3
        reads = evals * 2 + incidents * 5
        verdict = ("过" if writes <= WRITE_TIER1 and reads <= READ_TIER1
                   else "不过")
        return {"verdict": verdict, "assumptions": dict(assumptions),
                "est_writes": writes, "est_reads": reads,
                "write_tier1": WRITE_TIER1, "read_tier1": READ_TIER1}

    def daily_report(self, expected=None):
        body = {"transparency": self.ops.transparency_report(expected),
                "coverage_plan": self.coverage_plan(expected),
                "threshold_version": self.threshold_version,
                "drills": len(self.drills),
                "reviews": len(self.reviews)}
        return {"body": body, "hash": _hash(body)}

    # ---------- 检查点 / 排水 ----------
    def checkpoint(self):
        body = {"ops": self.ops.checkpoint(),
                "threshold_version": self.threshold_version,
                "threshold_registered": self.threshold_registered,
                "threshold_proposals": self.threshold_proposals,
                "drills": self.drills, "reviews": self.reviews,
                "audit_len": len(self.audit)}
        return {"body": body, "hash": _hash(body)}

    def restore(self, cp):
        if _hash(cp["body"]) != cp["hash"]:
            raise SecurityError("检查点哈希不符, 篡改拒恢复")
        body = cp["body"]
        self.ops.restore(body["ops"])
        self.threshold_version = body["threshold_version"]
        self.threshold_registered = body["threshold_registered"]
        self.threshold_proposals = {
            k: dict(v) for k, v in body["threshold_proposals"].items()}
        self._tp_seq = len(self.threshold_proposals)
        self.drills = {k: dict(v) for k, v in body["drills"].items()}
        self._drill_seq = len(self.drills)
        self.reviews = [dict(r) for r in body["reviews"]]
        return self.core.health()

    def audit_drain(self, cursor=0):
        rows = [dict(r) for r in self.audit if r["seq"] > cursor]
        return {"rows": rows,
                "cursor": rows[-1]["seq"] if rows else cursor}
