#!/usr/bin/env python3
"""军师管线 adapter 本地接线骨架 (2026-12-24).

图纸行: 军师 0/31。只本地、未入仓未部署, price=null, 不点灯。
链: 观势入口 -> 军师调度(四层路由) -> gw 总线 /engines/junshi/assess
(工具 junshi__assess, 节点 alchemy.collect -> verdict.gate) -> 五路供数
-> 双势合判。本骨架不直连总线: transport 由调用方注入; 无 transport
时一律 HOLD 待补, 绝不本地编答文冒充管线产出。答题方不读评分表:
入参含 rubric/评分细则字段直接拒绝。军师不卖: sold=false,
helmsman_final=pending, auto_execute=false。
"""
import argparse
import hashlib
import json
import sys
from datetime import datetime, timezone

TRUE_NUMBER = "0/31"
BUS_PATH = "/engines/junshi/assess"
BUS_TOOL = "junshi__assess"
BUS_NODES = ["alchemy.collect", "verdict.gate"]
SUPPLY_ROUTES = ["aladdin", "semantic", "alchemy", "user_added", "case_reflow"]
SUPPLY_LABELS = ["source", "date", "calibre", "evidence_tier", "gap", "freshness"]
EVIDENCE_TIERS = ["实锤", "强信号", "推断", "查不到"]

# 四层路由表: 上层复用下层栈 (国家层不套公司栈, 走八维)
LAYERS = {
    "个人": {
        "code": "personal", "cap_prefix": "P",
        "stack": ["judge_person", "reality_public"],
        "stack_zh": "判官看人 + 现实公开面",
    },
    "普通公司": {
        "code": "ordinary_company", "cap_prefix": "G",
        "stack": ["judge_person", "reality_public", "operation"],
        "stack_zh": "复用个人层(实控人) + 经营拼图",
    },
    "上市公司": {
        "code": "listed_company", "cap_prefix": "L",
        "stack": ["judge_person", "reality_public", "operation",
                  "capital_chain_ten_checks"],
        "stack_zh": "复用普通公司层 + 资金链十查",
    },
    "国家": {
        "code": "nation", "cap_prefix": "N",
        "stack": ["bawei"],
        "stack_zh": "八维全方位, 不套公司栈",
    },
}

_LAYER_KEYWORDS = {
    "国家": ["国家", "汇率", "外储", "官方增长", "宏观", "主权", "关税"],
    "上市公司": ["上市公司", "年报", "回购", "增发", "质押", "审计意见", "股价"],
    "普通公司": ["公司", "客户", "毛利率", "经销商", "连锁", "营收", "扩店"],
    "个人": ["月薪", "存款", "跳槽", "副业", "信用卡", "offer"],
}

_FORBIDDEN_KEYS = {"rubric", "rubric_sealed", "scoring", "评分表", "评分细则"}
_CREDENTIAL_KEYS = {"api_key", "apikey", "token", "secret", "password",
                    "credential", "private_key", "access_key"}


def _scan_keys(obj, found, _seen=None, _depth=0):
    # 循环引用/深嵌套硬化: 已见容器跳过, 深度封顶 32, 不抛 RecursionError
    if _depth > 32:
        found.append("__too_deep__")
        return found
    if _seen is None:
        _seen = set()
    if isinstance(obj, (dict, list)):
        if id(obj) in _seen:
            return found
        _seen.add(id(obj))
    if isinstance(obj, dict):
        for k, v in obj.items():
            lk = str(k).lower()
            if lk in _FORBIDDEN_KEYS or lk in _CREDENTIAL_KEYS:
                found.append(str(k))
            _scan_keys(v, found, _seen, _depth + 1)
    elif isinstance(obj, list):
        for v in obj:
            _scan_keys(v, found, _seen, _depth + 1)
    return found


# transport 异常分类: 可重试(超时/连接) vs 不可重试(其余); 只报类名不回显消息
# (异常消息可能夹带凭证/内网地址, 一律不进结果)
_RETRYABLE_EXC = (TimeoutError, ConnectionError, InterruptedError)


def _classify_transport_error(exc):
    if isinstance(exc, _RETRYABLE_EXC):
        return "retryable"
    return "non_retryable"


def _safe_hops(value):
    """跳数只认非负 int (bool 不算), 其余归 None 待补不编数。"""
    if isinstance(value, bool) or not isinstance(value, int) or value < 0:
        return None
    return value


