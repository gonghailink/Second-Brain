"""正式鉴权适配器（生产闸准备，本地可测，未部署）。

三选一判定：正式鉴权最实——亲看包已齐、生产回读适配器已在，
唯登录仍是演示密码无盐 sha256，是生产闸里可本地推进的真缺口。

边界（图纸/硬闸）：
- 默认 local_demo：仅本地样本，演示账号照旧，页面明示演示密码；
- production 模式（MEMBER_ADMIN_AUTH_MODE=production）：
  * 必须 MEMBER_ADMIN_EMAIL 为非 example 域的真实管理员邮箱；
  * 必须 MEMBER_ADMIN_PASSWORD_PBKDF2 为
    pbkdf2_sha256$迭代$盐base64$哈希base64，迭代>=600000、盐>=16B、哈希32B；
  * 演示密码/已知弱密码即使哈希对上也具名拒绝；
  * 任一配置缺失/不合规 -> 具名 blockers，登录关死，绝不回退演示；
  * 密码明文永不存文件/日志/返回值，哈希只从环境注入（保险库），不写仓；
  * 会话 cookie 生产模式加 Secure（接线在 app.py）。
- 配置齐 != 正式鉴权闸已过：闸仍须掌舵人放行+部署后回读，gates_passed 恒0，
  sellable=0、charging=false、真数0/118 不翻。
"""
import base64
import hashlib
import hmac
import json
import os
import pathlib
import tempfile
import threading
import time

DEMO_EMAIL = "boss@example.com"
DEMO_PASSWORD = "demo-admin"
MIN_ITERATIONS = 600_000
KNOWN_WEAK = {"demo-admin", "admin", "password", "12345678", "changeme"}
# 未知邮箱时跑等成本 PBKDF2，抹平计时差（盐固定仅作计时填充，非凭证）
_DUMMY_SALT = b"nexus-dummy-salt-16"
_DUMMY_HASH = hashlib.pbkdf2_hmac(
    "sha256", b"dummy-password-not-a-credential", _DUMMY_SALT, MIN_ITERATIONS)


def hash_password(password, iterations=MIN_ITERATIONS, salt=None):
    """生成可注入环境的 PBKDF2 哈希串（铸造时用，明文不落盘）。"""
    salt = salt or os.urandom(16)
    digest = hashlib.pbkdf2_hmac(
        "sha256", password.encode(), salt, iterations)
    return "pbkdf2_sha256${}${}${}".format(
        iterations,
        base64.b64encode(salt).decode(),
        base64.b64encode(digest).decode())


def _parse_hash(value):
    """解析哈希串，返回 (iterations, salt, digest) 或 (None, error)。"""
    parts = (value or "").split("$")
    if len(parts) != 4 or parts[0] != "pbkdf2_sha256":
        return None, "admin_password_hash_format_invalid"
    try:
        iterations = int(parts[1])
        salt = base64.b64decode(parts[2], validate=True)
        digest = base64.b64decode(parts[3], validate=True)
    except Exception:
        return None, "admin_password_hash_format_invalid"
    if iterations < MIN_ITERATIONS:
        return None, "admin_password_iterations_too_low"
    if len(salt) < 16:
        return None, "admin_password_salt_too_short"
    if len(digest) != 32:
        return None, "admin_password_hash_length_invalid"
    return (iterations, salt, digest), None


