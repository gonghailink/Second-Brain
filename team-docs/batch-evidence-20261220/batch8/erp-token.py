#!/usr/bin/env python3
"""ERP token自动取数骨架（五线八批第3线，本地原型，未部署）

目的: 双账检查点 token 一侧自动取数，替代人工看截图。
诚实边界: 本机无 Muse 额度官方取数接口（2026-12-20 实查口径: token数取不到标待补不编），
故骨架做可插拔源适配器，取不到返回 None/待补，绝不编造 token 数。

源适配器（按序尝试，首个有数者胜）:
  1. FileSnapshotSource: 读 JSON 快照文件 {seat, ts, used_pct|used_tokens, pool, source}
     —— 掌舵人/六弟截图读数、未来官方接口落盘都走这道门。
  2. EnvSnapshotSource: 环境变量 ERP_TOKEN_JSON 同格式。
  3. NullSource: 恒待补（默认兜底）。

判定: delta(前后快照) x 实物增量 -> 真开发/空转/打转/待补
  token烧+实物>0=真开发; token平+实物0=空转; token烧+实物0=打转;
  token平+实物>0=待补核(可能缓存命中/读数迟到); token未知=待补。
入账: 有数时写 ERP quota 账（batch6/erp-core.py 单一幂等写入口），
  幂等键=seat+ts，重复取数不增行；无证据不入账沿用 erp-core 闸。
"""
import importlib.util, json, os, sys, tempfile
from dataclasses import dataclass, asdict

EPS_PCT = 0.1  # 百分点内视为 token 平（读数噪声）

@dataclass
class Snapshot:
    seat: str
    ts: str
    used_pct: float = None      # 周池已用百分比 0-100，取不到 None
    used_tokens: float = None   # 绝对数，取不到 None
    pool: str = "weekly"
    source: str = "unknown"     # screenshot|official|env|file|synthetic-self-test
    evidence: str = ""

    def validate(self):
        if not self.seat or not self.ts:
            raise ValueError("seat/ts required")
        if self.used_pct is not None and not (0 <= self.used_pct <= 100):
            raise ValueError(f"used_pct out of range: {self.used_pct}")
        if self.used_tokens is not None and self.used_tokens < 0:
            raise ValueError("used_tokens negative")
        if self.used_pct is None and self.used_tokens is None:
            raise ValueError("no token value: 待补不入账")

class FileSnapshotSource:
    name = "file"
    def __init__(self, path): self.path = path
    def fetch(self, seat):
        if not self.path or not os.path.exists(self.path):
            return None
        data = json.load(open(self.path, encoding="utf-8"))
        rows = data if isinstance(data, list) else [data]
        for r in rows:
            if r.get("seat") == seat:
                return Snapshot(**{k: r.get(k) for k in
                    ("seat","ts","used_pct","used_tokens","pool","source","evidence")
                    if r.get(k) is not None})
        return None

class EnvSnapshotSource:
    name = "env"
    def fetch(self, seat):
        raw = os.environ.get("ERP_TOKEN_JSON")
        if not raw:
            return None
        return _from_json_text(raw, seat)

def _from_json_text(raw, seat):
    data = json.loads(raw)
    rows = data if isinstance(data, list) else [data]
    for r in rows:
        if r.get("seat") == seat:
            return Snapshot(**{k: r.get(k) for k in
                ("seat","ts","used_pct","used_tokens","pool","source","evidence")
                if r.get(k) is not None})
    return None

class NullSource:
    name = "null"
    def fetch(self, seat): return None

def fetch_token(seat, sources):
    """按序取数，返回 (snapshot|None, source_name)。取不到=(None,'待补')"""
    for s in sources:
        try:
            snap = s.fetch(seat)
        except Exception:
            snap = None  # 源坏不编数，落下一源
        if snap is not None:
            return snap, s.name
    return None, "待补"

def delta_pct(prev, cur):
    """两快照 used_pct 差（百分点）；任一缺数返回 None。跨池不可比返回 None。"""
    if prev is None or cur is None:
        return None
    if prev.pool != cur.pool or prev.seat != cur.seat:
        return None
    if prev.used_pct is None or cur.used_pct is None:
        return None
    return round(cur.used_pct - prev.used_pct, 4)

def verdict(delta, artifact_increment):
    """双账判定。delta=None 或实物未知 -> 待补。"""
    if delta is None or artifact_increment is None:
        return "待补"
    burning = delta > EPS_PCT
    if burning and artifact_increment > 0: return "真开发"
    if not burning and artifact_increment == 0: return "空转"
    if burning and artifact_increment == 0: return "打转"
    return "待补核"  # token平但有实物: 缓存/迟到, 核读数时点

