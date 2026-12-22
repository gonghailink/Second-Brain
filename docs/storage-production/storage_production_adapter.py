"""Storage production adapter: real evidence -> StorageLayer skeleton, read-only.
Connected (real readback today): d1 usage, r2 backup packs evidence, github shelf.
Not connected (honest): kv (no readback), tidb (Active only, not on gw), telegram (no shards)."""
import json, re, subprocess, sys
from pathlib import Path
BASE = Path.home() / "workspace/brain-maintenance/realwork-20261222"
sys.path.insert(0, str(BASE / "storage-layer-skeleton"))
from storage_layer import StorageLayer, Deny, STORES

def d1_usage():
    out = subprocess.run([sys.executable, str(Path.home()/"workspace/brain-maintenance/d1_usage_check.py"), "2026-12-22"],
                         capture_output=True, text=True, timeout=90).stdout
    w = int(re.search(r"写总量 ([\d,]+)/", out).group(1).replace(",", ""))
    r = int(re.search(r"读总量 ([\d,]+)/", out).group(1).replace(",", ""))
    return {"writes": w, "reads": r, "verdict": "OK" if " OK " in out else "CHECK"}

def main():
    d1 = d1_usage()
    backup = json.loads((BASE/"production-connect-third/live-result.json").read_text())
    repo = Path.home()/"workspace/repos/second-brain"
    gh_files = subprocess.run(["git","-C",str(repo),"ls-files","docs/production-connect"],capture_output=True,text=True).stdout.splitlines()
    head = subprocess.run(["git","-C",str(repo),"rev-parse","--short","HEAD"],capture_output=True,text=True).stdout.strip()
    s = StorageLayer(); s.d1_writes_today = d1["writes"]
    puts = []
    puts.append(s.put("team","index","d1-usage-2026-12-22"))
    for row in backup["rows"]:
        puts.append(s.put("team","hot_body",row["name"],owner="helmsman",encrypted=True))
    puts.append(s.put("team","code_shelf","docs/production-connect"))
    denies = {}
    for name, fn in [
        ("per_event_d1", lambda: s.put("team","index","evt",per_event=True)),
        ("admin_read_others_raw", lambda: s.get("admin","hot_body",backup["rows"][0]["name"],owner="other",admin=True)),
        ("delete_reserved", lambda: s.delete("admin","index","d1-usage-2026-12-22")),
        ("cold_shard_unencrypted", lambda: s.cold_shard("team","probe",encrypted=False)),
        ("unknown_kind", lambda: s.route("truth_everywhere")),
    ]:
        try: fn(); denies[name] = "NOT_DENIED"
        except Deny as e: denies[name] = str(e)
    tidb_copy = s.copy_to_tidb("team","index","d1-usage-2026-12-22")
    stores = {
        "d1": {"job": STORES["d1"], "connected": True, "evidence": d1},
        "r2": {"job": STORES["r2"], "connected": True, "evidence": {"packs": backup["remote_packs_in_evidence"], "sha_three_way": backup["sha_three_way_match"], "keep_latest2": backup["keep_latest2"], "pending_delete_approval": len(backup["pending_delete_approval"])}},
        "github": {"job": STORES["github"], "connected": True, "evidence": {"head": head, "production_connect_tracked_files": len(gh_files)}},
        "kv": {"job": STORES["kv"], "connected": False, "reason": "auth_index design only, no KV readback today"},
        "tidb": {"job": STORES["tidb"], "connected": False, "reason": "instance Active only, not on gw, no readback; copy probe truth=False"},
        "telegram": {"job": STORES["telegram"], "connected": False, "reason": "no cold shards evidence; encryption gate probe only"},
    }
    result = {"stores_total": 6, "stores_connected": sum(1 for v in stores.values() if v["connected"]),
              "stores": stores, "puts": len(puts), "denies": denies,
              "tidb_copy_probe": tidb_copy, "d1_status": s.d1_status(), "audit_entries": len(s.audit),
              "deployed": 0, "sellable": 0}
    (Path(__file__).parent/"live-result.json").write_text(json.dumps(result, ensure_ascii=False, indent=2))
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return result
if __name__ == "__main__": main()
