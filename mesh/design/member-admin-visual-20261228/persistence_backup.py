"""持久层备份/恢复演练（生产闸准备，本地推进，未部署）。

十五路持久文件（state/audit/registration/password_reset/
dialogue_queue/observation/group_messages/privacy/login_lockout/
email_verification_attempts/safety_cases/draft_collections/data_selection/teaching_selection/sessions）一次备份+校验+恢复
预览：骨架缺口6找回/群消息落盘、缺口2对话队列、缺口3观测账
补入备份面，漏一路具名拒绝，不静默少备。隐私按主人隔离后
非管理员同意/导出/删除登记落同目录主人哈希派生文件
（stem-<16位哈希>后缀），此前备份只备管理员基文件、恢复会
静默丢非管理员隐私登记；现派生文件一并入备（条目名只记
privacy-<哈希>，不记邮箱/源路径），旧十五路备份仍可校验。
- 源文件须环境路径齐、存在、0600、非符号链接，缺一具名拒绝；
- 备份目录 0700、文件 0600、临时目录写完校验后原子改名；
- manifest 只记逻辑名/字节/sha256，永不记源路径与任何值；
- audit 备份须过哈希链校验，state/registration 须 JSON 对象；
- 只做恢复预览（applied=False），真恢复覆盖生产文件等掌舵人放行；
- 备份演练不等于备份四证已过：六闸恒0/6、sellable=0、真数0/118。
用法：python3 persistence_backup.py backup|verify|preview DEST
"""
import hashlib
import json
import os
import pathlib
import re
import shutil
import stat
import sys
import tempfile

import audit_chain

SOURCES = {
    "state": "MEMBER_ADMIN_STATE_PATH",
    "audit": "MEMBER_ADMIN_AUDIT_PATH",
    "registration": "MEMBER_ADMIN_REGISTRATION_PATH",
    "password_reset": "MEMBER_ADMIN_PASSWORD_RESET_PATH",
    "dialogue_queue": "MEMBER_ADMIN_DIALOGUE_QUEUE_PATH",
    "observation": "MEMBER_ADMIN_OBSERVATION_PATH",
    "group_messages": "MEMBER_ADMIN_GROUP_MESSAGES_PATH",
    "privacy": "MEMBER_ADMIN_PRIVACY_PATH",
    "login_lockout": "MEMBER_ADMIN_LOGIN_LOCKOUT_PATH",
    "email_verification_attempts":
        "MEMBER_ADMIN_EMAIL_VERIFICATION_ATTEMPTS_PATH",
    "safety_cases": "MEMBER_ADMIN_SAFETY_CASES_PATH",
    "draft_collections": "MEMBER_ADMIN_DRAFT_COLLECTIONS_PATH",
    "data_selection": "MEMBER_ADMIN_DATA_SELECTION_PATH",
    "teaching_selection":
        "MEMBER_ADMIN_TEACHING_SELECTION_PATH",
    "sessions": "MEMBER_ADMIN_SESSIONS_PATH",
}
# 路径环境变量里具名排除备份的一路：访问日志是 JSONL 追加日志
# （单代轮换 .1），不是 JSON 状态，入备会撞 JSON 对象校验；
# 此前无具名排除，恢复静默丢日志无人知道。排除须具名+理由+
# 恢复损失，新增路径变量未入备又未具名排除即范围不闭合。
EXCLUDED_PATHS = {
    "MEMBER_ADMIN_ACCESS_LOG_PATH":
        "append_only_jsonl_access_log_single_generation_rotation_"
        "not_json_state_restore_does_not_recreate_log_loss_named",
}
MANIFEST_NAME = "manifest.json"
PRIVACY_OWNER_ENTRY_RE = re.compile(r"^privacy-[0-9a-f]{16}$")
PRIVACY_OWNER_MAX = 10000
MANIFEST_KEYS = {"kind", "entries", "gates_passed", "gates_total",
                 "sellable", "charging", "true_numbers",
                 "backup_is_production_proof", "verdict"}
ENTRY_KEYS = {"name", "bytes", "sha256"}


class BackupError(ValueError):
    pass


def _gate_fields():
    return {"gates_passed": 0, "gates_total": 6, "sellable": 0,
            "charging": False, "purchasable": False, "price": None,
            "deployed": False, "true_numbers": "0/118", "verdict": "待补",
            "backup_is_production_proof": False}


def _privacy_owner_files(env):
    raw = env.get(SOURCES["privacy"], "")
    if not raw:
        return []
    base = pathlib.Path(raw)
    if not base.parent.is_dir():
        return []
    pattern = re.compile(
        "^" + re.escape(base.stem) + "-([0-9a-f]{16})"
        + re.escape(base.suffix) + "$")
    found = []
    for path in sorted(base.parent.iterdir()):
        match = pattern.match(path.name)
        if match:
            found.append(("privacy-" + match.group(1), path))
    return found


