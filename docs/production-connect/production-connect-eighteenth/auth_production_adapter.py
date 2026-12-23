"""生产接通十八: auth SOCK-01 接仓内20张接口卡+总线角色栏目集真数,只读.
骨架不动骨;测试账号口令进程内生成不输出不落盘;不接真实OAuth/账号/部署."""
import glob, hashlib, importlib.util, json, pathlib, secrets

HERE = pathlib.Path(__file__).resolve().parent
RW = HERE.parent
REPO_CARDS = pathlib.Path.home() / "workspace/repos/second-brain/docs/skeleton"

def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m

def expect_err(fn, code):
    try:
        fn(); return False
    except Exception as e:
        return str(e) == code

def run():
    skel = load("auth_skel", RW / "auth-skeleton/auth_skeleton.py")
    bus_mod = load("bus_wiring_mod18", RW / "bus-wiring/bus_wiring.py")
    role_cols = bus_mod.ROLE_COLUMNS
    cards = sorted(glob.glob(str(REPO_CARDS / "*-skeleton/interface-card.json")))
    ids, cols = [], []
    for c in cards:
        d = json.loads(pathlib.Path(c).read_text(encoding="utf-8"))
        ids.append(d["id"]); cols.append(pathlib.Path(c).parent.name.removesuffix("-skeleton"))
    auth_card = [c for c in cards if "auth-skeleton" in c][0]
    auth_errors = json.loads(pathlib.Path(auth_card).read_text(encoding="utf-8"))["errors"]

    a = skel.AuthSkeleton()
    pw = secrets.token_urlsafe(18)  # in-process only, never printed/stored
    sessions, registered = {}, []
    for role in ("user", "developer", "vendor"):
        email = f"probe-{role}@example.invalid"
        a.register(email, pw, role=role); registered.append(role)
        sessions[role] = a.login(email, pw, via="oauth")["session"]
    # alias duplicate: plus-alias folds to same account
    alias_dup = expect_err(lambda: a.register("probe-user+alias@example.invalid", pw),
                           "EMAIL_ALREADY_REGISTERED")
    self_serve_denied = {r: expect_err(lambda r=r: a.register(f"x-{r}@example.invalid", pw, role=r),
                                       "ROLE_NOT_SELF_SERVE") for r in ("admin", "team")}
    # read-only token first; management scopes never public
    tok = a.issue_token(sessions["user"], scopes=("read",))["token"]
    token_read_ok = a.authorize(tok, "read")["role"] == "user"
    token_write_denied = expect_err(lambda: a.authorize(tok, "write_own"), "PERMISSION_DENIED")
    mgmt_issue_denied = {s: expect_err(lambda s=s: a.issue_token(sessions["user"], scopes=(s,)),
                                       "MANAGEMENT_SCOPE_NOT_PUBLIC")
                         for s in sorted(skel.MANAGEMENT_SCOPES)}
    mgmt_session_denied = {s: expect_err(lambda s=s: a.authorize(sessions["user"], s),
                                         "PERMISSION_DENIED")
                           for s in sorted(skel.MANAGEMENT_SCOPES)}
    # 实测:令牌碰管理scope走verify_session,拒码NO_SESSION(非PERMISSION_DENIED),如实记录
    mgmt_token_denied = {s: expect_err(lambda s=s: a.authorize(tok, s), "NO_SESSION")
                         for s in sorted(skel.MANAGEMENT_SCOPES)}
    # bootstrap gap: no initial admin exists, grant/freeze by non-admin denied
    grant_denied = expect_err(lambda: a.grant_role("probe-user@example.invalid",
                              "probe-developer@example.invalid", "team"), "PERMISSION_DENIED")
    freeze_denied = expect_err(lambda: a.freeze("probe-user@example.invalid",
                               "probe-developer@example.invalid"), "PERMISSION_DENIED")
    bad_login = expect_err(lambda: a.login("probe-user@example.invalid", pw + "x"),
                           "BAD_CREDENTIALS")
    a.revoke_token(sessions["user"], tok)
    revoked_denied = expect_err(lambda: a.authorize(tok, "read"), "PERMISSION_DENIED")
    a.logout(sessions["vendor"])
    logout_denied = expect_err(lambda: a.verify_session(sessions["vendor"]), "NO_SESSION")
    result = {
        "cards": len(cards), "card_ids_unique": len(set(ids)),
        "auth_card_errors_declared": len(auth_errors),
        "bus_role_columns": {r: (len(v) if v is not None else len(cols))
                             for r, v in role_cols.items()},
        "registered_self_serve": registered,
        "alias_duplicate_denied": alias_dup,
        "admin_team_self_serve_denied": self_serve_denied,
        "token_read_ok": token_read_ok, "token_write_own_denied": token_write_denied,
        "management_issue_denied": mgmt_issue_denied,
        "management_session_denied": mgmt_session_denied,
        "management_token_denied": mgmt_token_denied,
        "grant_by_non_admin_denied": grant_denied,
        "freeze_by_non_admin_denied": freeze_denied,
        "bootstrap_admin_gap": "no initial admin path in skeleton; grant_role needs existing admin",
        "bad_login_denied": bad_login, "revoked_token_denied": revoked_denied,
        "logout_session_denied": logout_denied,
        "audit_entries": len(a.audit_log()),
        "deployed": 0, "production_ui": "0/20", "sellable": 0,
    }
    (HERE / "live-result.json").write_text(
        json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    return result

if __name__ == "__main__":
    print(json.dumps(run(), ensure_ascii=False, indent=2))
