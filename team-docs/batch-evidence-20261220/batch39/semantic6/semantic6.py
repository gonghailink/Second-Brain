"""数据语义六 (batch39 第3线, 2026-12-20) — 语义管线运营面样机。

承 semantic5 四层真串联管线 (目录卡/检索/双路判定/盲测), 本片
import 真器官补运营层, 不重写前五层:
- 合法门登记: 来源先登记门 (官方 API/MCP/RSS/sitemap/开放数据/
  档案/授权浏览器/搜索限定词), 未登记来源不入层; 门与记录的
  source/source_kind/category 必须对齐, 密钥只许指纹。
- 覆盖缺口: 十七类逐类计数 (cat01-17 占位, 正本未对齐不编类名),
  零覆盖类目、陈旧门、来源类/语言坐标分布一并报, 缺口不藏。
- 到期复核闹钟队列: semantic3 判定到期自动成任务 (只认每
  entity/metric 最新判定, 旧判定不重复闹), 逾期分档
  due/escalate/critical, 认领锁防双人同做, 复核须带新观测
  重判才销任务 (闹钟磨概率, 不靠记性)。
- 人工校准回路: 回答留 answer_id, 人工判定回填算一致率/
  假过率; 样本 <10 判待补不给假分; 只建议永不自动改阈值。
- D1 预算估算: 入层/回答量 -> 读写行估算, 假设带标签,
  对处置一档 (读 3.5M/写 70k, batch27) 判定; 输入缺失判待补。
- 检查点: 管线快照 + 运营状态一包哈希, 篡改拒恢复。
未部署未接生产总线; 真语料/真门联调/十七类正本不在本片。
"""
import hashlib
import json
import re
import sys
import time
from pathlib import Path

_BASE = Path(__file__).resolve().parents[2]
for _p in ("batch37/semantic5", "batch30/semantic1"):
    sys.path.insert(0, str(_BASE / _p))

from semantic5 import SemanticPipeline, Semantic5Error      # noqa: E402
from semantic1 import CATEGORIES_17, SOURCE_KINDS, freshness_label  # noqa: E402

DOORS = ("official_api", "mcp", "rss", "sitemap", "open_data",
         "archive", "authorized_browser", "search_qualifier")
VERDICTS = ("过", "不过", "待补")
_SECRET_NAME = re.compile(r"(key|token|secret|password|credential|passwd)", re.I)
_SECRET_VALUE = re.compile(r"(sk-[A-Za-z0-9]{16,}|ghp_[A-Za-z0-9]{20,}|-----BEGIN)")
# 处置一档预算 (batch27 d1-budget, 发放只到此档)
TIER1_READS, TIER1_WRITES = 3_500_000, 70_000


class Semantic6Error(ValueError):
    pass


def _check_no_secret(obj, path=""):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if _SECRET_NAME.search(str(k)) and not str(k).endswith("_fingerprint"):
                raise Semantic6Error(f"secret-like field rejected: {path}{k}")
            _check_no_secret(v, path + str(k) + ".")
    elif isinstance(obj, (list, tuple)):
        for i, v in enumerate(obj):
            _check_no_secret(v, f"{path}{i}.")
    elif isinstance(obj, str) and _SECRET_VALUE.search(obj):
        raise Semantic6Error(f"secret-like value rejected at {path}")


