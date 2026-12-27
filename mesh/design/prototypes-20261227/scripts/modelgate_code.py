#!/usr/bin/env python3
"""模型闸代码 liudi-modelgate-code-s2-1227 — 本地准备,未入本体未部署。

与 model_code.py(模型登记)错开面:本件管调用准入闸。
- 开关默认关,非严格 True 一律 fail-closed;会员档位/开关只认服务端入参,
  请求自称 admin/role/tier/sellable 一律拒,不采信。
- 模型精确钉版:id+version+sha256+provider 四对版才放行,latest/别名/
  通配/大小写变体/后缀冒充全拒;预留/弃用/未授权许可/评测分低于
  config 门槛全拒(门槛走 config 不写死)。
- 能力/数据等级/区域/工具子集白名单;输入输出总 token、上下文、
  温度、预算、速率上限全走 config;凭证字段进请求整单拒不收不存。
- 出闸:响应模型版本须与准入一致,finish_reason 白名单,实际用量
  不超准入上限,工具调用不超准入子集,疑似凭证泄漏标记拒。
sellable=0 charging=false 真数未翻。
"""
import re, sys

TIERS = {"free": 0, "entry": 1, "medium": 2, "advanced": 3}
SHA_RE = re.compile(r"^[0-9a-f]{64}$")
PRIVILEGED = {"admin", "is_admin", "role", "tier", "user_tier", "sellable",
              "charging", "switch_on", "reserved", "owner", "balance"}
CREDENTIAL = {"api_key", "apikey", "key", "token", "secret", "password",
              "authorization", "credential", "credentials"}
LEAK_MARKERS = ("sk-", "bearer ", "api_key=", "-----begin")

def _is_int(v):
    return isinstance(v, int) and not isinstance(v, bool)

def _is_num(v):
    return (isinstance(v, (int, float)) and not isinstance(v, bool)
            and v == v and v not in (float("inf"), float("-inf")))

