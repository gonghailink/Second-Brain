import json
import sys
sys.path.insert(0, __file__.rsplit("/", 1)[0])
from dual_auth_token import DualAuthTokenFace, AuthError

passed = failed = 0
def check(name, cond):
    global passed, failed
    if cond: passed += 1; print("ok", name)
    else: failed += 1; print("FAIL", name)

def raises(code, fn):
    try:
        fn(); return False
    except AuthError as e:
        return e.code == code

now = [1_800_000_000.0]
face = DualAuthTokenFace(clock=lambda: now[0], rate_limit=3, rate_window=60, daily_quota=5)

# 1 自生成+验证，scope 只读
issued = face.issue("user-a", ["mcp:read"], label="dev")
plain = issued["token"]
check("issue+verify", face.verify(plain, "mcp:read")["owner"] == "user-a")

# 2 只存哈希：存储与审计、列表均无明文
blob = json.dumps(face.tokens) + json.dumps(face.audit) + json.dumps(face.list_tokens("user-a"))
check("hash-only-no-plaintext", plain not in blob and "hash" not in json.dumps(face.list_tokens("user-a")))

# 3 管理/写/钱 scope 拒绝发证
check("admin-scope-rejected", raises("403_scope_reserved", lambda: face.issue("user-a", ["mcp:admin"])))
check("write-scope-rejected", raises("403_scope_reserved", lambda: face.issue("user-a", ["brain:write"])))
check("unknown-scope-rejected", raises("403_scope_not_readonly", lambda: face.issue("user-a", ["foo:read"])))

# 4 scope 缺失拒绝
check("scope-missing", raises("403_scope_missing", lambda: face.verify(plain, "charts:read")))

# 5 Web 会话凭据不通用
check("session-not-api-token", raises("401_not_api_token", lambda: face.verify("nxs_abc", "mcp:read")))

# 6 他人不能吊销/轮换（owner 隔离）
check("revoke-owner-isolation", raises("403_not_owner", lambda: face.revoke("user-b", issued["token_id"])))

# 7 轮换：旧钥即死、新钥可用、血缘可查
rot = face.rotate("user-a", issued["token_id"])
check("rotate-old-dead", raises("401_revoked", lambda: face.verify(plain, "mcp:read")))
check("rotate-new-ok", face.verify(rot["token"], "mcp:read")["token_id"] == rot["token_id"])
check("rotate-lineage", face.tokens[rot["token_id"]]["rotated_from"] == issued["token_id"])

# 8 吊销后拒绝
face.revoke("user-a", rot["token_id"])
check("revoked-rejected", raises("401_revoked", lambda: face.verify(rot["token"], "mcp:read")))

# 9 过期拒绝
short = face.issue("user-a", ["brain:read"], ttl_seconds=10)
now[0] += 11
check("expired-rejected", raises("401_expired", lambda: face.verify(short["token"], "brain:read")))
now[0] -= 11

# 10 限速：窗口内超限 429，窗口过后恢复
rl = face.issue("user-a", ["mcp:read"])
for _ in range(3):
    face.verify(rl["token"], "mcp:read")
check("rate-limit-429", raises("429_rate_limit", lambda: face.verify(rl["token"], "mcp:read")))
now[0] += 61
check("rate-window-recovers", face.verify(rl["token"], "mcp:read")["owner"] == "user-a")

# 11 日配额：超额 429（配额5，已用4，再1次满后拒）
face.verify(rl["token"], "mcp:read")
check("quota-429", raises("429_quota", lambda: face.verify(rl["token"], "mcp:read")))

# 12 平台总开关：一键关公共面，非平台角色不能动
check("kill-switch-platform-only", raises("403_platform_only", lambda: face.set_public_open("user", False)))
face.set_public_open("platform", False)
check("public-closed-token", raises("503_public_closed", lambda: face.verify(rl["token"], "mcp:read")))
check("public-closed-oauth", raises("503_public_closed",
      lambda: face.verify_oauth({"sub": "user-a", "scopes": ["mcp:read"]}, "mcp:read")))
face.set_public_open("platform", True)

# 13 OAuth 主线占位：声明过、保留 scope 拒
check("oauth-ok", face.verify_oauth({"sub": "user-c", "scopes": ["mcp:read"]}, "mcp:read")["via"] == "oauth")
check("oauth-reserved-rejected", raises("403_scope_reserved",
      lambda: face.verify_oauth({"sub": "user-c", "scopes": ["admin"]})))

# 14 审计留痕且无明文
actions = [a["action"] for a in face.audit]
check("audit-trail", all(x in actions for x in
      ["issue", "verify_ok", "revoke", "rotate", "rate_limited", "quota_exceeded", "public_close"]))

print(f"\n{passed} passed, {failed} failed")
sys.exit(1 if failed else 0)
