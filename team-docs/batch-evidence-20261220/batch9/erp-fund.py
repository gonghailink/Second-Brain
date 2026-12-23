#!/usr/bin/env python3
"""ERP 资金账空骨架（本地原型，未部署，不接真钱/支付）
对齐 batch6/erp-core.py fund 账：统一事件字段 + 单一幂等写入口 + 无证据不入账。
资金面只做结构：收入/支出/订单三类事件，余额派生计算不存死数。
生存线参照 pricing-survival-2026-12-20：裸奔线≈¥50/月、运营线≈¥300/月（建议值，非实账）。
待补：支付通道、算力价C、S实账、法律审核——未齐不接收款。
"""
import hashlib, json, os, sys, tempfile
from dataclasses import dataclass, asdict

KINDS = ("income", "expense", "order")
SURVIVAL = {"bare_monthly_cny": 50, "ops_monthly_cny": 300}  # 建议值标源，非实测


@dataclass
class FundEvent:
    kind: str          # income|expense|order
    subject: str       # 来源/用途/订单号
    amount_cny: float  # income/order 为正，expense 记正数支出
    evidence: str
    idempotency_key: str
    ts: str

    def validate(self):
        if self.kind not in KINDS:
            raise ValueError(f"unknown kind: {self.kind}")
        if not self.subject or not self.idempotency_key:
            raise ValueError("subject/idempotency_key required")
        if not self.evidence:
            raise ValueError("evidence required: 无证据不入账")
        if self.amount_cny < 0:
            raise ValueError("amount_cny must be >= 0, direction by kind")


def make_key(kind, subject, ts):
    return hashlib.sha256(f"fund|{kind}|{subject}|{ts}".encode()).hexdigest()[:24]


class ErpFund:
    """空骨架：默认零行，余额=收入-支出派生，订单只记不结。"""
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

    def write(self, ev: FundEvent):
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
        inc = sum(r["amount_cny"] for r in self.rows if r["kind"] == "income")
        exp = sum(r["amount_cny"] for r in self.rows if r["kind"] == "expense")
        orders = [r for r in self.rows if r["kind"] == "order"]
        return {
            "rows": len(self.rows),
            "income_cny": inc,
            "expense_cny": exp,
            "balance_cny": inc - exp,
            "orders": len(orders),
            "order_total_cny": sum(r["amount_cny"] for r in orders),
            "survival_ref": SURVIVAL,
            "verdict": "待补" if not self.rows else "有账",
        }


def self_test():
    with tempfile.TemporaryDirectory() as d:
        p = os.path.join(d, "fund.jsonl")
        fund = ErpFund(p)
        # 空骨架：零行、余额0、判定待补，不编造收入
        s0 = fund.summary()
        assert s0["rows"] == 0 and s0["balance_cny"] == 0 and s0["verdict"] == "待补"
        ts = "2026-12-20T11:26:00+08:00"
        # 样例三笔（标注 self-test，非真账）
        for kind, subj, amt in [("income", "member-sample", 29.0),
                                ("expense", "cf-sample", 36.0),
                                ("order", "order-sample-1", 49.0)]:
            st, _ = fund.write(FundEvent(kind, subj, amt, "self-test", make_key(kind, subj, ts), ts))
            assert st == "written", kind
        # 幂等：重复不增行
        st, _ = fund.write(FundEvent("income", "member-sample", 29.0, "self-test",
                                     make_key("income", "member-sample", ts), ts))
        assert st == "duplicate" and len(fund.rows) == 3
        # 无证据/未知类/负数拒绝
        for bad in [FundEvent("income", "x", 1, "", "k1", ts),
                    FundEvent("nope", "x", 1, "e", "k2", ts),
                    FundEvent("expense", "x", -1, "e", "k3", ts)]:
            try:
                fund.write(bad); assert False
            except ValueError:
                pass
        # 重开恢复 + 派生余额 29-36=-7，订单不计入余额
        fund2 = ErpFund(p)
        s = fund2.summary()
        assert s["rows"] == 3 and s["balance_cny"] == -7.0 and s["orders"] == 1
        print("SELF_TEST PASS empty_ok=1 rows=3 balance=-7.0 duplicate_blocked=1 "
              "summary=" + json.dumps(s, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    if "--self-test" in sys.argv:
        sys.exit(self_test())
    print(__doc__)
