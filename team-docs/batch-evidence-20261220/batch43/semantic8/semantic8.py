"""数据语义八 (batch43 第2线, 2026-12-20) — 语义层运营收口样机。

承 semantic7 治理与用户面 (门双审/退役/看门狗通知/阈值提案/
公开回答面/覆盖计划), 本片 import 真器官补第八层, 不重写前七层:
- 值班表与分派建议: 班次只登记真人、同人重叠拒; 按时刻在班
  者中挑认领负载最轻者只建议不自动认领, 无人在班诚实待补。
- 通知投递账: 消费 semantic7 outbox 幂等登记投递, 真人回执
  确认, 失败重试封顶 3 次升级人工; 正文不入账只带元数据。
- 阈值版本接线: semantic7 批准登记的阈值在此出管线构造参数包
  (版本+参数+哈希), 期望版本不符标待补防旧参数冒充新版;
  只供下次构造读取, 不偷改在跑管线。
- 盲测重跑就绪面: 真卡数/零覆盖类目/校准样本三门核就绪,
  任一不足判待补不出分数 (旧基线 ok15/待补17 只登记对照),
  就绪只出重跑计划不冒充已重跑。
- 运营日报一包: 健康/覆盖/通知/投递/值班/阈值版本汇总哈希
  封存, 正文与内部打分不入包; 容量预算承 semantic6 D1 口径,
  假设缺失判待补不编造。
- 检查点包 semantic7 快照 + 本层状态, 篡改拒恢复; 审计排水
  确定性 event_id 游标幂等。
未部署未接生产总线; 真语料/真通知通道/十七类正本不在本片。
"""
import hashlib
import json
import sys
import time
from pathlib import Path

_BASE = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(_BASE / "batch41/semantic7"))

from semantic7 import SemanticGovern, Semantic7Error  # noqa: E402

OLD_BASELINE = {"ok": 15, "pending": 17, "questions": 32,
                "note": "旧基线转述登记, 同口径重跑前不作新分数"}


class Semantic8Error(ValueError):
    pass


def _human(actor):
    return actor and actor != "ai" and not str(actor).startswith("ai-")


