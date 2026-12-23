import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from sovereignty_production_adapter import category_of, run  # noqa: E402


def test_category():
    assert category_of(pathlib.Path("a/b.PNG")) == "user_files_png"
    assert category_of(pathlib.Path("a/b")) == "user_files_none"


def test_live():
    r = run()
    assert r["user_files"] > 0
    assert sum(v["files"] for v in r["categories"].values()) == r["user_files"]
    assert sum(v["bytes"] for v in r["categories"].values()) == r["total_bytes"]
    assert r["export_files"] == r["user_files"]
    assert r["export_bytes"] == r["total_bytes"]
    assert r["export_categories"] == r["categories"]
    assert r["denied"]["platform_read_raw"].startswith("raw data owner-only")
    assert r["denied"]["admin_read_raw"].startswith("raw data owner-only")
    assert r["denied"]["other_export"] == "export owner-only"
    assert r["denied"]["bad_destination"] == "export only to user-owned destination"
    assert r["denied"]["other_put"] == "only owner writes own layer"
    assert r["denied"]["other_delete"] == "delete owner-only"
    assert r["denied"]["aggregate_default_off"] == "group 0<50"
    assert r["denied"]["aggregate_below_min_group"] == "group 1<50"
    assert r["temp_delete_ok"] is True
    assert r["evidenced_connected_after_this"] == len(r["completed_dirs_before_this"]) + 1
    assert r["deployed"] == 0 and r["production_ui_connected"] == 0 and r["sellable"] == 0


if __name__ == "__main__":
    test_category()
    test_live()
    print("PASS 2/2")
