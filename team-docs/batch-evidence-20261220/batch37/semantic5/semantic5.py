"""数据语义五 (batch37 第3线, 2026-12-20) — 四层真串联管线样机。

承 semantic1 目录卡 / semantic2 检索 grounding / semantic3 双路判定 /
semantic4 盲测评估台, 本片 import 真器官串成一条管线, 不重写:
- ingest: 入层校验 -> 目录卡 -> 同步进检索索引 (幂等去重不重复入索引)。
- judge_metric: 观测必须指向已入层卡 (无卡观测拒绝, 防凭空数字),
  双路判定结果登记 card->判定 叠加表。
- answer: 检索 grounding 回答叠加判定面 —— 引用卡落在「不过」判定里
  则整答降待补并标冲突卡; 落在到期未复核判定里同样降待补
  (到期对账不靠记性); 无证据拒答口径承 semantic2。
- blind: semantic4 评估台适配器, 中文判定 <-> pass/fail/pending 映射,
  语料门/假引用/回归闸原样复用, 不另造评估口径。
- checkpoint/restore: 卡+判定+审计快照带包哈希, 篡改拒恢复;
  恢复后索引重建、去重表重建, 重放 ingest 仍幂等。
- audit_drain: 四层审计归一排水, event_id 确定性, 游标增量幂等。
未部署未接生产总线; 真语料/真嵌入重排/十七类正本不在本片。
"""
import hashlib
import json
import sys
import time
from pathlib import Path

_BASE = Path(__file__).resolve().parents[2]
for _p in ("batch30/semantic1", "batch31/semantic2",
           "batch33/semantic3", "batch35/semantic4"):
    sys.path.insert(0, str(_BASE / _p))

from semantic1 import SemanticLayer, SemanticError          # noqa: E402
from semantic2 import SemanticIndex                          # noqa: E402
from semantic3 import DualRouteJudge                         # noqa: E402
import semantic4                                             # noqa: E402

_ZH2EN = {"过": "pass", "不过": "fail", "待补": "pending"}


class Semantic5Error(ValueError):
    pass


