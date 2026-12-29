"""用户数据主权本地面：同意默认关、可撤销，删除只登记不冒充执行。

骨架缺口6：同意/导出申请/删除申请此前只在内存，重启静默丢失全部
待处理申请（删除申请丢了等于用户行使权利的登记没了）。给路径则
0600原子落盘重启恢复、损坏/符号链接具名拒绝、写失败回滚；
无路径内存样本明标。落盘不等于生产导出/删除已接。
本地导出包（骨架缺口6续）：此前导出只登记清单不生成包，用户拿不到
自己的数据。本人可生成 local_sample JSON 包（七段闭合、内容哈希），
含本人会话哈希引用元数据（令牌永不入包），
他人具名拒绝且不泄存在，密钥类字段入包具名拦截；生产导出仍未接。
"""
import hashlib
import json
import os
import pathlib
import threading
import time

EXPORT_MAX = 100
# 同意变更历史（骨架缺口6）：此前只存当前值+更新时刻，授予后
# 撤销即覆盖，事后无据证明何时授予/撤销。现逐次真变更入账
# （同值 unchanged 不入），有界1000件、序号单调，截断靠首序号
# >1 可见不静默；撤销永不因账满被挡（满则淘汰最旧）。
CONSENT_HISTORY_MAX = 1000
CONSENT_ACTIONS = ("grant", "revoke")
# 本地导出包七段闭集：账号样本/同意/数据类型选择/教学三维/
# 群消息本人元数据/对话队列本人元数据/本人会话哈希引用元数据，
# 缺段或多段具名拒绝。会话段只哈希引用+时刻，令牌永不入包。
EXPORT_PACKAGE_SECTIONS = ("account", "consent", "data_type_selection",
                           "teaching_selection", "group_messages_own",
                           "dialogue_queue_own", "sessions_own")
# 密钥类字段永不入包：精确名或 _token/_password/_secret 后缀拦截。
EXPORT_FORBIDDEN_KEYS = frozenset({
    "password", "passwd", "token", "session", "cookie", "byo_key",
    "api_key", "secret", "credential", "credentials", "private_key"})


def _export_marks():
    return {"local_sample": True, "production_export": False,
            "deployed": False, "sellable": 0, "charging": False,
            "purchasable": False, "price": None,
            "true_numbers": "0/118", "production_gates": "0/6",
            "gates_passed": 0, "gates_total": 6}


def export_not_own():
    # 他人/未知同回一具名拒绝，不回显目标、不泄存在与否。
    return {"ok": False, "error": "privacy_export_not_own",
            "applied": False, **_export_marks()}


def _forbidden_key(value):
    if isinstance(value, dict):
        for key, item in value.items():
            name = str(key).lower()
            if name in EXPORT_FORBIDDEN_KEYS or name.endswith(
                    ("_token", "_password", "_secret", "_api_key")):
                return name
            found = _forbidden_key(item)
            if found:
                return found
    elif isinstance(value, list):
        for item in value:
            found = _forbidden_key(item)
            if found:
                return found
    return None


def build_local_export_package(owner_email, requested_email, sections,
                               generated_at=None):
    """本人本地导出包：主人隔离、七段闭合、无密钥、内容哈希可复算。

    content_sha256 为去掉该字段后整包规范 JSON 的 sha256，收包人
    可独立复算闭合。包只含调用方白名单组装的本人段，本函数再
    扫一遍密钥类字段兜底，命中具名拒绝不生成。
    """
    if requested_email and requested_email != owner_email:
        return export_not_own()
    if not isinstance(sections, dict) \
            or set(sections) != set(EXPORT_PACKAGE_SECTIONS):
        return {"ok": False,
                "error": "privacy_export_sections_incomplete",
                "applied": False, **_export_marks()}
    if _forbidden_key(sections):
        return {"ok": False,
                "error": "privacy_export_secret_field_blocked",
                "applied": False, **_export_marks()}
    package = {"ok": True, "export_kind": "local_sample",
               "owner_email": owner_email,
               "generated_at": int(time.time())
               if generated_at is None else int(generated_at),
               "sections": list(EXPORT_PACKAGE_SECTIONS),
               "data": sections,
               "secrets_included": False,
               "other_users_data_included": False,
               **_export_marks()}
    canonical = json.dumps(package, ensure_ascii=False,
                           sort_keys=True).encode()
    package["content_sha256"] = hashlib.sha256(canonical).hexdigest()
    return package


