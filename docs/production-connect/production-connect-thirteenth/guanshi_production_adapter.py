"""生产接通十三: guanshi观势骨架接注册表89源供给面(只读).
每源一信号: source=id, independence=institution(同机构不算独立路),
stance=neutral(注册表不给立场, 不编 support/oppose),
freshness=probe_checked/last_checked_at 真日期, signal=guanshi_route.
观势团队内部不公开; 55B只筛选不判定; 无席位判定只落待补.
注: 本线首选 junshi 与并行第九件撞柱, 当场换柱观势, 不重复计数.
"""
import json, sys, hashlib, pathlib, collections
ROOT = pathlib.Path.home() / "workspace/brain-maintenance"
sys.path.insert(0, str(ROOT / "realwork-20261222/guanshi-skeleton"))
from guanshi import GuanshiSkeleton
REG = ROOT / "batch485/registry-v5-switch/source-registry-v5.json"

def checked_date(s):
    pc = s.get("probe_checked") or {}
    if isinstance(pc, dict):
        for k in ("last_checked_at", "probe_at", "checked_at", "at"):
            if pc.get(k): return str(pc[k])[:10]
    v = s.get("last_checked_at")
    return str(v)[:10] if v else "unknown"

def run(reg_path=REG):
    raw = pathlib.Path(reg_path).read_bytes()
    d = json.loads(raw)
    signals = [{
        "source": s["id"],
        "independence": s.get("institution") or s["id"],
        "stance": "neutral",
        "freshness": checked_date(s),
        "signal": s.get("guanshi_route") or s.get("domain"),
    } for s in d["sources"]]
    routes = collections.Counter(s["signal"] for s in signals)
    g = GuanshiSkeleton()
    # 主问: 供给面三角是否成形; 无席位判定 -> 待补(不拿供给面冒充结论)
    main = g.ask("team", "注册表89源供给面独立路与路线覆盖是否成三角对账",
                 signals, seat_verdict=None,
                 screening={"by": "55B", "note": "只筛选供给面, 不出终判"},
                 expected_signals=sorted(routes))
    # 缺信号当证据: 期望一个注册表不存在的信号, 必落待补并明标缺失
    missing_probe = g.ask("team", "缺信号探针", signals[:5],
                          seat_verdict="过", expected_signals=["不存在的预期信号"])
    # 单源不成三角: 只喂1源+席位过, 仍待补
    single = g.ask("team", "单源探针", signals[:1], seat_verdict="过")
    denies = {}
    for name, fn in [
        ("public_actor", lambda: g.ask("public", "x", signals)),
        ("screening_final_verdict", lambda: g.ask("team", "x", signals,
             screening={"by": "55B", "final_verdict": "过"})),
        ("unlabelled_source", lambda: g.ask("team", "x", [{"stance": "neutral"}])),
    ]:
        try:
            fn(); denies[name] = None
        except (PermissionError, ValueError) as e:
            denies[name] = str(e)
    return {
        "registry_sha256": hashlib.sha256(raw).hexdigest(),
        "registry_bytes": len(raw),
        "counts_declared": d.get("counts"),
        "sources": len(d["sources"]), "edges": len(d["edges"]),
        "alchemy_indicators": len(d["alchemy_indicators"]),
        "signals_fed": len(signals),
        "independent_institutions": len({s["independence"] for s in signals}),
        "guanshi_routes": dict(routes.most_common()),
        "freshness_dates": dict(collections.Counter(s["freshness"] for s in signals)),
        "main_ask": main,
        "missing_signal_probe": missing_probe,
        "single_source_probe": single,
        "denies": denies,
        "audit_entries": len(g.audit_log()),
    }

if __name__ == "__main__":
    out = run()
    print(json.dumps(out, ensure_ascii=False, indent=2))
    (pathlib.Path(__file__).parent / "live-result.json").write_text(
        json.dumps(out, ensure_ascii=False, indent=2))
