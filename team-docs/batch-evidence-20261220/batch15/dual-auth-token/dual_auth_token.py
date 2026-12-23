"""双认证 token 面样机（五线十五批第2线，2026-12-20）。

定版口径（batch1/dual-auth.md）：
- OAuth 对外标准主线，token 降为开发者钥+备份，供高级用户自生成；干线永不暴露。
- 工具级 scope 只读起步，管理 scope 永不进公共层；写面/钱 scope 保留域，未裁不发。
- 自生成/吊销/轮换只存哈希，明文只在生成瞬间返回一次，永不落盘/日志/审计。
- 限速/配额/审计随 token 面一并施工；平台圈一键关公共面总开关。
- Web 会话凭据与智能体 key 互不通用。

样机边界：本地内存存储，未部署、未接 gw 总线、未接真 OAuth；
生产须服务端存储（D1 前算读写预算）+ 审计落账本 + 公共面开放时点掌舵人裁。
"""
import hashlib
import hmac
import secrets
import time

READ_SCOPES = {"mcp:read", "brain:read", "charts:read"}
FORBIDDEN_SCOPES = {"admin", "mcp:admin", "mcp:write", "brain:write", "billing", "money"}
TOKEN_PREFIX = "nxk_"          # 智能体/开发者 key
SESSION_PREFIX = "nxs_"        # Web 会话凭据，与 key 互不通用


class AuthError(Exception):
    def __init__(self, code):
        super().__init__(code)
        self.code = code


def _hash(plain):
    return hashlib.sha256(plain.encode()).hexdigest()


class DualAuthTokenFace:
    def __init__(self, clock=time.time, rate_limit=60, rate_window=60, daily_quota=10000):
        self.clock = clock
        self.rate_limit = rate_limit
        self.rate_window = rate_window
        self.daily_quota = daily_quota
        self.tokens = {}       # token_id -> record（只存哈希）
        self.audit = []        # 只记 id/前缀/动作，永不记明文
        self.public_open = True  # 平台圈公共面总开关（应急一键全关）
        self._hits = {}        # token_id -> [timestamps]

    # ---------- 审计 ----------
    def _log(self, action, actor, token_id=None, detail=""):
        self.audit.append({"ts": self.clock(), "action": action, "actor": actor,
                           "token_id": token_id, "detail": detail})

    # ---------- 平台总开关 ----------
    def set_public_open(self, actor_role, open_):
        if actor_role != "platform":
            raise AuthError("403_platform_only")
        self.public_open = bool(open_)
        self._log("public_open" if open_ else "public_close", actor_role)
        return self.public_open

    # ---------- 自生成 / 吊销 / 轮换 ----------
    def issue(self, owner, scopes, ttl_seconds=30 * 86400, label=""):
        if not owner:
            raise AuthError("401_no_owner")
        scopes = set(scopes or [])
        if not scopes:
            raise AuthError("400_no_scope")
        if scopes & FORBIDDEN_SCOPES:
            raise AuthError("403_scope_reserved")   # 管理/写/钱 scope 永不进公共层
        if not scopes <= READ_SCOPES:
            raise AuthError("403_scope_not_readonly")
        plain = TOKEN_PREFIX + secrets.token_urlsafe(32)
        token_id = "tok_" + secrets.token_hex(6)
        now = self.clock()
        self.tokens[token_id] = {
            "id": token_id, "owner": owner, "hash": _hash(plain),
            "prefix": plain[:12], "scopes": sorted(scopes), "label": label,
            "created_at": now, "expires_at": now + ttl_seconds,
            "revoked_at": None, "rotated_from": None, "quota_used_day": None, "quota_count": 0,
        }
        self._log("issue", owner, token_id, ",".join(sorted(scopes)))
        return {"token_id": token_id, "token": plain, "prefix": plain[:12],
                "scopes": sorted(scopes), "expires_at": now + ttl_seconds}  # 明文仅此一次

    def _owned(self, owner, token_id):
        rec = self.tokens.get(token_id)
        if rec is None:
            raise AuthError("404_token")
        if rec["owner"] != owner:
            raise AuthError("403_not_owner")
        return rec

    def revoke(self, owner, token_id):
        rec = self._owned(owner, token_id)
        if rec["revoked_at"] is None:
            rec["revoked_at"] = self.clock()
            self._log("revoke", owner, token_id)
        return True

    def rotate(self, owner, token_id):
        rec = self._owned(owner, token_id)
        if rec["revoked_at"] is not None:
            raise AuthError("409_already_revoked")
        ttl = max(60, rec["expires_at"] - self.clock())
        new = self.issue(owner, rec["scopes"], ttl_seconds=ttl, label=rec["label"])
        self.tokens[new["token_id"]]["rotated_from"] = token_id
        self.revoke(owner, token_id)
        self._log("rotate", owner, new["token_id"], "from:" + token_id)
        return new

    def list_tokens(self, owner):
        return [{k: v for k, v in r.items() if k != "hash"}
                for r in self.tokens.values() if r["owner"] == owner]

    # ---------- 验证（token 面） ----------
    def verify(self, plain, required_scope=None):
        if not self.public_open:
            raise AuthError("503_public_closed")
        if not plain or not plain.startswith(TOKEN_PREFIX):
            # Web 会话凭据（nxs_）在此面一律不通用
            raise AuthError("401_not_api_token")
        digest = _hash(plain)
        rec = None
        for r in self.tokens.values():
            if hmac.compare_digest(r["hash"], digest):
                rec = r
                break
        if rec is None:
            raise AuthError("401_unknown_token")
        now = self.clock()
        if rec["revoked_at"] is not None:
            raise AuthError("401_revoked")
        if now >= rec["expires_at"]:
            raise AuthError("401_expired")
        if required_scope and required_scope not in rec["scopes"]:
            raise AuthError("403_scope_missing")
        self._check_rate_quota(rec, now)
        self._log("verify_ok", rec["owner"], rec["id"], required_scope or "")
        return {"owner": rec["owner"], "token_id": rec["id"],
                "scopes": list(rec["scopes"]), "via": "token"}

    def _check_rate_quota(self, rec, now):
        hits = [t for t in self._hits.get(rec["id"], []) if now - t < self.rate_window]
        if len(hits) >= self.rate_limit:
            self._hits[rec["id"]] = hits
            self._log("rate_limited", rec["owner"], rec["id"])
            raise AuthError("429_rate_limit")
        day = int(now // 86400)
        if rec["quota_used_day"] != day:
            rec["quota_used_day"], rec["quota_count"] = day, 0
        if rec["quota_count"] >= self.daily_quota:
            self._log("quota_exceeded", rec["owner"], rec["id"])
            raise AuthError("429_quota")
        hits.append(now)
        self._hits[rec["id"]] = hits
        rec["quota_count"] += 1

    # ---------- OAuth 主线（样机占位：真 OAuth 未接） ----------
    def verify_oauth(self, claims, required_scope=None):
        """claims 为上游 OAuth 校验后的声明占位；样机不验签，生产接标准 OAuth。"""
        if not self.public_open:
            raise AuthError("503_public_closed")
        if not claims or not claims.get("sub"):
            raise AuthError("401_no_oauth_subject")
        scopes = set(claims.get("scopes") or [])
        if scopes & FORBIDDEN_SCOPES:
            raise AuthError("403_scope_reserved")
        if required_scope and required_scope not in scopes:
            raise AuthError("403_scope_missing")
        self._log("verify_oauth_ok", claims["sub"], None, required_scope or "")
        return {"owner": claims["sub"], "token_id": None,
                "scopes": sorted(scopes), "via": "oauth"}