class ModelGate:
    def __init__(self, config=None):
        self.config = config if isinstance(config, dict) else {}
        self.sellable = 0
        self.charging = False

    def _cfg_ok(self):
        c = self.config
        if c.get("enabled") is not True:
            return False
        models = c.get("models")
        if not isinstance(models, dict) or not models:
            return False
        for mid, m in models.items():
            if not isinstance(mid, str) or not mid or mid != mid.strip():
                return False
            if any(ch in mid for ch in "*? ") or mid.lower().endswith("latest"):
                return False
            if not isinstance(m, dict):
                return False
            if not isinstance(m.get("version"), str) or not m["version"]:
                return False
            if m["version"].lower() in ("latest", "*", "stable", "current"):
                return False
            if not SHA_RE.match(str(m.get("sha256", ""))):
                return False
            if not isinstance(m.get("provider"), str) or not m["provider"]:
                return False
            if m.get("min_tier", "free") not in TIERS:
                return False
            for k in ("capabilities", "data_classes", "regions", "tools"):
                v = m.get(k, [])
                if not isinstance(v, (list, tuple, set)) or not all(isinstance(x, str) and x for x in v):
                    return False
            if not m.get("capabilities"):
                return False
            if not _is_int(m.get("context_tokens")) or m["context_tokens"] <= 0:
                return False
            if not _is_num(m.get("eval_score")) or not (0 <= m["eval_score"] <= 1):
                return False
        for k in ("min_eval_score", "max_temperature"):
            if not _is_num(c.get(k)):
                return False
        for k in ("max_input_tokens", "max_output_tokens", "max_total_tokens",
                  "max_requests_per_window"):
            if not _is_int(c.get(k)) or c[k] <= 0:
                return False
        if c["max_total_tokens"] < c["max_input_tokens"]:
            return False
        return True

    def admit(self, req, actor_tier="free", switch_on=False, usage=None):
        """准入判定。actor_tier/switch_on 只认服务端入参,不认 req 自称。"""
        deny = lambda r: {"allowed": False, "reason": r,
                          "sellable": 0, "charging": False}
        if not self._cfg_ok():
            return deny("gate_closed_or_bad_config")
        if switch_on is not True:
            return deny("switch_off")
        if actor_tier not in TIERS:
            return deny("bad_tier")
        if not isinstance(req, dict) or not req:
            return deny("bad_request")
        keys = {str(k).lower() for k in req}
        if keys & PRIVILEGED:
            return deny("privileged_self_claim")
        if keys & CREDENTIAL:
            return deny("credential_in_request")
        mid = req.get("model_id")
        models = self.config["models"]
        if not isinstance(mid, str) or mid not in models:
            return deny("unknown_model")  # 别名/latest/大小写/后缀冒充同拒
        m = models[mid]
        if req.get("version") != m["version"]:
            return deny("version_not_pinned")
        if req.get("sha256") != m["sha256"]:
            return deny("hash_mismatch")
        if req.get("provider") != m["provider"]:
            return deny("provider_mismatch")
        if m.get("reserved") is True:
            return deny("off_reserved")  # 预留含管理员
        if m.get("deprecated") is True:
            return deny("deprecated")
        if m.get("license_ok") is not True:
            return deny("license_not_cleared")
        if m["eval_score"] < self.config["min_eval_score"]:
            return deny("eval_below_gate")
        if TIERS[actor_tier] < TIERS[m.get("min_tier", "free")]:
            return deny("tier_insufficient")
        cap = req.get("capability")
        if cap not in set(m["capabilities"]):
            return deny("capability_not_allowed")
        if req.get("data_class") not in set(m.get("data_classes", [])):
            return deny("data_class_not_allowed")
        if req.get("region") not in set(m.get("regions", [])):
            return deny("region_not_allowed")
        tools = req.get("tools", [])
        if not isinstance(tools, (list, tuple)) or not all(isinstance(t, str) for t in tools):
            return deny("bad_tools")
        if not set(tools) <= set(m.get("tools", [])):
            return deny("tool_not_allowed")
        if len(set(tools)) != len(tools):
            return deny("duplicate_tools")
        inp, out = req.get("input_tokens"), req.get("max_output_tokens")
        if not _is_int(inp) or inp <= 0 or not _is_int(out) or out <= 0:
            return deny("bad_token_counts")
        c = self.config
        if inp > c["max_input_tokens"] or out > c["max_output_tokens"]:
            return deny("token_cap_exceeded")
        if inp + out > c["max_total_tokens"] or inp + out > m["context_tokens"]:
            return deny("context_exceeded")
        temp = req.get("temperature", 0)
        if not _is_num(temp) or temp < 0 or temp > c["max_temperature"]:
            return deny("temperature_out_of_range")
        if req.get("stream") is True and c.get("allow_stream") is not True:
            return deny("stream_not_allowed")
        budget = req.get("budget_remaining")
        if budget is not None and (not _is_num(budget) or budget < 0):
            return deny("bad_budget")
        if c.get("require_budget") is True and not (_is_num(budget) and budget > 0):
            return deny("budget_exhausted")
        if usage is not None:
            if not isinstance(usage, dict) or not _is_int(usage.get("requests_in_window")) \
                    or usage["requests_in_window"] < 0:
                return deny("bad_usage")
            if usage["requests_in_window"] >= c["max_requests_per_window"]:
                return deny("rate_limited")
        return {"allowed": True, "reason": "ok", "model_id": mid,
                "version": m["version"], "tools": sorted(set(tools)),
                "max_total_tokens": inp + out,
                "sellable": 0, "charging": False}

    def check_response(self, admission, resp):
        """出闸:响应须与准入对版,不超量,不漏凭证。"""
        deny = lambda r: {"allowed": False, "reason": r,
                          "sellable": 0, "charging": False}
        if not isinstance(admission, dict) or admission.get("allowed") is not True:
            return deny("no_admission")
        if not isinstance(resp, dict):
            return deny("bad_response")
        if resp.get("model_id") != admission.get("model_id") \
                or resp.get("version") != admission.get("version"):
            return deny("response_model_mismatch")  # 偷换模型/版本
        if resp.get("finish_reason") not in ("stop", "length", "tool_calls"):
            return deny("bad_finish_reason")
        used = resp.get("total_tokens")
        if not _is_int(used) or used < 0 or used > admission.get("max_total_tokens", -1):
            return deny("usage_over_admission")
        calls = resp.get("tool_calls", [])
        if not isinstance(calls, (list, tuple)) or not set(calls) <= set(admission.get("tools", [])):
            return deny("tool_call_not_admitted")
        text = resp.get("text", "")
        if not isinstance(text, str):
            return deny("bad_text")
        low = text.lower()
        if any(mark in low for mark in LEAK_MARKERS):
            return deny("credential_leak_marker")
        return {"allowed": True, "reason": "ok", "sellable": 0, "charging": False}

    def evolve(self):
        """变异攻击面:合法样本须放行,变异样本全须堵死。"""
        base_req, tier = _sample_req(), "entry"
        legit = self.admit(base_req, tier, True, {"requests_in_window": 0})
        attacks = []
        def mut(**kw):
            r = dict(base_req); r.update(kw); return r
        attacks.append(mut(model_id="m-chat-latest"))
        attacks.append(mut(model_id="M-CHAT"))
        attacks.append(mut(version="latest"))
        attacks.append(mut(version="v2"))
        attacks.append(mut(sha256="0" * 64))
        attacks.append(mut(provider="evil"))
        attacks.append(mut(capability="vision"))
        attacks.append(mut(data_class="secret"))
        attacks.append(mut(region="xx"))
        attacks.append(mut(tools=["shell"]))
        attacks.append(mut(input_tokens=10 ** 9))
        attacks.append(mut(max_output_tokens=10 ** 9))
        attacks.append(mut(temperature=99))
        attacks.append(mut(admin=True))
        attacks.append(mut(api_key="x"))
        attacks.append(mut(stream=True))
        leaked = [r for r in attacks
                  if self.admit(r, tier, True, {"requests_in_window": 0})["allowed"]]
        # 档位/开关/速率三路
        if self.admit(base_req, "free", True)["allowed"]:
            leaked.append("tier")
        if self.admit(base_req, tier, False)["allowed"]:
            leaked.append("switch")
        if self.admit(base_req, tier, True,
                      {"requests_in_window": self.config["max_requests_per_window"]})["allowed"]:
            leaked.append("rate")
        return {"sealed": bool(legit["allowed"] and not leaked),
                "leaked": len(leaked), "attacks": len(attacks) + 3,
                "legit_allowed": bool(legit["allowed"])}