class FormalAuth:
    """管理员鉴权：local_demo 样本 / production 正式，两路不混。"""

    def __init__(self, env=None):
        env = os.environ if env is None else env
        self.mode = (env.get("MEMBER_ADMIN_AUTH_MODE") or "local_demo").strip()
        self.blockers = []
        self.admin_email = DEMO_EMAIL
        self._parsed = None
        if self.mode == "local_demo":
            self._demo_password = env.get(
                "MEMBER_ADMIN_DEMO_PASSWORD", DEMO_PASSWORD)
        elif self.mode == "production":
            email = (env.get("MEMBER_ADMIN_EMAIL") or "").strip().lower()
            if not email or "@" not in email:
                self.blockers.append("admin_email_missing")
            elif email.endswith("@example.com") or email == DEMO_EMAIL:
                self.blockers.append("admin_email_is_demo")
            else:
                self.admin_email = email
            raw = env.get("MEMBER_ADMIN_PASSWORD_PBKDF2") or ""
            if not raw:
                self.blockers.append("admin_password_hash_missing")
            else:
                self._parsed, error = _parse_hash(raw)
                if error:
                    self.blockers.append(error)
        else:
            self.blockers.append("auth_mode_unknown")

    @property
    def is_production(self):
        return self.mode == "production"

    @property
    def configured(self):
        """production 配置齐全（仍不等于生产闸已过）。"""
        return self.is_production and not self.blockers

    def status(self):
        """无秘密状态：模式/配置/卡点，闸恒未过。"""
        return {
            "mode": self.mode,
            "production_configured": self.configured,
            "demo_login_allowed": self.mode == "local_demo",
            "blockers": list(self.blockers),
            "gate_passed": False,
            "deployed": False, "sellable": 0, "charging": False,
        }

    def verify(self, email, password):
        """验管理员登录。返回 (ok, error)；失败具名，不回退演示。"""
        email = (email or "").strip().lower()[:254]
        password = password or ""
        if self.mode == "local_demo":
            ok = email == DEMO_EMAIL and hmac.compare_digest(
                password, self._demo_password)
            return ok, None if ok else "invalid_credentials"
        if self.blockers:
            return False, "production_auth_not_configured"
        if password in KNOWN_WEAK:
            return False, "weak_or_demo_password_rejected"
        iterations, salt, digest = self._parsed
        if email != self.admin_email:
            candidate = hashlib.pbkdf2_hmac(
                "sha256", password.encode(), _DUMMY_SALT, MIN_ITERATIONS)
            hmac.compare_digest(candidate, _DUMMY_HASH)
            return False, "invalid_credentials"
        candidate = hashlib.pbkdf2_hmac(
            "sha256", password.encode(), salt, iterations)
        ok = hmac.compare_digest(candidate, digest)
        return ok, None if ok else "invalid_credentials"

    def session_cookie(self, token, ttl_seconds):
        cookie = (f"session={token}; Path=/; Max-Age={ttl_seconds}; "
                  "HttpOnly; SameSite=Lax")
        if self.is_production:
            cookie += "; Secure"
        return cookie


class LoginLockoutError(ValueError):
    """Named, fail-closed login-lockout persistence error."""


