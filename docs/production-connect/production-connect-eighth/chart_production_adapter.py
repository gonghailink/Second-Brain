"""生产接通八: chart SOCK-05/06 接今日真实协同账本信件逐时序列(只读,只查看不交易)。"""
import collections, glob, json, pathlib, sys
ROOT = pathlib.Path.home() / "workspace/brain-maintenance/realwork-20261222"
sys.path.insert(0, str(ROOT / "chart-skeleton"))
from chart import ChartSkeleton, CHART_TYPES
LEDGER = pathlib.Path.home() / "workspace/repos/second-brain/mesh/events/2026/12/22"

def load_series(ledger=LEDGER):
    files = sorted(glob.glob(str(pathlib.Path(ledger) / "*.json")))
    hours, actors, errors, latest = collections.Counter(), collections.Counter(), [], None
    parsed = 0
    for f in files:
        try:
            d = json.loads(pathlib.Path(f).read_text(encoding="utf-8"))
            ts = d.get("ts_bj") or ""
            if len(ts) < 13 or ts[10] != "T":
                errors.append({"file": pathlib.Path(f).name, "error": "BAD_TS"}); continue
            hours[ts[:13]] += 1
            actors[d.get("from_member") or ("commander" if pathlib.Path(f).name.startswith("CMD") else "liudi")] += 1
            latest = max(latest or ts, ts); parsed += 1
        except Exception as e:
            errors.append({"file": pathlib.Path(f).name, "error": type(e).__name__})
    series = [{"hour": h, "letters": hours[h]} for h in sorted(hours)]
    return files, parsed, series, dict(sorted(actors.items())), errors, latest

def run(ledger=LEDGER):
    files, parsed, series, actors, errors, latest = load_series(ledger)
    c = ChartSkeleton()
    platform = {"id": "platform", "circle": "platform"}
    user = {"id": "member-1", "circle": "user"}
    added = c.add_source(platform, "mesh-letters-hourly", "mother")
    # 八维色: 数据面通=绿; 但 embedding 已知故障不属本图, 本图新鲜度以最新信 ts 标
    line = c.render(user, "mesh-letters-hourly", "time_series", series, "green", latest)
    bar = c.render(user, "mesh-letters-hourly", "category",
                   [{"actor": k, "letters": v} for k, v in actors.items()], "green", latest, chart="bar")
    denied = {
        "trade": c.trade(user, "buy").get("why"),
        "user_source_no_key": c.add_source(user, "mine", "user").get("why"),
        "mother_by_user": c.add_source(user, "fake-mother", "mother").get("why"),
        "no_freshness": c.render(user, "mesh-letters-hourly", "time_series", series, "green", None).get("why"),
        "no_color": c.render(user, "mesh-letters-hourly", "time_series", series, None, latest).get("why"),
    }
    return {"ledger_files": len(files), "letters_parsed": parsed, "parse_errors": errors,
            "by_actor": actors, "hourly_series": series, "latest_ts": latest,
            "source_added": added, "render_line": line, "render_bar": bar,
            "chart_types": len(CHART_TYPES), "denied": denied, "audit_entries": len(c.audit)}

if __name__ == "__main__":
    r = run()
    out = pathlib.Path(__file__).parent / "live-result.json"
    out.write_text(json.dumps(r, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({k: r[k] for k in ("ledger_files","letters_parsed","by_actor","latest_ts","render_line","render_bar","denied")}, ensure_ascii=False))
