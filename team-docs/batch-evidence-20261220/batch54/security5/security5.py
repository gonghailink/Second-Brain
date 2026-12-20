"""安全底座五 (batch54 第1线): enforce 持续守护与保障收口样机。

承 batch46 security1 中央判定点 + batch48 security2 运营面 +
batch50 security3 治理面 + batch52 security4 开闸面真器官
import 串联不重写, 补第五层:
- enforce 持续守护: 开闸后就绪门漂移 (覆盖缺口/阈值未 apply/
  演练失效/全局冻结) 逐项报偏差并去重, 只报不自动关闸,
  关闸仍真人单人恢复路 (security4 close_enforce)。
- 接线验收登记: 本层开闸状态与总线前置闸是两回事
  (wire-close5 实证); 登记须本层已开 + 就绪门齐 + 调用方
  回读的总线状态为 on + 异于批准人的真人 + 证据哈希,
  登记不冒充本层已接线, 真状态以总线回读为准。
- 政策复核节律计划: 按 security4 复核登记排出到期/临期/
  未登记清单, 只出计划不挂 cron 不自动复核。
- 复盘行动项: 已复盘事件挂行动项 (负责人真人 + 期限 +
  标题哈希), 验收须异于负责人的真人 + 证据哈希, 逾期
  逐项报, AI 验收拒绝。
- 渠道切换提案治理: 渠道健康判不过才可提案, 双人批后
  只登记不自动切换; 真切换执行回执另登记且执行人异于
  提案/批准人。
- 交接节律: 间隔假设显式传入才判定, 无交接记录判待补
  不编造, 超间隔判不过只报偏差。
- 保障包: 月报/守护/复核计划/行动项逾期/容量预算一包
  哈希封存, payload 不入包; 容量假设缺失判待补。
- 检查点包哈希篡改拒恢复; 审计排水 security5:<seq> 游标幂等。
本地样机未部署; 政策真值/enforce 真接线/真鉴权待补。
"""
import hashlib
import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "batch52/security4"))
sys.path.insert(0, str(ROOT / "batch50/security3"))
sys.path.insert(0, str(ROOT / "batch48/security2"))
sys.path.insert(0, str(ROOT / "batch46/security1"))
from security4 import SecurityClose  # noqa: E402
from security1 import SecurityError  # noqa: E402


def _canon(obj):
    return json.dumps(obj, ensure_ascii=False, sort_keys=True,
                      separators=(",", ":"))


def _hash(obj):
    return hashlib.sha256(_canon(obj).encode("utf-8")).hexdigest()


