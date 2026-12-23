"""数据语义七 (batch41 第2线, 2026-12-20) — 语义层治理与用户面样机。

承 semantic6 运营面 (合法门/覆盖缺口/复核闹钟/人工校准/D1 预算),
本片 import 真器官补第七层, 不重写前六层:
- 门入驻双审队列: 新来源先申请, 合法性审 + 覆盖价值审两位不同
  真人双过才登记进 semantic6 门表; AI 审/申请人自审拒绝, 拒绝
  须理由哈希; 登记不等于开通采集, 节律仍由运营面管。
- 来源退役: 退役须替代门已登记或覆盖缺口被人工接受 (证据哈希),
  退役后该门入层拒绝, 已入层卡保留不删 (原文证据不销毁),
  覆盖面如实标 retired_doors。
- 复核看门狗 + 通知发件箱: semantic6 复核任务 escalate/critical
  自动生成通知 (同任务同档去重), 真人认领, 任务销解后自动消解;
  正文不入箱, 只带任务元数据。
- 阈值提案治理: 校准建议只成提案, 提案人 + 另一真人批准才升
  版本登记 (背离阈/复核周期), AI 提案/自批拒绝; 生效只登记
  新阈值供管线下次构造读取, 不偷改在跑管线参数。
- 公开回答面: 回答只回公开面 (answer_id/判定/引用卡 id/新鲜度),
  内部打分与判定叠加细节不外露; 逐用户窗口限速; 无证据诚实
  待补承 semantic2/5, 不编造; answer_lang 只登记坐标不假翻译。
- 覆盖补齐计划: 零覆盖类目 + 陈旧门生成补齐清单 (只出计划,
  类目名 cat01-17 占位不编造, 真源接入另行施工)。
- 检查点包 semantic6 快照 + 本层状态, 篡改拒恢复; 审计排水
  确定性 event_id 游标幂等。
未部署未接生产总线; 真语料/真门联调/十七类正本不在本片。
"""
import hashlib
import json
import re
import sys
import time
from pathlib import Path

_BASE = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(_BASE / "batch39/semantic6"))

from semantic6 import SemanticOps, Semantic6Error, DOORS  # noqa: E402

_SECRET_VALUE = re.compile(r"(sk-[A-Za-z0-9]{16,}|ghp_[A-Za-z0-9]{20,}|-----BEGIN)")


class Semantic7Error(ValueError):
    pass


def _human(actor):
    return actor and actor != "ai" and not str(actor).startswith("ai-")


