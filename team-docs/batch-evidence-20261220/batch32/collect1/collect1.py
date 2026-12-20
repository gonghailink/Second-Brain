"""采集引擎一 · 核心样机（五线三十二批第4线，2026-12-20）

口径来源（本地正本/前批实查）：
- aladdin-daily 12h 档（北京 08:00/20:00），25 源逐源独立 invocation（batch21/aladdin-fallback.md）
- 引擎已有点 0 写入：INSERT...WHERE NOT EXISTS（AGENTS 2026-11-28）
- D1 写闸：70k 预警 / 90k 熔断，熔断只停派生写（AGENTS 2026-11-28）
- 防双点：档键幂等 + 单触发源 + fallback 分账标记（batch21 备路稿/GBA 防双点 v2 同构）
- 密钥值永不入登记：只登记名字/指纹引用（团队凭证纪律）

本样机只做引擎核心账本（登记/档键/去重/写闸/逐源隔离/新鲜度），
不接真源、不写 D1、不部署。真源接入与 D1 化待施工单。
"""
from __future__ import annotations

import hashlib
import re
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone

CST = timezone(timedelta(hours=8))
WRITE_WARN = 70_000
WRITE_FUSE = 90_000
SECRET_LIKE = re.compile(r"(sk-|ghp_|github_pat_|AKIA|-----BEGIN|password\s*=|token\s*=\s*\S{8,})", re.I)
DOORS = {"official_api", "rss", "sitemap", "open_data", "mcp", "manual"}


def slot_key(now: datetime) -> str:
    """北京日期+时档键：08 档覆盖 [08,20)，20 档覆盖 [20,次日08)。"""
    local = now.astimezone(CST)
    if local.hour < 8:
        local -= timedelta(days=1)
        return f"{local:%Y-%m-%d}T20"
    return f"{local:%Y-%m-%d}T{'08' if local.hour < 20 else '20'}"


@dataclass
class Source:
    name: str
    cadence_hours: float
    door: str = "official_api"
    category: str = ""          # 十七类真名待正本（batch16 待补），此处只留位不编名
    enabled: bool = True
    key_ref: str = ""           # 只许名字/指纹引用，值拒绝


@dataclass
class CollectEngine:
    sources: dict = field(default_factory=dict)
    claimed: set = field(default_factory=set)       # (slot, source)
    points: set = field(default_factory=set)        # (source, metric, ts)
    writes_today: int = 0
    last_success: dict = field(default_factory=dict)
    ledger: list = field(default_factory=list)
    primary_active: bool = True   # 正路（Actions）是否生效；备路启用前须确认正路失效

    # --- 登记 ---
    def register(self, src: Source) -> Source:
        if src.name in self.sources:
            raise ValueError(f"duplicate source: {src.name}")
        if src.door not in DOORS:
            raise ValueError(f"unknown door: {src.door}")
        if src.cadence_hours <= 0:
            raise ValueError("cadence must be positive")
        if SECRET_LIKE.search(src.key_ref or ""):
            raise ValueError("secret value rejected: register name/fingerprint only")
        self.sources[src.name] = src
        return src

    # --- 档键幂等 + 单触发源 ---
    def claim(self, source: str, now: datetime, trigger: str = "primary") -> dict:
        if source not in self.sources:
            raise KeyError(source)
        if not self.sources[source].enabled:
            return {"ok": False, "reason": "disabled"}
        if trigger == "fallback" and self.primary_active:
            return {"ok": False, "reason": "primary_active_fallback_blocked"}
        key = (slot_key(now), source)
        if key in self.claimed:
            return {"ok": False, "reason": "slot_already_claimed", "slot": key[0]}
        self.claimed.add(key)
        self.ledger.append({"ev": "claim", "slot": key[0], "source": source,
                            "trigger": trigger, "fallback": trigger == "fallback"})
        return {"ok": True, "slot": key[0], "fallback": trigger == "fallback"}

    # --- 写闸 ---
    def gate(self) -> str:
        if self.writes_today >= WRITE_FUSE:
            return "fuse"
        if self.writes_today >= WRITE_WARN:
            return "warn"
        return "ok"

    # --- 入湖去重：已有点 0 写入；熔断只停派生写 ---
    def ingest(self, source: str, pts: list, derived: bool = False) -> dict:
        if derived and self.gate() == "fuse":
            self.ledger.append({"ev": "derived_blocked", "source": source, "n": len(pts)})
            return {"written": 0, "skipped_existing": 0, "blocked": len(pts), "gate": "fuse"}
        written = skipped = 0
        for metric, ts, _value in pts:
            k = (source, metric, ts)
            if k in self.points:
                skipped += 1            # 已有点：0 写入
            else:
                self.points.add(k)
                written += 1
        self.writes_today += written
        return {"written": written, "skipped_existing": skipped,
                "blocked": 0, "gate": self.gate()}

    # --- 逐源隔离跑批：一源失败不拖整批 ---
    def run_batch(self, fetchers: dict, now: datetime, trigger: str = "primary") -> dict:
        results = {}
        for name, fetch in fetchers.items():
            c = self.claim(name, now, trigger)
            if not c["ok"]:
                results[name] = {"status": "skipped", **c}
                continue
            try:
                pts = fetch()
            except Exception as e:  # 逐源隔离
                results[name] = {"status": "failed", "error": type(e).__name__}
                self.ledger.append({"ev": "source_failed", "source": name,
                                    "error": type(e).__name__})
                continue
            r = self.ingest(name, pts)
            self.last_success[name] = now
            results[name] = {"status": "ok", **r}
        return results

    # --- 新鲜度：超 1.5×节律未成功 = stale（缺信号当证据） ---
    def freshness(self, now: datetime) -> dict:
        out = {}
        for name, src in self.sources.items():
            last = self.last_success.get(name)
            if last is None:
                out[name] = "never"
            elif now - last > timedelta(hours=src.cadence_hours * 1.5):
                out[name] = "stale"
            else:
                out[name] = "fresh"
        return out

    def fingerprint(self, value: str) -> str:
        return hashlib.sha256(value.encode()).hexdigest()[:12]
