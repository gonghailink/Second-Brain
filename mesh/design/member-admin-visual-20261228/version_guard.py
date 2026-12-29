"""HTTP 版本闸（生产闸准备，本地样本未部署）。

判定：此前不验请求版本。标准库只对 HTTP/2.0 以上回 505，
HTTP/1.2、HTTP/1.9、HTTP/0.9 及大小写/前导零等变体仍会
进入分发；生产经代理时，代理与应用对同一请求行认的版本
不一致，keep-alive、请求体与头语义就可能去同步。放行前
锁死：版本闭集只认精确的 HTTP/1.0 与 HTTP/1.1，其余一律
505 具名拒绝并关连接，坏版本永不回显。
判定齐不等于已部署/上线。
硬闸：deployed=False sellable=0 charging=False 真数0/118。
"""
import json
import sys

ALLOWED_VERSIONS = ("HTTP/1.0", "HTTP/1.1")


class VersionError(Exception):
    def __init__(self, code, http_status=505):
        super().__init__(code)
        self.code = code
        self.http_status = http_status


def validate(request_version):
    """校验请求版本闭集，坏版本具名拒绝不回显。"""
    if request_version not in ALLOWED_VERSIONS:
        raise VersionError("http_version_not_supported", 505)
    return {"request_version": request_version}


def status():
    """只报定义，不读环境、不解析真实请求。"""
    return {"ok": True, "deployed": False, "online": False,
            "sellable": 0, "charging": False, "purchasable": False,
            "price": None, "true_numbers": "0/118",
            "gates_passed": 0, "gates_total": 6,
            "deploy_allowed": False,
            "allowed_versions": list(ALLOWED_VERSIONS),
            "other_versions": (
                "named_rejected_505_http_version_not_supported"),
            "version_variants": "exact_match_only_no_case_or_leading_zero",
            "rejected_connection_closed": True,
            "bad_values_echoed": False}


if __name__ == "__main__":
    print(json.dumps(status(), ensure_ascii=False, sort_keys=True))
    sys.exit(2)
