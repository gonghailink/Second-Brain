#!/usr/bin/env python3
"""影子账本回测骨架：胜率/盈亏比/最大回撤/夏普近似。空账本安全退出。"""
import csv, sys, math, statistics

def load(path):
    rows = []
    with open(path, newline="", encoding="utf-8") as f:
        for r in csv.DictReader((l for l in f if not l.startswith("#"))):
            if not r.get("ts"): continue
            r["pnl"] = float(r["pnl"] or 0)
            rows.append(r)
    return rows

def max_drawdown(pnls):
    peak = cur = dd = 0.0
    for p in pnls:
        cur += p; peak = max(peak, cur); dd = max(dd, peak - cur)
    return dd

def main(path):
    rows = load(path)
    if not rows:
        print("EMPTY_LEDGER trades=0 verdict=待补（无影子交易，先积累信号）")
        return 0
    pnls = [r["pnl"] for r in rows]
    wins = [p for p in pnls if p > 0]; losses = [p for p in pnls if p < 0]
    win_rate = len(wins) / len(pnls)
    avg_win = statistics.mean(wins) if wins else 0.0
    avg_loss = abs(statistics.mean(losses)) if losses else 0.0
    payoff = avg_win / avg_loss if avg_loss else float("inf")
    sd = statistics.pstdev(pnls) if len(pnls) > 1 else 0.0
    sharpe = (statistics.mean(pnls) / sd * math.sqrt(len(pnls))) if sd else 0.0
    print(f"trades={len(pnls)} total_pnl={sum(pnls):.4f} win_rate={win_rate:.3f} "
          f"payoff={payoff:.3f} max_dd={max_drawdown(pnls):.4f} sharpe_approx={sharpe:.3f}")
    return 0

if __name__ == "__main__":
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else "ledger.csv"))
