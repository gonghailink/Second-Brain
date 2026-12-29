"""会话守护闸：有界会话表、空闲超时、cookie 歧义关死（本地样本）。

判定：此前会话表是两个无界 dict，只有绝对过期、没有空闲超时，
过期会话若不再被呈现永不清理，反复登录可无限堆积；cookie 解析
取第一个 session=，重复 session cookie（子域投毒/歧义）时认哪
个全凭顺序。现统一：会话表有界（满员先清过期、再淘汰最久未
用）、绝对过期与空闲超时双闸、每次解析顺手清扫、cookie 总长
有界且 session 必须单值合规格式，重复/畸形一律不认（fail-
closed），状态永不回显令牌。闸齐不等于已部署：六闸0/6、
deploy_allowed恒False、sellable=0、真数0/118。
"""
import hashlib
import json
import os
import pathlib
import re
import secrets
import sys
import tempfile
import threading
import time

MAX_COOKIE_CHARS = 4096
DEFAULT_MAX_SESSIONS = 64
DEFAULT_IDLE_SECONDS = 1800
_TOKEN_OK = re.compile(r"^[A-Za-z0-9_\-]{43}$")
_REF_OK = re.compile(r"^[0-9a-f]{16}$")


def _token_hash(token):
    return hashlib.sha256(str(token).encode()).hexdigest()


def session_ref(token):
    """会话公开引用：令牌哈希前缀，只认领不回显令牌本身。"""
    return _token_hash(token)[:16]


class SessionStoreError(ValueError):
    """具名会话落盘错误（损坏/符号链接），不回显文件内容。"""


class SessionConfigError(ValueError):
    """具名会话配置错误，只带错误码，不回显配置值。"""


def _bounded_env(env, name, default, low, high):
    raw = env.get(name)
    if raw is None or raw == "":
        return default
    try:
        value = int(raw)
    except (TypeError, ValueError):
        raise SessionConfigError("invalid_session_config:" + name)
    if value < low or value > high:
        raise SessionConfigError("invalid_session_config:" + name)
    return value


def parse_cookie_tokens(cookie_values):
    """从全部 Cookie 头取值，返回 (合规 session 令牌列表, 错误码)。

    总长超限、session 重复、格式畸形都具名；调用方认会话时必须
    恰好一个合规令牌，登出时则吊销全部呈现的合规令牌。
    """
    values = [str(v or "") for v in (cookie_values or [])]
    if sum(len(v) for v in values) > MAX_COOKIE_CHARS:
        return [], "cookie_header_too_large"
    found = []
    for value in values:
        for part in value.split(";"):
            item = part.strip()
            if item.startswith("session="):
                found.append(item[len("session="):])
    if not found:
        return [], None
    if len(found) > 1:
        good = [t for t in found if _TOKEN_OK.match(t)]
        return good, "duplicate_session_cookie"
    if not _TOKEN_OK.match(found[0]):
        return [], "invalid_session_token_format"
    return found, None


