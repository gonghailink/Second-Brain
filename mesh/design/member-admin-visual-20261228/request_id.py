"""请求关联ID闸（生产闸准备，本地样本未部署）。

判定：脱敏访问日志与审计已在，但每请求无关联ID，生产排障时
用户报障、响应、访问日志三处对不上号；无条件回显客户端自带
ID又可注入换行/超长/邮箱令牌形字符串污染日志与响应头。故：
服务端默认生成 req_<32hex>，客户端 X-Request-Id 仅当严格匹配
[A-Za-z0-9_-]{8,64} 才沿用，其余一律丢弃改服务端生成，永不
回显坏值。ID只作关联，不作鉴权、不入审计原文、不含用户信息。
闸齐不等于已部署，六闸恒0/6。
硬闸：deployed=False sellable=0 charging=False 真数0/118。
"""
import json
import re
import secrets
import sys

HEADER = "X-Request-Id"
_PATTERN = re.compile(r"^[A-Za-z0-9_-]{8,64}$")
_GENERATED = re.compile(r"^req_[0-9a-f]{32}$")


def is_valid(value):
    """客户端自带ID严格校验：字符集与长度闭集，防头注入。"""
    return isinstance(value, str) and bool(_PATTERN.match(value))


def generate():
    return "req_" + secrets.token_hex(16)


def resolve(incoming=None):
    """返回 (request_id, source)；坏值丢弃改生成，永不回显。"""
    if is_valid(incoming):
        return incoming, "client"
    return generate(), "generated"


def is_generated(value):
    return isinstance(value, str) and bool(_GENERATED.match(value))


def status():
    return {"header": HEADER,
            "generated_format": "req_<32hex>",
            "client_pattern": "[A-Za-z0-9_-]{8,64}",
            "invalid_client_id": "discarded_regenerated_never_echoed",
            "correlation_only_not_auth": True,
            "contains_user_info": False,
            "access_log_field": "request_id",
            "deploy_allowed": False, "deployed": False, "online": False,
            "sellable": 0, "charging": False, "purchasable": False,
            "price": None, "true_numbers": "0/118",
            "gates_passed": 0, "gates_total": 6,
            "note": "关联ID闸齐不等于已部署，部署等掌舵人放行"}


def main(argv=None):
    print(json.dumps(status(), ensure_ascii=False, indent=2))
    return 2


if __name__ == "__main__":
    sys.exit(main())
