import sys, pathlib, json
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from world_bank_ids import build_url, normalize, creditor_matrix, shelf_record, d1_budget_estimate, SERIES

# Live sample fixture: real values pulled 2026-12-20 from official API (2024, counterpart China=730)
LIVE = {  # debtor: (DT.DOD.DECT.CD bn, DT.DOD.BLAT.CD bn, screenshot bn)
 "PAK": (22.385, 22.385, 22.38), "AGO": (14.402, 2.596, 14.40),
 "LKA": (8.714, 8.687, 8.69), "ETH": (7.469, 6.069, 7.44), "EGY": (5.910, 3.586, 5.91)}

def payload(debtor, series, year, value_bn):
    return {"lastupdated": "2026-11-05", "source": {"id": "6", "data": [
        {"variable": [
            {"concept": "Country", "id": debtor, "value": debtor},
            {"concept": "Time", "id": f"YR{year}", "value": str(year)},
            {"concept": "Series", "id": series, "value": SERIES[series]},
            {"concept": "Counterpart-Area", "id": "730", "value": "China"}],
         "value": None if value_bn is None else value_bn * 1e9}]}}

def test_url():
    u = build_url("PAK", "DT.DOD.DECT.CD", "730", "YR2024")
    assert "/sources/6/country/PAK/series/DT.DOD.DECT.CD/counterpart-area/730/time/YR2024" in u

def test_screenshot_reconciles_to_total_not_bilateral():
    # Screenshot = DT.DOD.DECT.CD (total owed to China incl. private creditors), 2024.
    for d, (total, bilat, shot) in LIVE.items():
        assert abs(total - shot) < 0.05, (d, total, shot)
    # Angola proves it: bilateral-only 2.596 vs screenshot 14.40 (private/commercial banks 11.806)
    assert abs(LIVE["AGO"][1] - LIVE["AGO"][2]) > 10

def test_normalize_null_not_zero():
    rows = normalize(payload("PAK", "DT.DOD.DECT.CD", 2026, None))
    assert rows[0]["value_usd"] is None and rows[0]["creditor"] == "China"

def test_matrix_ranking():
    rows = []
    for d, (total, _, _) in LIVE.items():
        rows += normalize(payload(d, "DT.DOD.DECT.CD", 2024, total))
    m = creditor_matrix(rows, 2024)
    assert m["ranking"][0]["debtor"] == "PAK" and m["ranking"][0]["value_bn_usd"] == 22.385
    assert m["matrix"]["AGO"]["China"] == 14.402e9

def test_shelf_and_budget():
    rows = normalize(payload("LKA", "DT.DOD.BLAT.CD", 2024, 8.687))
    rec = shelf_record(rows)[0]
    assert rec["key"] == "LKA|730|DT.DOD.BLAT.CD|2024" and rec["licence"] == "CC BY 4.0"
    b = d1_budget_estimate()
    assert b["rows_upper_bound"] > 10_000_000 and "shelf" in b["note"]

if __name__ == "__main__":
    for name, fn in sorted(globals().items()):
        if name.startswith("test_"):
            fn(); print(name, "ok")
    print("ALL PASS")
