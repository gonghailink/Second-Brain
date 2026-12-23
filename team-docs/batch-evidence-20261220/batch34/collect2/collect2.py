"""采集引擎二 · 入湖质检与修订层样机（五线三十四批第4线，2026-12-20）

承 batch32/collect1（登记/档键/去重/写闸/逐源隔离/新鲜度），本层补其待补面：
- 修订检出：同点异值不静默覆盖，记 revision 事件（假数据变真：修订本身是证据）
- 入湖质检：NaN/Inf/未来时戳/单位不符/量级跳变 -> 隔离区，不入湖不丢弃
- 原文坐标：country / original_lang 分开登记不推断（全语言分析口径）
- 抓取重试：指数退避（注入 sleeper，测试不真睡），重试耗尽逐源隔离
- 双路对照：同指标两源背离标记，官方不默认真（阿拉丁 x 语义双路同构）
- 检查点：状态导出/恢复，恢复后重放幂等（已有点 0 写入延续）
- 货架清单：计数/修订/隔离/哈希汇总，供 GitHub 货架目录卡指针

不接真源、不写 D1、不部署。十七类真名未编，category 只留位。
"""
from __future__ import annotations

import hashlib
import json
import math
import statistics
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone

CST = timezone(timedelta(hours=8))
JUMP_RATIO = 5.0        # 相对基线中位数倍数阈值（样机值，生产按源定版）
DIVERGE_PCT = 20.0      # 双路背离阈值%（行业聚合暂定值同源，待定版）


@dataclass
class Point:
    source: str
    metric: str
    ts: str                 # 数据时戳 ISO 日期/时刻，原样保留
    value: float
    unit: str = ""
    country: str = ""       # 与 original_lang 分开登记，互不推断
    original_lang: str = ""
    category: str = ""      # 十七类真名待正本，只留位


@dataclass
class Collect2:
    lake: dict = field(default_factory=dict)        # (source,metric,ts) -> Point
    history: dict = field(default_factory=dict)     # key -> [旧值,...] 修订链
    revisions: list = field(default_factory=list)
    quarantine: list = field(default_factory=list)
    units: dict = field(default_factory=dict)       # (source,metric) -> 首见单位
    writes: int = 0

    def _baseline(self, source: str, metric: str):
        vals = [p.value for (s, m, _), p in self.lake.items()
                if s == source and m == metric]
        return statistics.median(vals) if len(vals) >= 3 else None

    def check(self, p: Point, now: datetime) -> str:
        """返回 ok 或隔离原因。质检不过入隔离区留痕，不静默丢。"""
        if not isinstance(p.value, (int, float)) or math.isnan(p.value) or math.isinf(p.value):
            return "non_finite"
        try:
            ts = datetime.fromisoformat(p.ts.replace("Z", "+00:00"))
            if ts.tzinfo is None:
                ts = ts.replace(tzinfo=CST)
        except ValueError:
            return "bad_ts"
        if ts > now + timedelta(days=1):
            return "future_ts"
        known_unit = self.units.get((p.source, p.metric))
        if known_unit and p.unit and p.unit != known_unit:
            return "unit_mismatch"
        base = self._baseline(p.source, p.metric)
        if base not in (None, 0) and abs(p.value) > abs(base) * JUMP_RATIO:
            return "magnitude_jump"
        return "ok"

    def ingest(self, pts: list, now: datetime) -> dict:
        written = skipped = revised = quarantined = 0
        for p in pts:
            reason = self.check(p, now)
            if reason != "ok":
                self.quarantine.append({"point": p.__dict__.copy(), "reason": reason})
                quarantined += 1
                continue
            if p.unit:
                self.units.setdefault((p.source, p.metric), p.unit)
            key = (p.source, p.metric, p.ts)
            old = self.lake.get(key)
            if old is None:
                self.lake[key] = p
                written += 1
                self.writes += 1
            elif old.value == p.value:
                skipped += 1            # 已有点同值：0 写入（collect1 口径延续）
            else:
                # 修订：旧值入链、新值入湖、事件留痕——修订方向本身是证据
                self.history.setdefault(key, []).append(old.value)
                self.revisions.append({"source": p.source, "metric": p.metric,
                                        "ts": p.ts, "old": old.value, "new": p.value,
                                        "delta_pct": (None if old.value == 0 else
                                                      round((p.value - old.value) / abs(old.value) * 100, 4))})
                self.lake[key] = p
                revised += 1
                self.writes += 1
        return {"written": written, "skipped_existing": skipped,
                "revised": revised, "quarantined": quarantined}

    def fetch_with_retry(self, fetch, max_tries: int = 3, base_delay: float = 1.0,
                         sleeper=lambda s: None) -> dict:
        """指数退避重试；sleeper 注入，样机/测试不真睡。耗尽返回 failed 不抛。"""
        delays = []
        for attempt in range(1, max_tries + 1):
            try:
                return {"status": "ok", "points": fetch(), "tries": attempt, "delays": delays}
            except Exception as e:
                if attempt == max_tries:
                    return {"status": "failed", "error": type(e).__name__,
                            "tries": attempt, "delays": delays}
                d = base_delay * (2 ** (attempt - 1))
                delays.append(d)
                sleeper(d)

    def cross_check(self, metric: str, ts: str, src_a: str, src_b: str) -> dict:
        """双路对照：任一路缺失=missing（缺信号当证据）；背离超阈标记，不判谁真。"""
        a = self.lake.get((src_a, metric, ts))
        b = self.lake.get((src_b, metric, ts))
        if a is None or b is None:
            return {"verdict": "missing", "a": None if a is None else a.value,
                    "b": None if b is None else b.value}
        denom = max(abs(a.value), abs(b.value), 1e-12)
        pct = abs(a.value - b.value) / denom * 100
        return {"verdict": "diverge" if pct > DIVERGE_PCT else "agree",
                "a": a.value, "b": b.value, "diff_pct": round(pct, 4)}

    def checkpoint(self) -> str:
        state = {"lake": [p.__dict__ for p in self.lake.values()],
                 "revisions": self.revisions, "quarantine": self.quarantine,
                 "units": {f"{s}|{m}": u for (s, m), u in self.units.items()},
                 "writes": self.writes}
        return json.dumps(state, ensure_ascii=False, sort_keys=True)

    @classmethod
    def restore(cls, blob: str) -> "Collect2":
        s = json.loads(blob)
        e = cls(revisions=s["revisions"], quarantine=s["quarantine"], writes=s["writes"])
        for d in s["lake"]:
            p = Point(**d)
            e.lake[(p.source, p.metric, p.ts)] = p
        e.units = {tuple(k.split("|", 1)): v for k, v in s["units"].items()}
        return e

    def shelf_manifest(self) -> dict:
        """货架清单：给 GitHub 货架目录卡的指针汇总，带内容哈希可对账。"""
        blob = self.checkpoint()
        sources = sorted({s for s, _, _ in self.lake})
        return {"points": len(self.lake), "sources": sources,
                "revisions": len(self.revisions), "quarantined": len(self.quarantine),
                "writes": self.writes,
                "sha256": hashlib.sha256(blob.encode()).hexdigest()}
