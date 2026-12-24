#!/usr/bin/env python3
"""Aladdin collector true-run one cell: catalogue-card driven collection to local lake.
Card: usgs-earthquake-api (official FDSN door). New slice minmagnitude=4.5 (not a copy
of the card run). Lands raw GeoJSON + normalized entries in partitioned local lake,
manifest with sha256, idempotent rerun when raw hash unchanged. Local only."""
import json, hashlib, pathlib, urllib.request, datetime, sys
BASE = pathlib.Path.home() / "workspace/brain-maintenance/realwork-20261224/aladdin-true-collect-20261225"
CARD = pathlib.Path.home() / "workspace/brain-maintenance/realwork-20261224/semantic-true-fetch-usgs-20261225/catalogue-card.json"
def sha(b): return hashlib.sha256(b).hexdigest()
def main():
    card = json.loads(CARD.read_text())
    url = "https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&limit=10&orderby=time&minmagnitude=4.5"
    today = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=8))).strftime("%Y-%m-%d")
    part = BASE / "lake" / card["source_id"] / "minmag4.5" / today
    part.mkdir(parents=True, exist_ok=True)
    req = urllib.request.Request(url, headers={"User-Agent": "NexusPrime-Aladdin-Collector/1.0 (local true-run)"})
    with urllib.request.urlopen(req, timeout=30) as r:
        status, raw = r.status, r.read()
    data = json.loads(raw)
    feats = data.get("features", [])
    entries = [{"id": f["id"], "mag": f["properties"]["mag"], "place": f["properties"]["place"],
                "time_ms": f["properties"]["time"], "coords": f["geometry"]["coordinates"]} for f in feats]
    entries_b = json.dumps({"source": card["source_id"], "slice": "minmagnitude=4.5",
                            "endpoint": url, "entries": entries}, ensure_ascii=False, indent=1).encode()
    new_hash = sha(raw)
    mp = part / "manifest.json"
    if mp.exists() and json.loads(mp.read_text())["entries_sha256"] == sha(entries_b):
        print(json.dumps({"outcome": "skip_idempotent_already_collected", "partition": str(part), "entries": len(entries), "raw_sha256": new_hash}))
        return 0
    (part / "raw-response.json").write_bytes(raw)
    (part / "entries.json").write_bytes(entries_b)
    manifest = {"collector": "aladdin", "source_id": card["source_id"], "licence": card["licence"],
                "slice": "minmagnitude=4.5 limit=10", "endpoint": url, "http_status": status,
                "collected_at_cst": datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=8))).isoformat(),
                "entries": len(entries), "raw_bytes": len(raw), "raw_sha256": new_hash,
                "entries_bytes": len(entries_b), "entries_sha256": sha(entries_b),
                "price": None, "sellable": 0, "deployed": False, "gw_delivered": False, "flips_true_number": False}
    mp.write_text(json.dumps(manifest, ensure_ascii=False, indent=1))
    print(json.dumps({"outcome": "collected", "partition": str(part), "entries": len(entries), "raw_bytes": len(raw), "raw_sha256": new_hash}))
    return 0
if __name__ == "__main__":
    sys.exit(main())
