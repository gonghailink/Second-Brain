"""生态客服一 · 跨域桥样机（本地未部署，未接生产总线）。

承 batch42 ecosystem6（EcosystemCommons：公开目录/影子/政策/透明报告，
内含 ecosystem5 双审入驻与告警、ecosystem4 处置/申诉/对账争议）
与 batch42 service6（ServiceOps6：排班/模板/渠道/评审，内含
service1 风控闸、service2 处置队列、service3 运营、service4 用户面、
service5 治理），本件只做两域之间的桥，不重写任一器官：

- 生态工单入口：厂商/用户就节点故障、入驻、对账争议、处置申诉、
  配额、退役提单，先过客服风控闸与用户面回执，再落跨域链接账；
  节点归属核对（非主人与不存在同答 not_found 防枚举），正文只存
  summary_hash，公开回执不露分数/信号/endpoint/钥匙指纹。
- 对账争议与处置申诉开单：直接调用生态器官的 dispute/appeal
  落账（争议只登记不改原账、金额 amount=None 待团队定案；申诉
  须新证据、处置档不因开单改变），客服侧只跟踪沟通工单，
  钱/处罚终裁永不 AI、永不由桥代裁。
- 生态事件同步：未结争议/待裁申诉/入驻 SLA 超时/未消告警
  自动生成客服跟踪工单，sync_key 确定性幂等，重跑不重复开单。
- 分派建议：按 service6 排班时刻在班名单 + 桥内未结负载建议
  最轻者，只建议不自动认领；无人在班诚实回待补。
- 关闭闸：真人 + 证据哈希才可关跟踪工单；申诉类须生态侧已由
  真人裁定、入驻类须已终局、争议类关闭即由真人登记裁定结果
  （原账 units 不变、金额仍待定案）；AI 关闭一律拒绝。
- 跨域日报 / 容量预算 / 检查点 / 审计排水：日报一包出齐两域
  计数且正文不入包；预算假设缺失判待补不编造；检查点只包桥
  状态（两域器官各自检查点），篡改拒恢复；审计哈希链排水
  event_id 确定性、游标幂等。
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import sys
import time

_HERE = os.path.dirname(os.path.abspath(__file__))
for _p in ("../../batch42/ecosystem6", "../../batch42/service6",
           "../../batch32/service1"):
    sys.path.insert(0, os.path.normpath(os.path.join(_HERE, _p)))

from ecosystem6 import EcosystemCommons  # noqa: E402
from service_ops6 import ServiceOps6  # noqa: E402
from service_risk import TicketEvent, summary_hash  # noqa: E402

POLICY_VERSION = "eco-service1-v1"
ECO_KINDS = ("onboarding", "node_fault", "statement_dispute",
             "discipline_appeal", "quota", "retirement", "general")
# 桥内跟踪优先级（样机参数）：钱/处罚相关恒 high，永不自动结
PRIORITY = {"statement_dispute": "high", "discipline_appeal": "high",
            "node_fault": "medium", "onboarding": "medium",
            "quota": "medium", "retirement": "medium",
            "general": "low"}
MONEY_OR_PENALTY_KINDS = ("statement_dispute", "discipline_appeal")
READ_BUDGET = 3_500_000    # D1 处置一档（batch27 口径）
WRITE_BUDGET = 70_000
_SECRET_RE = re.compile(
    r"(sk-[A-Za-z0-9]{8,}|api[_-]?key\s*[:=]|password\s*[:=]|"
    r"token\s*[:=]\s*\S{8,}|-----BEGIN)", re.I)
_BUS_MARKERS = ("gw.333200", "octafuse", "internal://")


def _h(obj) -> str:
    return hashlib.sha256(
        json.dumps(obj, sort_keys=True, ensure_ascii=False,
                   default=str).encode("utf-8")).hexdigest()


class EcoServiceBridge:
    """生态 ↔ 客服跨域桥。生产须换真鉴权（owner 来自令牌）、
    共享存储、真通知通道，并先算 D1 读写预算。"""

    def __init__(self, commons=None, service=None, clock=None):
        self.clock = clock or time.time
        self.eco = commons or EcosystemCommons(clock=self.clock)
        self.svc = service or ServiceOps6()
        self.links = {}        # link_id -> {...}（无正文、无邮箱原文）
        self._sync_keys = set()
        self._audit = []
        self._seq = 0
        self._link_seq = 0

    # ---------- 本层审计 ----------
    def _log(self, action, link_id, actor, detail_hash=""):
        self._seq += 1
        prev = self._audit[-1]["hash"] if self._audit else "genesis"
        row = {"seq": self._seq, "ts": int(self.clock()),
               "action": action, "link_id": link_id, "actor": actor,
               "detail_hash": detail_hash, "prev": prev}
        row["hash"] = _h(row)
        self._audit.append(row)
        return row

    def verify_audit(self) -> bool:
        prev = "genesis"
        for row in self._audit:
            body = {k: row[k] for k in
                    ("seq", "ts", "action", "link_id", "actor",
                     "detail_hash", "prev")}
            if row["prev"] != prev or _h(body) != row["hash"]:
                return False
            prev = row["hash"]
        return True

    # ---------- 归属核对（防枚举：非主人与不存在同答） ----------
    def _node_owner(self, node_id):
        node = self.eco.ops.fed.sock.nodes.get(node_id)
        return node["owner"] if node else None

    def _check_text(self, text):
        if not (text or "").strip():
            raise ValueError("ticket text required")
        if _SECRET_RE.search(text):
            raise ValueError("secret value rejected, fingerprint only")
        low = text.lower()
        if any(m in low for m in _BUS_MARKERS):
            raise ValueError("bus marker must never enter ticket")

    # ---------- 生态工单入口 ----------
    def submit_ticket(self, *, event_id, owner, email, eco_kind, text,
                      node_id=None, app_id=None, lang="zh", ts=None,
                      ref_id=None, sync_key=None):
        if eco_kind not in ECO_KINDS:
            raise ValueError(f"unknown eco_kind: {eco_kind}")
        self._check_text(text)
        if node_id is not None and self._node_owner(node_id) != owner:
            return {"found": False, "reason": "not_found"}
        if app_id is not None:
            app = self.eco.gate.applications.get(app_id)
            if app is None or app["owner"] != owner:
                return {"found": False, "reason": "not_found"}
            node_id = node_id or app["node_id"]
        ts = self.clock() if ts is None else ts
        receipt = self.svc.gov.face.submit(
            TicketEvent(event_id=event_id, user_id=owner, email=email,
                        text=text, ts=ts, kind="eco:" + eco_kind),
            lang=lang)
        self._link_seq += 1
        link_id = f"ES1-{self._link_seq:04d}"
        priority = PRIORITY[eco_kind]
        auto_closed = bool(priority == "low"
                           and receipt["auto_reply_allowed"])
        link = {"link_id": link_id, "event_id": event_id,
                "owner": owner, "eco_kind": eco_kind,
                "node_id": node_id, "app_id": app_id, "ref_id": ref_id,
                "case_id": receipt["case_id"] or "",
                "band": receipt["band"], "priority": priority,
                "status": "closed_auto" if auto_closed else "open",
                "assignee": "", "summary_hash": summary_hash(text),
                "sync_key": sync_key, "created_ts": ts,
                "closed_by": "", "resolution": ""}
        self.links[link_id] = link
        if sync_key:
            self._sync_keys.add(sync_key)
        self._log("ticket_open", link_id, owner, link["summary_hash"])
        return {"found": True, "link_id": link_id,
                "case_id": link["case_id"], "band": receipt["band"],
                "next_step": receipt["next_step"],
                "auto_reply_allowed": receipt["auto_reply_allowed"],
                "priority": priority, "status": link["status"],
                "ai_final_money": False, "ai_final_penalty": False,
                "policy_version": POLICY_VERSION}

    # ---------- 对账争议开单（生态落账 + 客服跟踪） ----------
    def open_statement_dispute(self, *, dispute_id, owner, email,
                               node_id, reason_text, ts=None):
        if self._node_owner(node_id) != owner:
            return {"found": False, "reason": "not_found"}
        self._check_text(reason_text)
        stmt = self.eco.ops.statement(node_id)
        self.eco.ops.dispute(dispute_id, stmt["statement_id"], owner,
                             summary_hash(reason_text))
        out = self.submit_ticket(
            event_id=f"eco-dispute:{dispute_id}", owner=owner,
            email=email, eco_kind="statement_dispute",
            text="生态对账争议跟踪 " + reason_text, node_id=node_id,
            ts=ts, ref_id=dispute_id,
            sync_key=f"dispute:{dispute_id}")
        out.update({"statement_id": stmt["statement_id"],
                    "units": stmt["units"], "amount": None,
                    "amount_note": "待团队定案，禁止先卖后算"})
        return out

    # ---------- 处置申诉开单（生态落账 + 客服跟踪） ----------
    def open_discipline_appeal(self, *, appeal_id, owner, email,
                               node_id, evidence_text, ts=None):
        if self._node_owner(node_id) != owner:
            return {"found": False, "reason": "not_found"}
        self._check_text(evidence_text)
        level_before = self.eco.ops._level(node_id)
        self.eco.ops.appeal(appeal_id, node_id, owner,
                            summary_hash(evidence_text))
        out = self.submit_ticket(
            event_id=f"eco-appeal:{appeal_id}", owner=owner,
            email=email, eco_kind="discipline_appeal",
            text="生态处置申诉跟踪 " + evidence_text, node_id=node_id,
            ts=ts, ref_id=appeal_id, sync_key=f"appeal:{appeal_id}")
        out.update({"level": level_before,
                    "note": "开单不改处置档，终裁归真人"})
        return out

    # ---------- 生态事件同步（幂等） ----------
    def sync_eco_events(self, *, email_by_owner=None, ts=None):
        """未结争议/待裁申诉/入驻超时/未消告警 -> 跟踪工单。

        email_by_owner 缺省用占位域（生产须由账号面提供真邮箱，
        桥内不存邮箱原文）；同一 sync_key 只开一次。
        """
        email_by_owner = email_by_owner or {}
        ts = self.clock() if ts is None else ts
        created = []

        def _open(sync_key, owner, kind, node_id, ref_id, app_id=None):
            if sync_key in self._sync_keys or not owner:
                return
            out = self.submit_ticket(
                event_id="eco-sync:" + sync_key, owner=owner,
                email=email_by_owner.get(owner, f"{owner}@example.invalid"),
                eco_kind=kind, text=f"生态事件同步 {kind} {ref_id}",
                node_id=node_id, app_id=app_id, ts=ts,
                ref_id=ref_id, sync_key=sync_key)
            if out.get("found"):
                created.append(out["link_id"])

        for did, d in sorted(self.eco.ops.disputes.items()):
            if d["status"] == "open":
                stmt = self.eco.ops.statements[d["statement"]]
                _open(f"dispute:{did}", d["owner"],
                      "statement_dispute", stmt["node"], did)
        for aid, a in sorted(self.eco.ops.appeals.items()):
            if a["status"] == "pending":
                _open(f"appeal:{aid}", a["owner"],
                      "discipline_appeal", a["node"], aid)
        for row in self.eco.gate.pending_applications():
            if row["sla_breached"]:
                app = self.eco.gate.applications[row["app"]]
                _open(f"onboarding-sla:{row['app']}", app["owner"],
                      "onboarding", None, row["app"],
                      app_id=row["app"])
        for alert in self.eco.gate.evaluate_alerts():
            if alert["node"]:
                _open(f"alert:{alert['key']}",
                      self._node_owner(alert["node"]), "node_fault",
                      alert["node"], alert["key"])
        return {"created": created, "created_count": len(created),
                "links_total": len(self.links)}

    # ---------- 分派建议（排班时刻 + 桥内负载，只建议） ----------
    def suggest_assignee(self, link_id, now):
        link = self.links.get(link_id)
        if link is None:
            return {"found": False, "reason": "not_found"}
        if link["status"] not in ("open", "claimed"):
            return {"found": True, "link_id": link_id,
                    "suggested": None, "reason": link["status"]}
        on_duty = self.svc.on_duty_at(now)
        if not on_duty:
            return {"found": True, "link_id": link_id, "verdict": "待补",
                    "suggested": None, "reason": "no operator on duty",
                    "auto_claim": False}
        load = {op: 0 for op in on_duty}
        for other in self.links.values():
            if (other["status"] == "claimed"
                    and other["assignee"] in load):
                load[other["assignee"]] += 1
        best = min(on_duty, key=lambda op: (load[op], op))
        return {"found": True, "link_id": link_id, "suggested": best,
                "load": load[best], "auto_claim": False,
                "ai_final_money": False, "ai_final_penalty": False}

    def claim(self, link_id, actor, *, actor_kind="human"):
        if actor_kind != "human" or not actor:
            raise PermissionError("claim is human-only")
        link = self.links[link_id]
        if link["status"] == "claimed" and link["assignee"] != actor:
            raise PermissionError("already claimed by another operator")
        if link["status"] not in ("open", "claimed"):
            raise ValueError(f"cannot claim status={link['status']}")
        link["status"], link["assignee"] = "claimed", actor
        self._log("claim", link_id, actor)
        return {"link_id": link_id, "assignee": actor,
                "status": "claimed"}

    # ---------- 关闭闸（真人 + 证据；钱/处罚不代裁） ----------
    def close_ticket(self, link_id, actor, *, actor_kind="human",
                     evidence_hash="", resolution=""):
        if actor_kind != "human" or not actor:
            raise PermissionError("close is human-only; "
                                  "money/penalty never AI-final")
        link = self.links[link_id]
        if link["status"] not in ("open", "claimed"):
            raise ValueError(f"cannot close status={link['status']}")
        if link["assignee"] and link["assignee"] != actor:
            raise PermissionError("only assignee may close")
        kind, ref = link["eco_kind"], link["ref_id"]
        if kind in MONEY_OR_PENALTY_KINDS and not evidence_hash:
            raise ValueError("money/penalty close needs evidence hash")
        if kind == "discipline_appeal" and ref:
            appeal = self.eco.ops.appeals.get(ref)
            if appeal and appeal["status"] == "pending":
                raise ValueError("eco appeal still pending human "
                                 "decision; bridge cannot pre-close")
        if kind == "onboarding" and link["app_id"]:
            app = self.eco.gate.applications.get(link["app_id"])
            if app and app["status"] == "pending":
                raise ValueError("application still pending; "
                                 "bridge cannot pre-close")
        if kind == "statement_dispute" and ref:
            dispute = self.eco.ops.disputes.get(ref)
            if dispute and dispute["status"] == "open":
                if resolution not in ("upheld", "rejected"):
                    raise ValueError("dispute close needs human "
                                     "resolution upheld/rejected")
                stmt = self.eco.ops.statements[dispute["statement"]]
                dispute.update({"status": "resolved",
                                "resolution": resolution,
                                "resolved_by": actor,
                                "evidence": evidence_hash})
                # 原账不动：units 与 amount 口径关闭前后一致
                assert stmt["units"] == dispute["units_unchanged"]
                assert stmt["amount"] is None
        link.update({"status": "closed", "closed_by": actor,
                     "resolution": resolution})
        self._log("close:" + (resolution or kind), link_id, actor,
                  evidence_hash)
        return {"link_id": link_id, "status": "closed",
                "closed_by": actor, "resolution": resolution,
                "ai_final_money": False, "ai_final_penalty": False}

    # ---------- 主人状态面（防枚举、不露内部面） ----------
    def status_for_owner(self, owner, link_id):
        link = self.links.get(link_id)
        if link is None or link["owner"] != owner:
            return {"found": False, "reason": "not_found"}
        return {"found": True, "link_id": link_id,
                "eco_kind": link["eco_kind"], "node_id": link["node_id"],
                "status": link["status"], "band": link["band"],
                "priority": link["priority"],
                "resolution": link["resolution"]}

    # ---------- 跨域日报 / 容量预算 ----------
    def daily_report(self, now=None):
        now = self.clock() if now is None else now
        by_kind, by_status = {}, {}
        for link in self.links.values():
            by_kind[link["eco_kind"]] = by_kind.get(link["eco_kind"], 0) + 1
            by_status[link["status"]] = by_status.get(link["status"], 0) + 1
        health = self.eco.ops.health()
        report = {"ts": int(now), "links": len(self.links),
                  "by_kind": by_kind, "by_status": by_status,
                  "eco_nodes": health["nodes"],
                  "eco_open_disputes": health["open_disputes"],
                  "eco_pending_appeals": health["pending_appeals"],
                  "service": self.svc.metrics(now),
                  "amount": None,
                  "amount_note": "待团队定案，禁止先卖后算",
                  "policy_version": POLICY_VERSION}
        report["hash"] = _h({k: report[k] for k in
                             ("ts", "links", "by_kind", "by_status")})
        return report

    def capacity_budget(self, *, tickets_per_day=None,
                        sync_scans_per_day=None):
        if tickets_per_day is None or sync_scans_per_day is None:
            return {"verdict": "待补",
                    "reason": "assumptions required, no fabrication"}
        # 假设（样机）：每工单桥+客服审计写 6 行、读 12 行；
        # 每轮同步扫描读生态账 200 行、写 0（幂等命中不写）
        writes = tickets_per_day * 6
        reads = tickets_per_day * 12 + sync_scans_per_day * 200
        verdict = ("过" if writes <= WRITE_BUDGET
                   and reads <= READ_BUDGET else "不过")
        return {"verdict": verdict, "writes_per_day": writes,
                "reads_per_day": reads,
                "write_budget": WRITE_BUDGET, "read_budget": READ_BUDGET,
                "assumptions": "ticket 6w/12r, sync scan 200r (样机)"}

    # ---------- 检查点 / 审计排水（只包桥状态） ----------
    def checkpoint(self) -> str:
        state = {"links": self.links,
                 "sync_keys": sorted(self._sync_keys),
                 "audit": self._audit, "seq": self._seq,
                 "link_seq": self._link_seq}
        return json.dumps({"state": state, "hash": _h(state)},
                          ensure_ascii=False, sort_keys=True)

    @classmethod
    def restore(cls, blob, *, commons=None, service=None, clock=None):
        snap = json.loads(blob)
        if _h(snap["state"]) != snap["hash"]:
            raise ValueError("checkpoint tampered")
        bridge = cls(commons=commons, service=service, clock=clock)
        s = snap["state"]
        bridge.links = s["links"]
        bridge._sync_keys = set(s["sync_keys"])
        bridge._audit = s["audit"]
        bridge._seq = s["seq"]
        bridge._link_seq = s["link_seq"]
        if not bridge.verify_audit():
            raise ValueError("audit chain broken after restore")
        return bridge

    def drain_audit(self, cursor=0):
        rows = [{"event_id": f"eco-service1:{r['seq']}",
                 "organ": "eco-service1", "action": r["action"],
                 "link_id": r["link_id"], "actor": r["actor"],
                 "detail_hash": r["detail_hash"], "hash": r["hash"]}
                for r in self._audit if r["seq"] > cursor]
        new_cursor = self._audit[-1]["seq"] if self._audit else cursor
        return rows, new_cursor
