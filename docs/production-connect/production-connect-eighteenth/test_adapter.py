import json, pathlib, subprocess, sys
HERE = pathlib.Path(__file__).resolve().parent
out = subprocess.run([sys.executable, str(HERE / "auth_production_adapter.py")],
                     capture_output=True, text=True)
assert out.returncode == 0, out.stderr
r = json.loads(out.stdout)
checks = [
    r["cards"] == 20 and r["card_ids_unique"] == 20,
    r["bus_role_columns"] == {"admin": 20, "team": 20, "user": 9, "public": 3},
    r["registered_self_serve"] == ["user", "developer", "vendor"],
    r["alias_duplicate_denied"] is True,
    all(r["admin_team_self_serve_denied"].values()),
    r["token_read_ok"] and r["token_write_own_denied"],
    all(r["management_issue_denied"].values()) and len(r["management_issue_denied"]) == 4,
    all(r["management_session_denied"].values()),
    all(r["management_token_denied"].values()),
    r["grant_by_non_admin_denied"] and r["freeze_by_non_admin_denied"],
    r["bad_login_denied"] and r["revoked_token_denied"] and r["logout_session_denied"],
    r["deployed"] == 0 and r["sellable"] == 0,
]
assert all(checks), checks
print(f"PASS {sum(checks)}/{len(checks)}")
