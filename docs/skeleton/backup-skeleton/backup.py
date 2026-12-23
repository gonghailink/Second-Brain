"""备份栏目骨架: 接口/功能/权限三面, UI 后贴只调接口.
定版口径: R2 冷存经 gw 总线, 最新2包加密包, 每日05:30 CST, Owner 身份,
闪念不入备份, 删除旧包属保留域须掌舵人批准, 解密复核走 vault 引用不传明文口令.
"""
import hashlib

SCHEDULE_CST = "05:30"
KEEP_LATEST = 2
ROLES_OK = {"team", "admin", "owner", "helmsman"}


class BackupError(Exception):
    pass


class BackupSkeleton:
    def __init__(self):
        self.packages = []  # dicts: id, sha256, bytes, encrypted, uploaded, readback_ok
        self._audit = []
        self._seq = 0

    def _log(self, actor, action, detail=""):
        self._audit.append({"actor": actor, "action": action, "detail": detail})

    def _check_actor(self, actor):
        if actor.get("role") not in ROLES_OK:
            raise BackupError("PERMISSION_DENIED")

    def create_package(self, actor, manifest, payload: bytes, encrypted=True):
        """manifest: list of entry names; 闪念条目拒入包."""
        self._check_actor(actor)
        if not encrypted:
            raise BackupError("MUST_ENCRYPT")
        for name in manifest:
            if "flash" in name.lower() or "闪念" in name:
                raise BackupError("FLASH_EXCLUDED")
        self._seq += 1
        pkg = {
            "id": f"pkg-{self._seq:03d}",
            "sha256": hashlib.sha256(payload).hexdigest(),
            "bytes": len(payload),
            "encrypted": True,
            "uploaded": False,
            "readback_ok": False,
            "deleted": False,
        }
        self.packages.append(pkg)
        self._log(actor.get("id", "?"), "create_package", pkg["id"])
        return dict(pkg)

    def register_upload(self, actor, pkg_id, channel="gw_bus"):
        """上传只走 gw 总线, 不直连冷存."""
        self._check_actor(actor)
        if channel != "gw_bus":
            raise BackupError("BUS_ONLY")
        pkg = self._get(pkg_id)
        pkg["uploaded"] = True
        self._log(actor.get("id", "?"), "register_upload", pkg_id)
        return dict(pkg)

    def verify_readback(self, actor, pkg_id, remote_sha256):
        self._check_actor(actor)
        pkg = self._get(pkg_id)
        if not pkg["uploaded"]:
            raise BackupError("NOT_UPLOADED")
        pkg["readback_ok"] = remote_sha256 == pkg["sha256"]
        self._log(actor.get("id", "?"), "verify_readback", f"{pkg_id}:{pkg['readback_ok']}")
        return pkg["readback_ok"]

    def keep2_plan(self, actor):
        """保留最新2包已回读包, 其余列待批删清单(不自动删)."""
        self._check_actor(actor)
        live = [p for p in self.packages if not p["deleted"] and p["readback_ok"]]
        keep = [p["id"] for p in live[-KEEP_LATEST:]]
        pending_delete = [p["id"] for p in live[:-KEEP_LATEST]] if len(live) > KEEP_LATEST else []
        return {"keep": keep, "pending_delete_approval": pending_delete}

    def approve_delete(self, actor, pkg_id):
        """删除旧包保留域: 仅掌舵人批准, 管理员不可单独删."""
        if actor.get("role") != "helmsman":
            raise BackupError("RESERVED_HELMSMAN_ONLY")
        plan = self.keep2_plan({"role": "team", "id": "system"})
        if pkg_id not in plan["pending_delete_approval"]:
            raise BackupError("NOT_IN_DELETE_PLAN")
        pkg = self._get(pkg_id)
        pkg["deleted"] = True
        self._log(actor.get("id", "?"), "approve_delete", pkg_id)
        return dict(pkg)

    def decrypt_check(self, actor, pkg_id, vault_ref=None, raw_passphrase=None):
        """解密复核只接受 vault 引用, 明文口令拒收."""
        self._check_actor(actor)
        if raw_passphrase:
            raise BackupError("NO_RAW_PASSPHRASE")
        if not vault_ref:
            raise BackupError("VAULT_REF_REQUIRED")
        pkg = self._get(pkg_id)
        ok = bool(pkg["encrypted"] and pkg["readback_ok"])
        self._log(actor.get("id", "?"), "decrypt_check", f"{pkg_id}:{ok}")
        return ok

    def _get(self, pkg_id):
        for p in self.packages:
            if p["id"] == pkg_id:
                return p
        raise BackupError("NO_SUCH_PACKAGE")

    def audit_log(self):
        return list(self._audit)