class LoginLockoutStore:
    """登录防爆破锁定落盘（骨架缺口6）。

    此前失败计数/锁定只在内存，重启即清零，防爆破可被重启绕过。
    给路径则哈希键记录 0600 原子落盘、重启恢复锁定；无路径内存
    样本明标。文件只记 key 的 sha256（来源+邮箱不落明文）、失败
    时间戳与锁定截止，永不记密码。损坏/符号链接具名拒绝启动；
    写失败保留内存锁定并具名标记，不因落盘失败放行。
    """

    def __init__(self, path=None, max_failures=5, window_seconds=300,
                 lock_seconds=300):
        self._lock = threading.Lock()
        self._records = {}
        self.max_failures = max_failures
        self.window_seconds = window_seconds
        self.lock_seconds = lock_seconds
        self.path = pathlib.Path(path).expanduser() if path else None
        self.persistence_error = None
        if self.path is not None and self.path.exists():
            self._records = self._load()

    @property
    def durable(self):
        return self.path is not None

    @property
    def persistence_mode(self):
        return "file_0600" if self.durable else "memory_sample"

    @staticmethod
    def _key_hash(key):
        source, email = key
        raw = (str(source) + "\x00" + str(email).strip().lower())
        return hashlib.sha256(raw.encode()).hexdigest()

    def _load(self):
        if self.path.is_symlink():
            raise LoginLockoutError("login_lockout_path_symlink_forbidden")
        try:
            payload = json.loads(self.path.read_text(encoding="utf-8"))
        except (OSError, UnicodeDecodeError, json.JSONDecodeError) as exc:
            raise LoginLockoutError(
                "login_lockout_file_unreadable_or_corrupt") from exc
        if (not isinstance(payload, dict)
                or set(payload) != {"version", "records"}
                or payload["version"] != 1
                or not isinstance(payload["records"], list)
                or len(payload["records"]) > 10000):
            raise LoginLockoutError("login_lockout_file_schema_invalid")
        records = {}
        now = time.time()
        for record in payload["records"]:
            if (not isinstance(record, dict)
                    or set(record) != {"key_hash", "failures",
                                       "locked_until"}):
                raise LoginLockoutError("login_lockout_record_schema_invalid")
            key_hash = record["key_hash"]
            failures = record["failures"]
            locked_until = record["locked_until"]
            if (not isinstance(key_hash, str) or len(key_hash) != 64
                    or any(c not in "0123456789abcdef" for c in key_hash)
                    or key_hash in records
                    or not isinstance(failures, list)
                    or len(failures) > 100
                    or any(not isinstance(x, (int, float))
                           or isinstance(x, bool) or x < 0
                           for x in failures)
                    or not isinstance(locked_until, (int, float))
                    or isinstance(locked_until, bool)
                    or locked_until < 0):
                raise LoginLockoutError("login_lockout_record_schema_invalid")
            failures = [x for x in failures
                        if x > now - self.window_seconds]
            if failures or locked_until > now:
                records[key_hash] = {"failures": failures,
                                     "locked_until": locked_until}
        return records

    def _save_locked(self):
        if self.path is None:
            return
        payload = {"version": 1, "records": [
            {"key_hash": k, "failures": list(v["failures"]),
             "locked_until": v["locked_until"]}
            for k, v in sorted(self._records.items())]}
        text = json.dumps(payload, ensure_ascii=False, sort_keys=True,
                          indent=2) + "\n"
        try:
            self.path.parent.mkdir(parents=True, exist_ok=True)
            fd, tmp_name = tempfile.mkstemp(
                prefix=self.path.name + ".", suffix=".tmp",
                dir=str(self.path.parent))
            try:
                os.fchmod(fd, 0o600)
                with os.fdopen(fd, "w", encoding="utf-8") as handle:
                    handle.write(text)
                    handle.flush()
                    os.fsync(handle.fileno())
                os.replace(tmp_name, self.path)
            except BaseException:
                try:
                    os.unlink(tmp_name)
                except OSError:
                    pass
                raise
            self.persistence_error = None
        except OSError:
            # 写失败不放行：内存锁定照常，具名标记待修。
            self.persistence_error = "login_lockout_write_failed_memory_held"

    def retry_after(self, key, now=None):
        now = time.time() if now is None else now
        with self._lock:
            stale = [k for k, v in self._records.items()
                     if v["locked_until"] <= now
                     and (not v["failures"]
                          or v["failures"][-1] <= now - self.window_seconds)]
            for k in stale:
                self._records.pop(k, None)
            if stale:
                self._save_locked()
            record = self._records.get(self._key_hash(key))
            if record and record["locked_until"] > now:
                return max(1, int(record["locked_until"] - now + 0.999))
            return 0

    def record_failure(self, key, now=None):
        now = time.time() if now is None else now
        with self._lock:
            key_hash = self._key_hash(key)
            if key_hash not in self._records \
                    and len(self._records) >= 10000:
                return self.max_failures, self.lock_seconds
            record = self._records.setdefault(
                key_hash, {"failures": [], "locked_until": 0})
            record["failures"] = [t for t in record["failures"]
                                  if t > now - self.window_seconds]
            record["failures"].append(now)
            if len(record["failures"]) >= self.max_failures:
                record["locked_until"] = now + self.lock_seconds
                record["failures"] = []
                self._save_locked()
                return self.max_failures, self.lock_seconds
            self._save_locked()
            return len(record["failures"]), 0

    def clear(self, key):
        with self._lock:
            if self._records.pop(self._key_hash(key), None) is not None:
                self._save_locked()

    def status(self):
        with self._lock:
            return {"durable": self.durable,
                    "persistence_mode": self.persistence_mode,
                    "persistence_error": self.persistence_error,
                    "tracked_keys": len(self._records)}