class SecurityAssurance:
    def __init__(self, close=None, clock=time.time):
        self.close = close or SecurityClose(clock=clock)
        self.gov = self.close.gov
        self.ops = self.close.ops
        self.core = self.close.core
        self.clock = clock
        self.deviations = {}       # key -> deviation record
        self.wiring = []           # wiring acceptance records
        self.actions = {}          # action_id -> postmortem action
        self._action_seq = 0
        self.switches = {}         # switch_id -> channel switch proposal
        self._switch_seq = 0
        self.audit = []
        self._seq = 0

    def _log(self, action, summary):
        self._seq += 1
        prev = self.audit[-1]["hash"] if self.audit else "0" * 64
        row = {"seq": self._seq, "event_id": f"security5:{self._seq}",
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

    # ---------- enforce 持续守护 ----------
    def enforce_watchdog(self, expected=None):
        state = self.close.enforce["state"]
        ready = self.close.enforce_readiness(expected)
        if state != "on":
            return {"verdict": "待补" if ready["verdict"] != "过"
                    else "过",
                    "enforce_state": state,
                    "missing_gates": ready["missing_gates"],
                    "auto_close": False,
                    "note": "未开闸只报就绪面, 不冒充已守护"}
        if ready["verdict"] == "过":
            return {"verdict": "过", "enforce_state": state,
                    "missing_gates": [], "auto_close": False,
                    "note": "开闸且就绪门齐"}
        key = "enforce-drift:" + ",".join(ready["missing_gates"])
        fresh = key not in self.deviations
        if fresh:
            self.deviations[key] = {
                "key": key, "missing_gates": ready["missing_gates"],
                "first_seen": self.clock(), "auto_close": False}
            self._log("enforce_drift", key)
        return {"verdict": "不过", "enforce_state": state,
                "missing_gates": ready["missing_gates"],
                "deviation_fresh": fresh, "auto_close": False,
                "note": "开闸后就绪门漂移只报偏差, 关闸须真人"}

    # ---------- 接线验收登记 ----------
    def register_wiring(self, expected, registrar, evidence_hash,
                        bus_state, registrar_type="human"):
        self._human(registrar, registrar_type, "接线验收登记")
        if not evidence_hash:
            raise SecurityError("接线验收须证据哈希")
        ready = self.close.enforce_readiness(expected)
        if (self.close.enforce["state"] != "on"
                or ready["verdict"] != "过" or bus_state != "on"):
            return {"verdict": "待补",
                    "close_enforce_state":
                        self.close.enforce["state"],
                    "bus_state": bus_state,
                    "missing_gates": ready["missing_gates"],
                    "note": "本层开闸/就绪门/总线回读三者齐才登记"}
        if registrar == self.close.enforce["approved_by"]:
            raise SecurityError("接线验收登记须异于开闸批准人")
        rec = {"registrar": registrar,
               "evidence_hash": evidence_hash,
               "bus_state": bus_state, "ts": self.clock(),
               "note": "登记不冒充本层接线, 真状态以总线回读为准"}
        self.wiring.append(rec)
        self._log("wiring_register", evidence_hash)
        return {"verdict": "过", "record": dict(rec)}

    # ---------- 政策复核节律计划 ----------
    def policy_review_schedule(self, warn_days=7, now=None):
        now = self.clock() if now is None else now
        due, soon, unknown, plan = [], [], [], []
        for (organ, action) in sorted(self.core.policies):
            key = f"{organ}:{action}"
            rec = self.close.policy_reviews.get(key)
            if rec is None:
                unknown.append(key)
                continue
            deadline = (rec["last_reviewed_at"]
                        + rec["interval_days"] * 86400)
            plan.append({"policy": key, "deadline": deadline,
                         "days_left": round(
                             (deadline - now) / 86400, 2)})
            if now >= deadline:
                due.append(key)
            elif deadline - now <= warn_days * 86400:
                soon.append(key)
        plan.sort(key=lambda r: r["deadline"])
        verdict = "待补" if due or unknown else "过"
        return {"verdict": verdict, "plan": plan, "due": due,
                "due_soon": soon, "unknown": unknown,
                "auto_review": False,
                "note": "只出计划不挂 cron, 复核走 security4 双人面"}

    # ---------- 复盘行动项 ----------
    def add_action(self, incident_id, owner, due_at, title_hash,
                   registrar, owner_type="human",
                   registrar_type="human"):
        self._human(owner, owner_type, "行动项负责人")
        self._human(registrar, registrar_type, "行动项登记")
        if incident_id not in self.close.postmortems:
            raise SecurityError("未复盘事件不可挂行动项")
        if due_at is None or not title_hash:
            raise SecurityError("行动项须期限与标题哈希")
        self._action_seq += 1
        aid = f"act-{self._action_seq}"
        rec = {"action_id": aid, "incident_id": incident_id,
               "owner": owner, "due_at": due_at,
               "title_hash": title_hash, "registrar": registrar,
               "status": "open", "verified_by": None,
               "evidence_hash": None}
        self.actions[aid] = rec
        self._log("action_add", aid)
        return dict(rec)

    def verify_action(self, action_id, verifier, evidence_hash,
                      verifier_type="human"):
        self._human(verifier, verifier_type, "行动项验收")
        rec = self.actions.get(action_id)
        if rec is None:
            raise SecurityError("行动项不存在")
        if rec["status"] != "open":
            raise SecurityError("已验收不重复")
        if verifier == rec["owner"]:
            raise SecurityError("行动项验收须异于负责人")
        if not evidence_hash:
            raise SecurityError("行动项验收须证据哈希")
        rec["status"] = "verified"
        rec["verified_by"] = verifier
        rec["evidence_hash"] = evidence_hash
        self._log("action_verify", action_id)
        return dict(rec)

    def overdue_actions(self, now=None):
        now = self.clock() if now is None else now
        overdue = sorted(
            ({"action_id": r["action_id"], "owner": r["owner"],
              "overdue_days": round((now - r["due_at"]) / 86400, 2)}
             for r in self.actions.values()
             if r["status"] == "open" and now > r["due_at"]),
            key=lambda r: r["action_id"])
        open_count = sum(1 for r in self.actions.values()
                         if r["status"] == "open")
        return {"verdict": "不过" if overdue else "过",
                "open": open_count, "overdue": overdue,
                "auto_close": False,
                "note": "逾期只报偏差, 不自动验收"}

    # ---------- 渠道切换提案治理 ----------
    def propose_switch(self, proposer, reason_hash,
                       proposer_type="human"):
        self._human(proposer, proposer_type, "渠道切换提案")
        if not reason_hash:
            raise SecurityError("渠道切换提案须理由哈希")
        health = self.close.channel_health()
        if health["verdict"] != "不过":
            return {"verdict": "待补", "channel_health": health,
                    "note": "渠道健康未判不过不开切换提案"}
        self._switch_seq += 1
        sid = f"sw-{self._switch_seq}"
        rec = {"switch_id": sid, "proposer": proposer,
               "reason_hash": reason_hash, "status": "proposed",
               "approver": None, "executor": None,
               "evidence_hash": None, "auto_switch": False}
        self.switches[sid] = rec
        self._log("switch_propose", sid)
        return {"verdict": "待补", "switch": dict(rec),
                "note": "待另一真人批准, 批准也只登记不自动切换"}

    def approve_switch(self, switch_id, approver,
                       approver_type="human"):
        self._human(approver, approver_type, "渠道切换批准")
        rec = self.switches.get(switch_id)
        if rec is None or rec["status"] != "proposed":
            raise SecurityError("无待批切换提案")
        if approver == rec["proposer"]:
            raise SecurityError("自批拒绝: 批准人须异于提案人")
        rec["status"] = "approved"
        rec["approver"] = approver
        self._log("switch_approve", switch_id)
        return {"verdict": "过", "switch": dict(rec),
                "auto_switch": False,
                "note": "批准只登记, 真切换人工执行回执另登记"}

    def record_switch_receipt(self, switch_id, executor,
                              evidence_hash, executor_type="human"):
        self._human(executor, executor_type, "渠道切换执行")
        rec = self.switches.get(switch_id)
        if rec is None or rec["status"] != "approved":
            raise SecurityError("未批准切换不可登记执行回执")
        if executor in (rec["proposer"], rec["approver"]):
            raise SecurityError("切换执行人须异于提案/批准人")
        if not evidence_hash:
            raise SecurityError("切换执行回执须证据哈希")
        rec["status"] = "executed"
        rec["executor"] = executor
        rec["evidence_hash"] = evidence_hash
        self._log("switch_receipt", switch_id)
        return {"verdict": "过", "switch": dict(rec)}

    # ---------- 交接节律 ----------
    def handover_cadence(self, interval_hours=None, now=None):
        if not interval_hours:
            return {"verdict": "待补",
                    "note": "交接间隔假设缺失不编造"}
        if not self.close.handovers:
            return {"verdict": "待补", "handovers": 0,
                    "note": "无交接记录判待补不编造"}
        now = self.clock() if now is None else now
        last = max(h["ts"] for h in self.close.handovers)
        age_hours = round((now - last) / 3600, 2)
        return {"verdict": "不过" if age_hours > interval_hours
                else "过",
                "handovers": len(self.close.handovers),
                "age_hours": age_hours,
                "interval_hours": interval_hours,
                "auto_claim": False,
                "note": "超间隔只报偏差, 签收不自动认领"}

    # ---------- 保障包 ----------
    def assurance_report(self, expected=None, assumptions=None,
                         interval_hours=None):
        body = {
            "monthly": self.close.monthly_report(expected)["body"],
            "watchdog": self.enforce_watchdog(expected),
            "wiring_records": len(self.wiring),
            "review_schedule": self.policy_review_schedule(),
            "overdue_actions": self.overdue_actions(),
            "handover_cadence":
                self.handover_cadence(interval_hours),
            "capacity": self.gov.capacity_budget(assumptions),
            "deviations": sorted(self.deviations),
        }
        return {"body": body, "hash": _hash(body)}

    # ---------- 检查点 / 排水 ----------
    def checkpoint(self):
        body = {"close": self.close.checkpoint(),
                "deviations": self.deviations,
                "wiring": self.wiring,
                "actions": self.actions,
                "switches": self.switches,
                "audit_len": len(self.audit)}
        return {"body": body, "hash": _hash(body)}

    def restore(self, cp):
        if _hash(cp["body"]) != cp["hash"]:
            raise SecurityError("检查点哈希不符, 篡改拒恢复")
        body = cp["body"]
        self.close.restore(body["close"])
        self.deviations = {
            k: dict(v) for k, v in body["deviations"].items()}
        self.wiring = [dict(w) for w in body["wiring"]]
        self.actions = {
            k: dict(v) for k, v in body["actions"].items()}
        self._action_seq = len(self.actions)
        self.switches = {
            k: dict(v) for k, v in body["switches"].items()}
        self._switch_seq = len(self.switches)
        return self.core.health()

    def audit_drain(self, cursor=0):
        rows = [dict(r) for r in self.audit if r["seq"] > cursor]
        return {"rows": rows,
                "cursor": rows[-1]["seq"] if rows else cursor}