class SemanticGovern:
    def __init__(self, ops=None):
        self.ops = ops or SemanticOps()
        self.applications = {}   # app_id -> 申请单
        self.retired = {}        # source -> 退役记录
        self.outbox = []         # 复核通知
        self.proposals = {}      # proposal_id -> 阈值提案
        self.threshold_version = 1
        self.thresholds = {"diverge_pct": 20.0, "recheck_days": 7}
        self._ask_log = {}       # user -> [timestamps]
        self.audit = []
        self._drain_cursor = 0
        self._seq = 0

    def _log(self, op, target, outcome="ok", detail=""):
        self.audit.append({"op": op, "target": target,
                           "outcome": outcome, "detail": detail,
                           "at": time.time()})

    def _next_id(self, prefix):
        self._seq += 1
        return f"{prefix}-{self._seq}"

    # ---- 门入驻双审 ----
    def apply_door(self, source, door, source_kind, applicant,
                   category=None, cadence_hours=24, key_fingerprint=None):
        if door not in DOORS:
            raise Semantic7Error(f"illegitimate door: {door}")
        if source in self.ops.doors:
            raise Semantic7Error(f"door already registered: {source}")
        if any(a["source"] == source and a["state"] == "pending"
               for a in self.applications.values()):
            raise Semantic7Error(f"application pending: {source}")
        if key_fingerprint and _SECRET_VALUE.search(str(key_fingerprint)):
            raise Semantic7Error("key value rejected; fingerprint only")
        aid = self._next_id("doorapp")
        self.applications[aid] = {
            "app_id": aid, "source": source, "door": door,
            "source_kind": source_kind, "category": category,
            "cadence_hours": cadence_hours,
            "key_fingerprint": key_fingerprint, "applicant": applicant,
            "reviews": {}, "state": "pending"}
        self._log("apply_door", source, detail=aid)
        return dict(self.applications[aid])

    def review_door(self, app_id, aspect, reviewer, approve,
                    reason_hash=None):
        """aspect: legitimacy(合法性) / coverage(覆盖价值), 双过才登记。"""
        app = self.applications.get(app_id)
        if app is None or app["state"] != "pending":
            raise Semantic7Error(f"unknown or closed application: {app_id}")
        if aspect not in ("legitimacy", "coverage"):
            raise Semantic7Error(f"bad aspect: {aspect}")
        if not _human(reviewer):
            raise Semantic7Error("door review must be human")
        if reviewer == app["applicant"]:
            raise Semantic7Error("applicant cannot review own door")
        if aspect in app["reviews"]:
            raise Semantic7Error(f"aspect already reviewed: {aspect}")
        others = {r["reviewer"] for r in app["reviews"].values()}
        if reviewer in others:
            raise Semantic7Error("two reviews must be different humans")
        if not approve and not reason_hash:
            raise Semantic7Error("rejection requires reason_hash")
        app["reviews"][aspect] = {"reviewer": reviewer,
                                  "approve": bool(approve),
                                  "reason_hash": reason_hash}
        if not approve:
            app["state"] = "rejected"
            self._log("review_door", app_id, outcome="rejected",
                      detail=aspect)
            return dict(app)
        if len(app["reviews"]) == 2:
            try:
                self.ops.register_door(
                    app["source"], app["door"], app["source_kind"],
                    category=app["category"],
                    cadence_hours=app["cadence_hours"],
                    key_fingerprint=app["key_fingerprint"])
            except Semantic6Error as e:
                raise Semantic7Error(str(e)) from e
            app["state"] = "registered"
            self._log("review_door", app_id, detail="registered")
        return dict(app)

    # ---- 来源退役 ----
    def retire_door(self, source, actor, evidence_hash,
                    replacement=None, accept_gap=False):
        if not _human(actor):
            raise Semantic7Error("retirement must be human")
        if source not in self.ops.doors:
            raise Semantic7Error(f"unknown door: {source}")
        if source in self.retired:
            raise Semantic7Error(f"already retired: {source}")
        if not evidence_hash:
            raise Semantic7Error("evidence_hash required")
        if replacement is not None:
            if replacement == source or replacement not in self.ops.doors \
                    or replacement in self.retired:
                raise Semantic7Error("replacement must be a live door")
        elif not accept_gap:
            raise Semantic7Error(
                "retire needs replacement door or accepted coverage gap")
        self.retired[source] = {"actor": actor,
                                "evidence_hash": evidence_hash,
                                "replacement": replacement,
                                "accept_gap": bool(accept_gap),
                                "at": time.time()}
        self._log("retire_door", source,
                  detail=replacement or "gap-accepted")
        return dict(self.retired[source])

    def ingest_via(self, record, actor="collector", now=None):
        if record.get("source") in self.retired:
            raise Semantic7Error(
                f"door retired, ingest refused: {record.get('source')}")
        return self.ops.ingest_via(record, actor=actor, now=now)

    # ---- 复核看门狗 + 通知发件箱 ----
    def watchdog(self, now=None):
        now = time.time() if now is None else now
        tasks = self.ops.recheck_tasks(now)
        live = {(t["task_id"], t["tier"]) for t in tasks
                if t["tier"] in ("escalate", "critical")}
        created = 0
        for t in tasks:
            if t["tier"] not in ("escalate", "critical"):
                continue
            key = (t["task_id"], t["tier"])
            if any((n["task_id"], n["tier"]) == key
                   and n["state"] != "resolved" for n in self.outbox):
                continue
            self.outbox.append({
                "notice_id": self._next_id("notice"),
                "task_id": t["task_id"], "tier": t["tier"],
                "entity": t["entity"], "metric": t["metric"],
                "overdue_days": t["overdue_days"],
                "state": "open", "claimed_by": None})
            created += 1
        resolved = 0
        for n in self.outbox:
            if n["state"] != "resolved" and \
                    (n["task_id"], n["tier"]) not in live:
                n["state"] = "resolved"
                resolved += 1
        self._log("watchdog", f"tasks={len(tasks)}",
                  detail=f"created={created},resolved={resolved}")
        return {"tasks": len(tasks), "created": created,
                "resolved": resolved,
                "open_notices": [dict(n) for n in self.outbox
                                 if n["state"] != "resolved"]}

    def claim_notice(self, notice_id, actor):
        if not _human(actor):
            raise Semantic7Error("notice claim must be human")
        for n in self.outbox:
            if n["notice_id"] == notice_id:
                if n["state"] == "resolved":
                    raise Semantic7Error("notice already resolved")
                if n["claimed_by"] and n["claimed_by"] != actor:
                    raise Semantic7Error(
                        f"notice claimed by {n['claimed_by']}")
                n["claimed_by"] = actor
                n["state"] = "claimed"
                self._log("claim_notice", notice_id, detail=actor)
                return dict(n)
        raise Semantic7Error(f"unknown notice: {notice_id}")

    # ---- 阈值提案治理 ----
    def propose_threshold(self, proposer, changes, evidence_hash):
        if not _human(proposer):
            raise Semantic7Error("threshold proposal must be human")
        if not evidence_hash:
            raise Semantic7Error("evidence_hash required")
        allowed = {"diverge_pct", "recheck_days"}
        if not changes or set(changes) - allowed:
            raise Semantic7Error(f"only {sorted(allowed)} may change")
        for k, v in changes.items():
            if not isinstance(v, (int, float)) or v <= 0:
                raise Semantic7Error(f"bad threshold value: {k}")
        pid = self._next_id("thr")
        self.proposals[pid] = {"proposal_id": pid, "proposer": proposer,
                               "changes": dict(changes),
                               "evidence_hash": evidence_hash,
                               "state": "pending", "approver": None}
        self._log("propose_threshold", pid, detail=str(sorted(changes)))
        return dict(self.proposals[pid])

    def approve_threshold(self, proposal_id, approver, approve=True):
        p = self.proposals.get(proposal_id)
        if p is None or p["state"] != "pending":
            raise Semantic7Error(f"unknown or closed proposal: {proposal_id}")
        if not _human(approver):
            raise Semantic7Error("threshold approval must be human")
        if approver == p["proposer"]:
            raise Semantic7Error("proposer cannot approve own proposal")
        if not approve:
            p["state"] = "rejected"
            p["approver"] = approver
            self._log("approve_threshold", proposal_id,
                      outcome="rejected")
            return dict(p)
        self.thresholds.update(p["changes"])
        self.threshold_version += 1
        p["state"] = "applied"
        p["approver"] = approver
        p["version"] = self.threshold_version
        self._log("approve_threshold", proposal_id,
                  detail=f"v{self.threshold_version}")
        return {**p, "thresholds": dict(self.thresholds),
                "note": "新阈值登记供管线下次构造读取, 不偷改在跑参数"}

    # ---- 公开回答面 ----
    def ask(self, user_id, question, answer_lang="zh-CN", top_k=3,
            now=None, rate_limit=20, window_sec=3600):
        now = time.time() if now is None else now
        if not user_id:
            raise Semantic7Error("user_id required (from token, not claim)")
        log = [t for t in self._ask_log.get(user_id, [])
               if now - t < window_sec]
        if len(log) >= rate_limit:
            raise Semantic7Error("rate limited")
        log.append(now)
        self._ask_log[user_id] = log
        ans = self.ops.answer(question, answer_lang=answer_lang,
                              top_k=top_k, now=now)
        public = {"answer_id": ans["answer_id"],
                  "verdict": ans["verdict"],
                  "citations": list(ans["citations"]),
                  "answer_lang": answer_lang,
                  "lang_note": "语言坐标只登记, 未备翻译不假翻译"}
        self._log("ask", ans["answer_id"], detail=ans["verdict"])
        return public

    # ---- 覆盖补齐计划 (只出计划) ----
    def coverage_plan(self, now=None):
        cov = self.ops.coverage(now=now)
        plan = [{"action": "fill_category", "category": c,
                 "note": "十七类正本未对齐, 类名占位不编造"}
                for c in cov["zero_categories"]]
        plan += [{"action": "revive_or_retire_door", "source": s}
                 for s in cov["stale_doors"] if s not in self.retired]
        return {"cards": cov["cards"], "plan": plan,
                "retired_doors": sorted(self.retired),
                "verdict": "待补" if plan else "过"}

    # ---- 健康 / 检查点 / 审计排水 ----
    def health(self, now=None):
        return {"ops": self.ops.health_overview(now=now),
                "pending_applications": sum(
                    1 for a in self.applications.values()
                    if a["state"] == "pending"),
                "retired_doors": sorted(self.retired),
                "open_notices": sum(1 for n in self.outbox
                                    if n["state"] != "resolved"),
                "threshold_version": self.threshold_version,
                "thresholds": dict(self.thresholds)}

    def checkpoint(self):
        snap = {"ops": self.ops.checkpoint(),
                "applications": self.applications,
                "retired": self.retired, "outbox": self.outbox,
                "proposals": self.proposals,
                "threshold_version": self.threshold_version,
                "thresholds": self.thresholds, "seq": self._seq,
                "audit": self.audit}
        body = json.dumps(snap, ensure_ascii=False, sort_keys=True)
        return {"sha256": hashlib.sha256(body.encode()).hexdigest(),
                "body": body}

    @classmethod
    def restore(cls, pack):
        body = pack.get("body", "")
        if hashlib.sha256(body.encode()).hexdigest() != pack.get("sha256"):
            raise Semantic7Error("checkpoint hash mismatch; refuse restore")
        snap = json.loads(body)
        gov = cls(ops=SemanticOps.restore(snap["ops"]))
        gov.applications, gov.retired = snap["applications"], snap["retired"]
        gov.outbox, gov.proposals = snap["outbox"], snap["proposals"]
        gov.threshold_version = snap["threshold_version"]
        gov.thresholds, gov._seq = snap["thresholds"], snap["seq"]
        gov.audit = snap["audit"]
        gov._log("restore", f"doors={len(gov.ops.doors)}")
        return gov

    def audit_drain(self):
        rows = [{"event_id": f"semantic7:{i}", **a}
                for i, a in enumerate(self.audit[self._drain_cursor:],
                                      start=self._drain_cursor)]
        self._drain_cursor = len(self.audit)
        return rows
