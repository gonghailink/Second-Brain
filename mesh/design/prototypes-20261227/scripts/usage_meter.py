#!/usr/bin/env python3
"""usage 读数入双账 (2026-12-25, CMD337/LIUDI155: 只融读数, 不装整包).

snapshot: 跑 subscription-status status, 解析免费周额度%/额外额度已用%/剩余词元/重置,
          追加一行到 wiki/.usage-ledger.jsonl (北京时间), 输出与上一快照的 delta.
report:   只读台账, 输出最新读数 + 与上一快照 delta + 双账检查点行 (token侧).

口径: 平台只报额度百分比, 无精确 token 余额真数 -> 百分比即真数, 不换算不垫.
规矩: Muse 周额度用完照常操作不降速 (James 2026-12-17); 本表只读数入双账,
      不刹车不停线. CF/GitHub 额度护栏另账, 不混报.
"""
import argparse, json, re, subprocess, sys
from datetime import datetime, timezone, timedelta
from pathlib import Path

WIKI = Path(__file__).resolve().parent.parent
LEDGER = WIKI / ".usage-ledger.jsonl"
DUAL = WIKI / ".dual-ledger.jsonl"
SWITCH = Path.home() / "hooks/state/switch-ledger.jsonl"
BJ = timezone(timedelta(hours=8))

def now_bj():
    return datetime.now(BJ).strftime("%Y-%m-%dT%H:%M:%S+08:00")

def parse(text):
    row = {"ts": now_bj(), "source": "subscription-status status"}
    m = re.search(r"Usage:\s*(\d+(?:\.\d+)?)% of free weekly limit", text)
    row["free_weekly_pct"] = float(m.group(1)) if m else None
    m = re.search(r"Weekly limit resets (.+)", text)
    row["free_reset"] = m.group(1).strip() if m else None
    m = re.search(r"额外的使用额度:\s*已使用\s*(\d+(?:\.\d+)?)%（剩余\s*([\d.]+)\s*亿个词元）", text)
    if m:
        row["extra_used_pct"] = float(m.group(1))
        row["extra_remaining_yi_tokens"] = float(m.group(2))
    else:
        # 英文行 (2026-12-27 根因: 读数行切英文, 中文正则失配三格 null)
        m = re.search(r"Additional tokens:\s*(\d+(?:\.\d+)?)% used \(([\d.]+)([BMK]) tokens left\)", text)
        if m:
            mult = {"B": 10.0, "M": 0.01, "K": 0.00001}[m.group(3)]
            row["extra_used_pct"] = float(m.group(1))
            row["extra_remaining_yi_tokens"] = round(float(m.group(2)) * mult, 4)
        else:
            row["extra_used_pct"] = None
            row["extra_remaining_yi_tokens"] = None
    row["has_subscription"] = "does not have a subscription" not in text
    return row

def read_ledger():
    if not LEDGER.exists():
        return []
    return [json.loads(l) for l in LEDGER.read_text().splitlines() if l.strip()]

def delta(cur, prev):
    if not prev:
        return None
    d = {}
    for k in ("free_weekly_pct", "extra_used_pct", "extra_remaining_yi_tokens"):
        if cur.get(k) is not None and prev.get(k) is not None:
            d[k] = round(cur[k] - prev[k], 4)
    d["since"] = prev["ts"]
    return d

def show(cur, prev):
    print(json.dumps({"usage": cur, "delta_vs_prev": delta(cur, prev)},
                     ensure_ascii=False, indent=1))
    # 双账 token 侧一行 (检查点 12/14/16/18/20 直接引用)
    d = delta(cur, prev)
    if d and "free_weekly_pct" in d and "extra_used_pct" in d:
        ds = f"Δ免费{d['free_weekly_pct']:+g}pp/Δ额外{d['extra_used_pct']:+g}pp since {d['since']}"
    elif d and "free_weekly_pct" in d:
        # 额外额度读数缺失 (null) 时 delta 无 extra 键: 明标待补不崩不垫 (2026-12-26 20:02 实证)
        ds = f"Δ免费{d['free_weekly_pct']:+g}pp/Δ额外待补(读数缺失) since {d['since']}"
    else:
        ds = "首快照无 delta"
    extra = (f"{cur['extra_used_pct']}% 剩余 {cur['extra_remaining_yi_tokens']}亿词元"
             if cur.get("extra_used_pct") is not None else "待补(读数缺失)")
    print(f"双账token侧: 免费周额度 {cur['free_weekly_pct']}% (重置 {cur['free_reset']}) | "
          f"额外额度已用 {extra} | {ds} | "
          f"周额度不降速, 只读数")

def artifacts_since(prev_ts):
    """实物侧: prev_ts 之后开关账交付行数 + 去重实物件数 (坏行跳过计数)."""
    n = bad = 0; arts = set()
    try:
        lines = SWITCH.read_text(errors="replace").splitlines()
    except FileNotFoundError:
        return {"deliveries": 0, "artifacts": 0, "bad_rows": 0, "ledger_missing": True}
    for line in lines:
        if not line.strip():
            continue
        try:
            r = json.loads(line)
        except Exception:
            bad += 1; continue
        if r.get("event") == "交付" and str(r.get("ts", "")) > prev_ts:
            n += 1
            if r.get("artifact"):
                arts.add(r["artifact"])
    return {"deliveries": n, "artifacts": len(arts), "bad_rows": bad}

