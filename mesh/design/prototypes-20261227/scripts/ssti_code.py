#!/usr/bin/env python3
"""SSTI堵死: 只许 {{name}} 白名单变量占位, 无表达式/过滤器/属性/调用。本地准备。"""
import html, re

PLACEHOLDER = re.compile(r"\{\{\s*([A-Za-z][A-Za-z0-9_]*)\s*\}\}")
DANGEROUS = ["{%", "%}", "{#", "#}", "${", "<%=", "<%", "#{", "{{7*7}}", "__", ".", "|", "(", ")", "[", "]", "'", '"']

def render(template, context, allowed, config=None):
    cfg = config or {}
    if cfg.get("enabled") is not True:
        return {"ok": False, "reason": "switch_off_fail_closed"}
    if not isinstance(template, str) or not isinstance(context, dict) or not isinstance(allowed, (set, list, tuple)):
        return {"ok": False, "reason": "bad_input"}
    if len(template) > cfg.get("max_len", 10000):
        return {"ok": False, "reason": "too_long"}
    allowed = set(allowed)
    # 任何非占位模板语法一律拒: 先剥掉合法占位, 残留含模板标记即拒
    stripped = PLACEHOLDER.sub("", template)
    for mark in ("{{", "}}", "{%", "%}", "{#", "#}", "${", "<%", "#{"):
        if mark in stripped:
            return {"ok": False, "reason": "template_syntax_rejected"}
    out, pos = [], 0
    for m in PLACEHOLDER.finditer(template):
        name = m.group(1)
        if name not in allowed:
            return {"ok": False, "reason": "var_not_allowed"}
        if name not in context:
            return {"ok": False, "reason": "var_missing"}
        val = context[name]
        if not isinstance(val, (str, int, float)) or isinstance(val, bool):
            return {"ok": False, "reason": "bad_value_type"}
        out.append(template[pos:m.start()])
        out.append(html.escape(str(val), quote=True))
        pos = m.end()
    out.append(template[pos:])
    return {"ok": True, "output": "".join(out), "sellable": 0, "charging": False}

def evolve():
    attacks = [
        "{{7*7}}", "{{config}}", "{{self.__dict__}}", "{{ ''.__class__.__mro__ }}",
        "{% for x in range(3) %}{{x}}{% endfor %}", "${7*7}", "<%= 7*7 %>",
        "{{name|upper}}", "{{name.upper()}}", "{{name['x']}}", "{{unknown}}",
        "{{name}} {{7*7}}", "{{ name.__init__ }}", "#{7*7}",
    ]
    leaked = 0
    for a in attacks:
        r = render(a, {"name": "James"}, {"name"}, {"enabled": True})
        if r["ok"] and ("49" in r["output"] or "James" not in a and r["output"]):
            # {{unknown}} etc must reject; plain allowed only when exact {{name}}
            if a != "{{name}}":
                leaked += 1
    return {"sealed": leaked == 0, "leaked": leaked, "attacks": len(attacks)}

def selftest():
    cfg = {"enabled": True}
    cases = []
    def check(name, cond): cases.append((name, bool(cond)))
    check("normal", render("你好 {{name}}", {"name": "James"}, {"name"}, cfg)["output"] == "你好 James")
    check("escape", "&lt;script&gt;" in render("{{name}}", {"name": "<script>"}, {"name"}, cfg)["output"])
    check("switch_off", not render("{{name}}", {"name": "x"}, {"name"}, {})["ok"])
    check("expr_reject", not render("{{7*7}}", {}, set(), cfg)["ok"])
    check("attr_reject", not render("{{name.upper}}", {"name": "x"}, {"name"}, cfg)["ok"])
    check("dunder_reject", not render("{{name.__class__}}", {"name": "x"}, {"name"}, cfg)["ok"])
    check("filter_reject", not render("{{name|upper}}", {"name": "x"}, {"name"}, cfg)["ok"])
    check("call_reject", not render("{{name()}}", {"name": "x"}, {"name"}, cfg)["ok"])
    check("jinja_block_reject", not render("{% if 1 %}x{% endif %}", {}, set(), cfg)["ok"])
    check("dollar_reject", not render("${name}", {"name": "x"}, {"name"}, cfg)["ok"])
    check("erb_reject", not render("<%= name %>", {"name": "x"}, {"name"}, cfg)["ok"])
    check("unknown_reject", not render("{{secret}}", {"secret": "x"}, {"name"}, cfg)["ok"])
    check("missing_reject", not render("{{name}}", {}, {"name"}, cfg)["ok"])
    check("object_reject", not render("{{name}}", {"name": object()}, {"name"}, cfg)["ok"])
    check("plain_text", render("纯文本无占位", {}, set(), cfg)["ok"])
    ev = evolve(); check("evolve_sealed", ev["sealed"] and ev["leaked"] == 0)
    passed = sum(1 for _, ok in cases if ok)
    for n, ok in cases: print(("PASS " if ok else "FAIL ") + n)
    print(f"{passed}/{len(cases)}")
    return 0 if passed == len(cases) else 1

if __name__ == "__main__":
    raise SystemExit(selftest())
