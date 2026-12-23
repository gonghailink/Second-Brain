"""生态客服二 · 跨域桥运营收口样机（本地未部署，未接生产总线）。

承 batch45 eco-service1 跨域桥真器官 import 串联，不重写：
桥管工单入口/争议申诉开单/事件同步/分派建议/关闭闸；本层补
运营收口——同步扫描账（scan_id 幂等，cron 未挂只出节律计划）、
SLA 看门狗（预警/超时各报一次、关案不报）、通知发件箱
（去重、真人回执、重试封顶升级、正文不入箱）、班次交接包、
人工校准回路（样本不足待补、只建议不自动改阈值）、SLA 阈值
提案双人批治理、运营日报、检查点（含桥状态）与审计排水。
钱/处罚永不 AI 终裁口径不变；争议金额 amount=None 待团队定案。
"""
from __future__ import annotations

import hashlib
import json
import os
import sys
import time

_HERE = os.path.dirname(os.path.abspath(__file__))
for _p in ("../../batch45/eco-service1",):
    sys.path.insert(0, os.path.normpath(os.path.join(_HERE, _p)))

from eco_service1 import EcoServiceBridge  # noqa: E402

POLICY_VERSION = "eco-service2-v1"
# 样机 SLA（秒）：钱/处罚 high 4h，其余 medium 24h，low 72h
SLA_SECONDS = {"high": 4 * 3600, "medium": 24 * 3600, "low": 72 * 3600}
WARN_RATIO = 0.75
MAX_RETRIES = 3
MIN_CALIBRATION_SAMPLES = 10


def _h(obj) -> str:
    return hashlib.sha256(
        json.dumps(obj, sort_keys=True, ensure_ascii=False,
                   default=str).encode("utf-8")).hexdigest()


