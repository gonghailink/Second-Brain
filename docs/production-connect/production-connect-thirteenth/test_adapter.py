import pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from guanshi_production_adapter import run
out = run()
checks = [
    ("registry 89/30/7", (out["sources"], out["edges"], out["alchemy_indicators"]) == (89, 30, 7)),
    ("signals 89 fed", out["signals_fed"] == 89),
    ("independent institutions 73", out["independent_institutions"] == 73),
    ("routes sum 89", sum(out["guanshi_routes"].values()) == 89),
    ("freshness all 2026-12-22", out["freshness_dates"] == {"2026-12-22": 89}),
    ("main 待补 seat pending", out["main_ask"]["verdict"] == "待补" and out["main_ask"]["helmsman_final"] == "pending"),
    ("missing signal probe 待补", out["missing_signal_probe"]["verdict"] == "待补" and out["missing_signal_probe"]["missing_signals"]),
    ("single source no triangle", out["single_source_probe"]["verdict"] == "待补"),
    ("3 denies all fired", all(out["denies"].values()) and len(out["denies"]) == 3),
]
for name, ok in checks:
    print(("PASS " if ok else "FAIL ") + name)
assert all(ok for _, ok in checks), "FAIL"
print(f"{sum(1 for _,ok in checks if ok)}/{len(checks)} PASS")
