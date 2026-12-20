#!/usr/bin/env python3
"""交易影子信号接入（shadow-first 样机，未部署）。

口径：只接影子信号、只记模拟成交，永不下真单（真单/真钱属掌舵人保留域）。
信号须带来源与数据新鲜度；过期、无来源、判定未过一律拒绝入账，不编造。
落账格式与 batch4/trading-shadow-ledger 账本字段兼容，可直接喂 backtest.py。
"""
import csv
import io
import json
import os
from datetime import datetime, timezone

SIDES = ("long", "short")
VERDICTS = ("pass", "hold", "reject")  # 八维/观势判定面输出，只收 pass 入影子账
LEDGER_FIELDS = ["ts", "signal_id", "symbol", "side", "entry", "exit",
                 "qty", "fees", "pnl", "reason", "source"]


class SignalRejected(ValueError):
    pass


def _parse_ts(value, field):
    if not isinstance(value, str) or not value:
        raise SignalRejected(f"{field} 缺失")
    try:
        dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        raise SignalRejected(f"{field} 非 ISO 时间: {value!r}")
    if dt.tzinfo is None:
        raise SignalRejected(f"{field} 须带时区")
    return dt


def validate_signal(sig, now=None, max_age_sec=900):
    """校验一条影子信号，返回归一化 dict；不合格抛 SignalRejected。"""
    if not isinstance(sig, dict):
        raise SignalRejected("信号须为 dict")
    # 红线：影子专用，真单意图直接拒绝
    if sig.get("mode", "shadow") != "shadow" or sig.get("real_order"):
        raise SignalRejected("只收影子信号，真单属保留域拒绝接入")
    for f in ("signal_id", "symbol", "source", "reason"):
        if not isinstance(sig.get(f), str) or not sig[f].strip():
            raise SignalRejected(f"{f} 缺失（无来源/无理由不入账）")
    if sig.get("side") not in SIDES:
        raise SignalRejected(f"side 须为 {SIDES}")
    if sig.get("verdict", "pass") != "pass":
        raise SignalRejected(f"判定未过（{sig.get('verdict')}）不入影子账")
    try:
        entry, qty = float(sig["entry"]), float(sig["qty"])
        confidence = float(sig.get("confidence", 0))
    except (KeyError, TypeError, ValueError):
        raise SignalRejected("entry/qty/confidence 须为数字")
    if entry <= 0 or qty <= 0:
        raise SignalRejected("entry/qty 须为正")
    if not 0 <= confidence <= 1:
        raise SignalRejected("confidence 须在 0..1")
    ts = _parse_ts(sig.get("ts"), "ts")
    data_ts = _parse_ts(sig.get("data_ts", sig.get("ts")), "data_ts")
    now = now or datetime.now(timezone.utc)
    age = (now - data_ts).total_seconds()
    if age < -60:
        raise SignalRejected("data_ts 在未来，拒绝")
    if age > max_age_sec:
        raise SignalRejected(f"信号过期 age={age:.0f}s > {max_age_sec}s（新鲜度闸）")
    return {
        "signal_id": sig["signal_id"].strip(), "ts": ts.isoformat(),
        "data_ts": data_ts.isoformat(), "symbol": sig["symbol"].strip().upper(),
        "side": sig["side"], "entry": entry, "qty": qty,
        "confidence": confidence, "source": sig["source"].strip(),
        "reason": sig["reason"].strip(), "verdict": "pass", "mode": "shadow",
        "age_sec": round(age, 1),
    }


class ShadowSignalStore:
    """append-only JSONL 影子信号仓：幂等 signal_id，平仓算影子 pnl。"""

    def __init__(self, path):
        self.path = path
        self._signals = {}
        self._closed = {}
        if os.path.exists(path):
            with open(path, encoding="utf-8") as f:
                for line in f:
                    if not line.strip():
                        continue
                    rec = json.loads(line)
                    if rec["kind"] == "signal":
                        self._signals[rec["signal_id"]] = rec
                    elif rec["kind"] == "close":
                        self._closed[rec["signal_id"]] = rec

    def _append(self, rec):
        os.makedirs(os.path.dirname(os.path.abspath(self.path)), exist_ok=True)
        with open(self.path, "a", encoding="utf-8") as f:
            f.write(json.dumps(rec, ensure_ascii=False) + "\n")

    def ingest(self, sig, now=None, max_age_sec=900):
        rec = validate_signal(sig, now=now, max_age_sec=max_age_sec)
        if rec["signal_id"] in self._signals:
            return {"status": "duplicate", "signal_id": rec["signal_id"]}
        rec = {"kind": "signal", **rec}
        self._append(rec)
        self._signals[rec["signal_id"]] = rec
        return {"status": "accepted", "signal_id": rec["signal_id"]}

    def close(self, signal_id, exit_price, fees=0.0, ts=None):
        if signal_id not in self._signals:
            raise SignalRejected(f"未知 signal_id: {signal_id}")
        if signal_id in self._closed:
            return {"status": "duplicate", "signal_id": signal_id,
                    "pnl": self._closed[signal_id]["pnl"]}
        exit_price, fees = float(exit_price), float(fees)
        if exit_price <= 0 or fees < 0:
            raise SignalRejected("exit 须为正、fees 非负")
        s = self._signals[signal_id]
        direction = 1 if s["side"] == "long" else -1
        pnl = round(direction * (exit_price - s["entry"]) * s["qty"] - fees, 6)
        rec = {"kind": "close", "signal_id": signal_id, "exit": exit_price,
               "fees": fees, "pnl": pnl,
               "ts": (ts or datetime.now(timezone.utc)).isoformat()
               if not isinstance(ts, str) else ts}
        self._append(rec)
        self._closed[signal_id] = rec
        return {"status": "closed", "signal_id": signal_id, "pnl": pnl}

    def open_signals(self):
        return [s for sid, s in self._signals.items() if sid not in self._closed]

    def ledger_csv(self):
        """导出 batch4 账本兼容 CSV（仅已平仓行）。"""
        buf = io.StringIO()
        w = csv.DictWriter(buf, fieldnames=LEDGER_FIELDS)
        w.writeheader()
        for sid, c in self._closed.items():
            s = self._signals[sid]
            w.writerow({"ts": s["ts"], "signal_id": sid, "symbol": s["symbol"],
                        "side": s["side"], "entry": s["entry"], "exit": c["exit"],
                        "qty": s["qty"], "fees": c["fees"], "pnl": c["pnl"],
                        "reason": s["reason"], "source": s["source"]})
        return buf.getvalue()

    def summary(self):
        pnls = [c["pnl"] for c in self._closed.values()]
        return {"signals": len(self._signals), "open": len(self.open_signals()),
                "closed": len(pnls), "total_pnl": round(sum(pnls), 6),
                "wins": sum(1 for p in pnls if p > 0)}