def _safe_trace(raw_trace):
    """管线 trace 只收 dict 条目, 畸形条目丢弃并计数, 不抛错。"""
    if not isinstance(raw_trace, list):
        return [], (0 if raw_trace is None else 1)
    kept = [e for e in raw_trace if isinstance(e, dict)]
    return kept, len(raw_trace) - len(kept)


def classify_layer(prompt, layer_hint=None):
    """定层: 显式 hint 优先且须合法; 无 hint 按关键词, 命中不唯一/零命中
    返回 None (待补), 不猜。"""
    if layer_hint is not None:
        if layer_hint in LAYERS:
            return {"layer": layer_hint, "basis": "explicit_hint"}
        return {"layer": None, "basis": f"invalid_hint:{layer_hint}"}
    text = str(prompt or "")
    hits = {layer: [w for w in words if w in text]
            for layer, words in _LAYER_KEYWORDS.items()}
    hits = {k: v for k, v in hits.items() if v}
    if len(hits) == 1:
        layer = next(iter(hits))
        return {"layer": layer, "basis": f"keywords:{','.join(hits[layer])}"}
    return {"layer": None,
            "basis": "ambiguous:" + ",".join(sorted(hits)) if hits else "no_keyword"}


def validate_supply(supply):
    """五路供数校验: 每条须六标签齐 + 证据档合法 + 路由合法。
    无标签/非法一律降档待补, 不进判定。返回 (usable, problems)。"""
    usable, problems = [], []
    if supply is not None and not isinstance(supply, list):
        return [], [f"supply 非列表:{type(supply).__name__}"]
    for i, item in enumerate(supply or []):
        if not isinstance(item, dict):
            problems.append(f"supply[{i}] 非对象")
            continue
        missing = [k for k in SUPPLY_LABELS
                   if not isinstance(item.get(k), str) or not item[k].strip()]
        if missing:
            problems.append(f"supply[{i}] 缺标签:{','.join(missing)}")
            continue
        if item["evidence_tier"] not in EVIDENCE_TIERS:
            problems.append(f"supply[{i}] 证据档非法:{item['evidence_tier']}")
            continue
        if item.get("route") not in SUPPLY_ROUTES:
            problems.append(f"supply[{i}] 供数路非法:{item.get('route')}")
            continue
        if item["evidence_tier"] in ("推断", "查不到"):
            problems.append(f"supply[{i}] {item['evidence_tier']}不进判定分, 进缺口清单")
            continue
        usable.append(item)
    return usable, problems


def build_bus_payload(request, route, usable_supply):
    layer = LAYERS[route["layer"]]
    return {
        "tool": BUS_TOOL, "path": BUS_PATH, "nodes": list(BUS_NODES),
        "entry": "guanshi", "layer": route["layer"], "layer_code": layer["code"],
        "stack": list(layer["stack"]),
        "question_id": request.get("question_id"),
        "prompt": request.get("prompt"),
        "answer_format": request.get("answer_format"),
        "supply": usable_supply,
        "supply_routes_expected": list(SUPPLY_ROUTES),
        "sold": False, "auto_execute": False,
    }


