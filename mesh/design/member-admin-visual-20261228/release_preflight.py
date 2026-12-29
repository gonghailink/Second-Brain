"""发布前预检聚合器（生产闸准备，本地推进，未部署）。

把可本地核清的四路配置一次核完：正式鉴权、生产回读、持久层路径、
实物清单哈希。缺什么具名报什么，fail-closed：
- 只报环境变量名与在/不在，永不回显任何值（令牌/哈希/地址）；
- 持久层与备份同口径：十五路基文件符号链接具名拒绝，隐私按
  主人派生文件（stem-<16位哈希>后缀）逐件核符号链接/0600/
  JSON对象，卡点只记种类不记哈希/路径——此前预检漏派生文件，
  派生松权限/损坏时预检可报 config_ready 而备份具名拒绝，
  两口径打架；现对齐，预检过才与备份可备一致；
- 配置齐也只叫 config_ready，六闸仍0/6、deploy_allowed恒False，
  部署/切换/收费等掌舵人放行+亲看+法律复核；
- sellable=0、charging=False、真数0/118，预检过不等于上线。
用法：python3 release_preflight.py [--json]，有卡点退出码2。
"""
import json
import os
import pathlib
import stat
import sys

import formal_auth
import persistence_backup
import prod_readback

PERSISTENCE_ENVS = ["MEMBER_ADMIN_STATE_PATH", "MEMBER_ADMIN_AUDIT_PATH",
                    "MEMBER_ADMIN_REGISTRATION_PATH",
                    "MEMBER_ADMIN_PASSWORD_RESET_PATH",
                    "MEMBER_ADMIN_DIALOGUE_QUEUE_PATH",
                    "MEMBER_ADMIN_OBSERVATION_PATH",
                    "MEMBER_ADMIN_GROUP_MESSAGES_PATH",
                    "MEMBER_ADMIN_PRIVACY_PATH",
                    "MEMBER_ADMIN_LOGIN_LOCKOUT_PATH",
                    "MEMBER_ADMIN_EMAIL_VERIFICATION_ATTEMPTS_PATH",
                    "MEMBER_ADMIN_SAFETY_CASES_PATH",
                    "MEMBER_ADMIN_DRAFT_COLLECTIONS_PATH",
                    "MEMBER_ADMIN_DATA_SELECTION_PATH",
                    "MEMBER_ADMIN_TEACHING_SELECTION_PATH",
                    "MEMBER_ADMIN_SESSIONS_PATH"]


def _persistence_blockers(env):
    blockers = []
    for name in PERSISTENCE_ENVS:
        raw = env.get(name, "")
        if not raw:
            blockers.append(name.lower() + "_missing_memory_sample")
            continue
        p = pathlib.Path(raw)
        if p.is_symlink():
            blockers.append(name.lower() + "_is_symlink")
            continue
        parent = p.parent
        if not parent.is_dir() or not os.access(parent, os.W_OK):
            blockers.append(name.lower() + "_parent_not_writable")
            continue
        if p.exists():
            mode = stat.S_IMODE(p.stat().st_mode)
            if mode & 0o077:
                blockers.append(name.lower() + "_mode_not_0600")
    # 隐私派生文件与备份同口径逐件核：卡点只记种类（去重），
    # 哈希/路径/邮箱永不入卡点；无隐私路径具名 None 不编数。
    owner_total = None
    if env.get("MEMBER_ADMIN_PRIVACY_PATH"):
        owner_files = persistence_backup._privacy_owner_files(env)
        owner_total = len(owner_files)
        if owner_total > persistence_backup.PRIVACY_OWNER_MAX:
            blockers.append("privacy_owner_files_too_many")
        kinds = []
        for _entry, path in owner_files:
            if path.is_symlink():
                kind = "privacy_owner_file_is_symlink"
            elif not path.is_file():
                kind = "privacy_owner_file_missing"
            elif stat.S_IMODE(path.stat().st_mode) & 0o077:
                kind = "privacy_owner_file_mode_not_0600"
            else:
                try:
                    parsed = json.loads(
                        path.read_text(encoding="utf-8"))
                except (ValueError, UnicodeDecodeError, OSError):
                    parsed = None
                kind = (None if isinstance(parsed, dict)
                        else "privacy_owner_file_not_json_object")
            if kind and kind not in kinds:
                kinds.append(kind)
        blockers.extend(kinds)
    return blockers, owner_total


def preflight(env=None, manifest=None):
    env = os.environ if env is None else env
    auth = formal_auth.FormalAuth(env)
    auth_blockers = list(auth.blockers)
    if auth.mode != "production":
        auth_blockers.append("auth_mode_not_production")
    readback_blockers = prod_readback.config_blockers(env)
    persistence_blockers, owner_total = _persistence_blockers(env)
    manifest_blockers = []
    if manifest is not None:
        for row in manifest:
            if not row.get("exists") or not row.get("sha256"):
                manifest_blockers.append(
                    "manifest_incomplete:" + str(row.get("name")))
    config_blockers = (auth_blockers + readback_blockers
                       + persistence_blockers + manifest_blockers)
    return {
        "ok": True,
        "config_ready": not config_blockers,
        "config_blockers": config_blockers,
        "auth_blockers": auth_blockers,
        "readback_blockers": readback_blockers,
        "persistence_blockers": persistence_blockers,
        "manifest_blockers": manifest_blockers,
        "env_present": {name: bool(env.get(name))
                        for name in PERSISTENCE_ENVS},
        "privacy_owner_files_total": owner_total,
        "privacy_owner_files_in_preflight_scope": True,
        "gates_passed": 0, "gates_total": 6,
        "deploy_allowed": False, "deployed": False, "online": False,
        "sellable": 0, "charging": False, "purchasable": False,
        "price": None, "true_numbers": "0/118",
        "verdict": "待补",
        "note": "config_ready不等于六闸已过，部署等掌舵人放行",
    }


def main(argv=None):
    argv = sys.argv[1:] if argv is None else argv
    base = pathlib.Path(__file__).resolve().parent
    manifest = []
    for name in sorted(p.name for p in base.glob("*.py")):
        data = (base / name).read_bytes()
        manifest.append({"name": name, "exists": True,
                         "sha256": __import__("hashlib").sha256(
                             data).hexdigest()})
    result = preflight(manifest=manifest)
    if "--json" in argv:
        print(json.dumps(result, ensure_ascii=False, indent=2))
    else:
        print("发布前预检（本地样本，未部署，sellable=0，真数0/118）")
        print("config_ready:", result["config_ready"])
        for b in result["config_blockers"]:
            print("  blocker:", b)
        print("六闸 0/6，deploy_allowed=False，等掌舵人放行")
    return 0 if result["config_ready"] else 2


if __name__ == "__main__":
    sys.exit(main())
