"""生态客服三 · 跨域桥治理收口样机（本地未部署，未接生产总线）。

承 batch48 eco-service2 运营层真器官 import 串联，不重写：
二代管同步扫描账/SLA 看门狗/通知发件箱/分派闸/校准/SLA 双人批
登记；本层补治理收口，逐项对二代待补——
- 值班排班登记面：真人登记入册+班次（重叠拒承 service6），
  覆盖缺口只出计划不自动排班，无人在班诚实待补。
- SLA 批准值落构造接线：二代批准只登记升版不生效；本层真人
  显式 apply（版本对账防旧参数冒充）后 effective_sla 才变，
  watchdog3 按生效值判定，模块级 SLA_SECONDS 永不偷改。
- 质量评审会：校准样本 >=10 才开，两位不同真人决议只存哈希，
  永不自动改阈值/优先级。
- 通知渠道健康：按发件箱 acked/escalated/pending 实账算，
  样本 <5 判待补不给假分，失败率超线只报偏差不自动切换。
- 争议金额定案登记面：团队定案须两位真人+证据哈希登记，
  登记不等于开通——amount 仍 None、不接支付，施工时点保留域。
- 容量预算：假设显式传入才估算（承桥 capacity_budget），
  缺失判待补不编造；对 D1 处置一档读 3.5M/写 70k 判定。
- 治理日报一包哈希封存正文不入包；检查点含二代全状态、
  篡改拒恢复；审计哈希链排水 event_id 确定性、游标幂等。
钱/处罚永不 AI 终裁、正文不入账口径不变。
"""
from __future__ import annotations

import hashlib
import json
import os
import sys
import time

_HERE = os.path.dirname(os.path.abspath(__file__))
for _p in ("../../batch48/eco-service2", "../../batch45/eco-service1"):
    sys.path.insert(0, os.path.normpath(os.path.join(_HERE, _p)))

from eco_service2 import (  # noqa: E402
    EcoServiceOps, SLA_SECONDS, WARN_RATIO,
    MIN_CALIBRATION_SAMPLES)

POLICY_VERSION = "eco-service3-v1"
MIN_CHANNEL_SAMPLES = 5
CHANNEL_FAIL_LINE = 0.5


def _h(obj) -> str:
    return hashlib.sha256(
        json.dumps(obj, sort_keys=True, ensure_ascii=False,
                   default=str).encode("utf-8")).hexdigest()