def scope_closure(path_env_names):
    """备份范围闭合：每个路径环境变量须入备或具名排除，
    未交代的具名 unaccounted 且 closed=False，不静默少备。"""
    names = sorted(set(path_env_names or []))
    in_backup = [n for n in names if n in SOURCES.values()]
    excluded = [{"env": n, "reason": EXCLUDED_PATHS[n],
                 "in_backup": False, "restore_recreates": False}
                for n in names if n in EXCLUDED_PATHS]
    unaccounted = [n for n in names
                   if n not in SOURCES.values()
                   and n not in EXCLUDED_PATHS]
    conflict = sorted(set(SOURCES.values()) & set(EXCLUDED_PATHS))
    return {"closed": not unaccounted and not conflict,
            "path_total": len(names),
            "in_backup_total": len(in_backup),
            "in_backup": in_backup,
            "excluded_total": len(excluded),
            "excluded": excluded,
            "unaccounted": unaccounted,
            "excluded_but_in_backup_conflict": conflict,
            "exclusion_is_backup": False}


def status(env=None):
    env = os.environ if env is None else env
    present = {name: bool(env.get(var)) for name, var in SOURCES.items()}
    owner_total = (len(_privacy_owner_files(env))
                   if present["privacy"] else None)
    return {"ok": True, "sources_present": present,
            "all_sources_present": all(present.values()),
            "privacy_owner_files_total": owner_total,
            "privacy_owner_files_in_backup_scope": True,
            "sources_total": len(SOURCES),
            "excluded_paths": [{"env": n, "reason": r,
                                "in_backup": False,
                                "restore_recreates": False}
                               for n, r in sorted(
                                   EXCLUDED_PATHS.items())],
            "excluded_total": len(EXCLUDED_PATHS),
            "exclusion_is_backup": False,
            "restore_applied": False, **_gate_fields(),
            "note": "备份演练不等于备份四证已过，真恢复等掌舵人放行"}


def _read_source(name, env):
    var = SOURCES[name]
    raw = env.get(var, "")
    if not raw:
        raise BackupError(name + "_path_missing_memory_sample")
    path = pathlib.Path(raw)
    if path.is_symlink():
        raise BackupError(name + "_source_is_symlink")
    if not path.is_file():
        raise BackupError(name + "_source_missing")
    if stat.S_IMODE(path.stat().st_mode) & 0o077:
        raise BackupError(name + "_source_mode_not_0600")
    data = path.read_bytes()
    if name == "audit":
        try:
            audit_chain.AuditChainStore(str(path))
        except audit_chain.AuditChainError as exc:
            raise BackupError("audit_chain_invalid:" + str(exc)) from exc
    else:
        try:
            parsed = json.loads(data.decode("utf-8"))
        except (ValueError, UnicodeDecodeError) as exc:
            raise BackupError(name + "_source_not_json") from exc
        if not isinstance(parsed, dict):
            raise BackupError(name + "_source_not_json_object")
    return data


def _write_0600(path, data):
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    try:
        os.write(fd, data)
        os.fsync(fd)
    finally:
        os.close(fd)
    os.chmod(path, 0o600)


def _read_privacy_owner(name, path):
    if path.is_symlink():
        raise BackupError(name + "_source_is_symlink")
    if not path.is_file():
        raise BackupError(name + "_source_missing")
    if stat.S_IMODE(path.stat().st_mode) & 0o077:
        raise BackupError(name + "_source_mode_not_0600")
    data = path.read_bytes()
    try:
        parsed = json.loads(data.decode("utf-8"))
    except (ValueError, UnicodeDecodeError) as exc:
        raise BackupError(name + "_source_not_json") from exc
    if not isinstance(parsed, dict):
        raise BackupError(name + "_source_not_json_object")
    return data


def create_backup(dest, env=None):
    env = os.environ if env is None else env
    dest = pathlib.Path(dest)
    if dest.exists() or dest.is_symlink():
        raise BackupError("backup_dest_already_exists")
    if not dest.parent.is_dir():
        raise BackupError("backup_dest_parent_missing")
    payloads = {name: _read_source(name, env) for name in SOURCES}
    owner_files = _privacy_owner_files(env)
    if len(owner_files) > PRIVACY_OWNER_MAX:
        raise BackupError("privacy_owner_files_too_many")
    for name, path in owner_files:
        payloads[name] = _read_privacy_owner(name, path)
    entries = [{"name": name, "bytes": len(data),
                "sha256": hashlib.sha256(data).hexdigest()}
               for name, data in sorted(payloads.items())]
    manifest = {"kind": "member_admin_persistence_backup_v1",
                "entries": entries, "gates_passed": 0, "gates_total": 6,
                "sellable": 0, "charging": False,
                "true_numbers": "0/118",
                "backup_is_production_proof": False, "verdict": "待补"}
    tmp = pathlib.Path(tempfile.mkdtemp(prefix=".backup-tmp-",
                                        dir=str(dest.parent)))
    try:
        os.chmod(tmp, 0o700)
        for name, data in payloads.items():
            _write_0600(tmp / (name + ".json"), data)
        _write_0600(tmp / MANIFEST_NAME,
                    json.dumps(manifest, ensure_ascii=False,
                               sort_keys=True).encode("utf-8"))
        verify_backup(tmp)
        os.rename(tmp, dest)
    except BaseException:
        shutil.rmtree(tmp, ignore_errors=True)
        raise
    return {"ok": True, "entries": entries, "dest_name": dest.name,
            **_gate_fields()}


