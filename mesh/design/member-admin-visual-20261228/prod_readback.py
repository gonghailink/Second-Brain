"""生产回读适配器（fail-closed 预备，未接生产）。

图纸边界：会员判定在会员系统，总线只拉线核验；生产切换/部署/首收费
等掌舵人放行。本适配器只做只读回读的门与校验：
- 无掌舵人放行标记 / 无地址 / 无令牌 -> 具名拒绝，零请求；
- 地址非 https -> 具名拒绝（会员地址不暴露、不硬编码）；
- 回读失败/超时/非200/载荷不合规 -> 具名拒绝，绝不回退样本数据冒充生产；
- 载荷自称 sellable>0 或 charging=true -> 具名拒绝（与现行硬闸冲突）；
- 令牌只从环境读、只进请求头，永不进日志/返回值/页面。
放行后接线：设 MEMBER_PROD_RELEASE=1 + MEMBER_PROD_READBACK_URL +
MEMBER_PROD_READBACK_TOKEN（值走保险库注入，不写文件）。
"""
import json
import os
import urllib.request
from urllib.parse import urlparse

TIERS = {"free", "entry", "medium", "advanced"}
ROLES = {"admin", "member"}
STATUSES = {"active", "paused", "cancelled", "expired", "suspended"}


def _blocked(blockers):
    return {"ok": False, "source": "production_readback", "users": [],
            "total_users": 0, "sample_fallback": False, "deployed": False,
            "sellable": 0, "charging": False, "blockers": blockers}


def config_blockers(env=None):
    env = os.environ if env is None else env
    blockers = []
    if env.get("MEMBER_PROD_RELEASE") != "1":
        blockers.append("production_release_not_granted")
    url = env.get("MEMBER_PROD_READBACK_URL", "")
    if not url:
        blockers.append("readback_url_missing")
    elif urlparse(url).scheme != "https" or not urlparse(url).netloc:
        blockers.append("readback_url_not_https")
    if not env.get("MEMBER_PROD_READBACK_TOKEN"):
        blockers.append("readback_token_missing")
    return blockers


def validate_payload(payload):
    """校验生产回读载荷；不合规具名拒绝，返回 (users, error)。"""
    if not isinstance(payload, dict):
        return None, "payload_not_object"
    if payload.get("sellable") not in (0, None):
        return None, "payload_sellable_claimed"
    if payload.get("charging") not in (False, None):
        return None, "payload_charging_claimed"
    users = payload.get("users")
    if not isinstance(users, list):
        return None, "users_not_list"
    if payload.get("total_users") is not None and payload["total_users"] != len(users):
        return None, "total_users_mismatch"
    seen = set()
    for u in users:
        if not isinstance(u, dict):
            return None, "user_not_object"
        email = u.get("email")
        if not isinstance(email, str) or "@" not in email:
            return None, "user_email_invalid"
        if email in seen:
            return None, "user_email_duplicate"
        seen.add(email)
        if u.get("tier") not in TIERS:
            return None, "user_tier_unknown"
        if u.get("role", "member") not in ROLES:
            return None, "user_role_unknown"
        if u.get("status", "active") not in STATUSES:
            return None, "user_status_unknown"
    return users, None


def _default_transport(url, token, timeout):
    req = urllib.request.Request(url, headers={
        "Authorization": f"Bearer {token}", "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:  # noqa: S310 https 已校验
        if resp.status != 200:
            raise OSError(f"http_{resp.status}")
        return json.loads(resp.read().decode("utf-8"))


def readback(env=None, transport=None, timeout=10):
    """只读回读。任一门未过/失败 -> ok=False + 具名 blockers + 空用户表。"""
    env = os.environ if env is None else env
    blockers = config_blockers(env)
    if blockers:
        return _blocked(blockers)
    transport = transport or _default_transport
    try:
        payload = transport(env["MEMBER_PROD_READBACK_URL"],
                            env["MEMBER_PROD_READBACK_TOKEN"], timeout)
    except Exception as exc:  # 失败具名，不回退样本
        return _blocked([f"readback_failed:{type(exc).__name__}"])
    users, error = validate_payload(payload)
    if error:
        return _blocked([error])
    return {"ok": True, "source": "production_readback", "users": users,
            "total_users": len(users), "sample_fallback": False,
            "deployed": False, "sellable": 0, "charging": False, "blockers": []}
