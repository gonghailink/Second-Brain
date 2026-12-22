import json, subprocess, sys
from pathlib import Path
out = subprocess.run([sys.executable, str(Path(__file__).parent/"storage_production_adapter.py")], capture_output=True, text=True, timeout=120)
assert out.returncode == 0, out.stderr
r = json.loads((Path(__file__).parent/"live-result.json").read_text())
checks = [
    r["stores_connected"] == 3 and r["stores_total"] == 6,
    r["stores"]["d1"]["evidence"]["writes"] > 0,
    r["stores"]["r2"]["evidence"]["packs"] == 5,
    r["stores"]["github"]["evidence"]["production_connect_tracked_files"] == 81,
    not r["stores"]["kv"]["connected"] and not r["stores"]["tidb"]["connected"] and not r["stores"]["telegram"]["connected"],
    r["denies"]["per_event_d1"] == "PER_EVENT_D1_FORBIDDEN",
    r["denies"]["admin_read_others_raw"] == "OWNER_ISOLATION",
    r["denies"]["delete_reserved"] == "RESERVED_HELMSMAN_ONLY",
    r["tidb_copy_probe"]["truth"] is False,
    r["d1_status"]["warn"] is False and r["d1_status"]["stop"] is False,
]
assert all(checks), checks
print(f"PASS {sum(checks)}/{len(checks)}")