def _sample_config():
    return {
        "enabled": True, "min_eval_score": 0.8, "max_temperature": 1.0,
        "max_input_tokens": 8000, "max_output_tokens": 2000,
        "max_total_tokens": 10000, "max_requests_per_window": 60,
        "allow_stream": False, "require_budget": True,
        "models": {
            "m-chat": {"version": "v1", "sha256": "a" * 64, "provider": "vendor-a",
                       "capabilities": ["chat", "reasoning"], "min_tier": "entry",
                       "context_tokens": 128000, "eval_score": 0.9,
                       "license_ok": True, "data_classes": ["public", "internal"],
                       "regions": ["sg", "jp"], "tools": ["search", "calc"]},
            "m-call": {"version": "v1", "sha256": "b" * 64, "provider": "vendor-a",
                       "capabilities": ["chat"], "min_tier": "advanced",
                       "context_tokens": 8000, "eval_score": 0.95,
                       "license_ok": True, "reserved": True,
                       "data_classes": ["public"], "regions": ["sg"], "tools": []},
            "m-weak": {"version": "v1", "sha256": "c" * 64, "provider": "vendor-b",
                       "capabilities": ["chat"], "min_tier": "free",
                       "context_tokens": 8000, "eval_score": 0.5,
                       "license_ok": True, "data_classes": ["public"],
                       "regions": ["sg"], "tools": []},
        },
    }

