"""安全底座二 (batch48 第1线): 安全运营面样机。

承 batch46 security1 中央策略判定点真器官不重写, 补运营层:
- 政策覆盖盘点: 期望器官/动作清单由调用方给, 未登记逐项报缺口
  判待补 (enforce 前置条件), 无清单判待补不编造器官名。
- 值班表与事件分派建议: 班次只登记真人, 在班负载最轻只建议
  不自动认领, 无人在班诚实待补。
- 事件 SLA 看门狗: 未结事件按开案时刻预警/超时各报一次,
  通知发件箱去重, 正文不入箱; 真人回执确认, 重试封顶升级。
- 拒绝率校准: 判定样本不足判待补不给假建议, 只建议永不
  自动改限速/阈值。
- 透明报告: 政策数/冻结/判定计数/未结事件/覆盖缺口一包哈希
  封存, payload 与秘钥永不入包。
- 检查点包哈希篡改拒恢复; 审计排水游标幂等 (承 security1)。
本地样机未部署; 真值班表/通知通道/政策真值登记/真鉴权待补。
"""
import hashlib
import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "batch46/security1"))
from security1 import SecurityFoundation, SecurityError  # noqa: E402


def _canon(obj):
    return json.dumps(obj, ensure_ascii=False, sort_keys=True,
                      separators=(",", ":"))


def _hash(obj):
    return hashlib.sha256(_canon(obj).encode("utf-8")).hexdigest()


