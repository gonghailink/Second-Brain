"""Accept 内容协商闸（生产闸准备，本地样本未部署）。

判定：此前 29 处 HTML/JSON 分流全是子串匹配
`"text/html" in Accept`——客户端明写 text/html;q=0 拒绝
HTML 仍回 HTML 页，text/htmlx 之类近似串也误判，
q 值与特异性（exact > text/*）全被忽略，协商是假的；
生产经代理/客户端 SDK 时，明确只要 JSON 的调用方拿到
HTML 页会解析失败，明拒 HTML 还被回 HTML 更违背协议。
放行前锁死：正典解析媒体范围与 q 值，exact text/html
优先于 text/*，同特异性冲突取最严（q=0 拒绝胜），
只有显式 text/html 或 text/* 且 q>0 才回 HTML；
缺席、*/*、application/json、畸形条目一律 JSON
（保持既有 API 客户端默认，不翻面）。坏值不回显。
判定齐不等于已部署/上线。
硬闸：deployed=False sellable=0 charging=False 真数0/118。
"""
import json
import sys

# 特异性：exact text/html=2，text/*=1，其余不参与 HTML 判定。
_RANGES = {"text/html": 2, "text/*": 1}


def _accept_values(headers):
    try:
        get_all = getattr(headers, "get_all", None)
        if callable(get_all):
            values = get_all("Accept") or []
        else:
            value = headers.get("Accept")
            values = [value] if value else []
    except Exception:
        return []
    return [v for v in values if isinstance(v, str)]


def _parse_entry(entry):
    parts = [p.strip() for p in entry.split(";")]
    media = parts[0].lower() if parts else ""
    if media not in _RANGES:
        return None
    q = 1.0
    for param in parts[1:]:
        if "=" not in param:
            continue
        key, _, raw = param.partition("=")
        if key.strip().lower() != "q":
            continue
        try:
            q = float(raw.strip())
        except ValueError:
            return None
        if not 0.0 <= q <= 1.0:
            return None
    return (_RANGES[media], q)


def wants_html(headers):
    """显式接受 HTML 才 True；q=0 明拒、缺席、畸形一律 False。"""
    best = None
    for value in _accept_values(headers):
        for entry in value.split(","):
            parsed = _parse_entry(entry)
            if parsed is None:
                continue
            specificity, q = parsed
            if best is None or specificity > best[0]:
                best = (specificity, q)
            elif specificity == best[0]:
                # 同特异性冲突取最严，拒绝胜过接受。
                best = (specificity, min(best[1], q))
    return best is not None and best[1] > 0


def status():
    """只报定义，不读环境、不解析真实请求。"""
    return {"ok": True, "deployed": False, "online": False,
            "sellable": 0, "charging": False, "purchasable": False,
            "price": None, "true_numbers": "0/118",
            "gates_passed": 0, "gates_total": 6,
            "deploy_allowed": False,
            "negotiation_semantics": "explicit_html_qvalue_specificity",
            "html_ranges": sorted(_RANGES),
            "q_zero_refusal_honored": True,
            "absent_or_wildcard": "json_default_preserved",
            "malformed_entries": "ignored_fail_closed_json",
            "bad_values_echoed": False}


if __name__ == "__main__":
    print(json.dumps(status(), ensure_ascii=False, sort_keys=True))
    sys.exit(2)
