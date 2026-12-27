#!/usr/bin/env python3
"""OAuth 闸代码（图纸行 OAuth，本地准备，未部署、未碰生产/凭证）。

定版口径：
- OAuth 为母舰/驾驶舱主要方式；Token 鉴权给公共/开发者用户，双轨并存、OAuth 优先，
  token 轨默认关（config 开才走，且仍只读）。
- 工具级 scope 只读起步：唯一可签 mcp:read、白名单五件、其余全挡，
  护栏缺一不开（fail-closed）；写/admin 硬拒。
- Gemini mcp:advise 独立轨，不混入 OAuth 可签 scope。
- 钱相关配额与写权限门槛须报 James：本闸不签写、不碰钱，sellable=0、charging=false。
- 不处理、不存储任何凭证值：只验请求形状与令牌声明（claims），签名验真归生产 IdP。
"""
import hashlib, base64, time

SIGNABLE = {"mcp:read"}
ADVISE = {"mcp:advise"}
DEFAULT_WHITELIST = ("brain_search", "brain_read", "catalog_list",
                     "switch_list", "status_read")
DEFAULTS = {
    "whitelist": DEFAULT_WHITELIST,
    "token_track": False,          # token 轨默认关
    "require_pkce": True,
    "require_state": True,
    "max_token_ttl_s": 3600,
    "audience": "nexus-prime",
    "sellable": 0,
    "charging": False,
}

def _cfg(config):
    c = dict(DEFAULTS); c.update(config or {}); return c

def _deny(reason): return {"ok": False, "reason": reason, "sellable": 0, "charging": False}

def guard_ready(config=None):
    """护栏缺一不开：白名单恰五件、可签 scope 恰 {mcp:read}、PKCE/state 必开。"""
    c = _cfg(config)
    return (len(tuple(c["whitelist"])) == 5
            and SIGNABLE == {"mcp:read"}
            and c["require_pkce"] and c["require_state"]
            and c["max_token_ttl_s"] > 0 and bool(c["audience"]))

def signable_scopes():
    return sorted(SIGNABLE)

def check_authorize_request(req, config=None):
    """授权请求闸：response_type=code、PKCE S256、state、redirect 精确匹配、scope 子集。"""
    c = _cfg(config)
    if not guard_ready(c): return _deny("guard_incomplete_closed")
    if not isinstance(req, dict): return _deny("bad_request")
    if req.get("response_type") != "code": return _deny("response_type_not_code")
    scopes = set(str(req.get("scope", "")).split())
    if not scopes: return _deny("scope_empty")
    if scopes & ADVISE: return _deny("advise_separate_track")
    if not scopes <= SIGNABLE: return _deny("scope_not_signable")
    if not req.get("state"): return _deny("state_required")
    if req.get("code_challenge_method") != "S256" or not req.get("code_challenge"):
        return _deny("pkce_s256_required")
    registered = req.get("registered_redirect_uris") or []
    if req.get("redirect_uri") not in registered: return _deny("redirect_uri_mismatch")
    if not req.get("client_id"): return _deny("client_required")
    return {"ok": True, "reason": "authorize_ok", "scope": sorted(scopes),
            "sellable": 0, "charging": False}

def verify_pkce(verifier, challenge):
    """PKCE S256 验算（verifier 只在内存比对，不落盘不记日志）。"""
    if not verifier or not challenge: return False
    digest = hashlib.sha256(str(verifier).encode()).digest()
    calc = base64.urlsafe_b64encode(digest).rstrip(b"=").decode()
    return calc == challenge

def authorize_tool(claims, tool, config=None, now=None):
    """令牌声明闸：aud/exp/scope/白名单全过才放行只读工具，其余 fail-closed。"""
    c = _cfg(config); now = int(time.time()) if now is None else int(now)
    if not guard_ready(c): return _deny("guard_incomplete_closed")
    if not isinstance(claims, dict): return _deny("bad_claims")
    track = claims.get("track", "oauth")
    if track == "token" and not c["token_track"]: return _deny("token_track_off")
    if track not in ("oauth", "token"): return _deny("unknown_track")
    if claims.get("aud") != c["audience"]: return _deny("audience_mismatch")
    exp, iat = claims.get("exp"), claims.get("iat")
    if not isinstance(exp, (int, float)) or exp <= now: return _deny("token_expired")
    if isinstance(iat, (int, float)) and exp - iat > c["max_token_ttl_s"]:
        return _deny("token_ttl_too_long")
    scopes = set(str(claims.get("scope", "")).split())
    if scopes & ADVISE: return _deny("advise_separate_track")
    if not scopes or not scopes <= SIGNABLE: return _deny("scope_not_signable")
    if tool not in tuple(c["whitelist"]): return _deny("tool_not_whitelisted")
    return {"ok": True, "reason": "read_only", "tool": tool, "track": track,
            "sellable": 0, "charging": False}

def selftest():
    now = 1_800_000_000
    req = {"response_type": "code", "scope": "mcp:read", "state": "s1",
           "code_challenge": "abc", "code_challenge_method": "S256",
           "redirect_uri": "https://app.example/cb", "client_id": "cockpit",
           "registered_redirect_uris": ["https://app.example/cb"]}
    claims = {"aud": "nexus-prime", "exp": now + 600, "iat": now,
              "scope": "mcp:read", "track": "oauth"}
    verifier = "test-verifier-not-a-credential"
    challenge = base64.urlsafe_b64encode(
        hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
    c = [
        guard_ready(),
        guard_ready({"whitelist": ("only_one",)}) is False,          # 护栏缺一不开
        signable_scopes() == ["mcp:read"],
        check_authorize_request(req)["ok"],
        check_authorize_request({**req, "scope": "mcp:write"})["ok"] is False,
        check_authorize_request({**req, "scope": "mcp:admin"})["ok"] is False,
        check_authorize_request({**req, "scope": "mcp:advise"})["reason"] == "advise_separate_track",
        check_authorize_request({**req, "state": ""})["ok"] is False,
        check_authorize_request({**req, "code_challenge_method": "plain"})["ok"] is False,
        check_authorize_request({**req, "redirect_uri": "https://evil.example/cb"})["ok"] is False,
        verify_pkce(verifier, challenge) and not verify_pkce("wrong", challenge),
        authorize_tool(claims, "brain_search", now=now)["ok"],
        authorize_tool(claims, "brain_write", now=now)["ok"] is False,
        authorize_tool({**claims, "exp": now - 1}, "brain_search", now=now)["reason"] == "token_expired",
        authorize_tool({**claims, "aud": "other"}, "brain_search", now=now)["ok"] is False,
        authorize_tool({**claims, "track": "token"}, "brain_search", now=now)["reason"] == "token_track_off",
        authorize_tool({**claims, "track": "token"}, "brain_search",
                       config={"token_track": True}, now=now)["ok"],
        authorize_tool({**claims, "exp": now + 7200}, "brain_search", now=now)["reason"] == "token_ttl_too_long",
    ]
    print(f"selftest {sum(c)}/{len(c)}")
    return all(c)

if __name__ == "__main__":
    import sys; sys.exit(0 if selftest() else 1)