def load_erp_core():
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "batch6", "erp-core.py")
    spec = importlib.util.spec_from_file_location("erp_core", os.path.normpath(p))
    mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
    return mod

def write_quota(ledger_path, snap):
    """有数才入 quota 账；幂等键 seat+pool+ts，重复取数 duplicate 不增行。"""
    snap.validate()
    core_mod = load_erp_core()
    core = core_mod.ErpCore(ledger_path)
    value = snap.used_pct if snap.used_pct is not None else snap.used_tokens
    ev = core_mod.Event(
        ledger="quota", subject=snap.seat,
        event=f"token_snapshot:{snap.pool}", value=float(value),
        evidence=snap.evidence or f"source={snap.source}",
        idempotency_key=core_mod.make_key("quota", snap.seat, snap.pool, snap.ts),
        ts=snap.ts)
    return core.write(ev)[0]

def checkpoint(seat, prev, sources, artifact_increment, ledger_path=None):
    """一次双账检查点: 取数->delta->判定->(有数)入账。返回 dict 实数。"""
    cur, src = fetch_token(seat, sources)
    d = delta_pct(prev, cur)
    out = {"seat": seat, "source": src,
           "used_pct": cur.used_pct if cur else None,
           "delta_pct": d, "artifact_increment": artifact_increment,
           "verdict": verdict(d, artifact_increment), "ledger": "skipped"}
    if cur is not None and ledger_path:
        out["ledger"] = write_quota(ledger_path, cur)
    return out

def self_test():
    # 合成夹具, 标注 synthetic-self-test, 非真实 token 数
    with tempfile.TemporaryDirectory() as td:
        snap_file = os.path.join(td, "snap.json")
        ledger = os.path.join(td, "erp.jsonl")
        prev = Snapshot("liudi", "2026-12-20T10:00:00+08:00", used_pct=16.0,
                        source="synthetic-self-test", evidence="fixture")
        cur = {"seat": "liudi", "ts": "2026-12-20T12:00:00+08:00", "used_pct": 21.5,
               "pool": "weekly", "source": "synthetic-self-test", "evidence": "fixture"}
        json.dump([cur], open(snap_file, "w", encoding="utf-8"))
        srcs = [FileSnapshotSource(snap_file), EnvSnapshotSource(), NullSource()]
        # 1 烧+实物=真开发, 入账 written
        r = checkpoint("liudi", prev, srcs, artifact_increment=5, ledger_path=ledger)
        assert r["verdict"] == "真开发" and r["delta_pct"] == 5.5 and r["ledger"] == "written", r
        # 2 重复取数幂等 duplicate
        r2 = checkpoint("liudi", prev, srcs, artifact_increment=5, ledger_path=ledger)
        assert r2["ledger"] == "duplicate", r2
        # 3 平+无实物=空转; 烧+无实物=打转; 平+实物=待补核
        assert verdict(0.0, 0) == "空转"
        assert verdict(3.0, 0) == "打转"
        assert verdict(0.05, 2) == "待补核"
        # 4 取不到=待补不编数
        r3 = checkpoint("commander", None, [NullSource()], artifact_increment=3)
        assert r3["verdict"] == "待补" and r3["used_pct"] is None and r3["source"] == "待补", r3
        # 5 跨池不可比
        other = Snapshot("liudi", "2026-12-20T12:00:00+08:00", used_pct=0.0, pool="extra")
        assert delta_pct(prev, other) is None
        # 6 无数快照拒绝入账; 越界拒绝
        for bad in (Snapshot("x", "t"), Snapshot("x", "t", used_pct=101)):
            try:
                write_quota(ledger, bad); assert False
            except ValueError:
                pass
        # 7 env 源
        os.environ["ERP_TOKEN_JSON"] = json.dumps(
            {"seat": "commander", "ts": "2026-12-20T12:00:00+08:00", "used_pct": 50.0,
             "source": "synthetic-self-test", "evidence": "fixture"})
        try:
            snap, src = fetch_token("commander", [EnvSnapshotSource()])
            assert src == "env" and snap.used_pct == 50.0
        finally:
            del os.environ["ERP_TOKEN_JSON"]
        print("SELF_TEST PASS cases=7 verdicts=真开发/空转/打转/待补核/待补 "
              "delta=5.5 ledger=written+duplicate null_source=待补不编数")
    return 0

if __name__ == "__main__":
    if "--self-test" in sys.argv:
        sys.exit(self_test())
    # 默认: 无源配置时诚实待补
    seat = sys.argv[1] if len(sys.argv) > 1 else "commander"
    snap_file = os.environ.get("ERP_TOKEN_SNAPSHOT_FILE")
    print(json.dumps(checkpoint(seat, None,
          [FileSnapshotSource(snap_file), EnvSnapshotSource(), NullSource()], None),
          ensure_ascii=False))