class EcoServiceGov:
    """桥治理层。生产须换真鉴权（身份来自令牌）、真值班表与
    通知通道、扫描 cron 挂载，并先算 D1 读写预算。"""

    def __init__(self, ops=None, clock=None):
        self.clock = clock or time.time
        self.ops = ops or EcoServiceOps(clock=self.clock)
        self.bridge = self.ops.bridge
        # 生效 SLA 是本层副本；批准登记不自动改，apply 才落
        self.effective_sla = dict(SLA_SECONDS)
        self.applied_sla_version = 1
        self._sla_reported3 = set()
        self.reviews = []
        self.amount_decisions = {}
        self._audit = []
        self._seq = 0

    # ---------- 本层审计 ----------
    def _log(self, action, ref, actor, detail_hash=""):
        self._seq += 1
        prev = self._audit[-1]["hash"] if self._audit else "genesis"
        row = {"seq": self._seq, "ts": int(self.clock()),
               "action": action, "ref": ref, "actor": actor,
               "detail_hash": detail_hash, "prev": prev}
        row["hash"] = _h(row)
        self._audit.append(row)
        return row

    def verify_audit(self) -> bool:
        prev = "genesis"
        for row in self._audit:
            body = {k: row[k] for k in
                    ("seq", "ts", "action", "ref", "actor",
                     "detail_hash", "prev")}
            if row["prev"] != prev or _h(body) != row["hash"]:
                return False
            prev = row["hash"]
        return True

    @staticmethod
    def _require_human(actor, actor_kind):
        if actor_kind != "human" or not actor:
            raise PermissionError("human-only; money/penalty "
                                  "never AI-final")

    # ---------- 值班排班登记面（只真人，缺口只出计划） ----------
    def register_operator(self, operator, *, actor,
                          actor_kind="human", langs=("zh",)):
        self._require_human(actor, actor_kind)
        out = self.bridge.svc.gov.register_operator(
            operator, langs=langs)
        self._log("roster_register", operator, actor)
        return out

    def add_shift(self, operator, start, end, *, actor,
                  actor_kind="human"):
        self._require_human(actor, actor_kind)
        out = self.bridge.svc.add_shift(operator, start, end)
        self._log("shift_add", operator, actor,
                  _h({"start": start, "end": end}))
        return out

    def coverage_plan(self, window_start, window_end):
        plan = self.bridge.svc.coverage_gaps(window_start, window_end)
        plan["on_duty_now"] = self.bridge.svc.on_duty_at(
            self.clock())
        return plan

    # ---------- SLA 批准值落接线（显式 apply，版本对账） ----------
    def apply_approved_sla(self, proposal_id, *, actor,
                           actor_kind="human", expect_version=None):
        self._require_human(actor, actor_kind)
        prop = self.ops.sla_proposals.get(proposal_id)
        if prop is None or prop["status"] != "approved":
            raise ValueError("only approved SLA proposal can apply")
        if expect_version is not None and \
                expect_version != self.ops.sla_version:
            return {"applied": False, "verdict": "待补",
                    "reason": "sla version mismatch, stale params",
                    "registered_version": self.ops.sla_version,
                    "applied_version": self.applied_sla_version}
        self.effective_sla[prop["priority"]] = prop["seconds"]
        self.applied_sla_version = self.ops.sla_version
        self._log("sla_apply", proposal_id, actor)
        return {"applied": True, "priority": prop["priority"],
                "seconds": prop["seconds"],
                "applied_version": self.applied_sla_version,
                "module_default_unchanged":
                    SLA_SECONDS[prop["priority"]]}

    def watchdog3(self, now=None):
        """按生效 SLA 判定；预警/超时各一次，关案不报，
        通知经二代发件箱去重。"""
        now = self.clock() if now is None else now
        warned, breached = [], []
        for link_id, link in sorted(self.bridge.links.items()):
            if link["status"] not in ("open", "claimed"):
                continue
            deadline = self.effective_sla[link["priority"]]
            age = now - link["created_ts"]
            if age >= deadline:
                stage, bucket = "breach", breached
            elif age >= deadline * WARN_RATIO:
                stage, bucket = "warn", warned
            else:
                continue
            if (link_id, stage) in self._sla_reported3:
                continue
            self._sla_reported3.add((link_id, stage))
            bucket.append(link_id)
            self.ops._enqueue(f"sla3-{stage}:{link_id}", link_id,
                              f"sla_{stage}", now)
        if warned or breached:
            self._log("watchdog3", ",".join(warned + breached),
                      "system")
        return {"warned": warned, "breached": breached,
                "applied_sla_version": self.applied_sla_version,
                "effective_sla": dict(self.effective_sla)}

    # ---------- 质量评审会（样本齐才开，决议只存哈希） ----------
    def hold_review(self, *, chair, second, decision_hash,
                    actor_kind="human"):
        self._require_human(chair, actor_kind)
        self._require_human(second, actor_kind)
        if chair == second:
            raise PermissionError("review needs two distinct humans")
        if not decision_hash:
            raise ValueError("decision hash required")
        report = self.ops.calibration_report()
        if report["samples"] < MIN_CALIBRATION_SAMPLES:
            return {"held": False, "verdict": "待补",
                    "samples": report["samples"],
                    "min_samples": MIN_CALIBRATION_SAMPLES,
                    "reason": "calibration samples insufficient"}
        row = {"chair": chair, "second": second,
               "decision_hash": decision_hash,
               "samples": report["samples"],
               "misroute_rate": report["misroute_rate"],
               "ts": int(self.clock()), "auto_adjust": False}
        self.reviews.append(row)
        self._log("quality_review", chair, chair, decision_hash)
        return {"held": True, **row}

    # ---------- 通知渠道健康（实账算，样本不足待补） ----------
    def channel_health(self):
        notices = list(self.ops.notices.values())
        acked = sum(1 for n in notices if n["status"] == "acked")
        escalated = sum(1 for n in notices
                        if n["status"] == "escalated")
        pending = sum(1 for n in notices if n["status"] == "pending")
        settled = acked + escalated
        if settled < MIN_CHANNEL_SAMPLES:
            return {"verdict": "待补", "settled": settled,
                    "min_samples": MIN_CHANNEL_SAMPLES,
                    "acked": acked, "escalated": escalated,
                    "pending": pending, "fail_rate": None,
                    "note": "样本不足不给假分"}
        fail_rate = escalated / settled
        return {"verdict": "不过" if fail_rate > CHANNEL_FAIL_LINE
                else "过",
                "settled": settled, "acked": acked,
                "escalated": escalated, "pending": pending,
                "fail_rate": fail_rate, "auto_switch": False,
                "note": "只报偏差，渠道切换真人裁定"}

    # ---------- 争议金额定案登记面（登记不开通、不接支付） ----------
    def register_amount_decision(self, decision_id, *, proposer,
                                 approver, evidence_hash,
                                 actor_kind="human"):
        self._require_human(proposer, actor_kind)
        self._require_human(approver, actor_kind)
        if proposer == approver:
            raise PermissionError(
                "amount decision needs two distinct humans")
        if not evidence_hash:
            raise ValueError("evidence hash required")
        if decision_id in self.amount_decisions:
            raise ValueError("decision already registered")
        row = {"decision_id": decision_id, "proposer": proposer,
               "approver": approver, "evidence_hash": evidence_hash,
               "amount": None, "applied": False,
               "note": "团队定案登记面；金额开通与支付施工"
                       "属掌舵人保留域，登记不等于开通"}
        self.amount_decisions[decision_id] = row
        self._log("amount_decision", decision_id, proposer,
                  evidence_hash)
        return dict(row)

    # ---------- 容量预算（假设显式，缺失待补） ----------
    def capacity_budget(self, *, tickets_per_day=None,
                        sync_scans_per_day=None,
                        notices_per_day=None):
        if notices_per_day is None:
            return {"verdict": "待补",
                    "reason": "notices_per_day assumption required"}
        base = self.bridge.capacity_budget(
            tickets_per_day=tickets_per_day,
            sync_scans_per_day=sync_scans_per_day)
        if base["verdict"] == "待补":
            return base
        # 样机假设：每通知发件箱+回执写 2 行、读 2 行
        writes = base["writes_per_day"] + notices_per_day * 2
        reads = base["reads_per_day"] + notices_per_day * 2
        verdict = ("过" if writes <= base["write_budget"]
                   and reads <= base["read_budget"] else "不过")
        return {"verdict": verdict, "writes_per_day": writes,
                "reads_per_day": reads,
                "write_budget": base["write_budget"],
                "read_budget": base["read_budget"],
                "assumptions": base["assumptions"]
                + "; notice 2w/2r (样机)"}

    # ---------- 治理日报（正文不入包，金额待定案） ----------
    def gov_report(self, now=None):
        now = self.clock() if now is None else now
        report = {"ts": int(now),
                  "ops": self.ops.ops_report(now),
                  "channel": self.channel_health(),
                  "reviews": len(self.reviews),
                  "amount_decisions": len(self.amount_decisions),
                  "amount": None,
                  "applied_sla_version": self.applied_sla_version,
                  "registered_sla_version": self.ops.sla_version,
                  "ai_final_money": False,
                  "ai_final_penalty": False,
                  "policy_version": POLICY_VERSION}
        report["hash"] = _h({k: report[k] for k in
                             ("ts", "reviews", "amount_decisions",
                              "applied_sla_version")})
        return report

    # ---------- 检查点（含二代全状态）/ 审计排水 ----------
    def checkpoint(self) -> str:
        state = {"ops": self.ops.checkpoint(),
                 "effective_sla": self.effective_sla,
                 "applied_sla_version": self.applied_sla_version,
                 "sla_reported3": sorted(
                     [list(x) for x in self._sla_reported3]),
                 "reviews": self.reviews,
                 "amount_decisions": self.amount_decisions,
                 "audit": self._audit, "seq": self._seq}
        return json.dumps({"state": state, "hash": _h(state)},
                          ensure_ascii=False, sort_keys=True)

    @classmethod
    def restore(cls, blob, *, commons=None, service=None, clock=None):
        snap = json.loads(blob)
        if _h(snap["state"]) != snap["hash"]:
            raise ValueError("checkpoint tampered")
        s = snap["state"]
        ops = EcoServiceOps.restore(
            s["ops"], commons=commons, service=service, clock=clock)
        gov = cls(ops=ops, clock=clock)
        gov.effective_sla = s["effective_sla"]
        gov.applied_sla_version = s["applied_sla_version"]
        gov._sla_reported3 = {tuple(x) for x in s["sla_reported3"]}
        gov.reviews = s["reviews"]
        gov.amount_decisions = s["amount_decisions"]
        gov._audit = s["audit"]
        gov._seq = s["seq"]
        if not gov.verify_audit():
            raise ValueError("audit chain broken after restore")
        return gov

    def drain_audit(self, cursor=0):
        rows = [{"event_id": f"eco-service3:{r['seq']}",
                 "organ": "eco-service3", "action": r["action"],
                 "ref": r["ref"], "actor": r["actor"],
                 "detail_hash": r["detail_hash"], "hash": r["hash"]}
                for r in self._audit if r["seq"] > cursor]
        new_cursor = self._audit[-1]["seq"] if self._audit else cursor
        return rows, new_cursor
