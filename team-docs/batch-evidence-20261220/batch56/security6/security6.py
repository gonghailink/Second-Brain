"""安全底座六 (batch56 第1线): 偏差处置与保障复核样机。

承 batch54 security5 保障面真器官 import 串联不重写
(close/gov/ops/core 同一账本), 补第六层:
- 偏差处置跟踪: security5 守护偏差认领/处置, 漂移未清
  不许关, 处置须异于认领人的真人 + 证据哈希, 只报不
  自动关闸口径不变。
- 接线复核节律: 接线验收登记后按间隔假设排出复核到期
  清单, 无登记/无假设判待补不编造, 只出计划不挂 cron。
- 行动项延期治理: 复盘行动项延期须提案 + 异人批准才
  改期限, 自批/AI 拒, 延期留痕不洗白逾期史。
- 渠道切换后复测: 切换执行后异于执行人登记复测,
  渠道健康实账判定, 仍不过如实报不冒充已修复。
- 守护巡检节律: 巡检登记真跑 watchdog, 间隔假设显式
  才判定, 无巡检记录待补, 超间隔只报偏差。
- 保障复核包: 偏差/接线复核/延期/切换复测/巡检一包
  哈希封存, payload 不入包。
- 检查点包哈希篡改拒恢复; 审计排水 security6:<seq>。
本地样机未部署; 政策真值/enforce 真接线/真鉴权待补。
"""
import hashlib
import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "batch54/security5"))
sys.path.insert(0, str(ROOT / "batch52/security4"))
sys.path.insert(0, str(ROOT / "batch50/security3"))
sys.path.insert(0, str(ROOT / "batch48/security2"))
sys.path.insert(0, str(ROOT / "batch46/security1"))
from security5 import SecurityAssurance  # noqa: E402
from security1 import SecurityError  # noqa: E402


def _canon(obj):
    return json.dumps(obj, ensure_ascii=False, sort_keys=True,
                      separators=(",", ":"))


def _hash(obj):
    return hashlib.sha256(_canon(obj).encode("utf-8")).hexdigest()


