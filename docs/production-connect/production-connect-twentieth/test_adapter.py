import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from call_production_adapter import run  # noqa: E402


def main():
    r = run()
    checks = [
        r["interface_cards"] == 20,
        r["unique_card_ids"] == 20,
        len(r["call_card_errors"]) == 5,
        all(r["role_reachable_grey"].values()),
        r["state_default"] == "OFF_RESERVED",
        all(p["visible"] and p["grey"] and not p["enabled"]
            for p in r["placeholder"].values()),
        all(r["start_denied"].values()),
        r["join_denied_admin"] is not None,
        all(r["provision_denied"].values()),
        all(r[k] for k in (
            "enable_by_admin", "enable_gates_missing", "enable_paid",
            "enable_public_scope", "usage_while_off",
            "public_open_missing_gates", "probe_user_denied")),
        r["probe_enable"]["state"] == "TEAM_TEST_FREE_ONLY",
        r["probe_team_start"]["media_in_d1"] is False,
        r["probe_usage_warn"]["level"] == "WARN",
        r["probe_usage_stop"]["level"] == "STOP",
        r["state_after_stop"] == "OFF_RESERVED",
        r["deployed"] == 0 and r["sellable"] == 0,
    ]
    passed = sum(checks)
    print(f"PASS {passed}/{len(checks)}")
    assert passed == len(checks), checks


if __name__ == "__main__":
    main()