class SecurityOps:
    def __init__(self, core=None, clock=time.time, sla_warn=1800,
                 sla_breach=7200):
        self.core = core or SecurityFoundation(clock=clock)
        self.clock = clock
        self.sla_warn = sla_warn
        self.sla_breach = sla_breach
        self.roster = {}        # human -> True
        self.shifts = []        # {human, start, end}
        self.outbox = {}        # key -> notice
        self._notified = set()  # (incident_id, kind)
        self.audit = []
        self._first_seen = {}
        self._seq = 0

    def _log(self, action, summary):
        self._seq += 1
        prev = self.audit[-1]["hash"] if self.audit else "0" * 64
        row = {"seq": self._seq, "action": action,
               "summary_hash": _hash(summary), "prev": prev,
               "ts": self.clock()}
        row["hash"] = _hash({k: row[k] for k in
                             ("seq", "action", "summary_hash", "prev", "ts")})
        self.audit.append(row)
        return row

    # ---------- 政策覆盖盘点 ----------
    def coverage(self, expected=None):
        registered = sorted(f"{o}:{a}" for (o, a) in self.core.policies)
        if not expected:
            return {"verdict": "待补", "registered": registered,
                    "missing": None,
                    "note": "无期望清单不编造器官名, enforce 前须先盘点"}
        exp = sorted(set(expected))
        missing = [e for e in exp if e not in registered]
        return {"verdict": "过" if not missing else "待补",
                "registered": registered, "expected": exp,
                "missing": missing,
                "enforce_ready": not missing}

    # ---------- 值班与分派 ----------
    def add_human(self, human, human_type="human"):
        if human_type != "human":
            raise SecurityError("值班表只登记真人, AI 拒绝")
        self.roster[human] = True
        return {"human": human}

    def add_shift(self, human, start, end):
        if human not in self.roster:
            raise SecurityError("未入值班表不可排班")
        if end <= start:
            raise SecurityError("班次 end 须大于 start")
        for s in self.shifts:
            if s["human"] == human and start < s["end"] and s["start"] < end:
                raise SecurityError("同人班次重叠拒绝")
        self.shifts.append({"human": human, "start": start, "end": end})
        return {"human": human, "start": start, "end": end}

    def on_duty(self, now=None):
        now = self.clock() if now is None else now
        return sorted({s["human"] for s in self.shifts
                       if s["start"] <= now < s["end"]})

    def suggest_assignee(self, now=None):
        duty = self.on_duty(now)
        if not duty:
            return {"verdict": "待补", "assignee": None,
                    "note": "无人在班, 不自动认领"}
        load = {h: 0 for h in duty}
        for i in self.core.incidents.values():
            if i["status"] == "claimed" and i.get("claimed_by") in load:
                load[i["claimed_by"]] += 1
        pick = min(duty, key=lambda h: (load[h], h))
        return {"verdict": "过", "assignee": pick, "load": load,
                "note": "只建议不自动认领"}

    # ---------- SLA 看门狗 + 通知账 ----------
    def watchdog(self, now=None):
        now = self.clock() if now is None else now
        fresh = []
        for i in self.core.incidents.values():
            if i["status"] not in ("open", "claimed"):
                continue
            self._first_seen.setdefault(i["incident_id"], now)
            age = now - self._first_seen[i["incident_id"]]
            for kind, limit in (("sla_warn", self.sla_warn),
                                ("sla_breach", self.sla_breach)):
                key = (i["incident_id"], kind)
                if age >= limit and key not in self._notified:
                    self._notified.add(key)
                    notice = {"key": f"{i['incident_id']}:{kind}",
                              "incident_id": i["incident_id"], "kind": kind,
                              "category": i.get("category"),
                              "status": "pending", "retries": 0,
                              "acked_by": None}
                    self.outbox[notice["key"]] = notice
                    fresh.append(dict(notice))
                    self._log(kind, notice["key"])
        return fresh

    def ack_notice(self, key, human, human_type="human"):
        if human_type != "human":
            raise SecurityError("通知回执须真人")
        n = self.outbox.get(key)
        if not n:
            raise SecurityError("通知不存在")
        n["status"] = "acked"
        n["acked_by"] = human
        return dict(n)

    def retry_notice(self, key):
        n = self.outbox.get(key)
        if not n:
            raise SecurityError("通知不存在")
        if n["status"] == "acked":
            raise SecurityError("已回执不重试")
        n["retries"] += 1
        if n["retries"] >= 3:
            n["status"] = "escalated"
        return dict(n)

    # ---------- 校准建议 ----------
    def calibration(self, min_sample=30):
        c = self.core.counts
        total = c["allow"] + c["deny"]
        if total < min_sample:
            return {"verdict": "待补", "sample": total,
                    "note": "样本不足不给假建议, 永不自动改阈值"}
        rate = c["deny"] / total
        return {"verdict": "过", "sample": total, "deny_rate": round(rate, 4),
                "suggestion": ("拒绝率偏高, 人工复核政策覆盖与限速"
                               if rate > 0.3 else "拒绝率在样机参考带内"),
                "auto_apply": False}

    # ---------- 透明报告 / 检查点 / 排水 ----------
    def transparency_report(self, expected=None):
        h = self.core.health()
        body = {"policies": h["policies"],
                "pending_proposals": h["pending_proposals"],
                "frozen_global": h["frozen_global"],
                "frozen_organs": h["frozen_organs"],
                "counts": h["counts"],
                "open_incidents": h["open_incidents"],
                "coverage": self.coverage(expected),
                "calibration": self.calibration(),
                "audit_ok": h["audit_ok"]}
        return {"body": body, "hash": _hash(body)}

    def checkpoint(self):
        body = {"core": self.core.checkpoint(),
                "roster": sorted(self.roster), "shifts": self.shifts,
                "outbox": self.outbox,
                "notified": sorted(f"{a}:{b}" for a, b in self._notified),
                "audit_len": len(self.audit)}
        return {"body": body, "hash": _hash(body)}

    def restore(self, cp):
        if _hash(cp["body"]) != cp["hash"]:
            raise SecurityError("检查点哈希不符, 篡改拒恢复")
        body = cp["body"]
        self.core.restore(body["core"])
        self.roster = {h: True for h in body["roster"]}
        self.shifts = [dict(s) for s in body["shifts"]]
        self.outbox = {k: dict(v) for k, v in body["outbox"].items()}
        self._notified = {tuple(x.rsplit(":", 1)) for x in body["notified"]}
        return self.core.health()

    def audit_drain(self, cursor=0):
        rows = [dict(r) for r in self.audit if r["seq"] > cursor]
        return {"rows": rows,
                "cursor": rows[-1]["seq"] if rows else cursor}