class SemanticOps:
    def __init__(self, pipeline=None):
        self.pipe = pipeline or SemanticPipeline()
        self.doors = {}        # source -> door record
        self.claims = {}       # task_id -> {actor, at}
        self.resolved = {}     # task_id -> {actor, at, verdict}
        self.answers = {}      # answer_id -> {question, verdict, citations}
        self.feedback = []     # 人工校准回填
        self.audit = []
        self._drain_cursor = 0
        self._ans_seq = 0

    def _log(self, op, target, outcome="ok", detail=""):
        self.audit.append({"op": op, "target": target,
                           "outcome": outcome, "detail": detail,
                           "at": time.time()})

    # ---- 合法门登记与入层 ----
    def register_door(self, source, door, source_kind, category=None,
                      cadence_hours=24, key_fingerprint=None):
        _check_no_secret({"source": source, "door": door,
                          "key_fingerprint": key_fingerprint or ""})
        if not source:
            raise Semantic6Error("source required")
        if door not in DOORS:
            raise Semantic6Error(f"illegitimate door: {door}")
        if source_kind not in SOURCE_KINDS:
            raise Semantic6Error(f"bad source_kind: {source_kind}")
        if category is not None and category not in CATEGORIES_17:
            raise Semantic6Error(f"bad category: {category}")
        if not isinstance(cadence_hours, (int, float)) or cadence_hours <= 0:
            raise Semantic6Error("cadence_hours must be positive")
        if source in self.doors:
            raise Semantic6Error(f"door already registered: {source}")
        rec = {"source": source, "door": door,
               "source_kind": source_kind, "category": category,
               "cadence_hours": cadence_hours,
               "key_fingerprint": key_fingerprint,
               "ingests": 0, "failures": 0, "last_ingest_at": None}
        self.doors[source] = rec
        self._log("register_door", source, detail=door)
        return dict(rec)

    def ingest_via(self, record, actor="collector", now=None):
        now = time.time() if now is None else now
        _check_no_secret(record)
        door = self.doors.get(record.get("source"))
        if door is None:
            raise Semantic6Error(
                f"source not registered, no door: {record.get('source')}")
        if record.get("source_kind") != door["source_kind"]:
            raise Semantic6Error("source_kind mismatch with door")
        if door["category"] and record.get("category") != door["category"]:
            raise Semantic6Error("category mismatch with door")
        try:
            card = self.pipe.ingest(record, actor=actor, now=now)
        except (Semantic5Error, ValueError):
            door["failures"] += 1
            self._log("ingest_via", door["source"], outcome="fail")
            raise
        door["ingests"] += 1
        door["last_ingest_at"] = now
        self._log("ingest_via", card["card_id"], detail=door["door"])
        return card

    # ---- 覆盖缺口 ----
    def coverage(self, now=None):
        now = time.time() if now is None else now
        by_cat = {c: 0 for c in CATEGORIES_17}
        by_kind, by_lang, by_country, by_fresh = {}, {}, {}, {}
        for card in self.pipe.layer.cards.values():
            by_cat[card["category"]] += 1
            for bag, key in ((by_kind, card["source_kind"]),
                             (by_lang, card["original_lang"]),
                             (by_country, card["country"])):
                bag[key] = bag.get(key, 0) + 1
            fresh = freshness_label(card.get("fetched_at"), now) \
                if card.get("fetched_at") is None \
                or card["fetched_at"] <= now else "unknown"
            by_fresh[fresh] = by_fresh.get(fresh, 0) + 1
        stale_doors = []
        for d in self.doors.values():
            last = d["last_ingest_at"]
            if last is None or now - last > 2 * d["cadence_hours"] * 3600:
                stale_doors.append(d["source"])
        return {"cards": len(self.pipe.layer.cards),
                "by_category": by_cat,
                "zero_categories": [c for c, n in by_cat.items() if n == 0],
                "by_source_kind": by_kind,
                "by_original_lang": by_lang,
                "by_country": by_country,
                "by_freshness_now": by_fresh,
                "doors": len(self.doors),
                "stale_doors": stale_doors}

    # ---- 到期复核闹钟队列 ----
    def _latest_judgments(self):
        latest = {}
        for j in self.pipe.judge.judgments:
            latest[(j["entity"], j["metric"])] = j
        return latest

    @staticmethod
    def _task_id(j):
        raw = f"{j['entity']}|{j['metric']}|{j['recheck_due']}"
        return "recheck-" + hashlib.sha256(raw.encode()).hexdigest()[:12]

    def recheck_tasks(self, now=None):
        now = time.time() if now is None else now
        tasks = []
        for j in self._latest_judgments().values():
            if j["recheck_due"] > now:
                continue
            tid = self._task_id(j)
            if tid in self.resolved:
                continue
            overdue_days = (now - j["recheck_due"]) / 86400
            tier = ("due" if overdue_days < 1 else
                    "escalate" if overdue_days <= 7 else "critical")
            tasks.append({"task_id": tid, "entity": j["entity"],
                          "metric": j["metric"], "verdict": j["verdict"],
                          "effective_verdict": "待补",
                          "recheck_due": j["recheck_due"],
                          "overdue_days": round(overdue_days, 2),
                          "tier": tier,
                          "claimed_by": (self.claims.get(tid) or {})
                          .get("actor")})
        order = {"critical": 0, "escalate": 1, "due": 2}
        tasks.sort(key=lambda t: (order[t["tier"]], -t["overdue_days"]))
        return tasks

    def claim_recheck(self, task_id, actor, now=None):
        now = time.time() if now is None else now
        if task_id not in {t["task_id"] for t in self.recheck_tasks(now)}:
            raise Semantic6Error(f"unknown or resolved task: {task_id}")
        cur = self.claims.get(task_id)
        if cur and cur["actor"] != actor:
            raise Semantic6Error(f"task claimed by {cur['actor']}")
        self.claims[task_id] = {"actor": actor, "at": now}
        self._log("claim_recheck", task_id, detail=actor)
        return {"task_id": task_id, "claimed_by": actor}

    def resolve_recheck(self, task_id, actor, observations, now=None):
        """复核销任务须带新观测重判; 无新观测不许空销。"""
        now = time.time() if now is None else now
        tasks = {t["task_id"]: t for t in self.recheck_tasks(now)}
        if task_id not in tasks:
            raise Semantic6Error(f"unknown or resolved task: {task_id}")
        cur = self.claims.get(task_id)
        if not cur or cur["actor"] != actor:
            raise Semantic6Error("claim the task before resolving")
        if not observations:
            raise Semantic6Error("recheck requires fresh observations")
        j = self.pipe.judge_metric(observations, now=now)
        if (j["entity"], j["metric"]) != (tasks[task_id]["entity"],
                                          tasks[task_id]["metric"]):
            raise Semantic6Error("observations do not match task metric")
        self.resolved[task_id] = {"actor": actor, "at": now,
                                  "verdict": j["verdict"]}
        self._log("resolve_recheck", task_id, detail=j["verdict"])
        return j

    # ---- 回答登记 + 人工校准 ----
    def answer(self, question, answer_lang="zh-CN", top_k=3, now=None):
        ans = self.pipe.answer(question, answer_lang=answer_lang,
                               top_k=top_k, now=now)
        self._ans_seq += 1
        aid = f"ans-{self._ans_seq}"
        self.answers[aid] = {"question": question,
                             "verdict": ans["verdict"],
                             "citations": list(ans["citations"])}
        return {**ans, "answer_id": aid}

    def add_feedback(self, answer_id, human_verdict, actor, evidence_hash):
        if str(actor).startswith("ai-") or actor == "ai":
            raise Semantic6Error("calibration verdict must be human")
        if human_verdict not in VERDICTS:
            raise Semantic6Error(f"bad human_verdict: {human_verdict}")
        if answer_id not in self.answers:
            raise Semantic6Error(f"unknown answer: {answer_id}")
        if not evidence_hash:
            raise Semantic6Error("evidence_hash required")
        if any(f["answer_id"] == answer_id for f in self.feedback):
            raise Semantic6Error("answer already calibrated")
        row = {"answer_id": answer_id,
               "system_verdict": self.answers[answer_id]["verdict"],
               "human_verdict": human_verdict, "actor": actor,
               "evidence_hash": evidence_hash}
        self.feedback.append(row)
        self._log("feedback", answer_id, detail=human_verdict)
        return dict(row)

    def calibration(self, min_samples=10):
        n = len(self.feedback)
        if n < min_samples:
            return {"verdict": "待补", "samples": n,
                    "min_samples": min_samples,
                    "reason": "样本不足不给假分", "applied": False}
        agree = sum(1 for f in self.feedback
                    if f["system_verdict"] == f["human_verdict"])
        false_pass = sum(1 for f in self.feedback
                         if f["system_verdict"] == "过"
                         and f["human_verdict"] != "过")
        false_pending = sum(1 for f in self.feedback
                            if f["system_verdict"] == "待补"
                            and f["human_verdict"] == "过")
        fp_rate = false_pass / n
        suggestion = ("假过率超 10%, 建议收紧判定叠加/背离阈, 人工定版"
                      if fp_rate > 0.10 else "假过率在界内, 维持现阈")
        return {"verdict": "过", "samples": n,
                "agreement": round(agree / n, 4),
                "false_pass_rate": round(fp_rate, 4),
                "false_pending_rate": round(false_pending / n, 4),
                "suggestion": suggestion, "applied": False}

    # ---- D1 预算估算 (假设带标签) ----
    def d1_budget(self, daily_ingests=None, daily_answers=None,
                  daily_judgments=0):
        if daily_ingests is None or daily_answers is None:
            return {"verdict": "待补",
                    "reason": "daily_ingests/daily_answers 未给实数, 不编造"}
        # 样机假设: 入层 1 卡行 + 3 索引行; 判定 1 行 + 2 索引;
        # 回答读 top_k=3 卡 + 判定叠加 3 行; 入层去重读 1 行。
        writes = daily_ingests * 4 + daily_judgments * 3
        reads = daily_ingests * 1 + daily_answers * 6
        verdict = "过" if reads <= TIER1_READS and writes <= TIER1_WRITES \
            else "不过"
        return {"verdict": verdict, "reads_est": reads,
                "writes_est": writes,
                "tier1_reads": TIER1_READS, "tier1_writes": TIER1_WRITES,
                "assumptions": "样机假设: 卡4写行/判定3写行/回答6读行, "
                               "生产按源实测校准"}

    # ---- 健康总览 / 检查点 / 审计排水 ----
    def health_overview(self, now=None):
        now = time.time() if now is None else now
        tasks = self.recheck_tasks(now)
        cov = self.coverage(now)
        return {"pipeline": self.pipe.health(now=now),
                "cards": cov["cards"],
                "zero_categories": cov["zero_categories"],
                "stale_doors": cov["stale_doors"],
                "recheck_tasks": len(tasks),
                "recheck_by_tier": {t: sum(1 for x in tasks
                                           if x["tier"] == t)
                                    for t in ("due", "escalate",
                                              "critical")},
                "calibration": self.calibration(),
                "answers": len(self.answers)}

    def checkpoint(self):
        snap = {"pipeline": self.pipe.checkpoint(),
                "doors": self.doors, "claims": self.claims,
                "resolved": self.resolved, "answers": self.answers,
                "feedback": self.feedback, "audit": self.audit,
                "ans_seq": self._ans_seq}
        body = json.dumps(snap, ensure_ascii=False, sort_keys=True)
        return {"sha256": hashlib.sha256(body.encode()).hexdigest(),
                "body": body}

    @classmethod
    def restore(cls, pack):
        body = pack.get("body", "")
        if hashlib.sha256(body.encode()).hexdigest() != pack.get("sha256"):
            raise Semantic6Error("checkpoint hash mismatch; refuse restore")
        snap = json.loads(body)
        ops = cls(pipeline=SemanticPipeline.restore(snap["pipeline"]))
        ops.doors, ops.claims = snap["doors"], snap["claims"]
        ops.resolved, ops.answers = snap["resolved"], snap["answers"]
        ops.feedback, ops.audit = snap["feedback"], snap["audit"]
        ops._ans_seq = snap["ans_seq"]
        ops._log("restore", f"doors={len(ops.doors)}")
        return ops

    def audit_drain(self):
        rows = [{"event_id": f"semantic6:{i}", **a}
                for i, a in enumerate(self.audit[self._drain_cursor:],
                                      start=self._drain_cursor)]
        self._drain_cursor = len(self.audit)
        return rows