class EcoServiceOps:
    """桥运营层。生产须换真鉴权（身份来自令牌）、真通知通道、
    同步扫描 cron 挂载，并先算 D1 读写预算。"""

    def __init__(self, bridge=None, clock=None):
        self.clock = clock or time.time
        self.bridge = bridge or EcoServiceBridge(clock=self.clock)
        self.scans = {}          # scan_id -> 记录
        self.notices = {}        # notice_id -> {...}（无正文）
        self._notice_keys = set()
        self._sla_reported = set()   # (link_id, stage)
        self.calibration = []    # 人工裁定回填（只存哈希与结论）
        self.sla_proposals = {}
        self.sla_version = 1
        self._audit = []
        self._seq = 0
        self._notice_seq = 0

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

    # ---------- 同步扫描账（幂等；节律只出计划不挂 cron） ----------
    def run_sync(self, scan_id, *, actor, actor_kind="human",
                 email_by_owner=None, ts=None):
        self._require_human(actor, actor_kind)
        if scan_id in self.scans:
            cached = dict(self.scans[scan_id])
            cached["replayed"] = True
            return cached
        ts = self.clock() if ts is None else ts
        out = self.bridge.sync_eco_events(
            email_by_owner=email_by_owner, ts=ts)
        record = {"scan_id": scan_id, "ts": int(ts), "actor": actor,
                  "created": out["created"],
                  "created_count": out["created_count"],
                  "links_total": out["links_total"], "replayed": False}
        self.scans[scan_id] = record
        for link_id in out["created"]:
            self._enqueue(f"sync-open:{link_id}", link_id,
                          "ticket_opened", ts)
        self._log("sync_scan", scan_id, actor,
                  _h(out["created"]))
        return dict(record)

    def sync_schedule_plan(self, *, scans_per_day=None):
        if scans_per_day is None:
            return {"verdict": "待补",
                    "reason": "scans_per_day assumption required"}
        return {"verdict": "过", "scans_per_day": scans_per_day,
                "interval_seconds": 86400 // scans_per_day,
                "mounted": False,
                "note": "只出计划，cron 挂载另行施工验收"}

    # ---------- 通知发件箱（去重/回执/重试封顶，正文不入） ----------
    def _enqueue(self, key, link_id, kind, ts):
        if key in self._notice_keys:
            return None
        self._notice_keys.add(key)
        self._notice_seq += 1
        notice_id = f"ESN-{self._notice_seq:04d}"
        link = self.bridge.links.get(link_id, {})
        self.notices[notice_id] = {
            "notice_id": notice_id, "key": key, "link_id": link_id,
            "kind": kind, "eco_kind": link.get("eco_kind", ""),
            "priority": link.get("priority", ""),
            "status": "pending", "retries": 0, "acked_by": "",
            "created_ts": int(ts)}
        return notice_id

    def ack_notice(self, notice_id, actor, *, actor_kind="human"):
        self._require_human(actor, actor_kind)
        notice = self.notices[notice_id]
        if notice["status"] == "acked":
            return dict(notice)
        notice.update({"status": "acked", "acked_by": actor})
        self._log("notice_ack", notice_id, actor)
        return dict(notice)

    def fail_notice(self, notice_id, actor, *, actor_kind="human"):
        """投递失败登记；封顶后升级人工，不无限重试。"""
        self._require_human(actor, actor_kind)
        notice = self.notices[notice_id]
        if notice["status"] == "acked":
            raise ValueError("acked notice cannot fail")
        notice["retries"] += 1
        if notice["retries"] >= MAX_RETRIES:
            notice["status"] = "escalated"
        self._log("notice_fail", notice_id, actor)
        return dict(notice)

    # ---------- SLA 看门狗（预警/超时各一次，关案不报） ----------
    def watchdog(self, now=None):
        now = self.clock() if now is None else now
        warned, breached = [], []
        for link_id, link in sorted(self.bridge.links.items()):
            if link["status"] not in ("open", "claimed"):
                continue
            deadline = SLA_SECONDS[link["priority"]]
            age = now - link["created_ts"]
            if age >= deadline:
                stage, bucket = "breach", breached
            elif age >= deadline * WARN_RATIO:
                stage, bucket = "warn", warned
            else:
                continue
            if (link_id, stage) in self._sla_reported:
                continue
            self._sla_reported.add((link_id, stage))
            bucket.append(link_id)
            self._enqueue(f"sla-{stage}:{link_id}", link_id,
                          f"sla_{stage}", now)
        if warned or breached:
            self._log("watchdog", ",".join(warned + breached),
                      "system")
        return {"warned": warned, "breached": breached,
                "sla_version": self.sla_version}

    # ---------- 分派执行闸（建议归桥，认领须真人且在班核对） ----------
    def assign(self, link_id, assignee, now, *,
               actor, actor_kind="human"):
        self._require_human(actor, actor_kind)
        on_duty = self.bridge.svc.on_duty_at(now)
        if on_duty and assignee not in on_duty:
            raise PermissionError("assignee not on duty at now")
        if not on_duty:
            return {"found": True, "link_id": link_id,
                    "verdict": "待补", "assigned": None,
                    "reason": "no operator on duty"}
        out = self.bridge.claim(link_id, assignee)
        self._enqueue(f"assigned:{link_id}:{assignee}", link_id,
                      "ticket_assigned", now)
        self._log("assign", link_id, actor)
        return {"found": True, "assigned": assignee,
                "status": out["status"], "auto_claim": False}

    # ---------- 人工校准回路（只建议，永不自动改阈值） ----------
    def record_calibration(self, link_id, *, verdict, actor,
                           actor_kind="human", evidence_hash=""):
        self._require_human(actor, actor_kind)
        if verdict not in ("correct", "misrouted"):
            raise ValueError("verdict must be correct/misrouted")
        link = self.bridge.links[link_id]
        if link["status"] not in ("closed", "closed_auto"):
            raise ValueError("calibration needs a closed ticket")
        if any(c["link_id"] == link_id for c in self.calibration):
            raise ValueError("already calibrated")
        row = {"link_id": link_id, "eco_kind": link["eco_kind"],
               "verdict": verdict, "actor": actor,
               "evidence_hash": evidence_hash}
        self.calibration.append(row)
        self._log("calibration", link_id, actor, evidence_hash)
        return dict(row)

    def calibration_report(self):
        total = len(self.calibration)
        if total < MIN_CALIBRATION_SAMPLES:
            return {"verdict": "待补", "samples": total,
                    "min_samples": MIN_CALIBRATION_SAMPLES,
                    "misroute_rate": None,
                    "note": "样本不足不给假精度"}
        mis = sum(1 for c in self.calibration
                  if c["verdict"] == "misrouted")
        return {"verdict": "过", "samples": total,
                "misrouted": mis, "misroute_rate": mis / total,
                "auto_adjust": False,
                "note": "只建议，阈值变更走双人批提案"}

    # ---------- SLA 阈值提案治理（双人批，登记不偷改在跑值） ----------
    def propose_sla(self, proposal_id, priority, seconds, *,
                    proposer, actor_kind="human", reason_hash=""):
        self._require_human(proposer, actor_kind)
        if priority not in SLA_SECONDS or seconds <= 0:
            raise ValueError("bad priority/seconds")
        if not reason_hash:
            raise ValueError("reason hash required")
        self.sla_proposals[proposal_id] = {
            "proposal_id": proposal_id, "priority": priority,
            "seconds": seconds, "proposer": proposer,
            "reason_hash": reason_hash, "status": "pending",
            "approver": ""}
        self._log("sla_propose", proposal_id, proposer, reason_hash)
        return dict(self.sla_proposals[proposal_id])

    def approve_sla(self, proposal_id, approver, *,
                    actor_kind="human"):
        self._require_human(approver, actor_kind)
        prop = self.sla_proposals[proposal_id]
        if prop["status"] != "pending":
            raise ValueError("proposal not pending")
        if approver == prop["proposer"]:
            raise PermissionError("self-approval rejected")
        prop.update({"status": "approved", "approver": approver})
        self.sla_version += 1
        self._log("sla_approve", proposal_id, approver)
        return {"proposal_id": proposal_id, "status": "approved",
                "sla_version": self.sla_version,
                "applied": False,
                "note": "登记升版，在跑 SLA 构造接线另行施工"}

    # ---------- 交接包 / 运营日报（正文不入包） ----------
    def handover_pack(self, now=None):
        now = self.clock() if now is None else now
        open_links = [l for l in self.bridge.links.values()
                      if l["status"] in ("open", "claimed")]
        pack = {"ts": int(now),
                "open_links": len(open_links),
                "unclaimed": sum(1 for l in open_links
                                 if l["status"] == "open"),
                "high_open": sum(1 for l in open_links
                                 if l["priority"] == "high"),
                "pending_notices": sum(
                    1 for n in self.notices.values()
                    if n["status"] == "pending"),
                "escalated_notices": sum(
                    1 for n in self.notices.values()
                    if n["status"] == "escalated"),
                "scans": len(self.scans),
                "calibration": self.calibration_report(),
                "amount": None,
                "amount_note": "待团队定案，禁止先卖后算",
                "policy_version": POLICY_VERSION}
        pack["hash"] = _h({k: pack[k] for k in
                           ("ts", "open_links", "unclaimed",
                            "pending_notices", "scans")})
        return pack

    def ops_report(self, now=None):
        now = self.clock() if now is None else now
        report = {"bridge": self.bridge.daily_report(now),
                  "handover": self.handover_pack(now),
                  "sla_version": self.sla_version,
                  "pending_sla_proposals": sum(
                      1 for p in self.sla_proposals.values()
                      if p["status"] == "pending"),
                  "ai_final_money": False,
                  "ai_final_penalty": False}
        report["hash"] = _h(report["handover"]["hash"])
        return report

    # ---------- 检查点（含桥状态）/ 审计排水 ----------
    def checkpoint(self) -> str:
        state = {"bridge": self.bridge.checkpoint(),
                 "scans": self.scans, "notices": self.notices,
                 "notice_keys": sorted(self._notice_keys),
                 "sla_reported": sorted(
                     [list(x) for x in self._sla_reported]),
                 "calibration": self.calibration,
                 "sla_proposals": self.sla_proposals,
                 "sla_version": self.sla_version,
                 "audit": self._audit, "seq": self._seq,
                 "notice_seq": self._notice_seq}
        return json.dumps({"state": state, "hash": _h(state)},
                          ensure_ascii=False, sort_keys=True)

    @classmethod
    def restore(cls, blob, *, commons=None, service=None, clock=None):
        snap = json.loads(blob)
        if _h(snap["state"]) != snap["hash"]:
            raise ValueError("checkpoint tampered")
        s = snap["state"]
        bridge = EcoServiceBridge.restore(
            s["bridge"], commons=commons, service=service, clock=clock)
        ops = cls(bridge=bridge, clock=clock)
        ops.scans = s["scans"]
        ops.notices = s["notices"]
        ops._notice_keys = set(s["notice_keys"])
        ops._sla_reported = {tuple(x) for x in s["sla_reported"]}
        ops.calibration = s["calibration"]
        ops.sla_proposals = s["sla_proposals"]
        ops.sla_version = s["sla_version"]
        ops._audit = s["audit"]
        ops._seq = s["seq"]
        ops._notice_seq = s["notice_seq"]
        if not ops.verify_audit():
            raise ValueError("audit chain broken after restore")
        return ops

    def drain_audit(self, cursor=0):
        rows = [{"event_id": f"eco-service2:{r['seq']}",
                 "organ": "eco-service2", "action": r["action"],
                 "ref": r["ref"], "actor": r["actor"],
                 "detail_hash": r["detail_hash"], "hash": r["hash"]}
                for r in self._audit if r["seq"] > cursor]
        new_cursor = self._audit[-1]["seq"] if self._audit else cursor
        return rows, new_cursor
