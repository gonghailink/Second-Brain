"""采集引擎四 · 对账/适配/修值复核/自点火/检查点样机（五线三十八批第4线，2026-12-20）

承 batch32/collect1（登记/档键/写闸）+ batch34/collect2（质检/修订/隔离）
+ batch36/collect3（调度/补采/健康/复核/目录卡），import 真实物串联不重写，
补 collect3 待补面中可本地样机化者：
- 逐源登记对账：期望清单（调用方给，不编造 25 源真名）vs 已登记，
  缺失/多余/禁用/门不符/节律不符逐项报，判定过/不过/待补
- fetcher 适配契约：原始行 dict/tuple 归一化为 Point，缺字段/密钥形态拒绝，
  country/original_lang 只透传不推断；单源超时预算标记 over_budget 不拖整批
- 隔离修值复核：人工先修值再复检（collect2.check），复检不过不入湖，
  原隔离记录保留、AI 不得终裁（承 collect3 复核口径）
- 健康权重校准建议：标注样本算误报/漏报，只建议永不自动改权重，样本不足待补
- scheduled 自点火计划：到期档单触发认领、主路未失效备路拦、正路陈旧才许备路、
  漏档补点火上限防风暴；只出计划与认领锁，不真挂 cron
- 全状态检查点：engine+lake2+stats+reviews+audit 包哈希，篡改拒恢复，
  恢复后同档重放幂等（已认领档不双点、已有点 0 写入延续）
- D1 按源预算分配：处置一档写预算按预估点数分摊，超分摊逐源标记，
  假设带标签，不预支硬顶缓冲
- 审计排水：确定性 event_id + 游标增量幂等（承统一账本口径）

不接真源、不写 D1、不挂 cron、不部署。十七类真名未编，category 只留位。
"""
from __future__ import annotations

import hashlib
import json
import sys
import time
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from pathlib import Path

CST = timezone(timedelta(hours=8))
_HERE = Path(__file__).resolve()
for _p in (_HERE.parents[2] / "batch32" / "collect1",
           _HERE.parents[2] / "batch34" / "collect2",
           _HERE.parents[2] / "batch36" / "collect3"):
    if str(_p) not in sys.path:
        sys.path.insert(0, str(_p))

from collect1 import Source, slot_key, SECRET_LIKE  # noqa: E402
from collect2 import Point  # noqa: E402
from collect3 import Collect3, WRITE_BUDGET, READ_BUDGET  # noqa: E402

MIN_CALIBRATION_SAMPLES = 10   # 少于此校准判待补，不给假建议
PRIMARY_STALE_HOURS = 13.0     # 正路超一档+1h 无成功才许备路点火（样机值待定版）
MAX_CATCHUP_SLOTS = 4          # 漏档补点火上限，防风暴打爆写闸


def _hash(obj) -> str:
    return hashlib.sha256(json.dumps(obj, sort_keys=True,
                                     ensure_ascii=False).encode()).hexdigest()


