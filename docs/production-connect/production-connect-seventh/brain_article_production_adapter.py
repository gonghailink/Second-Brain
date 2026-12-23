"""生产接通七: brain-article SOCK-02 接真实 embedding 探活日志 + D1 写量 + 骨架导航清单 (只读).
No brain write attempted against production; skeleton write() is in-memory gate check only.
"""
import datetime, json, re, subprocess, sys
from pathlib import Path
BASE = Path.home() / "workspace/brain-maintenance"
sys.path.insert(0, str(BASE / "realwork-20261222/brain-article-skeleton"))
from brain_article import BrainArticleSkeleton  # noqa: E402
HERE = Path(__file__).resolve().parent

def embedding_state():
    log = BASE / "realwork-20261222/embedding-probe/hourly-log.jsonl"
    lines = [ln for ln in log.read_text().splitlines() if ln.strip()]
    if not lines: raise ValueError("embedding log empty")
    last = json.loads(lines[-1])
    return last

def d1_write_used():
    day = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d")
    out = subprocess.run([sys.executable, str(BASE / "d1_usage_check.py"), day],
                         capture_output=True, text=True, timeout=120)
    if out.returncode != 0: raise RuntimeError("d1_usage_check failed: " + out.stderr[-300:])
    m = re.search(r"写总量\s*([\d,]+)/100,000", out.stdout)
    if not m: raise ValueError("d1 output unparseable")
    return int(m.group(1).replace(",", "")), day

def navigation_tree():
    p = Path.home() / "workspace/repos/second-brain/docs/skeleton/MANIFEST.json"
    d = json.loads(p.read_text())
    return d["skeleton_dirs"], d["dir_count"], d["files"], d["bytes"]

def run():
    emb = embedding_state()
    embedding_ok = emb.get("verdict") == "OK"
    write_used, day = d1_write_used()
    tree, dir_count, files, total_bytes = navigation_tree()
    sk = BrainArticleSkeleton(embedding_ok=embedding_ok, d1_write_used=write_used)
    nav = sk.navigate("team", tree=tree)
    nav_denied = sk.navigate("public", tree=tree)
    # in-memory gate checks only; nothing written to production brain
    write_attempt = sk.write("team", "probe-only", "探活", "x", verified=True, tags=["probe"])
    machine = sk.write("team", "m1", "机器文", "x", kind="machine", verified=True, tags=["t"])
    unverified = sk.write("team", "u1", "未验证", "x", verified=False, tags=["t"])
    untagged = sk.write("team", "t1", "无标签", "x", verified=True, tags=None)
    return {
        "connected": "brain-article-skeleton <- embedding hourly-log + CF D1 write usage + skeleton MANIFEST (read-only)",
        "production_connected": "7/20", "deployed": 0, "production_ui": "0/20", "sellable": 0,
        "utc_day": day, "d1_write_used": write_used, "d1_write_cap": 100000,
        "embedding_verdict": emb.get("verdict"), "embedding_ok": embedding_ok,
        "embedding_checked_at_cst": emb.get("checked_at_cst"),
        "degraded_since_cst": emb.get("degraded_since_cst"),
        "shuban_gap": emb.get("shuban_gap"), "shuban_checked": emb.get("shuban_checked"),
        "navigation": {"ok": nav["ok"], "tree_dirs": len(tree), "dir_count": dir_count,
                       "manifest_files": files, "manifest_bytes": total_bytes,
                       "public_denied": nav_denied.get("error")},
        "write_gate": {"verified_tagged": write_attempt.get("error") or "OK",
                       "machine": machine.get("error"), "unverified": unverified.get("error"),
                       "untagged": untagged.get("error")},
        "articles_in_memory": len(sk.articles), "audit_entries": len(sk.audit_log()),
        "ran_at_cst": datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=8))).isoformat(),
    }

if __name__ == "__main__":
    result = run()
    (HERE / "live-result.json").write_text(json.dumps(result, ensure_ascii=False, indent=2))
    print(json.dumps(result, ensure_ascii=False, indent=2))