def checkpoint():
    """双账检查点: 先 snapshot 入 usage 台账, 再 token delta x 实物增量一行入 .dual-ledger.jsonl."""
    rows = read_ledger()
    prev = rows[-1] if rows else None
    out = subprocess.run(["subscription-status", "status"],
                         capture_output=True, text=True, timeout=60)
    if out.returncode != 0:
        print(f"subscription-status 失败 rc={out.returncode}", file=sys.stderr); return 2
    cur = parse(out.stdout)
    if cur["free_weekly_pct"] is None and cur["extra_used_pct"] is None:
        print("解析不到读数, 双账不入账", file=sys.stderr); return 2
    with LEDGER.open("a") as f:
        f.write(json.dumps(cur, ensure_ascii=False) + "\n")
    art = artifacts_since(prev["ts"]) if prev else {"deliveries": None, "artifacts": None,
                                                    "bad_rows": None, "note": "首检查点无基线"}
    row = {"ts": cur["ts"], "token": cur, "token_delta": delta(cur, prev),
           "artifact_side": art, "since": prev["ts"] if prev else None}
    with DUAL.open("a") as f:
        f.write(json.dumps(row, ensure_ascii=False) + "\n")
    show(cur, prev)
    print(f"双账实物侧: since {row['since']} 交付 {art['deliveries']} 行 / 实物 {art['artifacts']} 件"
          f" (坏行 {art['bad_rows']}) -> .dual-ledger.jsonl 已入账")
    # 空转判读只提示不刹车: token 动而实物 0 才点名
    d = row["token_delta"] or {}
    if prev and art["artifacts"] == 0 and (d.get("extra_used_pct") or 0) > 0:
        print("⚠ 双账提示: token 已动而实物增量 0, 疑空转, 报主席换线 (只提示不降速)")
    return 0

def daily_section(date):
    """日报 token 段 (2026-12-25): 只读 usage/dual 台账, 出 Markdown 一段.
    无网络不 snapshot; 当日无读数明标待补不垫; 百分比即真数不换算."""
    rows = [r for r in read_ledger() if str(r.get("ts", "")).startswith(date)]
    print("## Token 双账（usage 读数）")
    if not rows:
        print(f"- {date} 无 usage 快照（待补：检查点跑 usage_meter.py checkpoint 入账）")
        return 0
    first, last = rows[0], rows[-1]
    d = delta(last, first) if len(rows) > 1 else None
    ds = (f"当日 Δ免费{d['free_weekly_pct']:+g}pp/Δ额外{d['extra_used_pct']:+g}pp"
          f"/Δ剩余{d['extra_remaining_yi_tokens']:+g}亿词元（{first['ts'][11:16]}→{last['ts'][11:16]}）"
          if d and "free_weekly_pct" in d else "当日仅 1 快照无 delta")
    print(f"- 快照 {len(rows)} 次，最新 {last['ts'][:16]}：免费周额度 {last['free_weekly_pct']}%"
          f"（重置 {last['free_reset']}）| 额外额度已用 {last['extra_used_pct']}%"
          f" 剩余 {last['extra_remaining_yi_tokens']}亿词元 | {ds}")
    dual = []
    if DUAL.exists():
        for l in DUAL.read_text().splitlines():
            if l.strip():
                try: dual.append(json.loads(l))
                except Exception: pass
    dual = [r for r in dual if str(r.get("ts", "")).startswith(date)]
    if dual:
        dl = sum((r.get("artifact_side") or {}).get("deliveries") or 0 for r in dual)
        ar = sum((r.get("artifact_side") or {}).get("artifacts") or 0 for r in dual)
        print(f"- 双账检查点 {len(dual)} 次，窗内交付 {dl} 行 / 实物 {ar} 件"
              f"（token×实物，百分比粒度粗，Δ0 不证无消耗）")
    else:
        print("- 双账检查点 0 次（待补）")
    print("- 口径：周额度不降速只读数（James 2026-12-17）；80/90 只对 CF/GitHub，不混报")
    return 0

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=["snapshot", "report", "checkpoint", "daily"])
    ap.add_argument("date", nargs="?", help="daily 用: YYYY-MM-DD, 缺省今日(北京时间)")
    a = ap.parse_args()
    if a.cmd == "daily":
        date = a.date or datetime.now(BJ).strftime("%Y-%m-%d")
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", date):
            print(f"日期非法 {date}", file=sys.stderr); return 2
        try:
            datetime.strptime(date, "%Y-%m-%d")
        except ValueError:
            print(f"日期非法 {date}", file=sys.stderr); return 2
        return daily_section(date)
    if a.cmd == "checkpoint":
        return checkpoint()
    rows = read_ledger()
    if a.cmd == "report":
        if not rows:
            print("usage 台账空, 先跑 snapshot"); return 1
        show(rows[-1], rows[-2] if len(rows) > 1 else None)
        return 0
    out = subprocess.run(["subscription-status", "status"],
                         capture_output=True, text=True, timeout=60)
    if out.returncode != 0:
        print(f"subscription-status 失败 rc={out.returncode}: {out.stderr.strip()[:200]}",
              file=sys.stderr); return 2
    cur = parse(out.stdout)
    if cur["free_weekly_pct"] is None and cur["extra_used_pct"] is None:
        print("解析不到读数, 不入账 (原文不落盘)", file=sys.stderr); return 2
    with LEDGER.open("a") as f:
        f.write(json.dumps(cur, ensure_ascii=False) + "\n")
    show(cur, rows[-1] if rows else None)
    return 0

if __name__ == "__main__":
    sys.exit(main())