class SessionStore:
    """有界会话表：绝对过期+空闲超时双闸，满员淘汰最久未用。"""

    def __init__(self, ttl_seconds=28800, env=None, path=None):
        env = os.environ if env is None else env
        # 会话落盘（骨架缺口6）：给路径则只存令牌 sha256 哈希
        # 0600 原子落盘、重启恢复登录态，令牌原文永不落盘；
        # 无路径内存样本明标，重启全员掉线不冒充持久。
        if path is None:
            path = env.get("MEMBER_ADMIN_SESSIONS_PATH")
        self.path = pathlib.Path(path).expanduser() if path else None
        self.persistence_error = None
        self._last_persist = 0.0
        self.ttl_seconds = max(60, min(86400, int(ttl_seconds)))
        self.max_sessions = _bounded_env(
            env, "MEMBER_ADMIN_MAX_SESSIONS",
            DEFAULT_MAX_SESSIONS, 1, 1024)
        self.idle_seconds = _bounded_env(
            env, "MEMBER_ADMIN_SESSION_IDLE_SECONDS",
            DEFAULT_IDLE_SECONDS, 60, 86400)
        self._sessions = {}
        self._lock = threading.Lock()
        if self.path is not None and self.path.exists():
            self._sessions = self._load()
        self.expired_total = 0
        self.evicted_total = 0
        self.rejected_total = 0
        self.revoked_total = 0

    @property
    def durable(self):
        return self.path is not None

    @property
    def persistence_mode(self):
        return "file_0600" if self.durable else "memory_sample"

    def _load(self):
        if self.path.is_symlink():
            raise SessionStoreError("sessions_path_symlink_forbidden")
        try:
            payload = json.loads(self.path.read_text(encoding="utf-8"))
        except (OSError, UnicodeDecodeError, json.JSONDecodeError) as exc:
            raise SessionStoreError("sessions_file_corrupt") from exc
        if (not isinstance(payload, dict)
                or set(payload) != {"version", "records"}
                or payload["version"] != 1
                or not isinstance(payload["records"], list)
                or len(payload["records"]) > 1024):
            raise SessionStoreError("sessions_file_corrupt")
        records = {}
        now = time.time()
        for record in payload["records"]:
            if (not isinstance(record, dict)
                    or set(record) != {"token_hash", "user", "created",
                                       "last_seen", "expires"}):
                raise SessionStoreError("sessions_file_corrupt")
            token_hash = record["token_hash"]
            if (not isinstance(token_hash, str) or len(token_hash) != 64
                    or any(c not in "0123456789abcdef"
                           for c in token_hash)
                    or token_hash in records
                    or not isinstance(record["user"], str)
                    or not record["user"]
                    or len(record["user"]) > 200
                    or any(not isinstance(record[k], (int, float))
                           or isinstance(record[k], bool)
                           or record[k] < 0
                           for k in ("created", "last_seen", "expires"))):
                raise SessionStoreError("sessions_file_corrupt")
            if (record["expires"] > now
                    and record["last_seen"] + self.idle_seconds > now):
                records[token_hash] = {
                    "user": record["user"], "created": record["created"],
                    "last_seen": record["last_seen"],
                    "expires": record["expires"]}
        while len(records) > self.max_sessions:
            oldest = min(records, key=lambda t: records[t]["last_seen"])
            records.pop(oldest, None)
        return records

    def _save_locked(self, now=None):
        if self.path is None:
            return
        payload = {"version": 1, "records": [
            {"token_hash": k, "user": v["user"],
             "created": v["created"], "last_seen": v["last_seen"],
             "expires": v["expires"]}
            for k, v in sorted(self._sessions.items())]}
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
            self._last_persist = time.time() if now is None else now
        except OSError:
            # 写失败不掉线：内存会话照常，具名标记待修。
            self.persistence_error = "sessions_write_failed_memory_held"

    def _sweep_locked(self, now):
        dead = [t for t, r in self._sessions.items()
                if r["expires"] <= now
                or r["last_seen"] + self.idle_seconds <= now]
        for t in dead:
            self._sessions.pop(t, None)
        self.expired_total += len(dead)
        if dead:
            self._save_locked(now)
        return len(dead)

    def create(self, user_id, now=None):
        now = time.time() if now is None else now
        with self._lock:
            self._sweep_locked(now)
            while len(self._sessions) >= self.max_sessions:
                oldest = min(self._sessions,
                             key=lambda t: self._sessions[t]["last_seen"])
                self._sessions.pop(oldest, None)
                self.evicted_total += 1
            token = secrets.token_urlsafe(32)
            while _token_hash(token) in self._sessions:
                token = secrets.token_urlsafe(32)
            self._sessions[_token_hash(token)] = {
                "user": user_id, "created": now, "last_seen": now,
                "expires": now + self.ttl_seconds}
            self._save_locked(now)
            return token

    def resolve(self, token, now=None):
        now = time.time() if now is None else now
        if not token or not _TOKEN_OK.match(str(token)):
            with self._lock:
                self.rejected_total += 1
            return None
        with self._lock:
            self._sweep_locked(now)
            rec = self._sessions.get(_token_hash(token))
            if rec is None:
                self.rejected_total += 1
                return None
            rec["last_seen"] = now
            # last_seen 落盘节流60秒：空闲超时重启后按落盘值
            # 保守判定（只会早过期不晚过期，fail-closed）。
            if now - self._last_persist >= 60:
                self._save_locked(now)
            return rec["user"]

    def resolve_cookie(self, cookie_values, now=None):
        tokens, error = parse_cookie_tokens(cookie_values)
        if error or len(tokens) != 1:
            with self._lock:
                self.rejected_total += 1
            return None
        return self.resolve(tokens[0], now=now)

    def revoke(self, token):
        with self._lock:
            gone = self._sessions.pop(
                _token_hash(token), None) is not None
            if gone:
                self.revoked_total += 1
                self._save_locked()
            return gone

    def list_own(self, user_id, current_token=None, now=None):
        """我的会话清单：只列本人、只显元数据+哈希引用，令牌永不回显。

        此前用户看不到自己有几处登录、被盗会话只能等过期，
        退出只吊销当前一处。本件补清单供逐处/一键撤销。
        """
        now = time.time() if now is None else now
        with self._lock:
            self._sweep_locked(now)
            current_hash = (_token_hash(current_token)
                            if current_token else None)
            # 本人会话到期可见（骨架缺口6）：绝对过期与空闲超时
            # 双闸取早者为有效截止，用户看得出哪处何时被踢，
            # 不只显登录/最近时刻等静默掉线。
            rows = []
            for t, r in self._sessions.items():
                if r["user"] != user_id:
                    continue
                idle_expires = r["last_seen"] + self.idle_seconds
                effective = min(r["expires"], idle_expires)
                rows.append({
                    "ref": t[:16], "created": r["created"],
                    "last_seen": r["last_seen"], "expires": r["expires"],
                    "idle_expires_at": idle_expires,
                    "effective_expires_at": effective,
                    "expiry_gate": ("absolute" if r["expires"] <= idle_expires
                                    else "idle"),
                    "seconds_left": max(0, round(effective - now, 2)),
                    "expiring_within_3600": effective - now <= 3600,
                    "current": t == current_hash})
        rows.sort(key=lambda r: r["created"])
        return rows

    def revoke_own(self, user_id, ref, now=None):
        """按哈希引用撤销本人一处会话；他人/未知同回具名不泄存在。"""
        now = time.time() if now is None else now
        if not ref or not _REF_OK.match(str(ref)):
            return {"ok": False, "error": "invalid_session_ref"}
        with self._lock:
            self._sweep_locked(now)
            hit = [t for t, r in self._sessions.items()
                   if r["user"] == user_id and t[:16] == ref]
            if not hit:
                return {"ok": False, "error": "session_not_found"}
            for t in hit:
                self._sessions.pop(t, None)
            self.revoked_total += len(hit)
            self._save_locked(now)
            return {"ok": True, "revoked": len(hit), "ref": ref}

    def revoke_others(self, user_id, current_token, now=None):
        """撤销本人除当前外全部会话（被盗时一键踢），当前保留。"""
        now = time.time() if now is None else now
        with self._lock:
            self._sweep_locked(now)
            current_hash = (_token_hash(current_token)
                            if current_token else None)
            hit = [t for t, r in self._sessions.items()
                   if r["user"] == user_id and t != current_hash]
            for t in hit:
                self._sessions.pop(t, None)
            self.revoked_total += len(hit)
            if hit:
                self._save_locked(now)
            return {"ok": True, "revoked": len(hit),
                    "current_kept": current_hash in self._sessions}

    def revoke_all_own(self, user_id, now=None):
        """撤销本人全部会话（含当前，隐私本地删除用），他人保留。"""
        now = time.time() if now is None else now
        with self._lock:
            self._sweep_locked(now)
            hit = [t for t, r in self._sessions.items()
                   if r["user"] == user_id]
            for t in hit:
                self._sessions.pop(t, None)
            self.revoked_total += len(hit)
            if hit:
                self._save_locked(now)
            return {"ok": True, "removed": len(hit),
                    "persistence_error": self.persistence_error}

    def revoke_cookie(self, cookie_values):
        tokens, _error = parse_cookie_tokens(cookie_values)
        return sum(1 for t in tokens if self.revoke(t))

    def contains(self, token):
        with self._lock:
            return _token_hash(token) in self._sessions

    def force_expire(self, token):
        """测试/运维具名过期：只改过期时刻，不回显令牌。"""
        with self._lock:
            rec = self._sessions.get(_token_hash(token))
            if rec is None:
                return False
            rec["expires"] = 0
            return True

    def snapshot(self):
        with self._lock:
            return {"active_sessions": len(self._sessions),
                    "max_sessions": self.max_sessions,
                    "idle_seconds": self.idle_seconds,
                    "ttl_seconds": self.ttl_seconds,
                    "expired_total": self.expired_total,
                    "evicted_total": self.evicted_total,
                    "rejected_total": self.rejected_total,
                    "revoked_total": self.revoked_total,
                    "own_session_list": True,
                    "revoke_others": True,
                    "durable": self.durable,
                    "persistence_mode": self.persistence_mode,
                    "persistence_error": self.persistence_error,
                    "token_hash_only": True,
                    "tokens_echoed": False}


def status(store=None):
    snap = store.snapshot() if store is not None else {
        "active_sessions": 0, "max_sessions": DEFAULT_MAX_SESSIONS,
        "idle_seconds": DEFAULT_IDLE_SECONDS, "ttl_seconds": 28800,
        "expired_total": 0, "evicted_total": 0, "rejected_total": 0,
        "revoked_total": 0, "own_session_list": True,
        "revoke_others": True, "durable": False,
        "persistence_mode": "memory_sample",
        "persistence_error": None, "token_hash_only": True,
        "tokens_echoed": False}
    return {"ok": True, "deployed": False, "sellable": 0,
            "charging": False, "purchasable": False, "price": None,
            "gates_passed": 0, "gates_total": 6,
            "deploy_allowed": False, "true_numbers": "0/118",
            "bounded_session_table": True,
            "idle_timeout": True,
            "duplicate_session_cookie": "rejected_fail_closed",
            "cookie_header_max_chars": MAX_COOKIE_CHARS,
            **snap}


if __name__ == "__main__":
    print(json.dumps(status(), ensure_ascii=False, sort_keys=True))
    sys.exit(2)