@dataclass
class Collect4:
    core: Collect3 = field(default_factory=Collect3)
    ignition_claims: set = field(default_factory=set)   # (slot, trigger) 单触发锁

    # --- 登记透传 ---
    def register(self, src: Source) -> Source:
        return self.core.register(src)

    # --- 逐源登记对账：期望清单由调用方给，缺清单判待补不编造 ---
    def registry_reconcile(self, expected: list | None) -> dict:
        if not expected:
            return {"verdict": "待补", "reason": "expected_manifest_missing",
                    "registered": sorted(self.core.engine.sources)}
        exp = {e["name"]: e for e in expected}
        reg = self.core.engine.sources
        missing = sorted(set(exp) - set(reg))
        extra = sorted(set(reg) - set(exp))
        disabled, door_mismatch, cadence_mismatch = [], [], []
        for name in sorted(set(exp) & set(reg)):
            src, e = reg[name], exp[name]
            if not src.enabled:
                disabled.append(name)
            if e.get("door") and e["door"] != src.door:
                door_mismatch.append({"source": name, "expected": e["door"],
                                      "actual": src.door})
            if e.get("cadence_hours") and float(e["cadence_hours"]) != float(src.cadence_hours):
                cadence_mismatch.append({"source": name,
                                         "expected": e["cadence_hours"],
                                         "actual": src.cadence_hours})
        ok = not (missing or extra or disabled or door_mismatch or cadence_mismatch)
        return {"verdict": "过" if ok else "不过", "expected": len(exp),
                "registered": len(reg), "missing": missing, "extra": extra,
                "disabled": disabled, "door_mismatch": door_mismatch,
                "cadence_mismatch": cadence_mismatch}

    # --- fetcher 适配契约：原始行归一化，坏行带因拒绝不静默吞 ---
    def adapt_rows(self, source: str, rows: list) -> dict:
        if source not in self.core.engine.sources:
            raise KeyError(source)
        points, rejected = [], []
        for i, row in enumerate(rows):
            try:
                if isinstance(row, dict):
                    if SECRET_LIKE.search(json.dumps(row, ensure_ascii=False)):
                        raise ValueError("secret_like_rejected")
                    metric, ts, value = row["metric"], row["ts"], row["value"]
                    kw = {k: row.get(k, "") for k in
                          ("unit", "country", "original_lang", "category")}
                elif isinstance(row, (tuple, list)) and len(row) >= 3:
                    metric, ts, value = row[0], row[1], row[2]
                    kw = {"unit": row[3] if len(row) > 3 else ""}
                else:
                    raise ValueError("bad_row_shape")
                if not isinstance(value, (int, float)) or isinstance(value, bool):
                    raise ValueError("value_not_number")
                points.append(Point(source=source, metric=str(metric),
                                    ts=str(ts), value=float(value), **kw))
            except (KeyError, TypeError, ValueError) as e:
                rejected.append({"index": i, "reason": str(e) or type(e).__name__})
        return {"points": points, "rejected": rejected}

    # --- 单源适配跑批：超时预算只标记，逐源隔离承 collect3 ---
    def run_adapted(self, raw_fetchers: dict, now: datetime,
                    trigger: str = "primary", budget_ms: float = 30_000,
                    clock=time.monotonic) -> dict:
        adapted, adapt_report = {}, {}
        for name, fetch in raw_fetchers.items():
            def _make(name=name, fetch=fetch):
                def _fetch():
                    t0 = clock()
                    rows = fetch()
                    elapsed_ms = (clock() - t0) * 1000
                    r = self.adapt_rows(name, rows)
                    adapt_report[name] = {"rejected": r["rejected"],
                                          "elapsed_ms": round(elapsed_ms, 3),
                                          "over_budget": elapsed_ms > budget_ms}
                    return r["points"]
                return _fetch
            adapted[name] = _make()
        results = self.core.run_slot(adapted, now, trigger=trigger)
        for name, res in results.items():
            if name in adapt_report:
                res.update(adapt_report[name])
        return results

    # --- 隔离修值复核：人工修值 -> 复检 -> 才入湖；原记录保留 ---
    def review_quarantine_fixed(self, index: int, fixed: dict, reviewer: str,
                                reviewer_role: str = "human",
                                now: datetime | None = None) -> dict:
        if reviewer_role != "human":
            raise PermissionError("quarantine final review must be human")
        if not (0 <= index < len(self.core.lake2.quarantine)):
            raise IndexError(index)
        item = self.core.lake2.quarantine[index]
        if item.get("reviewed"):
            return {"ok": False, "reason": "already_reviewed"}
        merged = {**item["point"], **fixed}
        if SECRET_LIKE.search(json.dumps(merged, ensure_ascii=False)):
            return {"ok": False, "reason": "secret_like_rejected"}
        p = Point(**merged)
        reason = self.core.lake2.check(p, now or datetime.now(CST))
        if reason != "ok":
            return {"ok": False, "reason": f"recheck_failed:{reason}"}
        item["reviewed"] = "approved_fixed"
        item["reviewer"] = reviewer
        item["fixed_point"] = merged          # 原 point 不动，修订留痕
        key = (p.source, p.metric, p.ts)
        written = 0
        if key not in self.core.lake2.lake:
            self.core.lake2.lake[key] = p
            self.core.lake2.writes += 1
            self.core.engine.writes_today += 1
            written = 1
            if p.unit:
                self.core.lake2.units.setdefault((p.source, p.metric), p.unit)
        self.core.reviews.append({"index": index, "approve": True,
                                  "reviewer": reviewer, "fixed": True,
                                  "reason": item["reason"], "written": written})
        self.core._audit("quarantine_review_fixed", index=index, reviewer=reviewer)
        return {"ok": True, "written": written, "reason": item["reason"]}

    # --- 健康权重校准：只建议不自动改，样本不足待补 ---
    def health_calibration(self, labeled: list) -> dict:
        """labeled: [{score, bad: bool}] 人工标注源好坏 vs 健康分。"""
        if len(labeled) < MIN_CALIBRATION_SAMPLES:
            return {"verdict": "待补", "samples": len(labeled),
                    "reason": f"samples<{MIN_CALIBRATION_SAMPLES}",
                    "auto_apply": False}
        for threshold in (50, 60, 70, 80, 90):
            fp = sum(1 for x in labeled if x["score"] < threshold and not x["bad"])
            fn = sum(1 for x in labeled if x["score"] >= threshold and x["bad"])
            if threshold == 50 or fp + fn < best[1] + best[2]:
                best = (threshold, fp, fn)
        return {"verdict": "过", "samples": len(labeled),
                "suggested_threshold": best[0], "false_alarm": best[1],
                "missed_bad": best[2], "auto_apply": False,
                "note": "只建议，权重/阈值改动须人工定版"}

    # --- scheduled 自点火计划：单触发锁 + 备路闸 + 补点火上限 ---
    def ignition_plan(self, now: datetime, trigger: str = "primary",
                      missed_slots: list | None = None) -> dict:
        slot = slot_key(now)
        if trigger == "fallback" and self.core.engine.primary_active:
            last = max(self.core.engine.last_success.values(), default=None)
            stale = last is None or (now - last) > timedelta(hours=PRIMARY_STALE_HOURS)
            if not stale:
                return {"ok": False, "reason": "primary_active_fallback_blocked",
                        "slot": slot}
        if (slot, trigger) in self.ignition_claims or \
                any(s == slot for s, _ in self.ignition_claims):
            return {"ok": False, "reason": "slot_already_ignited", "slot": slot}
        self.ignition_claims.add((slot, trigger))
        catchup = [s for s in (missed_slots or []) if s < slot][:MAX_CATCHUP_SLOTS]
        due = self.core.due_sources(now)
        self.core._audit("ignition", slot=slot, trigger=trigger,
                         due=len(due), catchup=len(catchup))
        return {"ok": True, "slot": slot, "trigger": trigger,
                "fallback": trigger == "fallback", "due": due,
                "catchup_slots": catchup,
                "catchup_truncated": len(missed_slots or []) > len(catchup)}

    # --- D1 按源预算分配：假设带标签，超分摊标记不预支硬顶 ---
    def d1_budget_by_source(self, est_points: dict,
                            writes_per_point: int = 2,
                            reads_per_point: int = 2) -> dict:
        total_pts = sum(est_points.values())
        est_writes = total_pts * writes_per_point
        est_reads = total_pts * reads_per_point
        per_source = {}
        for name, pts in sorted(est_points.items()):
            share = (pts / total_pts) if total_pts else 0
            per_source[name] = {
                "est_points_day": pts,
                "est_writes_day": pts * writes_per_point,
                "write_share_pct": round(share * 100, 4),
                "registered": name in self.core.engine.sources}
        verdict = "过" if est_writes <= WRITE_BUDGET and est_reads <= READ_BUDGET else "不过"
        return {"assumptions": {"writes_per_point": writes_per_point,
                                "reads_per_point": reads_per_point,
                                "note": "样机假设，生产按源实测替换"},
                "est_writes_day": est_writes, "est_reads_day": est_reads,
                "write_budget": WRITE_BUDGET, "read_budget": READ_BUDGET,
                "write_pct": round(est_writes / WRITE_BUDGET * 100, 4),
                "per_source": per_source, "verdict": verdict}

    # --- 全状态检查点/恢复：包哈希，篡改拒恢复 ---
    def checkpoint(self) -> str:
        eng = self.core.engine
        state = {
            "sources": [s.__dict__ for s in eng.sources.values()],
            "claimed": sorted(eng.claimed),
            "points": sorted(eng.points),
            "writes_today": eng.writes_today,
            "last_success": {k: v.isoformat() for k, v in eng.last_success.items()},
            "ledger": eng.ledger, "primary_active": eng.primary_active,
            "lake2": json.loads(self.core.lake2.checkpoint()),
            "history": {f"{s}|{m}|{t}": v for (s, m, t), v in
                        self.core.lake2.history.items()},
            "stats": self.core.stats, "reviews": self.core.reviews,
            "audit": self.core.audit,
            "ignition_claims": sorted(self.ignition_claims),
        }
        return json.dumps({"state": state, "sha256": _hash(state)},
                          ensure_ascii=False, sort_keys=True)

    @classmethod
    def restore(cls, blob: str) -> "Collect4":
        pkg = json.loads(blob)
        if _hash(pkg["state"]) != pkg.get("sha256"):
            raise ValueError("checkpoint hash mismatch: tampered or corrupt")
        s = pkg["state"]
        from collect2 import Collect2
        core = Collect3()
        for d in s["sources"]:
            core.register(Source(**d))
        eng = core.engine
        eng.claimed = {tuple(x) for x in s["claimed"]}
        eng.points = {tuple(x) for x in s["points"]}
        eng.writes_today = s["writes_today"]
        eng.last_success = {k: datetime.fromisoformat(v)
                            for k, v in s["last_success"].items()}
        eng.ledger = s["ledger"]
        eng.primary_active = s["primary_active"]
        core.lake2 = Collect2.restore(json.dumps(s["lake2"], ensure_ascii=False))
        core.lake2.history = {tuple(k.split("|", 2)): v
                              for k, v in s["history"].items()}
        core.stats = s["stats"]
        core.reviews = s["reviews"]
        core.audit = s["audit"]
        if not core.verify_audit():
            raise ValueError("audit chain broken in checkpoint")
        return cls(core=core,
                   ignition_claims={tuple(x) for x in s["ignition_claims"]})

    # --- 审计排水：确定性 event_id，游标增量幂等 ---
    def audit_drain(self, cursor: int = 0) -> dict:
        rows = []
        for i, row in enumerate(self.core.audit):
            if i < cursor:
                continue
            rows.append({"event_id": f"collect:{i}:{row['hash']}",
                         "ev": row["ev"], "hash": row["hash"],
                         "prev": row["prev"]})
        return {"rows": rows, "next_cursor": len(self.core.audit)}
