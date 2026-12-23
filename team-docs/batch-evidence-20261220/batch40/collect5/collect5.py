"""采集引擎五 · 运营面样机（五线四十批第4线，2026-12-20）

承 collect1 登记/档键/写闸 + collect2 质检/隔离/修订 + collect3 调度/健康/目录卡
+ collect4 对账/适配/修值/自点火/检查点，import Collect4 真器官串联不重写，
补运营层：
- SLO 看板：逐源新鲜度/健康/逾期倍数/隔离积压，汇总判定过/不过/待补
  （stale=不过、never 未首跑=待补不冒充故障、样本不足健康=待补）
- 事件队列：stale/never 逾期、隔离积压、健康不过自动开案，同源同类未结案去重；
  认领锁、人工终裁（AI 拒绝）、结案须证据哈希、SLA 超时看门狗只报一次
- 跑批记账：run_adapted 结果落运行账（只记状态/计数/哈希，不记值），
  失败源自动开案；本层审计哈希链篡改可检出
- 覆盖盘点：按合法门/启停/目录卡计数；十七类 category 空位计数判待补不编类名
- 恢复计划：到期源排序 + 逐源补采计划，总量上限防补采风暴，只出计划不真跑
- 预算守卫：按源 D1 估算 + 当日已写 + 写闸状态合并判定，假设带标签
- 检查点：包 Collect4 全状态检查点 + 本层事件/运行账，包哈希篡改拒恢复
- 审计排水：本层 + 核心层确定性 event_id，游标增量幂等

不接真源、不写 D1、不挂 cron、不部署。十七类真名未编，category 只留位。
"""
from __future__ import annotations

import hashlib
import json
import sys
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from pathlib import Path

CST = timezone(timedelta(hours=8))
_HERE = Path(__file__).resolve()
for _p in (_HERE.parents[2] / "batch38" / "collect4",):
    if str(_p) not in sys.path:
        sys.path.insert(0, str(_p))

from collect4 import Collect4  # noqa: E402  路径注入使 collect1-3 可达
from collect1 import Source, SECRET_LIKE  # noqa: E402,F401

QUARANTINE_BACKLOG = 3       # 未复核隔离达此数开案（样机值待真数据校准）
SLA_HOURS = {"critical": 4, "high": 12, "medium": 24}
MAX_RECOVERY_SLOTS = 14      # 恢复计划总补采档上限，防风暴


def _hash(obj) -> str:
    return hashlib.sha256(json.dumps(obj, sort_keys=True,
                                     ensure_ascii=False).encode()).hexdigest()