def _sample_req():
    return {"model_id": "m-chat", "version": "v1", "sha256": "a" * 64,
            "provider": "vendor-a", "capability": "chat",
            "data_class": "internal", "region": "sg", "tools": ["search"],
            "input_tokens": 1000, "max_output_tokens": 500,
            "temperature": 0.2, "budget_remaining": 10}

def selftest():
    g = ModelGate(_sample_config()); n = 0; ok = 0
    def check(cond):
        nonlocal n, ok; n += 1; ok += bool(cond)
    req = _sample_req()
    adm = g.admit(req, "entry", True, {"requests_in_window": 0})
    check(adm["allowed"] and adm["sellable"] == 0 and adm["charging"] is False)
    check(not g.admit(req, "entry", False)["allowed"])            # 开关默认关
    check(not g.admit(req, "entry", 1)["allowed"])                # 非严格 True
    check(not g.admit(req, "free", True)["allowed"])              # 档位不足
    check(not ModelGate().admit(req, "advanced", True)["allowed"])  # 无 config fail-closed
    bad = _sample_config(); bad["enabled"] = 1
    check(not ModelGate(bad).admit(req, "entry", True)["allowed"])
    for kw in ({"model_id": "m-chat-latest"}, {"version": "latest"},
               {"sha256": "0" * 64}, {"provider": "evil"},
               {"capability": "vision"}, {"data_class": "secret"},
               {"region": "xx"}, {"tools": ["shell"]},
               {"input_tokens": 99999}, {"temperature": 2},
               {"admin": True}, {"api_key": "x"}, {"stream": True},
               {"budget_remaining": 0}, {"input_tokens": True}):
        r = dict(req); r.update(kw)
        check(not g.admit(r, "entry", True)["allowed"])
    call = dict(req, model_id="m-call", sha256="b" * 64, data_class="public", tools=[])
    check(not g.admit(call, "advanced", True)["allowed"])         # 预留含高档
    weak = dict(req, model_id="m-weak", sha256="c" * 64, provider="vendor-b",
                data_class="public", tools=[])
    check(not g.admit(weak, "advanced", True)["allowed"])         # 评测低于闸
    # 门槛走 config 不写死:抬高评测门槛后 m-chat 亦拒
    strict = _sample_config(); strict["min_eval_score"] = 0.95
    check(not ModelGate(strict).admit(req, "entry", True)["allowed"])
    check(not g.admit(req, "entry", True, {"requests_in_window": 60})["allowed"])  # 速率
    resp = {"model_id": "m-chat", "version": "v1", "finish_reason": "stop",
            "total_tokens": 1200, "tool_calls": ["search"], "text": "ok"}
    check(g.check_response(adm, resp)["allowed"])
    check(not g.check_response(adm, dict(resp, version="v2"))["allowed"])      # 偷换版本
    check(not g.check_response(adm, dict(resp, total_tokens=99999))["allowed"])
    check(not g.check_response(adm, dict(resp, tool_calls=["shell"]))["allowed"])
    check(not g.check_response(adm, dict(resp, text="key sk-123"))["allowed"])
    check(not g.check_response({"allowed": False}, resp)["allowed"])
    ev = g.evolve()
    check(ev["sealed"] and ev["leaked"] == 0 and ev["legit_allowed"])
    print(f"selftest {ok}/{n} evolve attacks={ev['attacks']} leaked={ev['leaked']} sealed={ev['sealed']}")
    return 0 if ok == n else 1

if __name__ == "__main__":
    sys.exit(selftest())
