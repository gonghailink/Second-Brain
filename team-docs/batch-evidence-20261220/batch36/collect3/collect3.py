"""采集引擎三 · 调度/补采/健康/隔离复核/目录卡样机（五线三十六批第4线，2026-12-20）

承 batch32/collect1（登记/档键/写闸/新鲜度）+ batch34/collect2（质检/修订/隔离/重试），
本层不重写前两层，import 真实物串联，补其待补面：
- 到期判定 due：按节律算谁该采、逾期倍数排序（缺信号=never 优先，不编造上次成功）
- 补采计划 backfill：缺档枚举、已认领档排除、未来档不补、单次上限防补采风暴打爆写闸
- 全链跑批 run_slot：claim(collect1) -> retry+ingest(collect2) -> 健康记账，逐源隔离
- 源健康分：成功/失败/隔离/修订四账合成，样本不足判待补不给假分
- 隔离复核：人工批准才入湖、拒绝留痕，AI 不得终裁（承客服风控口径）
- 目录卡 catalogue：只出指针（计数/最新时戳/哈希/新鲜度/判定），原文不入卡
  （承「大脑调度不储存」）；密钥形态拒绝
- D1 预算估算：带假设标签，对处置一档（读 3.5M/写 70k）判定，不预支硬顶缓冲

不接真源、不写 D1、不部署。十七类真名未编，category 只留位。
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
for _p in (_HERE.parents[2] / "batch32" / "collect1",
           _HERE.parents[2] / "batch34" / "collect2"):
    if str(_p) not in sys.path:
        sys.path.insert(0, str(_p))

from collect1 import CollectEngine, Source, slot_key, SECRET_LIKE  # noqa: E402
from collect2 import Collect2, Point  # noqa: E402

READ_BUDGET = 3_500_000     # 处置一档可发预算（batch27 d1-budget）
WRITE_BUDGET = 70_000
MIN_HEALTH_SAMPLES = 3      # 少于此样本健康分判待补，不编造


def slot_starts(start: datetime, end: datetime):
    """枚举 [start,end] 内北京 08/20 档起点（CST aware）。"""
    cur = start.astimezone(CST).replace(minute=0, second=0, microsecond=0)
    cur = cur.replace(hour=8 if cur.hour < 20 else 20)
    if cur < start.astimezone(CST):
        cur += timedelta(hours=12)
    while cur <= end.astimezone(CST):
        yield cur
        cur += timedelta(hours=12)


@dataclass
class Collect3:
    engine: CollectEngine = field(default_factory=CollectEngine)
    lake2: Collect2 = field(default_factory=Collect2)
    stats: dict = field(default_factory=dict)      # source -> 四账
    reviews: list = field(default_factory=list)    # 隔离复核留痕
    audit: list = field(default_factory=list)      # 哈希链

    # --- 登记（透传 collect1 护栏） ---
    def register(self, src: Source) -> Source:
        self.engine.register(src)
        self.stats[src.name] = {"ok": 0, "failed": 0, "quarantined": 0, "revised": 0}
        return src

    def _audit(self, ev: str, **kw) -> None:
        prev = self.audit[-1]["hash"] if self.audit else "0" * 16
        body = {"ev": ev, **kw, "prev": prev}
        body["hash"] = hashlib.sha256(
            json.dumps(body, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]
        self.audit.append(body)

    def verify_audit(self) -> bool:
        prev = "0" * 16
        for row in self.audit:
            if row["prev"] != prev:
                return False
            body = {k: v for k, v in row.items() if k != "hash"}
            if hashlib.sha256(json.dumps(body, sort_keys=True,
                                         ensure_ascii=False).encode()).hexdigest()[:16] != row["hash"]:
                return False
            prev = row["hash"]
        return True

    # --- 到期判定：never 最优先，其次逾期倍数高者 ---
    def due_sources(self, now: datetime) -> list:
        fresh = self.engine.freshness(now)
        out = []
        for name, src in self.engine.sources.items():
            if not src.enabled:
                continue
            last = self.engine.last_success.get(name)
            if last is None:
                out.append({"source": name, "state": "never", "overdue_ratio": None})
            else:
                ratio = (now - last).total_seconds() / 3600 / src.cadence_hours
                if ratio >= 1.0:
                    out.append({"source": name, "state": fresh[name],
                                "overdue_ratio": round(ratio, 4)})
        out.sort(key=lambda r: (r["state"] != "never", -(r["overdue_ratio"] or 0)))
        return out

    # --- 补采计划：缺档枚举，已认领排除，未来不补，上限防风暴 ---
    def backfill_plan(self, source: str, start: datetime, end: datetime,
                      now: datetime, max_slots: int = 14) -> dict:
        if source not in self.engine.sources:
            raise KeyError(source)
        if max_slots <= 0:
            raise ValueError("max_slots must be positive")
        end = min(end, now)                      # 未来档不补
        missing, claimed = [], 0
        for t in slot_starts(start, end):
            key = slot_key(t)
            if (key, source) in self.engine.claimed:
                claimed += 1
            else:
                missing.append(key)
        return {"source": source, "missing": missing[:max_slots],
                "missing_total": len(missing), "already_claimed": claimed,
                "truncated": len(missing) > max_slots}

    # --- 全链跑批：claim -> retry -> ingest -> 健康记账，逐源隔离 ---
    def run_slot(self, fetchers: dict, now: datetime, trigger: str = "primary",
                 sleeper=lambda s: None) -> dict:
        results = {}
        for name, fetch in fetchers.items():
            c = self.engine.claim(name, now, trigger)
            if not c["ok"]:
                results[name] = {"status": "skipped", **c}
                continue
            r = self.lake2.fetch_with_retry(fetch, sleeper=sleeper)
            if r["status"] != "ok":
                self.stats[name]["failed"] += 1
                self._audit("source_failed", source=name, slot=c["slot"])
                results[name] = {"status": "failed", "error": r["error"], "tries": r["tries"]}
                continue
            ing = self.lake2.ingest(r["points"], now)
            self.engine.writes_today += ing["written"] + ing["revised"]
            self.engine.last_success[name] = now
            self.stats[name]["ok"] += 1
            self.stats[name]["quarantined"] += ing["quarantined"]
            self.stats[name]["revised"] += ing["revised"]
            self._audit("slot_done", source=name, slot=c["slot"], **ing)
            results[name] = {"status": "ok", "slot": c["slot"],
                             "gate": self.engine.gate(), **ing}
        return results

    # --- 源健康分：样本不足待补；隔离/修订扣分，失败重扣 ---
    def health(self, source: str) -> dict:
        s = self.stats[source]
        runs = s["ok"] + s["failed"]
        if runs < MIN_HEALTH_SAMPLES:
            return {"source": source, "verdict": "待补", "score": None,
                    "reason": f"samples {runs}<{MIN_HEALTH_SAMPLES}", **s}
        score = 100.0
        score -= 40 * s["failed"] / runs
        seen = max(s["ok"], 1)
        score -= min(30, 10 * s["quarantined"] / seen)
        score -= min(15, 5 * s["revised"] / seen)
        score = round(max(score, 0.0), 2)
        verdict = "过" if score >= 80 else ("待补" if score >= 50 else "不过")
        return {"source": source, "verdict": verdict, "score": score, **s}

    # --- 隔离复核：人工终裁，AI 拒绝；批准入湖、拒绝留痕，均不删原隔离记录 ---
    def review_quarantine(self, index: int, approve: bool, reviewer: str,
                          reviewer_role: str = "human") -> dict:
        if reviewer_role != "human":
            raise PermissionError("quarantine final review must be human")
        if not (0 <= index < len(self.lake2.quarantine)):
            raise IndexError(index)
        item = self.lake2.quarantine[index]
        if item.get("reviewed"):
            return {"ok": False, "reason": "already_reviewed"}
        item["reviewed"] = "approved" if approve else "rejected"
        item["reviewer"] = reviewer
        written = 0
        if approve:
            p = Point(**item["point"])
            key = (p.source, p.metric, p.ts)
            if key not in self.lake2.lake:
                self.lake2.lake[key] = p
                self.lake2.writes += 1
                self.engine.writes_today += 1
                written = 1
        self.reviews.append({"index": index, "approve": approve, "reviewer": reviewer,
                             "reason": item["reason"], "written": written})
        self._audit("quarantine_review", index=index, approve=approve, reviewer=reviewer)
        return {"ok": True, "written": written, "reason": item["reason"]}

    # --- 目录卡：指针 only，原文/值不入卡，密钥形态拒绝 ---
    def catalogue_cards(self, now: datetime) -> list:
        fresh = self.engine.freshness(now)
        cards = []
        groups: dict = {}
        for (s, m, ts), p in self.lake2.lake.items():
            groups.setdefault((s, m), []).append((ts, p))
        for (s, m), pts in sorted(groups.items()):
            pts.sort(key=lambda x: x[0])
            blob = json.dumps([(ts, p.value) for ts, p in pts], sort_keys=True)
            card = {"source": s, "metric": m, "points": len(pts),
                    "latest_ts": pts[-1][0], "freshness": fresh.get(s, "never"),
                    "health_verdict": self.health(s)["verdict"] if s in self.stats else "待补",
                    "sha256": hashlib.sha256(blob.encode()).hexdigest(),
                    "category": pts[-1][1].category,   # 十七类真名待正本，只留位
                    "country": pts[-1][1].country,
                    "original_lang": pts[-1][1].original_lang}
            if SECRET_LIKE.search(json.dumps(card, ensure_ascii=False)):
                raise ValueError("secret-like content rejected from catalogue card")
            cards.append(card)
        return cards

    # --- D1 预算估算：假设带标签，对处置一档判定，不预支硬顶 ---
    def d1_budget_estimate(self, points_per_day: int, reads_per_point: int = 2,
                           index_writes_per_point: int = 1) -> dict:
        if points_per_day < 0:
            raise ValueError("points_per_day must be >= 0")
        writes = points_per_day * (1 + index_writes_per_point)
        reads = points_per_day * reads_per_point
        verdict = ("过" if writes <= WRITE_BUDGET and reads <= READ_BUDGET else "不过")
        return {"assumptions": {"points_per_day": points_per_day,
                                "reads_per_point": reads_per_point,
                                "index_writes_per_point": index_writes_per_point,
                                "note": "样机假设，生产按源实测替换"},
                "est_writes_day": writes, "est_reads_day": reads,
                "write_budget": WRITE_BUDGET, "read_budget": READ_BUDGET,
                "write_pct": round(writes / WRITE_BUDGET * 100, 4),
                "read_pct": round(reads / READ_BUDGET * 100, 4),
                "verdict": verdict}
