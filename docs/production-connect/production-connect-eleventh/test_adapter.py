import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from semantic_production_adapter import classify_door, run

def main():
    assert classify_door("api.worldbank.org/v2") == "official_api"
    assert classify_door("example.org/rss") == "rss"
    assert classify_door("archive.org") == "archive"
    assert classify_door("stats.gov.cn") == "open_data"
    assert classify_door("现有通道") is None
    r = run()
    assert r["sources"] == 89 and r["docs"] == 89
    assert sum(r["doors"].values()) == 89
    assert r["doors"].get("None") == len(r["door_none_ids"]) == 5
    assert all(v["results"] > 0 for v in r["queries"].values())
    assert all(v["degraded_flag"] is True and v["model_hops"] == 0 for v in r["queries"].values())
    assert r["public_denied"] == "PERMISSION_DENIED"
    assert r["empty_query"] == "EMPTY_QUERY"
    print("PASS 11/11")

if __name__ == "__main__":
    main()
