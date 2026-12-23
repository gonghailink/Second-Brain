"""采集引擎六 · 治理面样机（五线四十二批第4线，2026-12-20）

承 collect1 登记/档键/写闸 + collect2 质检隔离 + collect3 调度健康
+ collect4 对账适配自点火 + collect5 SLO/事件/恢复/预算，
import Collect5 真器官串联不重写，补第六层治理面：
- 源入驻双审：合法门审 + 覆盖价值审两位不同真人双过才登记，
  AI 审/申请人自审拒绝，拒绝须理由（只存哈希）；登记不等于开通，
  双过登记为停用态，开通须真人另行 activate。
- 源退役：须替代源已登记启用，或真人接受覆盖缺口并留证据哈希；
  退役源停用且跑批面拦截，已入湖点与目录卡保留不删。
- 通知发件箱：事件开案（high/critical）与 SLA 超时各一条，
  (case,kind) 去重，真人认领，结案自动消解，正文/证据不入箱。
- 值班表与分派建议：只登记真人，在班中挑认领负载最轻者，
  只建议不自动认领，无人值班诚实待补。
- 阈值提案治理：隔离积压/SLA 等阈值提案须另一真人批准才升版本登记，
  不偷改在跑管线参数（落管线构造属施工接线）。
- 公开目录面：只回源名/新鲜度/判定与汇总计数，钥匙引用、健康分、
  隔离明细不外露；逐用户限速，未备语言诚实待补不假翻译。
- 覆盖补齐计划：类目空位/never/stale/缺失合法门清单，只出计划；
  十七类真名未编，category 只留位。
- 班次交接包、检查点（包哈希篡改拒恢复）、审计排水游标幂等。

不接真源、不写 D1、不挂 cron、不部署，生产时点属保留域。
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
for _p in (_HERE.parents[2] / "batch40" / "collect5",):
    if str(_p) not in sys.path:
        sys.path.insert(0, str(_p))

from collect5 import Collect5  # noqa: E402  路径注入使 collect1-4 可达
from collect1 import Source, DOORS, SECRET_LIKE  # noqa: E402

PUBLIC_RATE_PER_HOUR = 20
PUBLIC_LANGS = {"zh", "en"}
THRESHOLD_KEYS = {"quarantine_backlog", "sla_critical_h", "sla_high_h",
                  "sla_medium_h", "max_recovery_slots"}


def _hash(obj) -> str:
    return hashlib.sha256(json.dumps(obj, sort_keys=True,
                                     ensure_ascii=False).encode()).hexdigest()


@dataclass
class Collect6:
    ops: Collect5 = field(default_factory=Collect5)
    applications: list = field(default_factory=list)  # 入驻申请
    retired: list = field(default_factory=list)       # 退役源名
    outbox: list = field(default_factory=list)        # 通知发件箱（无正文）
    duty: dict = field(default_factory=dict)          # name -> on_duty
    proposals: list = field(default_factory=list)     # 阈值提案
    thresholds: dict = field(default_factory=dict)    # 已批准版本登记
    public_calls: dict = field(default_factory=dict)  # user -> [iso]
    audit: list = field(default_factory=list)

    # --- 基础透传与审计 ---
    @property
    def _eng(self):
        return self.ops.core.core.engine

    def register(self, src: Source) -> Source:
        """既有源直登记（存量迁移面）；新源正路走双审 apply_source。"""
        return self.ops.register(src)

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

    # --- 源入驻双审：登记不等于开通 ---
    def apply_source(self, applicant: str, spec: dict, now: datetime) -> dict:
        name = spec.get("name", "")
        if not name or name in self._eng.sources:
            return {"ok": False, "reason": "duplicate_or_blank_name"}
        if any(a["spec"]["name"] == name and a["status"] == "pending"
               for a in self.applications):
            return {"ok": False, "reason": "application_pending"}
        if spec.get("door", "official_api") not in DOORS:
            return {"ok": False, "reason": "unknown_door"}
        if float(spec.get("cadence_hours", 0)) <= 0:
            return {"ok": False, "reason": "cadence_must_be_positive"}
        if SECRET_LIKE.search(spec.get("key_ref", "") or ""):
            return {"ok": False, "reason": "secret_value_rejected"}
        app = {"id": f"app-{len(self.applications) + 1}",
               "applicant": applicant,
               "spec": {"name": name,
                        "cadence_hours": float(spec["cadence_hours"]),
                        "door": spec.get("door", "official_api"),
                        "category": spec.get("category", ""),
                        "key_ref": spec.get("key_ref", "")},
               "status": "pending", "reviews": {},
               "applied_at": now.isoformat()}
        self.applications.append(app)
        self._audit("source_apply", id=app["id"], source=name)
        return {"ok": True, "id": app["id"], "status": "pending"}

    def review_source(self, app_id: str, reviewer: str, aspect: str,
                      approve: bool, reason: str = "",
                      reviewer_role: str = "human") -> dict:
        if reviewer_role != "human":
            raise PermissionError("source review must be human")
        if aspect not in ("legality", "value"):
            return {"ok": False, "reason": "unknown_aspect"}
        app = next((a for a in self.applications if a["id"] == app_id), None)
        if app is None:
            raise KeyError(app_id)
        if app["status"] != "pending":
            return {"ok": False, "reason": "already_decided"}
        if reviewer == app["applicant"]:
            return {"ok": False, "reason": "self_review_rejected"}
        if aspect in app["reviews"]:
            return {"ok": False, "reason": "aspect_already_reviewed"}
        others = {r["by"] for r in app["reviews"].values()}
        if reviewer in others:
            return {"ok": False, "reason": "same_reviewer_both_aspects"}
        if not approve and not reason:
            return {"ok": False, "reason": "reject_reason_required"}
        if reason and SECRET_LIKE.search(reason):
            return {"ok": False, "reason": "secret_like_rejected"}
        app["reviews"][aspect] = {"by": reviewer, "approve": bool(approve),
                                  "reason_hash": _hash(reason) if reason else None}
        self._audit("source_review", id=app_id, aspect=aspect,
                    approve=bool(approve))
        if not approve:
            app["status"] = "rejected"
            return {"ok": True, "id": app_id, "status": "rejected"}
        if len(app["reviews"]) == 2:
            s = app["spec"]
            self.ops.register(Source(s["name"], s["cadence_hours"],
                                     door=s["door"], category=s["category"],
                                     enabled=False, key_ref=s["key_ref"]))
            app["status"] = "registered_disabled"
            self._audit("source_registered", id=app_id, source=s["name"])
            return {"ok": True, "id": app_id, "status": "registered_disabled",
                    "note": "登记不等于开通，须真人 activate"}
        return {"ok": True, "id": app_id, "status": "pending"}

    def activate_source(self, name: str, actor: str,
                        actor_role: str = "human") -> dict:
        if actor_role != "human":
            raise PermissionError("source activation must be human")
        src = self._eng.sources.get(name)
        if src is None:
            raise KeyError(name)
        if name in self.retired:
            return {"ok": False, "reason": "retired_source"}
        src.enabled = True
        self._audit("source_activate", source=name, actor=actor)
        return {"ok": True, "source": name, "enabled": True}

    # --- 源退役：替代或接受缺口，已入湖保留 ---
    def retire_source(self, name: str, actor: str, replacement: str = "",
                      accept_gap_evidence: str = "",
                      actor_role: str = "human") -> dict:
        if actor_role != "human":
            raise PermissionError("source retirement must be human")
        src = self._eng.sources.get(name)
        if src is None:
            raise KeyError(name)
        if name in self.retired:
            return {"ok": False, "reason": "already_retired"}
        rep = self._eng.sources.get(replacement) if replacement else None
        if replacement and (rep is None or not rep.enabled
                            or replacement in self.retired
                            or replacement == name):
            return {"ok": False, "reason": "replacement_not_live"}
        if not replacement and not accept_gap_evidence:
            return {"ok": False,
                    "reason": "replacement_or_gap_evidence_required",
                    "verdict": "待补"}
        if accept_gap_evidence and SECRET_LIKE.search(accept_gap_evidence):
            return {"ok": False, "reason": "secret_like_rejected"}
        src.enabled = False
        self.retired.append(name)
        self._audit("source_retire", source=name, actor=actor,
                    replacement=replacement or None,
                    gap_hash=_hash(accept_gap_evidence)
                    if accept_gap_evidence else None)
        return {"ok": True, "source": name, "retired": True,
                "note": "已入湖点与目录卡保留不删"}

    def run_and_record(self, raw_fetchers: dict, now: datetime,
                       trigger: str = "primary") -> dict:
        live = {k: v for k, v in raw_fetchers.items()
                if k not in self.retired}
        blocked = {k: {"status": "skipped", "reason": "retired"}
                   for k in raw_fetchers if k in self.retired}
        out = self.ops.run_and_record(live, now, trigger=trigger) if live \
            else {"results": {}, "run_hash": None, "summary": {}}
        out["results"].update(blocked)
        out["summary"].update({k: {"status": "skipped", "reason": "retired"}
                               for k in blocked})
        self.sync_notifications(now)
        return out

    # --- 通知发件箱：去重、认领、结案消解、无正文 ---
    def sync_notifications(self, now: datetime) -> dict:
        overdue = set(self.ops.watchdog(now)["overdue"])
        opened = []
        for case in self.ops.incidents:
            kinds = []
            if case["status"] != "closed" and \
                    case["severity"] in ("high", "critical"):
                kinds.append("incident_open")
            if case["id"] in overdue:
                kinds.append("sla_overdue")
            for kind in kinds:
                if any(n["case"] == case["id"] and n["kind"] == kind
                       and n["status"] != "cleared" for n in self.outbox):
                    continue
                note = {"id": f"ntf-{len(self.outbox) + 1}",
                        "case": case["id"], "source": case["source"],
                        "kind": kind, "severity": case["severity"],
                        "status": "pending", "claimed_by": None,
                        "created_at": now.isoformat()}
                self.outbox.append(note)
                opened.append(note["id"])
        cleared = []
        closed = {c["id"] for c in self.ops.incidents
                  if c["status"] == "closed"}
        for note in self.outbox:
            if note["case"] in closed and note["status"] != "cleared":
                note["status"] = "cleared"
                cleared.append(note["id"])
        if opened or cleared:
            self._audit("notify_sync", opened=opened, cleared=cleared)
        return {"opened": opened, "cleared": cleared,
                "pending": sum(1 for n in self.outbox
                               if n["status"] == "pending")}

    def claim_notification(self, note_id: str, actor: str,
                           actor_role: str = "human") -> dict:
        if actor_role != "human":
            raise PermissionError("notification claim must be human")
        note = next((n for n in self.outbox if n["id"] == note_id), None)
        if note is None:
            raise KeyError(note_id)
        if note["status"] == "cleared":
            return {"ok": False, "reason": "already_cleared"}
        if note["claimed_by"] and note["claimed_by"] != actor:
            return {"ok": False, "reason": "claimed_by_other"}
        note["claimed_by"] = actor
        note["status"] = "claimed"
        self._audit("notify_claim", id=note_id, actor=actor)
        return {"ok": True, "id": note_id, "claimed_by": actor}

    # --- 值班表与分派建议：只建议不自动认领 ---
    def set_duty(self, name: str, on_duty: bool,
                 role: str = "human") -> dict:
        if role != "human":
            raise PermissionError("duty roster is human only")
        self.duty[name] = bool(on_duty)
        self._audit("duty_set", name=name, on_duty=bool(on_duty))
        return {"ok": True, "name": name, "on_duty": bool(on_duty)}

    def assignment_suggestion(self) -> dict:
        on = [n for n, v in self.duty.items() if v]
        if not on:
            return {"verdict": "待补", "suggested": None,
                    "reason": "无人值班"}
        load = {n: sum(1 for c in self.ops.incidents
                       if c["claimed_by"] == n and c["status"] != "closed")
                for n in on}
        pick = min(on, key=lambda n: (load[n], n))
        return {"verdict": "过", "suggested": pick, "load": load,
                "note": "只建议不自动认领"}

    # --- 阈值提案治理：双人批、升版本登记、不偷改管线 ---
    def propose_threshold(self, proposer: str, key: str, value,
                          proposer_role: str = "human") -> dict:
        if proposer_role != "human":
            raise PermissionError("threshold proposal must be human")
        if key not in THRESHOLD_KEYS:
            return {"ok": False, "reason": "unknown_threshold_key"}
        if not isinstance(value, (int, float)) or isinstance(value, bool) \
                or value <= 0:
            return {"ok": False, "reason": "value_must_be_positive_number"}
        prop = {"id": f"thr-{len(self.proposals) + 1}", "key": key,
                "value": value, "proposer": proposer, "status": "pending"}
        self.proposals.append(prop)
        self._audit("threshold_propose", id=prop["id"], key=key)
        return {"ok": True, "id": prop["id"], "status": "pending"}

    def approve_threshold(self, prop_id: str, approver: str,
                          approver_role: str = "human") -> dict:
        if approver_role != "human":
            raise PermissionError("threshold approval must be human")
        prop = next((p for p in self.proposals if p["id"] == prop_id), None)
        if prop is None:
            raise KeyError(prop_id)
        if prop["status"] != "pending":
            return {"ok": False, "reason": "already_decided"}
        if approver == prop["proposer"]:
            return {"ok": False, "reason": "self_approval_rejected"}
        cur = self.thresholds.get(prop["key"], {"version": 0})
        self.thresholds[prop["key"]] = {
            "value": prop["value"], "version": cur["version"] + 1,
            "approved_by": approver}
        prop["status"] = "approved"
        self._audit("threshold_approve", id=prop_id, key=prop["key"],
                    version=cur["version"] + 1)
        return {"ok": True, "id": prop_id, "key": prop["key"],
                "version": cur["version"] + 1,
                "note": "版本登记已升，落管线构造属施工接线"}

    # --- 公开目录面：限速、脱敏、未备语言待补 ---
    def public_board(self, user: str, now: datetime,
                     lang: str = "zh") -> dict:
        if lang not in PUBLIC_LANGS:
            return {"verdict": "待补", "reason": "language_not_prepared",
                    "lang": lang}
        calls = [t for t in self.public_calls.get(user, [])
                 if now - datetime.fromisoformat(t) < timedelta(hours=1)]
        if len(calls) >= PUBLIC_RATE_PER_HOUR:
            return {"verdict": "不过", "reason": "rate_limited"}
        calls.append(now.isoformat())
        self.public_calls[user] = calls
        board = self.ops.slo_board(now)
        rows = [{"source": r["source"], "state": r["state"],
                 "verdict": r["verdict"]} for r in board["rows"]]
        return {"verdict": board["verdict"], "counts": board["counts"],
                "rows": rows, "lang": lang}

    # --- 覆盖补齐计划与交接包 ---
    def coverage_plan(self, now: datetime) -> dict:
        cov = self.ops.coverage(now)
        board = self.ops.slo_board(now)
        plan = {
            "category_blank_sources": sorted(
                s.name for s in self._eng.sources.values() if not s.category),
            "never_sources": [r["source"] for r in board["rows"]
                              if r["state"] == "never"],
            "stale_sources": [r["source"] for r in board["rows"]
                              if r["state"] == "stale"],
            "missing_doors": sorted(DOORS - set(cov["by_door"])),
            "retired_sources": sorted(self.retired),
            "note": "只出计划；十七类真名待正本对齐不编类名",
        }
        plan["verdict"] = "待补" if (plan["category_blank_sources"]
                                     or plan["never_sources"]
                                     or plan["stale_sources"]) else "过"
        return plan

    def handover_pack(self, now: datetime) -> dict:
        board = self.ops.slo_board(now)
        pack = {
            "at": now.isoformat(), "slo_verdict": board["verdict"],
            "counts": board["counts"],
            "open_incidents": [
                {"id": c["id"], "source": c["source"], "kind": c["kind"],
                 "severity": c["severity"], "claimed_by": c["claimed_by"]}
                for c in self.ops.incidents if c["status"] != "closed"],
            "pending_notifications": sum(
                1 for n in self.outbox if n["status"] == "pending"),
            "pending_applications": sum(
                1 for a in self.applications if a["status"] == "pending"),
            "on_duty": sorted(n for n, v in self.duty.items() if v),
            "retired_sources": sorted(self.retired),
        }
        pack["hash"] = _hash(pack)
        return pack

    # --- 检查点/恢复与审计排水 ---
    def checkpoint(self) -> str:
        state = {"ops": self.ops.checkpoint(),
                 "applications": self.applications, "retired": self.retired,
                 "outbox": self.outbox, "duty": self.duty,
                 "proposals": self.proposals, "thresholds": self.thresholds,
                 "public_calls": self.public_calls, "audit": self.audit}
        return json.dumps({"state": state, "sha256": _hash(state)},
                          ensure_ascii=False, sort_keys=True)

    @classmethod
    def restore(cls, blob: str) -> "Collect6":
        pkg = json.loads(blob)
        if _hash(pkg["state"]) != pkg.get("sha256"):
            raise ValueError("checkpoint hash mismatch: tampered or corrupt")
        s = pkg["state"]
        obj = cls(ops=Collect5.restore(s["ops"]),
                  applications=s["applications"], retired=s["retired"],
                  outbox=s["outbox"], duty=s["duty"],
                  proposals=s["proposals"], thresholds=s["thresholds"],
                  public_calls=s["public_calls"], audit=s["audit"])
        if not obj.verify_audit():
            raise ValueError("audit chain broken in checkpoint")
        return obj

    def audit_drain(self, cursor: dict | None = None) -> dict:
        cursor = cursor or {}
        own_from = cursor.get("collect6", 0)
        rows = [{"event_id": f"collect6:{i}:{r['hash']}", "ev": r["ev"],
                 "hash": r["hash"], "prev": r["prev"]}
                for i, r in enumerate(self.audit) if i >= own_from]
        ops = self.ops.audit_drain(cursor.get("ops"))
        return {"rows": rows + ops["rows"],
                "next_cursor": {"collect6": len(self.audit),
                                "ops": ops["next_cursor"]}}
