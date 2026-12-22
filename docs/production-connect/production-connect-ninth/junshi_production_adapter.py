"""生产接通九: junshi 军师接炼金7指标真实判定(metrics7-judgement-live, 只读).
军师不卖只卖数据: 公共面拒绝. 数据文件 deployed=false 如实标注, 不冒充部署.
"""
import json, pathlib, sys, collections
ROOT = pathlib.Path.home() / "workspace/brain-maintenance/realwork-20261222"
sys.path.insert(0, str(ROOT / "junshi-skeleton"))
from junshi import JunshiSkeleton
LIVE = ROOT / "junshi-chain/metrics7-judgement-live.json"

def load_signals(path=LIVE):
    d = json.loads(pathlib.Path(path).read_text(encoding="utf-8"))
    signals = []
    for i in d.get("indicators", []):
        signals.append({
            "source": i["id"],
            "name": i.get("name"),
            "freshness": i.get("ops_status"),
            "color": i.get("color_out"),
            "verdict": i.get("verdict"),
            "sample_n": i.get("sample_n"),
            "shelf": i.get("sample_n_shelf"),
        })
    return d, signals

def run(path=LIVE):
    d, signals = load_signals(path)
    sk = JunshiSkeleton()
    out = sk.assess("team", "nation", "全球炼金7指标态势", signals)
    denied = {}
    try:
        sk.assess("public", "nation", "全球炼金7指标态势", signals)
    except PermissionError as e:
        denied["public_assess"] = str(e)
    empty = sk.assess("team", "nation", "无信号样本", [])
    return {
        "as_of": d.get("as_of"),
        "source_file": str(path),
        "source_deployed": d.get("deployed"),
        "sellable_now": d.get("sellable_now"),
        "counts": d.get("counts"),
        "signals": len(signals),
        "by_color": dict(sorted(collections.Counter(s["color"] for s in signals).items())),
        "by_freshness": dict(sorted(collections.Counter(s["freshness"] for s in signals).items())),
        "by_verdict": dict(sorted(collections.Counter(s["verdict"] for s in signals).items())),
        "sample_n_total": sum(s["sample_n"] or 0 for s in signals),
        "assess": out,
        "empty_signals_verdict": empty["verdict"],
        "denied": denied,
        "audit_entries": len(sk.audit_log()),
        "indicators": signals,
    }

if __name__ == "__main__":
    result = run()
    out = pathlib.Path(__file__).parent / "live-result.json"
    out.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({k: v for k, v in result.items() if k != "indicators"}, ensure_ascii=False, indent=2))