def verify_local_export_package(package):
    """复验本地导出包：收包人此前只能自己写脚本复算哈希，
    包被改过/截断/混入密钥字段无具名判定。本函数只验
    结构与内容哈希，不回显包内容与主人邮箱，不等于
    生产导出已接。"""
    def bad(error):
        return {"ok": False, "verified": False, "error": error,
                "applied": False, **_export_marks()}
    if not isinstance(package, dict) \
            or package.get("ok") is not True \
            or package.get("export_kind") != "local_sample":
        return bad("privacy_export_package_invalid")
    if package.get("sections") != list(EXPORT_PACKAGE_SECTIONS) \
            or not isinstance(package.get("data"), dict) \
            or set(package["data"]) != set(EXPORT_PACKAGE_SECTIONS):
        return bad("privacy_export_sections_incomplete")
    if _forbidden_key(package["data"]):
        return bad("privacy_export_secret_field_blocked")
    digest = package.get("content_sha256")
    if not isinstance(digest, str) or len(digest) != 64 \
            or any(c not in "0123456789abcdef" for c in digest):
        return bad("privacy_export_hash_missing")
    canonical = json.dumps(
        {k: v for k, v in package.items()
         if k != "content_sha256"},
        ensure_ascii=False, sort_keys=True).encode()
    if hashlib.sha256(canonical).hexdigest() != digest:
        return bad("privacy_export_hash_mismatch")
    return {"ok": True, "verified": True,
            "export_kind": "local_sample",
            "sections": list(EXPORT_PACKAGE_SECTIONS),
            "generated_at": package.get("generated_at"),
            "owner_present": bool(package.get("owner_email")),
            "content_echoed": False, "applied": False,
            **_export_marks()}


class PrivacyStoreError(ValueError):
    pass