class SemanticClose:
    def __init__(self, gov=None):
        self.gov = gov or SemanticGovern()
        self.shifts = []       # {actor, start, end}
        self.deliveries = {}   # notice_id -> 投递账行
        self.audit = []
        self._drain_cursor = 0

    def _log(self, op, target, outcome="ok", detail=""):
        self.audit.append({"op": op, "target": target,
                           "outcome": outcome, "detail": detail,
                           "at": time.time()})

    # ---- 值班表与分派建议 ----
    def add_shift(self, actor, start, end):
        if not _human(actor):
            raise Semantic8Error("duty roster is human only")
        if end <= start:
            raise Semantic8Error("shift end must be after start")
        for s in self.shifts:
            if s["actor"] == actor and start < s["end"] and s["start"] < end:
                raise Semantic8Error(f"overlapping shift for {actor}")
        row = {"actor": actor, "start": start, "end": end}
        self.shifts.append(row)
        self._log("add_shift", actor, detail=f"{start}-{end}")
        return dict(row)

    def on_duty(self, now=None):
        now = time.time() if now is None else now
        return sorted({s["actor"] for s in self.shifts
                       if s["start"] <= now < s["end"]})

    def suggest_assignee(self, now=None):
        duty = self.on_duty(now)
        if not duty:
            return {"verdict": "待补", "suggested": None,
                    "reason": "无人在班, 不自动排班不冒充有人值守"}
        load = {a: 0 for a in duty}
        for n in self.gov.outbox:
            if n["state"] == "claimed" and n["claimed_by"] in load:
                load[n["claimed_by"]] += 1
        best = min(duty, key=lambda a: (load[a], a))
        return {"verdict": "过", "suggested": best, "load": load,
                "note": "只建议不自动认领, 认领须真人亲手"}

    # ---- 通知投递账 ----
    def sync_deliveries(self):
        created = 0
        for n in self.gov.outbox:
            if n["notice_id"] in self.deliveries:
                continue
            self.deliveries[n["notice_id"]] = {
                "notice_id": n["notice_id"], "task_id": n["task_id"],
                "tier": n["tier"], "state": "pending",
                "attempts": 0, "acked_by": None}
            created += 1
        self._log("sync_deliveries", f"created={created}")
        return {"created": created, "total": len(self.deliveries)}

    def _delivery(self, notice_id):
        row = self.deliveries.get(notice_id)
        if row is None:
            raise Semantic8Error(f"unknown delivery: {notice_id}")
        return row

    def ack_delivery(self, notice_id, actor):
        if not _human(actor):
            raise Semantic8Error("delivery ack must be human")
        row = self._delivery(notice_id)
        if row["state"] == "acked":
            raise Semantic8Error("delivery already acked")
        if row["state"] == "escalated":
            raise Semantic8Error("delivery escalated; human handling")
        row["state"] = "acked"
        row["acked_by"] = actor
        self._log("ack_delivery", notice_id, detail=actor)
        return dict(row)

    def fail_delivery(self, notice_id, reason_hash, max_attempts=3):
        if not reason_hash:
            raise Semantic8Error("reason_hash required")
        row = self._delivery(notice_id)
        if row["state"] in ("acked", "escalated"):
            raise Semantic8Error(f"delivery closed: {row['state']}")
        row["attempts"] += 1
        row["last_reason_hash"] = reason_hash
        if row["attempts"] >= max_attempts:
            row["state"] = "escalated"
            self._log("fail_delivery", notice_id, outcome="escalated",
                      detail=f"attempts={row['attempts']}")
        else:
            self._log("fail_delivery", notice_id,
                      detail=f"attempts={row['attempts']}")
        return dict(row)

    # ---- 阈值版本接线 ----
    def pipeline_params(self, expected_version=None):
        params = {"diverge_pct": self.gov.thresholds["diverge_pct"],
                  "recheck_days": self.gov.thresholds["recheck_days"]}
        body = json.dumps({"version": self.gov.threshold_version,
                           "params": params}, sort_keys=True)
        pack = {"version": self.gov.threshold_version, "params": params,
                "sha256": hashlib.sha256(body.encode()).hexdigest(),
                "note": "供管线下次构造读取, 不偷改在跑参数"}
        if expected_version is not None and \
                expected_version != self.gov.threshold_version:
            pack["verdict"] = "待补"
            pack["reason"] = (f"期望版本 {expected_version} 与登记版本 "
                              f"{self.gov.threshold_version} 不符, "
                              "旧参数不冒充新版")
        else:
            pack["verdict"] = "过"
        self._log("pipeline_params", f"v{pack['version']}",
                  outcome=pack["verdict"])
        return pack

    # ---- 盲测重跑就绪面 ----
    def blind_readiness(self, min_cards=32, now=None):
        cov = self.gov.ops.coverage(now=now)
        calib = self.gov.ops.calibration()
        gates = {
            "cards": {"have": cov["cards"], "need": min_cards,
                      "ok": cov["cards"] >= min_cards},
            "zero_categories": {"have": len(cov["zero_categories"]),
                                "need": 0,
                                "ok": not cov["zero_categories"]},
            "calibration_samples": {
                "have": calib["samples"],
                "need": calib.get("min_samples", 10),
                "ok": calib["verdict"] == "过"}}
        ready = all(g["ok"] for g in gates.values())
        out = {"verdict": "过" if ready else "待补", "gates": gates,
               "old_baseline": dict(OLD_BASELINE),
               "score": None,
               "note": "就绪只出计划; 未同口径重跑前不出新分数"}
        if ready:
            out["plan"] = ["冻结题集与语料快照哈希",
                           "同口径重跑 32 题盲测",
                           "与旧基线 ok15/待补17 对账",
                           "回归闸判定后登记正本"]
        else:
            out["plan"] = ["补真语料至门槛", "补齐零覆盖类目真源",
                           "积累人工校准样本"]
        self._log("blind_readiness", out["verdict"])
        return out

    # ---- 容量预算 / 日报 / 健康 ----
    def capacity(self, daily_ingests=None, daily_answers=None,
                 daily_judgments=0):
        return self.gov.ops.d1_budget(daily_ingests, daily_answers,
                                      daily_judgments)

    def daily_report(self, now=None):
        now = time.time() if now is None else now
        body = {"at": now, "health": self.gov.health(now=now),
                "coverage_plan": self.gov.coverage_plan(now=now),
                "on_duty": self.on_duty(now),
                "deliveries": {
                    s: sum(1 for d in self.deliveries.values()
                           if d["state"] == s)
                    for s in ("pending", "acked", "escalated")},
                "threshold_version": self.gov.threshold_version,
                "blind": self.blind_readiness(now=now)["verdict"]}
        raw = json.dumps(body, ensure_ascii=False, sort_keys=True)
        body["sha256"] = hashlib.sha256(raw.encode()).hexdigest()
        self._log("daily_report", body["sha256"][:12])
        return body

    def health(self, now=None):
        return {"gov": self.gov.health(now=now),
                "on_duty": self.on_duty(now),
                "deliveries": len(self.deliveries),
                "escalated": sum(1 for d in self.deliveries.values()
                                 if d["state"] == "escalated")}

    # ---- 检查点 / 审计排水 ----
    def checkpoint(self):
        snap = {"gov": self.gov.checkpoint(), "shifts": self.shifts,
                "deliveries": self.deliveries, "audit": self.audit}
        body = json.dumps(snap, ensure_ascii=False, sort_keys=True)
        return {"sha256": hashlib.sha256(body.encode()).hexdigest(),
                "body": body}

    @classmethod
    def restore(cls, pack):
        body = pack.get("body", "")
        if hashlib.sha256(body.encode()).hexdigest() != pack.get("sha256"):
            raise Semantic8Error("checkpoint hash mismatch; refuse restore")
        snap = json.loads(body)
        try:
            gov = SemanticGovern.restore(snap["gov"])
        except Semantic7Error as e:
            raise Semantic8Error(str(e)) from e
        close = cls(gov=gov)
        close.shifts, close.deliveries = snap["shifts"], snap["deliveries"]
        close.audit = snap["audit"]
        close._log("restore", f"deliveries={len(close.deliveries)}")
        return close

    def audit_drain(self):
        rows = [{"event_id": f"semantic8:{i}", **a}
                for i, a in enumerate(self.audit[self._drain_cursor:],
                                      start=self._drain_cursor)]
        self._drain_cursor = len(self.audit)
        return rows