def assess(request, transport=None):
    """单题管线接线。transport(payload)->dict 为总线调用注入点;
    本地骨架默认 None -> HOLD 待补, 不编答。"""
    ts = datetime.now(timezone.utc).isoformat()
    base = {"true_number": TRUE_NUMBER, "price": None, "sold": False,
            "helmsman_final": "pending", "auto_execute": False,
            "question_id": (request or {}).get("question_id"),
            "assessed_at": ts, "answer": None}
    if (not isinstance(request, dict)
            or not isinstance(request.get("prompt"), str)
            or not request["prompt"].strip()):
        return {**base, "status": "REJECT", "reason": "入参须含非空 prompt",
                "trace": [], "model_hops_measured": 0}
    bad = _scan_keys(request, [])
    if bad:
        return {**base, "status": "REJECT",
                "reason": f"入参含禁入字段(评分表/凭证不进管线):{','.join(sorted(set(bad)))}",
                "trace": [], "model_hops_measured": 0}
    route = classify_layer(request["prompt"], request.get("layer"))
    if route["layer"] is None:
        return {**base, "status": "HOLD_待补", "layer": None,
                "reason": f"定层未决({route['basis']}), 不猜层",
                "trace": [{"node": "guanshi.entry", "state": "hold"}],
                "model_hops_measured": 0}
    usable, problems = validate_supply(request.get("supply"))
    payload = build_bus_payload(request, route, usable)
    try:
        input_hash = hashlib.sha256(
            json.dumps(payload, ensure_ascii=False, sort_keys=True).encode()).hexdigest()
    except (TypeError, ValueError) as exc:
        return {**base, "status": "REJECT", "layer": route["layer"],
                "reason": f"入参不可序列化({type(exc).__name__}), 不进管线",
                "trace": [{"node": "guanshi.entry", "state": "reject"}],
                "model_hops_measured": 0}
    trace = [{"node": "guanshi.entry", "state": "ok"},
             {"node": "junshi.dispatch", "state": "ok",
              "layer": route["layer"], "basis": route["basis"]}]
    if transport is None:
        return {**base, "status": "HOLD_待补", "layer": route["layer"],
                "reason": "本地骨架无总线 transport, 不编答文冒充管线产出",
                "bus_payload": payload, "input_sha256": input_hash,
                "supply_usable": len(usable), "supply_problems": problems,
                "trace": trace + [{"node": n, "state": "skipped_no_transport"}
                                  for n in BUS_NODES],
                "model_hops_measured": 0, "model_hops_declared": None}
    try:
        raw = transport(payload)
    except Exception as exc:  # KeyboardInterrupt/SystemExit 不在此列, 照常上抛
        return {**base, "status": "HOLD_待补", "layer": route["layer"],
                "reason": "管线调用异常, 待补不编答",
                "error": {"type": type(exc).__name__,
                          "class": _classify_transport_error(exc)},
                "input_sha256": input_hash, "supply_problems": problems,
                "trace": trace + [{"node": n, "state": "error"}
                                  for n in BUS_NODES],
                "model_hops_measured": 0, "model_hops_declared": None}
    if (not isinstance(raw, dict)
            or not isinstance(raw.get("answer"), str)
            or not raw["answer"].strip()):
        return {**base, "status": "HOLD_待补", "layer": route["layer"],
                "reason": "管线原始输出无答文, 待补不润色冒充",
                "input_sha256": input_hash, "supply_problems": problems,
                "trace": trace + [{"node": n, "state": "called"} for n in BUS_NODES],
                "model_hops_measured": _safe_hops(raw.get("model_hops_measured"))
                if isinstance(raw, dict) else None,
                "model_hops_declared": _safe_hops(raw.get("model_hops_declared"))
                if isinstance(raw, dict) else None}
    return {**base, "status": "OK", "layer": route["layer"],
            "answer": raw["answer"], "input_sha256": input_hash,
            "supply_usable": len(usable), "supply_problems": problems,
            "downgraded": bool(problems) or not usable,
            "trace": trace + [{"node": n, "state": "called"} for n in BUS_NODES]
                     + _safe_trace(raw.get("trace"))[0],
            "trace_dropped": _safe_trace(raw.get("trace"))[1],
            "model_hops_measured": _safe_hops(raw.get("model_hops_measured")),
            "model_hops_declared": _safe_hops(raw.get("model_hops_declared"))}


def assemble_answers(results):
    """管线结果组装 runner 收卷格式 {题号: 答文}; 非 OK 题列 missing,
    不拿待补占位冒充答文。"""
    answers, missing = {}, []
    if results is not None and not isinstance(results, list):
        return {"answers": {}, "missing": [], "malformed": 1,
                "candidate": "junshi-pipeline", "true_number": TRUE_NUMBER}
    malformed = 0
    for r in results or []:
        if not isinstance(r, dict):
            malformed += 1
            continue
        qid = r.get("question_id")
        if r.get("status") == "OK" and isinstance(r.get("answer"), str) \
                and r["answer"].strip():
            answers[qid] = r["answer"]
        else:
            missing.append(qid)
    return {"answers": answers, "missing": missing, "malformed": malformed,
            "candidate": "junshi-pipeline", "true_number": TRUE_NUMBER}


def main(argv=None):
    ap = argparse.ArgumentParser(description="军师管线 adapter 本地骨架(不部署)")
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("route"); p.add_argument("--prompt", required=True)
    p.add_argument("--layer", default=None)
    p.set_defaults(fn=lambda a: classify_layer(a.prompt, a.layer))
    p = sub.add_parser("assess"); p.add_argument("--prompt", required=True)
    p.add_argument("--layer", default=None)
    p.add_argument("--question-id", default=None)
    p.set_defaults(fn=lambda a: assess(
        {"prompt": a.prompt, "layer": a.layer, "question_id": a.question_id}))
    args = ap.parse_args(argv)
    out = args.fn(args)
    print(json.dumps(out, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