@dataclass
class Collect5:
    core: Collect4 = field(default_factory=Collect4)
    incidents: list = field(default_factory=list)   # 事件案
    runs: list = field(default_factory=list)        # 运行账（无值）
    audit: list = field(default_factory=list)       # 本层哈希链

    # --- 登记透传 ---
    def register(self, src: Source) -> Source:
        return self.core.register(src)

    def _audit(self, ev: str, **kw) -> None:
        prev = self.audit[-1]["hash"] if self.audit else "0" * 64
        row = {"ev": ev, **kw, "prev": prev}
        row["hash"] = _hash(row)
        self.audit.append(row)

    def verify_audit(self) -> bool:
        prev = "0" * 64
        for row in self.audit:
            body = {k: v for k, v in row.items() if k != "hash"}
            if row["prev"] != prev or _hash(body) != row["hash"]:
                return False
            prev = row["hash"]
        return True

    # --- SLO 看板 ---
    def slo_board(self, now: datetime) -> dict:
        eng = self.core.core.engine
        fresh = eng.freshness(now)
        quar: dict = {}
        for item in self.core.core.lake2.quarantine:
            if not item.get("reviewed"):
                quar[item["point"]["source"]] = quar.get(item["point"]["source"], 0) + 1
        rows, counts = [], {"fresh": 0, "stale": 0, "never": 0, "disabled": 0}
        for name, src in sorted(eng.sources.items()):
            if not src.enabled:
                counts["disabled"] += 1
                rows.append({"source": name, "state": "disabled",
                             "verdict": "待补", "reason": "disabled"})
                continue
            state = fresh[name]
            counts[state] += 1
            last = eng.last_success.get(name)
            ratio = None if last is None else round(
                (now - last).total_seconds() / 3600 / src.cadence_hours, 4)
            health = self.core.core.health(name) if name in self.core.core.stats \
                else {"verdict": "待补", "score": None}
            if state == "stale" or health["verdict"] == "不过":
                verdict = "不过"
            elif state == "never" or health["verdict"] == "待补":
                verdict = "待补"
            else:
                verdict = "过"
            rows.append({"source": name, "state": state, "overdue_ratio": ratio,
                         "health_verdict": health["verdict"],
                         "health_score": health["score"],
                         "quarantine_unreviewed": quar.get(name, 0),
                         "verdict": verdict})
        enabled = [r for r in rows if r["state"] != "disabled"]
        if not enabled:
            overall = "待补"
        elif any(r["verdict"] == "不过" for r in enabled):
            overall = "不过"
        elif any(r["verdict"] == "待补" for r in enabled):
            overall = "待补"
        else:
            overall = "过"
        return {"at": now.isoformat(), "counts": counts, "rows": rows,
                "gate": eng.gate(), "writes_today": eng.writes_today,
                "verdict": overall}

    # --- 事件队列 ---
    def _open_case(self, source: str, kind: str, severity: str,
                   now: datetime, detail: str = "") -> dict | None:
        for c in self.incidents:
            if c["source"] == source and c["kind"] == kind and c["status"] != "closed":
                return None                      # 同源同类未结案去重
        case = {"id": f"inc-{len(self.incidents) + 1}", "source": source,
                "kind": kind, "severity": severity, "status": "open",
                "opened_at": now.isoformat(), "detail_hash": _hash(detail),
                "claimed_by": None, "sla_hours": SLA_HOURS[severity],
                "sla_reported": False, "resolution": None}
        self.incidents.append(case)
        self._audit("incident_open", id=case["id"], source=source, kind=kind)
        return case

    def scan_incidents(self, now: datetime) -> dict:
        board = self.slo_board(now)
        opened = []
        for r in board["rows"]:
            if r["state"] == "stale":
                c = self._open_case(r["source"], "stale", "high", now,
                                    f"ratio={r['overdue_ratio']}")
                if c:
                    opened.append(c["id"])
            elif r["state"] == "never":
                c = self._open_case(r["source"], "never_run", "medium", now)
                if c:
                    opened.append(c["id"])
            if r.get("quarantine_unreviewed", 0) >= QUARANTINE_BACKLOG:
                c = self._open_case(r["source"], "quarantine_backlog", "high",
                                    now, f"n={r['quarantine_unreviewed']}")
                if c:
                    opened.append(c["id"])
            if r.get("health_verdict") == "不过":
                c = self._open_case(r["source"], "health_bad", "critical", now)
                if c:
                    opened.append(c["id"])
        return {"opened": opened,
                "open_total": sum(1 for c in self.incidents
                                  if c["status"] != "closed")}

    def claim_incident(self, case_id: str, actor: str,
                       actor_role: str = "human") -> dict:
        if actor_role != "human":
            raise PermissionError("incident claim must be human")
        case = self._case(case_id)
        if case["status"] == "closed":
            return {"ok": False, "reason": "already_closed"}
        if case["claimed_by"] and case["claimed_by"] != actor:
            return {"ok": False, "reason": "claimed_by_other"}
        case["claimed_by"] = actor
        case["status"] = "claimed"
        self._audit("incident_claim", id=case_id, actor=actor)
        return {"ok": True, "id": case_id, "claimed_by": actor}

    def resolve_incident(self, case_id: str, actor: str, evidence: str,
                         actor_role: str = "human") -> dict:
        if actor_role != "human":
            raise PermissionError("incident final resolution must be human")
        if not evidence:
            return {"ok": False, "reason": "evidence_required"}
        if SECRET_LIKE.search(evidence):
            return {"ok": False, "reason": "secret_like_rejected"}
        case = self._case(case_id)
        if case["status"] == "closed":
            return {"ok": False, "reason": "already_closed"}
        if case["claimed_by"] != actor:
            return {"ok": False, "reason": "not_claimant"}
        case["status"] = "closed"
        case["resolution"] = {"by": actor, "evidence_hash": _hash(evidence)}
        self._audit("incident_resolve", id=case_id, actor=actor)
        return {"ok": True, "id": case_id}

    def _case(self, case_id: str) -> dict:
        for c in self.incidents:
            if c["id"] == case_id:
                return c
        raise KeyError(case_id)

    def watchdog(self, now: datetime) -> dict:
        """SLA 超时只报一次；结案不报。"""
        overdue = []
        for c in self.incidents:
            if c["status"] == "closed" or c["sla_reported"]:
                continue
            opened = datetime.fromisoformat(c["opened_at"])
            if now - opened > timedelta(hours=c["sla_hours"]):
                c["sla_reported"] = True
                overdue.append(c["id"])
                self._audit("incident_sla_overdue", id=c["id"])
        return {"overdue": overdue}

    # --- 跑批记账：失败自动开案，运行账不记值 ---
    def run_and_record(self, raw_fetchers: dict, now: datetime,
                       trigger: str = "primary") -> dict:
        results = self.core.run_adapted(raw_fetchers, now, trigger=trigger)
        summary = {}
        for name, r in sorted(results.items()):
            summary[name] = {"status": r["status"],
                             "written": r.get("written", 0),
                             "quarantined": r.get("quarantined", 0),
                             "rejected": len(r.get("rejected", [])),
                             "over_budget": bool(r.get("over_budget"))}
            if r["status"] == "failed":
                self._open_case(name, "run_failed", "high", now,
                                r.get("error", ""))
        rec = {"at": now.isoformat(), "trigger": trigger, "summary": summary}
        rec["hash"] = _hash(rec)
        self.runs.append(rec)
        self._audit("run_recorded", run_hash=rec["hash"],
                    failed=[n for n, s in summary.items()
                            if s["status"] == "failed"])
        return {"results": results, "run_hash": rec["hash"], "summary": summary}

    # --- 覆盖盘点 ---
    def coverage(self, now: datetime) -> dict:
        eng = self.core.core.engine
        by_door: dict = {}
        blank_category = 0
        for src in eng.sources.values():
            by_door[src.door] = by_door.get(src.door, 0) + 1
            if not src.category:
                blank_category += 1
        cards = self.core.core.catalogue_cards(now)
        verdict = "待补" if (blank_category or not eng.sources) else "过"
        return {"sources": len(eng.sources),
                "enabled": sum(1 for s in eng.sources.values() if s.enabled),
                "by_door": by_door, "catalogue_cards": len(cards),
                "category_blank": blank_category,
                "category_note": "十七类真名待正本对齐，空位不编类名",
                "verdict": verdict}

    # --- 恢复计划：只出计划，总量上限防风暴 ---
    def recovery_plan(self, now: datetime, start: datetime,
                      max_total: int = MAX_RECOVERY_SLOTS) -> dict:
        if max_total <= 0:
            raise ValueError("max_total must be positive")
        due = self.core.core.due_sources(now)
        plans, total, truncated = [], 0, False
        for d in due:
            remain = max_total - total
            if remain <= 0:
                truncated = True
                break
            plan = self.core.core.backfill_plan(d["source"], start, now, now,
                                                max_slots=remain)
            plans.append({"source": d["source"], "state": d["state"],
                          "overdue_ratio": d["overdue_ratio"],
                          "missing": plan["missing"],
                          "missing_total": plan["missing_total"]})
            total += len(plan["missing"])
            if plan["truncated"]:
                truncated = True
        return {"due": len(due), "plans": plans, "planned_slots": total,
                "truncated": truncated,
                "note": "只出计划，真补采走 run_and_record 逐档认领不双点"}

    # --- 预算守卫 ---
    def budget_guard(self, est_points: dict) -> dict:
        est = self.core.d1_budget_by_source(est_points)
        eng = self.core.core.engine
        gate = eng.gate()
        verdict = est["verdict"]
        if gate == "fuse":
            verdict = "不过"
        elif gate == "warn" and verdict == "过":
            verdict = "待补"
        return {"estimate": est, "writes_today": eng.writes_today,
                "gate": gate, "verdict": verdict,
                "note": "处置一档预算，假设带标签，不预支硬顶缓冲"}

    # --- 检查点/恢复 ---
    def checkpoint(self) -> str:
        state = {"core": self.core.checkpoint(), "incidents": self.incidents,
                 "runs": self.runs, "audit": self.audit}
        return json.dumps({"state": state, "sha256": _hash(state)},
                          ensure_ascii=False, sort_keys=True)

    @classmethod
    def restore(cls, blob: str) -> "Collect5":
        pkg = json.loads(blob)
        if _hash(pkg["state"]) != pkg.get("sha256"):
            raise ValueError("checkpoint hash mismatch: tampered or corrupt")
        s = pkg["state"]
        obj = cls(core=Collect4.restore(s["core"]),
                  incidents=s["incidents"], runs=s["runs"], audit=s["audit"])
        if not obj.verify_audit():
            raise ValueError("audit chain broken in checkpoint")
        return obj

    # --- 审计排水：本层 + 核心层，游标增量幂等 ---
    def audit_drain(self, cursor: dict | None = None) -> dict:
        cursor = cursor or {}
        own_from = cursor.get("collect5", 0)
        rows = [{"event_id": f"collect5:{i}:{r['hash']}", "ev": r["ev"],
                 "hash": r["hash"], "prev": r["prev"]}
                for i, r in enumerate(self.audit) if i >= own_from]
        core = self.core.audit_drain(cursor.get("core", 0))
        return {"rows": rows + core["rows"],
                "next_cursor": {"collect5": len(self.audit),
                                "core": core["next_cursor"]}}