def verify_backup(dest):
    dest = pathlib.Path(dest)
    if dest.is_symlink() or not dest.is_dir():
        raise BackupError("backup_dest_not_directory")
    if stat.S_IMODE(dest.stat().st_mode) & 0o077:
        raise BackupError("backup_dest_mode_not_0700")
    manifest_path = dest / MANIFEST_NAME
    if stat.S_IMODE(manifest_path.stat().st_mode) & 0o077:
        raise BackupError("manifest_mode_not_0600")
    try:
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    except ValueError as exc:
        raise BackupError("manifest_not_json") from exc
    if not isinstance(manifest, dict) or set(manifest) != MANIFEST_KEYS:
        raise BackupError("manifest_shape_invalid")
    if (manifest["kind"] != "member_admin_persistence_backup_v1"
            or manifest["gates_passed"] != 0
            or manifest["sellable"] != 0
            or manifest["charging"] is not False
            or manifest["backup_is_production_proof"] is not False):
        raise BackupError("manifest_gate_fields_invalid")
    entries = manifest["entries"]
    names = [e.get("name") for e in entries
             if isinstance(e, dict)] if isinstance(entries, list) else []
    if (not isinstance(entries, list)
            or len(names) != len(entries)
            or len(set(names)) != len(names)
            or not set(SOURCES) <= set(names)
            or len(names) > len(SOURCES) + PRIVACY_OWNER_MAX
            or any(name not in SOURCES
                   and not PRIVACY_OWNER_ENTRY_RE.match(str(name))
                   for name in names)):
        raise BackupError("manifest_entries_invalid")
    expected = {name + ".json" for name in names} | {MANIFEST_NAME}
    actual = {p.name for p in dest.iterdir()}
    if actual != expected:
        raise BackupError("backup_file_set_mismatch:"
                          + ",".join(sorted(actual ^ expected)))
    for entry in entries:
        if set(entry) != ENTRY_KEYS:
            raise BackupError("manifest_entry_shape_invalid")
        path = dest / (entry["name"] + ".json")
        if path.is_symlink():
            raise BackupError(entry["name"] + "_backup_is_symlink")
        if stat.S_IMODE(path.stat().st_mode) & 0o077:
            raise BackupError(entry["name"] + "_backup_mode_not_0600")
        data = path.read_bytes()
        if (len(data) != entry["bytes"]
                or hashlib.sha256(data).hexdigest() != entry["sha256"]):
            raise BackupError(entry["name"] + "_backup_hash_mismatch")
        if entry["name"] == "audit":
            try:
                audit_chain.AuditChainStore(str(path))
            except audit_chain.AuditChainError as exc:
                raise BackupError("audit_backup_chain_invalid:"
                                  + str(exc)) from exc
        else:
            try:
                parsed = json.loads(data.decode("utf-8"))
            except (ValueError, UnicodeDecodeError) as exc:
                raise BackupError(entry["name"]
                                  + "_backup_not_json") from exc
            if not isinstance(parsed, dict):
                raise BackupError(entry["name"]
                                  + "_backup_not_json_object")
    return {"ok": True, "entries": entries, "verified": True,
            **_gate_fields()}


def restore_preview(dest, env=None):
    env = os.environ if env is None else env
    verified = verify_backup(dest)
    targets = {}
    for name, var in SOURCES.items():
        raw = env.get(var, "")
        targets[name] = {"env": var, "path_present": bool(raw),
                         "would_overwrite": bool(raw)
                         and pathlib.Path(raw).exists()}
    base_raw = env.get(SOURCES["privacy"], "")
    for entry in verified["entries"]:
        name = entry["name"]
        if name in SOURCES:
            continue
        digest = name[len("privacy-"):]
        target = (pathlib.Path(base_raw).with_name(
            pathlib.Path(base_raw).stem + "-" + digest
            + pathlib.Path(base_raw).suffix) if base_raw else None)
        targets[name] = {"env": SOURCES["privacy"],
                         "path_present": bool(base_raw),
                         "would_overwrite": bool(target)
                         and target.exists()}
    return {"ok": True, "applied": False, "executed": False,
            "entries": verified["entries"], "targets": targets,
            "restore_requires_helmsman_release": True,
            **_gate_fields()}


def main(argv=None):
    argv = sys.argv[1:] if argv is None else argv
    if len(argv) != 2 or argv[0] not in ("backup", "verify", "preview"):
        print("用法: python3 persistence_backup.py "
              "backup|verify|preview DEST")
        return 2
    action, dest = argv
    try:
        if action == "backup":
            result = create_backup(dest)
        elif action == "verify":
            result = verify_backup(dest)
        else:
            result = restore_preview(dest)
    except BackupError as exc:
        print(json.dumps({"ok": False, "error": str(exc),
                          **_gate_fields()}, ensure_ascii=False))
        return 2
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