class SecurityGuard:
    def __init__(self, assurance=None, clock=time.time):
        self.assurance = assurance or SecurityAssurance(clock=clock)
        self.close = self.assurance.close
        self.gov = self.assurance.gov
        self.ops = self.assurance.ops
        self.core = self.assurance.core
        self.clock = clock
        self.deviation_cases = {}
        self.extensions = {}
        self._ext_seq = 0
        self.postchecks = {}
        self.patrols = []
        self.audit = []
        self._seq = 0

    def _log(self, action, summary):
        self._seq += 1
        prev = self.audit[-1]["hash"] if self.audit else "0" * 64
        row = {"seq": self._seq, "event_id": f"security6:{self._seq}",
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

    # ---------- 偏差处置跟踪 ----------
    def claim_deviation(self, key, claimer, claimer_type="human"):
        self._human(claimer, claimer_type, "偏差认领")
        if key not in self.assurance.deviations:
            raise SecurityError("偏差不存在, 先跑守护登记")
        case = self.deviation_cases.get(key)
        if case and case["status"] == "resolved":
            raise SecurityError("已处置偏差不重复认领")
        if case and case["claimer"] != claimer:
            raise SecurityError("偏差已被他人认领")
        if not case:
            case = {"key": key, "claimer": claimer,
                    "status": "claimed", "resolver": None,
                    "evidence_hash": None, "claimed_at": self.clock()}
            self.deviation_cases[key] = case
            self._log("deviation_claim", key)
        return dict(case)

    def resolve_deviation(self, key, resolver, evidence_hash,
                          expected=None, resolver_type="human"):
        self._human(resolver, resolver_type, "偏差处置")
        case = self.deviation_cases.get(key)
        if not case or case["status"] != "claimed":
            raise SecurityError("偏差未认领或已处置")
        if resolver == case["claimer"]:
            raise SecurityError("偏差处置须异于认领人")
        if not evidence_hash:
            raise SecurityError("偏差处置须证据哈希")
        watch = self.assurance.enforce_watchdog(expected)
        if watch["verdict"] == "不过":
            return {"verdict": "不过", "watchdog": watch,
                    "note": "漂移未清不许关偏差, 只报不自动关闸"}
        case["status"] = "resolved"
        case["resolver"] = resolver
        case["evidence_hash"] = evidence_hash
        case["resolved_at"] = self.clock()
        self._log("deviation_resolve", key)
        return {"verdict": "过", "case": dict(case)}

    def open_deviations(self):
        rows = []
        for key in sorted(self.assurance.deviations):
            case = self.deviation_cases.get(key)
            rows.append({"key": key,
                         "status": case["status"] if case else "open",
                         "claimer": case["claimer"] if case else None})
        unresolved = [r for r in rows if r["status"] != "resolved"]
        return {"verdict": "不过" if unresolved else "过",
                "deviations": rows, "unresolved": len(unresolved)}

    # ---------- 接线复核节律 ----------
    def wiring_recheck(self, interval_days=None, now=None):
        if not interval_days:
            return {"verdict": "待补",
                    "note": "接线复核间隔假设缺失不编造"}
        if not self.assurance.wiring:
            return {"verdict": "待补", "records": 0,
                    "note": "无接线验收登记判待补"}
        now = self.clock() if now is None else now
        last = max(w["ts"] for w in self.assurance.wiring)
        deadline = last + interval_days * 86400
        return {"verdict": "不过" if now >= deadline else "过",
                "records": len(self.assurance.wiring),
                "deadline": deadline,
                "days_left": round((deadline - now) / 86400, 2),
                "auto_recheck": False,
                "note": "只出计划不挂 cron, 复核走双人登记面"}

    # ---------- 行动项延期治理 ----------
    def propose_extension(self, action_id, new_due_at, proposer,
                          reason_hash, proposer_type="human"):
        self._human(proposer, proposer_type, "行动项延期提案")
        rec = self.assurance.actions.get(action_id)
        if rec is None or rec["status"] != "open":
            raise SecurityError("无在办行动项可延期")
        if not reason_hash or new_due_at is None:
            raise SecurityError("延期须新期限与理由哈希")
        if new_due_at <= rec["due_at"]:
            raise SecurityError("新期限须晚于原期限")
        self._ext_seq += 1
        eid = f"ext-{self._ext_seq}"
        ext = {"extension_id": eid, "action_id": action_id,
               "old_due_at": rec["due_at"],
               "new_due_at": new_due_at, "proposer": proposer,
               "reason_hash": reason_hash, "status": "proposed",
               "approver": None,
               "was_overdue": self.clock() > rec["due_at"]}
        self.extensions[eid] = ext
        self._log("extension_propose", eid)
        return {"verdict": "待补", "extension": dict(ext),
                "note": "待异人批准才改期限, 逾期史不洗白"}

    def approve_extension(self, extension_id, approver,
                          approver_type="human"):
        self._human(approver, approver_type, "行动项延期批准")
        ext = self.extensions.get(extension_id)
        if ext is None or ext["status"] != "proposed":
            raise SecurityError("无待批延期提案")
        rec = self.assurance.actions[ext["action_id"]]
        if approver in (ext["proposer"], rec["owner"]):
            raise SecurityError("延期批准须异于提案人与负责人")
        rec["due_at"] = ext["new_due_at"]
        ext["status"] = "approved"
        ext["approver"] = approver
        self._log("extension_approve", extension_id)
        return {"verdict": "过", "extension": dict(ext),
                "action_due_at": rec["due_at"]}

    # ---------- 渠道切换后复测 ----------
    def record_postcheck(self, switch_id, checker, evidence_hash,
                         checker_type="human"):
        self._human(checker, checker_type, "切换后复测")
        rec = self.assurance.switches.get(switch_id)
        if rec is None or rec["status"] != "executed":
            raise SecurityError("切换未执行不可复测")
        if checker == rec["executor"]:
            raise SecurityError("复测须异于切换执行人")
        if not evidence_hash:
            raise SecurityError("复测须证据哈希")
        health = self.close.channel_health()
        post = {"switch_id": switch_id, "checker": checker,
                "evidence_hash": evidence_hash,
                "channel_verdict": health["verdict"],
                "ts": self.clock(),
                "note": "健康实账判定, 仍不过不冒充已修复"}
        self.postchecks[switch_id] = post
        self._log("switch_postcheck", switch_id)
        return {"verdict": health["verdict"], "postcheck": dict(post)}

    # ---------- 守护巡检节律 ----------
    def record_patrol(self, patroller, expected=None,
                      patroller_type="human"):
        self._human(patroller, patroller_type, "守护巡检")
        watch = self.assurance.enforce_watchdog(expected)
        rec = {"patroller": patroller, "ts": self.clock(),
               "watchdog_verdict": watch["verdict"],
               "enforce_state": watch["enforce_state"]}
        self.patrols.append(rec)
        self._log("patrol", watch["verdict"])
        return dict(rec)

    def patrol_cadence(self, interval_hours=None, now=None):
        if not interval_hours:
            return {"verdict": "待补",
                    "note": "巡检间隔假设缺失不编造"}
        if not self.patrols:
            return {"verdict": "待补", "patrols": 0,
                    "note": "无巡检记录判待补"}
        now = self.clock() if now is None else now
        age = round((now - max(p["ts"] for p in self.patrols))
                    / 3600, 2)
        return {"verdict": "不过" if age > interval_hours else "过",
                "patrols": len(self.patrols), "age_hours": age,
                "interval_hours": interval_hours,
                "auto_patrol": False,
                "note": "超间隔只报偏差, 不自动巡检冒充"}

    # ---------- 保障复核包 ----------
    def guard_report(self, interval_days=None, interval_hours=None):
        body = {
            "deviations": self.open_deviations(),
            "wiring_recheck": self.wiring_recheck(interval_days),
            "extensions": [dict(self.extensions[k])
                           for k in sorted(self.extensions)],
            "postchecks": [dict(self.postchecks[k])
                           for k in sorted(self.postchecks)],
            "patrol_cadence": self.patrol_cadence(interval_hours),
            "overdue_actions": self.assurance.overdue_actions(),
        }
        return {"body": body, "hash": _hash(body)}

    # ---------- 检查点 / 排水 ----------
    def checkpoint(self):
        body = {"assurance": self.assurance.checkpoint(),
                "deviation_cases": self.deviation_cases,
                "extensions": self.extensions,
                "postchecks": self.postchecks,
                "patrols": self.patrols,
                "audit_len": len(self.audit)}
        return {"body": body, "hash": _hash(body)}

    def restore(self, cp):
        if _hash(cp["body"]) != cp["hash"]:
            raise SecurityError("检查点哈希不符, 篡改拒恢复")
        body = cp["body"]
        self.assurance.restore(body["assurance"])
        self.deviation_cases = {
            k: dict(v) for k, v in body["deviation_cases"].items()}
        self.extensions = {
            k: dict(v) for k, v in body["extensions"].items()}
        self._ext_seq = len(self.extensions)
        self.postchecks = {
            k: dict(v) for k, v in body["postchecks"].items()}
        self.patrols = [dict(p) for p in body["patrols"]]
        return self.core.health()

    def audit_drain(self, cursor=0):
        rows = [dict(r) for r in self.audit if r["seq"] > cursor]
        return {"rows": rows,
                "cursor": rows[-1]["seq"] if rows else cursor}
