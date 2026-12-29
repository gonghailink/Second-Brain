"""启动配置闸（生产闸准备，本地样本未部署）。

判定：服务启动面此前 PORT 环境变量坏值直接 traceback、绑定地址
写死无具名拒绝。放行前须锁死：默认只绑回环，非回环绑定具名
拒绝（生产六闸0/6、对外暴露等掌舵人放行，永不把本机暴露公网），
坏端口具名报错退出码2不抛栈。配置齐不等于已部署/上线。
硬闸：deployed=False sellable=0 charging=False 真数0/118。
"""
import os
import sys

DEFAULT_HOST = "127.0.0.1"
DEFAULT_PORT = 8765
LOOPBACK_HOSTS = ("127.0.0.1", "localhost", "::1")


class RuntimeConfigError(ValueError):
    """具名启动配置错误，消息只带变量名与原因，不带秘密值。"""


def parse_host(env=None):
    env = os.environ if env is None else env
    host = (env.get("HOST") or DEFAULT_HOST).strip()
    if host not in LOOPBACK_HOSTS:
        raise RuntimeConfigError(
            "non_loopback_bind_forbidden:HOST"
            "（生产六闸0/6，对外暴露等掌舵人放行）")
    return host


def parse_port(env=None):
    env = os.environ if env is None else env
    raw = (env.get("PORT") or str(DEFAULT_PORT)).strip()
    try:
        port = int(raw)
    except ValueError:
        raise RuntimeConfigError("invalid_port:PORT（须1-65535整数）")
    if not 1 <= port <= 65535:
        raise RuntimeConfigError("invalid_port:PORT（须1-65535整数）")
    return port


def load_config(env=None):
    return {"host": parse_host(env), "port": parse_port(env),
            "loopback_only": True, "deployed": False, "online": False,
            "sellable": 0, "charging": False, "purchasable": False,
            "price": None, "true_numbers": "0/118",
            "gates_passed": 0, "gates_total": 6,
            "deploy_allowed": False}


def status():
    """只报定义，不读环境、不触发绑定。"""
    return {"loopback_hosts": list(LOOPBACK_HOSTS),
            "default_host": DEFAULT_HOST, "default_port": DEFAULT_PORT,
            "non_loopback_bind": "forbidden_until_helmsman_release",
            "invalid_port": "named_error_exit_2",
            "graceful_shutdown": ["SIGINT", "SIGTERM"],
            "config_is_deployment": False,
            "deployed": False, "online": False,
            "sellable": 0, "charging": False, "purchasable": False,
            "price": None, "true_numbers": "0/118",
            "gates_passed": 0, "gates_total": 6,
            "deploy_allowed": False}


if __name__ == "__main__":
    try:
        cfg = load_config()
    except RuntimeConfigError as exc:
        print(str(exc), file=sys.stderr)
        sys.exit(2)
    print(f"host={cfg['host']} port={cfg['port']} loopback_only=True "
          "deployed=False sellable=0 charging=False 真数0/118")
