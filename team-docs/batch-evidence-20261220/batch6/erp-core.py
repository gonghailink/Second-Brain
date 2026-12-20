#!/usr/bin/env python3
"""ERP五账骨架 · 单一幂等写入口（本地原型，未部署）
五账: seat席位线程 / quota额度算力 / asset数据源引擎 / precedent判例命中率 / fund资金订单
统一事件字段: ledger, subject, event, value, evidence, idempotency_key, ts
幂等: 同 idempotency_key 重复写入不增行，返回 duplicate。
存储: 本地 JSONL（冷账本形态）；生产热层 D1 需先算读写预算，本文不接生产。
"""
import hashlib, json, sys, tempfile, os
from dataclasses import dataclass, asdict

LEDGERS = ("seat", "quota", "asset", "precedent", "fund")

@dataclass
class Event:
    ledger: str
    subject: str
    event: str
    value: float
    evidence: str
    idempotency_key: str
    ts: str

    def validate(self):
        if self.ledger not in LEDGERS:
            raise ValueError(f"unknown ledger: {self.ledger}")
        if not self.subject or not self.event or not self.idempotency_key:
            raise ValueError("subject/event/idempotency_key required")
        if not self.evidence:
            raise ValueError("evidence required: 无证据不入账")

def make_key(ledger, subject, event, ts):
    raw = f"{ledger}|{subject}|{event}|{ts}".encode()
    return hashlib.sha256(raw).hexdigest()[:24]

class ErpCore:
    def __init__(self, path):
        self.path = path
        self.keys = set()
        self.rows = []
        if os.path.exists(path):
            for line in open(path, encoding="utf-8"):
                if line.strip():
                    r = json.loads(line)
                    self.rows.append(r)
                    self.keys.add(r["idempotency_key"])

    def write(self, ev: Event):
        """单一幂等写入口。返回 (status, row) status=written|duplicate"""
        ev.validate()
        if ev.idempotency_key in self.keys:
            return "duplicate", None
        row = asdict(ev)
        with open(self.path, "a", encoding="utf-8") as f:
            f.write(json.dumps(row, ensure_ascii=False) + "\n")
        self.keys.add(ev.idempotency_key)
        self.rows.append(row)
        return "written", row

    def summary(self):
        out = {k: {"count": 0, "total": 0.0} for k in LEDGERS}
        for r in self.rows:
            out[r["ledger"]]["count"] += 1
            out[r["ledger"]]["total"] += float(r["value"])
        return out

def self_test():
    with tempfile.TemporaryDirectory() as d:
        p = os.path.join(d, "erp.jsonl")
        core = ErpCore(p)
        ts = "2026-12-20T11:25:00+08:00"
        # 五账各写一笔
        for led in LEDGERS:
            ev = Event(led, "test", "probe", 1.0, "self-test", make_key(led, "test", "probe", ts), ts)
            st, _ = core.write(ev)
            assert st == "written", led
        # 幂等: 重复写不增行
        ev = Event("quota", "test", "probe", 1.0, "self-test", make_key("quota", "test", "probe", ts), ts)
        st, _ = core.write(ev)
        assert st == "duplicate"
        assert len(core.rows) == 5
        # 无证据拒绝
        try:
            core.write(Event("fund", "x", "y", 0, "", "k1", ts)); assert False
        except ValueError:
            pass
        # 未知账拒绝
        try:
            core.write(Event("nope", "x", "y", 0, "e", "k2", ts)); assert False
        except ValueError:
            pass
        # 重开恢复幂等键
        core2 = ErpCore(p)
        st, _ = core2.write(ev)
        assert st == "duplicate" and len(core2.rows) == 5
        s = core2.summary()
        assert all(s[k]["count"] == 1 for k in LEDGERS)
        print("SELF_TEST PASS rows=5 duplicate_blocked=1 summary=" + json.dumps(s, ensure_ascii=False))
    return 0

if __name__ == "__main__":
    if "--self-test" in sys.argv:
        sys.exit(self_test())
    print(__doc__)
