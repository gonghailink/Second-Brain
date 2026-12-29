"""响应头一致性闸：安全头单一正本+去版本指纹（本地样本，未部署）。

判定：安全头此前三处各写一份（send_bytes默认、AI脸页、聊天模式
页），改一处漏两处即漂移；且默认Server头回显Python版本指纹，
生产探活面白送攻击者版本信息。现统一：正本只此一处，摄像头页
变体只差两项且具名；Server只报NexusPrime不带版本；HSTS仅
production鉴权模式（https终结）才发，本地http不发防误锁，
环境开关坏值具名拒绝。闸齐不等于已部署：六闸0/6、
deploy_allowed恒False、sellable=0、真数0/118。
"""
import json
import os
import sys

HSTS_ENV = "MEMBER_ADMIN_HSTS"
SERVER_NAME = "NexusPrime"
BASE_CSP = ("default-src 'self'; style-src 'unsafe-inline'; "
            "img-src 'self' data:; base-uri 'none'; "
            "frame-ancestors 'none'; form-action 'self'")
CAMERA_CSP = ("default-src 'self'; script-src 'self'; "
              "style-src 'unsafe-inline'; img-src 'self' data:; "
              "media-src 'self' blob:; base-uri 'none'; "
              "frame-ancestors 'none'; form-action 'self'")
BASE_PERMISSIONS = "camera=(), microphone=(), geolocation=(), payment=()"
CAMERA_PERMISSIONS = ("camera=(self), microphone=(), "
                      "geolocation=(), payment=()")
HSTS_VALUE = "max-age=31536000; includeSubDomains"
HEADER_NAMES = ("Cache-Control", "Content-Security-Policy",
                "Permissions-Policy", "Referrer-Policy",
                "X-Content-Type-Options", "X-Frame-Options")


class HeaderConfigError(ValueError):
    """具名响应头配置错误，只带变量名，不回显配置值。"""


def hsts_enabled(env=None, auth_mode="local_demo"):
    env = os.environ if env is None else env
    raw = (env.get(HSTS_ENV) or "").strip().lower()
    if raw in ("", "auto"):
        return auth_mode == "production"
    if raw in ("1", "true", "on"):
        if auth_mode != "production":
            raise HeaderConfigError("hsts_requires_production_auth:" + HSTS_ENV)
        return True
    if raw in ("0", "false", "off"):
        return False
    raise HeaderConfigError("invalid_hsts_switch:" + HSTS_ENV)


def security_headers(camera=False, env=None, auth_mode="local_demo"):
    headers = {
        "Cache-Control": "no-store",
        "Content-Security-Policy": CAMERA_CSP if camera else BASE_CSP,
        "Permissions-Policy": (CAMERA_PERMISSIONS if camera
                               else BASE_PERMISSIONS),
        "Referrer-Policy": "no-referrer",
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "DENY",
    }
    if hsts_enabled(env, auth_mode):
        headers["Strict-Transport-Security"] = HSTS_VALUE
    return headers


def status(env=None, auth_mode="local_demo"):
    try:
        hsts = hsts_enabled(env, auth_mode)
        config_error = None
    except HeaderConfigError as exc:
        hsts = False
        config_error = str(exc)
    return {
        "ok": True,
        "deployed": False,
        "online": False,
        "sellable": 0,
        "charging": False,
        "purchasable": False,
        "price": None,
        "true_numbers": "0/118",
        "gates_passed": 0,
        "gates_total": 6,
        "deploy_allowed": False,
        "single_source": "header_guard.security_headers",
        "header_names": list(HEADER_NAMES),
        "camera_variant_diff": ["Content-Security-Policy",
                                "Permissions-Policy"],
        "camera_default": "closed_except_ai_face_and_chat_mode",
        "microphone": "always_closed",
        "server_header": SERVER_NAME,
        "version_fingerprint": "never_sent",
        "hsts": hsts,
        "hsts_rule": "production_auth_only_local_http_never",
        "config_error": config_error,
        "blockers": ["helmsman_release_pending", "cockpit_not_deployed",
                     "production_https_not_terminated",
                     "true_numbers_0_of_118"],
    }


if __name__ == "__main__":
    print(json.dumps(status(), ensure_ascii=False, sort_keys=True))
    sys.exit(2)
