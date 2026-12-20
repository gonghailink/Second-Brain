import gzip, json, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from wave3_collector import conflict_audit, assert_same_calibre, REG_IDS
SHELF = Path(__file__).parent / "shelf"
def load(n):
    with gzip.open(SHELF / n, "rt", encoding="utf-8") as f: return [json.loads(l) for l in f]
def test_probe_registry_complete():
    rows = load("wave3-probe-registry.jsonl.gz")
    assert {r["registry_id"] for r in rows} == REG_IDS and len(rows) == 7
    conflict_audit(rows)
def test_paid_and_key_not_collectable():
    rows = {r["registry_id"]: r for r in load("wave3-probe-registry.jsonl.gz")}
    for rid in ("wto", "eia", "iea", "iata"):
        assert rows[rid]["collectable_now"] is False
    assert rows["wto"]["probe"]["http"] in (401, 403)
    assert rows["eia"]["probe"]["http"] in (401, 403)
def test_ecmwf_catalogue_real():
    rows = load("ecmwf-cds-catalogue.jsonl.gz")
    assert len(rows) >= 50 and all(r["collection_id"] and r["title"] for r in rows)
    conflict_audit(rows); assert_same_calibre(rows)
    assert any("era5" in r["collection_id"].lower() for r in rows)
def test_calibre_mix_raises():
    try:
        assert_same_calibre(load("wave3-probe-registry.jsonl.gz")); assert False
    except ValueError: pass
def test_manifest_honest():
    m = json.loads((SHELF / "manifest.json").read_text(encoding="utf-8"))
    assert "zero fabricated" in m["note"] and len(m["shards"]) == 2
if __name__ == "__main__":
    for n, f in sorted({k: v for k, v in globals().items() if k.startswith("test_")}.items()):
        f(); print("ok", n)
