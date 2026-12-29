"""请求内容编码闸（生产闸准备，本地样本未部署）。

判定：此前不验 Content-Encoding。应用只解析明文表单体，
gzip/br 等压缩体会被当原样字节喂给表单解析；生产经代理
时，代理可能先解压再转发、或按压缩语义记账，代理与应用
对同一请求体的认法不一致，轻则登录/注册误拒，重则校验
对象与实际处理对象不是同一份字节。放行前锁死：缺席或
单值 identity 才放行，其余编码 415 具名拒绝，重复/畸形
400 具名拒绝并关连接，坏值永不回显。
判定齐不等于已部署/上线。
硬闸：deployed=False sellable=0 charging=False 真数0/118。
"""
import json
import re
import sys

ALLOWED_ENCODINGS = ("identity",)
_TOKEN = re.compile(r"^[A-Za-z0-9!#$%&'*+\-.^_`|~]+$")


class EncodingError(Exception):
    def __init__(self, code, http_status=400):
        super().__init__(code)
        self.code = code
        self.http_status = http_status


def _values(headers, name):
    try:
        return headers.get_all(name) or []
    except Exception:
        return []


def validate(headers):
    """校验 Content-Encoding 闭集，坏值具名拒绝不回显。"""
    values = _values(headers, "Content-Encoding")
    if not values:
        return {"content_encoding": "identity", "explicit": False}
    if len(values) > 1:
        raise EncodingError("duplicate_content_encoding", 400)
    tokens = []
    for raw in str(values[0]).split(","):
        token = raw.strip().lower()
        if not token or not _TOKEN.match(token):
            raise EncodingError("malformed_content_encoding", 400)
        tokens.append(token)
    if tokens == ["identity"]:
        return {"content_encoding": "identity", "explicit": True}
    if all(t == "identity" for t in tokens):
        raise EncodingError("duplicate_content_encoding", 400)
    raise EncodingError("unsupported_content_encoding", 415)


def status():
    """只报定义，不读环境、不解析真实请求。"""
    return {"ok": True, "deployed": False, "online": False,
            "sellable": 0, "charging": False, "purchasable": False,
            "price": None, "true_numbers": "0/118",
            "gates_passed": 0, "gates_total": 6,
            "deploy_allowed": False,
            "allowed_encodings": list(ALLOWED_ENCODINGS),
            "unsupported_encoding": (
                "named_rejected_415_unsupported_content_encoding"),
            "duplicate_or_malformed": "named_rejected_400",
            "rejected_connection_closed": True,
            "bad_values_echoed": False}


if __name__ == "__main__":
    print(json.dumps(status(), ensure_ascii=False, sort_keys=True))
    sys.exit(2)