class PrivacyStore:
    def __init__(self, owner_email, path=None):
        self.owner_email = owner_email
        self._path = pathlib.Path(path) if path else None
        self.lock = threading.Lock()
        self.aggregate_consent = False
        self.consent_updated_at = None
        self.consent_history = []
        self.export_requests = []
        self.delete_request = None
        if self._path and self._path.exists():
            self._load()

    @property
    def durable(self):
        return self._path is not None

    @property
    def persistence_mode(self):
        return "file_0600" if self.durable else "memory_sample"

    def _load(self):
        if self._path.is_symlink():
            raise PrivacyStoreError("privacy_path_symlink_forbidden")
        try:
            raw = json.loads(self._path.read_text(encoding="utf-8"))
        except Exception:
            raise PrivacyStoreError("privacy_corrupt")
        if not isinstance(raw, dict) or set(raw) not in (
                {"version", "owner_email", "aggregate_consent",
                 "consent_updated_at", "export_requests",
                 "delete_request"},
                {"version", "owner_email", "aggregate_consent",
                 "consent_updated_at", "consent_history",
                 "export_requests", "delete_request"}) \
                or raw["version"] != 1 \
                or raw["owner_email"] != self.owner_email \
                or not isinstance(raw["aggregate_consent"], bool) \
                or not (raw["consent_updated_at"] is None
                        or isinstance(raw["consent_updated_at"], int)) \
                or not isinstance(raw["export_requests"], list) \
                or len(raw["export_requests"]) > EXPORT_MAX \
                or not (raw["delete_request"] is None
                        or isinstance(raw["delete_request"], dict)):
            raise PrivacyStoreError("privacy_corrupt")
        history = raw.get("consent_history", [])
        if not isinstance(history, list) \
                or len(history) > CONSENT_HISTORY_MAX:
            raise PrivacyStoreError("privacy_corrupt")
        prev_seq = 0
        for item in history:
            if not isinstance(item, dict) or set(item) != {
                    "seq", "action", "aggregate_consent",
                    "changed_at"} \
                    or not isinstance(item["seq"], int) \
                    or isinstance(item["seq"], bool) \
                    or item["seq"] <= prev_seq \
                    or item["action"] not in CONSENT_ACTIONS \
                    or item["aggregate_consent"] is not (
                        item["action"] == "grant") \
                    or not isinstance(item["changed_at"], int) \
                    or isinstance(item["changed_at"], bool) \
                    or item["changed_at"] < 0:
                raise PrivacyStoreError("privacy_corrupt")
            prev_seq = item["seq"]
        if history and history[-1]["aggregate_consent"] is not \
                raw["aggregate_consent"]:
            raise PrivacyStoreError("privacy_corrupt")
        for item in raw["export_requests"]:
            if not isinstance(item, dict) or set(item) != {
                    "id", "state", "categories", "bytes_estimate",
                    "sha256", "download_ready", "applied"} \
                    or item["state"] != "pending_production_export" \
                    or item["download_ready"] is not False \
                    or item["applied"] is not False:
                raise PrivacyStoreError("privacy_corrupt")
        dr = raw["delete_request"]
        if dr is not None and not (
                (set(dr) == {"state", "deleted", "applied",
                             "requested_at"}
                 and dr["state"]
                 == "pending_identity_and_legal_review"
                 and dr["deleted"] is False
                 and dr["applied"] is False)
                or (set(dr) == {"state", "deleted", "applied",
                                "requested_at", "executed_at",
                                "production_deleted", "counts"}
                    and dr["state"] == "local_deleted"
                    and dr["deleted"] is True
                    and dr["applied"] is True
                    and dr["production_deleted"] is False
                    and isinstance(dr["counts"], dict))):
            raise PrivacyStoreError("privacy_corrupt")
        self.aggregate_consent = raw["aggregate_consent"]
        self.consent_updated_at = raw["consent_updated_at"]
        self.consent_history = [dict(x) for x in history]
        self.export_requests = raw["export_requests"]
        self.delete_request = raw["delete_request"]

    def _save_locked(self):
        if not self._path:
            return
        self._path.parent.mkdir(parents=True, exist_ok=True)
        tmp = self._path.with_suffix(self._path.suffix + ".tmp")
        data = json.dumps({
            "version": 1, "owner_email": self.owner_email,
            "aggregate_consent": self.aggregate_consent,
            "consent_updated_at": self.consent_updated_at,
            "consent_history": self.consent_history,
            "export_requests": self.export_requests,
            "delete_request": self.delete_request},
            ensure_ascii=False).encode()
        fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        try:
            os.write(fd, data)
            os.fsync(fd)
        finally:
            os.close(fd)
        os.replace(tmp, self._path)
        os.chmod(self._path, 0o600)

    def _snapshot_locked(self):
        return (self.aggregate_consent, self.consent_updated_at,
                [dict(x) for x in self.export_requests],
                dict(self.delete_request) if self.delete_request else None,
                [dict(x) for x in self.consent_history])

    def _restore_locked(self, snap):
        (self.aggregate_consent, self.consent_updated_at,
         self.export_requests, self.delete_request,
         self.consent_history) = snap

    def consent_history_view(self):
        with self.lock:
            return self._consent_history_view_locked()

    def _consent_history_view_locked(self):
        history = [dict(x) for x in self.consent_history]
        return {
            "consent_history": history,
            "consent_history_total": len(history),
            "consent_grant_total": sum(
                1 for x in history if x["action"] == "grant"),
            "consent_revoke_total": sum(
                1 for x in history if x["action"] == "revoke"),
            "consent_history_first_seq": (
                history[0]["seq"] if history else None),
            "consent_history_truncated": bool(
                history and history[0]["seq"] > 1),
            "consent_history_named_empty": (
                None if history
                else "named_empty_no_consent_history"),
            "consent_history_is_production": False}

    def payload(self, profile):
        with self.lock:
            return {
                "owner_email": self.owner_email,
                "data_sovereignty": "user",
                "isolated_storage": True,
                "admin_reads_other_users_raw_data": False,
                "aggregate_use": "consented_deidentified_only",
                "aggregate_consent": self.aggregate_consent,
                "aggregate_consent_default": False,
                "aggregate_consent_revocable": True,
                "consent_updated_at": self.consent_updated_at,
                **self._consent_history_view_locked(),
                "non_deidentified_full_use": False,
                "profile_categories": sorted(profile.keys()),
                "export_requests": [dict(x) for x in self.export_requests],
                "delete_request": dict(self.delete_request) if self.delete_request else None,
                "production_connected": False,
                "local_delete": {
                    "available": True, "kind": "local_sample",
                    "endpoint": "/cockpit/privacy/delete-execute",
                    "requires_prior_request": True,
                    "production_deleted": False},
                "local_sample": True,
                "production_export": False,
                "export_package": {
                    "available": True, "kind": "local_sample",
                    "endpoint": "/cockpit/privacy/export-package",
                    "sections": list(EXPORT_PACKAGE_SECTIONS),
                    "secrets_included": False,
                    "other_users_data_included": False},
                "durable": self.durable,
                "persistence_mode": self.persistence_mode,
            }

    def export_package(self, requested_email, sections):
        return build_local_export_package(
            self.owner_email, requested_email, sections)

    def set_consent(self, value, now=None):
        if value not in ("true", "false"):
            return {"ok": False, "error": "invalid_consent_value", "applied": False}
        with self.lock:
            target = value == "true"
            if target is self.aggregate_consent:
                return {"ok": True,
                        "aggregate_consent": self.aggregate_consent,
                        "revocable": True, "applied": False,
                        "unchanged": True, "local_sample_only": True,
                        **self._consent_history_view_locked(),
                        "persistence_mode": self.persistence_mode}
            snap = self._snapshot_locked()
            changed_at = int(now if now is not None else time.time())
            self.aggregate_consent = target
            self.consent_updated_at = changed_at
            seq = (self.consent_history[-1]["seq"] + 1
                   if self.consent_history else 1)
            self.consent_history.append({
                "seq": seq,
                "action": "grant" if target else "revoke",
                "aggregate_consent": target,
                "changed_at": changed_at})
            # 账满淘汰最旧、撤销永不被挡；首序号>1 明标截断。
            del self.consent_history[:-CONSENT_HISTORY_MAX]
            try:
                self._save_locked()
            except Exception:
                self._restore_locked(snap)
                return {"ok": False, "error": "privacy_write_failed",
                        "applied": False}
            return {"ok": True, "aggregate_consent": self.aggregate_consent,
                    "revocable": True, "applied": True,
                    "unchanged": False, "local_sample_only": True,
                    **self._consent_history_view_locked(),
                    "persistence_mode": self.persistence_mode}

    def request_export(self, profile):
        body = json.dumps(profile, ensure_ascii=False, sort_keys=True).encode()
        item = {"id": "exp-" + hashlib.sha256(body).hexdigest()[:12],
                "state": "pending_production_export",
                "categories": sorted(profile.keys()),
                "bytes_estimate": len(body),
                "sha256": hashlib.sha256(body).hexdigest(),
                "download_ready": False, "applied": False}
        with self.lock:
            if item not in self.export_requests:
                if len(self.export_requests) >= EXPORT_MAX:
                    return {"ok": False, "error": "privacy_export_store_full",
                            "applied": False}
                snap = self._snapshot_locked()
                self.export_requests.append(item)
                try:
                    self._save_locked()
                except Exception:
                    self._restore_locked(snap)
                    return {"ok": False, "error": "privacy_write_failed",
                            "applied": False}
        return {"ok": True, **item}

    def request_delete(self, confirmation):
        if confirmation != "DELETE_MY_DATA":
            return {"ok": False, "error": "delete_confirmation_mismatch",
                    "applied": False, "deleted": False}
        with self.lock:
            if self.delete_request is None:
                snap = self._snapshot_locked()
                self.delete_request = {
                    "state": "pending_identity_and_legal_review",
                    "deleted": False, "applied": False,
                    "requested_at": int(time.time())}
                try:
                    self._save_locked()
                except Exception:
                    self._restore_locked(snap)
                    return {"ok": False, "error": "privacy_write_failed",
                            "applied": False, "deleted": False}
            return {"ok": True, **self.delete_request}


    def execute_local_delete(self, confirmation, counts):
        # 本地删除执行（骨架缺口6）：须先登记删除申请+再次确认，
        # 清同意与导出登记，留 local_deleted 墓碑；生产删除未接
        # 明标 production_deleted=False，不冒充生产已删。幂等。
        if confirmation != "DELETE_MY_DATA":
            return {"ok": False,
                    "error": "delete_confirmation_mismatch",
                    "applied": False, "deleted": False}
        with self.lock:
            if self.delete_request is None:
                return {"ok": False,
                        "error": "privacy_delete_not_requested",
                        "applied": False, "deleted": False}
            if self.delete_request.get("state") == "local_deleted":
                return {"ok": True, **self.delete_request,
                        "duplicate": True, "local_sample_only": True}
            snap = self._snapshot_locked()
            self.aggregate_consent = False
            self.consent_updated_at = int(time.time())
            history_removed = len(self.consent_history)
            self.consent_history = []
            self.export_requests = []
            self.delete_request = {
                "state": "local_deleted", "deleted": True,
                "applied": True,
                "requested_at": snap[3]["requested_at"],
                "executed_at": int(time.time()),
                "production_deleted": False,
                "counts": {**dict(counts),
                           "consent_history_removed":
                               history_removed}}
            try:
                self._save_locked()
            except Exception:
                self._restore_locked(snap)
                return {"ok": False, "error": "privacy_write_failed",
                        "applied": False, "deleted": False}
            return {"ok": True, **self.delete_request,
                    "duplicate": False, "local_sample_only": True,
                    "persistence_mode": self.persistence_mode}