class SemanticPipeline:
    def __init__(self, diverge_pct=20.0, recheck_days=7):
        self.layer = SemanticLayer()
        self.index = SemanticIndex()
        self.judge = DualRouteJudge(diverge_pct=diverge_pct,
                                     recheck_days=recheck_days)
        self._card_judgment = {}   # card_id -> 最新判定 dict
        self.audit = []
        self._drain_cursor = 0

    def _log(self, op, target, outcome="ok", detail=""):
        self.audit.append({"op": op, "target": target,
                           "outcome": outcome, "detail": detail,
                           "at": time.time()})

    # ---- 入层 + 入索引 ----
    def ingest(self, record, actor="collector", now=None):
        before = len(self.layer.cards)
        card = self.layer.ingest(record, actor=actor, now=now)
        if len(self.layer.cards) > before:
            self.index.add(card)
            self._log("ingest", card["card_id"], detail="indexed")
        else:
            self._log("ingest_duplicate", card["card_id"],
                      detail="idempotent, index untouched")
        return card

    def ingest_many(self, records, actor="collector", now=None):
        """逐条隔离: 一条坏不拖整批, 坏条目带因返回。"""
        ok, bad = [], []
        for i, r in enumerate(records):
            try:
                ok.append(self.ingest(r, actor=actor, now=now)["card_id"])
            except (SemanticError, ValueError) as e:
                bad.append({"index": i, "error": str(e)})
        return {"ok": ok, "bad": bad}

    # ---- 双路判定叠加 ----
    def judge_metric(self, observations, expected_routes=(), now=None):
        for o in observations:
            if o.get("card_id") not in self.layer.cards:
                raise Semantic5Error(
                    f"observation card not ingested: {o.get('card_id')}")
        j = self.judge.judge(observations,
                             expected_routes=expected_routes, now=now)
        for cid in j["cards"]:
            self._card_judgment[cid] = j
        self._log("judge", f"{j['entity']}/{j['metric']}",
                  detail=j["verdict"])
        return j

    # ---- 回答: grounding + 判定叠加 ----
    def answer(self, question, answer_lang="zh-CN", top_k=3, now=None):
        now = time.time() if now is None else now
        ans = self.index.answer(question, answer_lang=answer_lang,
                                top_k=top_k)
        conflicts, overdue = [], []
        for cid in ans["citations"]:
            j = self._card_judgment.get(cid)
            if not j:
                continue
            if j["verdict"] == "不过":
                conflicts.append(cid)
            elif j["recheck_due"] <= now:
                overdue.append(cid)
        if conflicts or overdue:
            ans = dict(ans)
            ans["verdict"] = "待补"
            ans["judge_overlay"] = {"conflict_cards": conflicts,
                                    "overdue_cards": overdue}
            ans["text"] += (" [判定叠加: 引用卡含双路背离/到期未复核, "
                            "整答降待补, 不冒充过]")
        else:
            ans["judge_overlay"] = {"conflict_cards": [],
                                    "overdue_cards": []}
        self._log("answer", question[:40], detail=ans["verdict"])
        return ans

    # ---- 盲测适配 (semantic4 原口径) ----
    def blind(self, questions, min_cards=1, mention_only_ids=()):
        cards = list(self.layer.cards.values())

        def answerer(q, _cards):
            a = self.answer(q["question"])
            return {"text": a["text"], "cards": a["citations"],
                    "verdict": _ZH2EN[a["verdict"]]}

        out = semantic4.run_blind(questions, cards, answerer,
                                  min_cards=min_cards,
                                  mention_only_ids=mention_only_ids)
        self._log("blind", out.get("run_id", "pending"),
                  detail=out["verdict"])
        return out

    def regression(self, current, baseline, max_drop=0.02):
        return semantic4.regression_gate(current, baseline,
                                         max_drop=max_drop)

    # ---- 健康面 ----
    def health(self, now=None):
        now = time.time() if now is None else now
        due = self.judge.due_rechecks(now=now)
        return {"cards": len(self.layer.cards),
                "indexed": len(self.index.cards),
                "index_aligned": len(self.layer.cards)
                == len(self.index.cards),
                "layer_stats": self.layer.stats(),
                "judge_stats": self.judge.stats(),
                "due_rechecks": len(due),
                "audit_rows": len(self.audit)}

    # ---- 检查点 / 恢复 ----
    def checkpoint(self):
        snap = {"cards": list(self.layer.cards.values()),
                "judgments": self.judge.judgments,
                "audit": self.audit}
        body = json.dumps(snap, ensure_ascii=False, sort_keys=True)
        return {"sha256": hashlib.sha256(body.encode()).hexdigest(),
                "body": body}

    @classmethod
    def restore(cls, pack):
        body = pack.get("body", "")
        if hashlib.sha256(body.encode()).hexdigest() != pack.get("sha256"):
            raise Semantic5Error("checkpoint hash mismatch; refuse restore")
        snap = json.loads(body)
        p = cls()
        for card in snap["cards"]:
            p.layer.cards[card["card_id"]] = card
            p.layer._by_hash[card["content_hash"]] = card["card_id"]
            p.index.add(card)
        p.judge.judgments = snap["judgments"]
        for j in snap["judgments"]:
            for cid in j["cards"]:
                p._card_judgment[cid] = j
        p.audit = snap["audit"]
        p._log("restore", f"cards={len(snap['cards'])}")
        return p

    # ---- 审计排水 ----
    def audit_drain(self):
        rows = []
        for i, a in enumerate(self.audit[self._drain_cursor:],
                              start=self._drain_cursor):
            rows.append({"event_id": f"semantic5:{i}", **a})
        self._drain_cursor = len(self.audit)
        return rows
