#!/usr/bin/env python3
"""XPath injection guard: values only via variable binding, structure whitelist."""
import re

DEFAULT_CONFIG = {
    "allowed_nodes": {"user", "item", "title", "name", "price", "id", "record"},
    "allowed_axes": {"child", "descendant", "attribute", "self"},
    "allowed_functions": {"contains", "starts-with", "text", "count", "position", "last"},
    "max_steps": 12,
    "max_var_len": 512,
}
NAME = re.compile(r"^[A-Za-z_][A-Za-z0-9_.-]*$")
DANGER = re.compile(r"(?i)(\bor\b|\band\b|union|--|/\*|\.\.|::|@\*|\*\[|document\s*\(|system-property|namespace-uri)")

def build(steps, variables, config=None):
    cfg = {**DEFAULT_CONFIG, **(config or {})}
    if not isinstance(steps, list) or not steps or len(steps) > cfg["max_steps"]:
        return {"ok": False, "reason": "bad_steps"}
    if not isinstance(variables, dict):
        return {"ok": False, "reason": "bad_variables"}
    for k, v in variables.items():
        if not NAME.match(str(k)) or not isinstance(v, (str, int, float)) or len(str(v)) > cfg["max_var_len"]:
            return {"ok": False, "reason": "bad_variable", "var": k}
        if isinstance(v, float) and (v != v or v in (float("inf"), float("-inf"))):
            return {"ok": False, "reason": "bad_variable", "var": k}
    parts, used = [], set()
    for st in steps:
        if not isinstance(st, dict):
            return {"ok": False, "reason": "bad_step"}
        axis = st.get("axis", "child"); node = st.get("node")
        if axis not in cfg["allowed_axes"]:
            return {"ok": False, "reason": "axis_not_allowed", "axis": axis}
        if node not in cfg["allowed_nodes"] or not NAME.match(str(node)):
            return {"ok": False, "reason": "node_not_allowed", "node": node}
        pred = st.get("predicate")
        seg = f"{axis}::{node}" if axis != "child" else node
        if pred is not None:
            if not isinstance(pred, dict):
                return {"ok": False, "reason": "bad_predicate"}
            fn, var = pred.get("function"), pred.get("variable")
            if fn not in cfg["allowed_functions"]:
                return {"ok": False, "reason": "function_not_allowed", "function": fn}
            if var not in variables:
                return {"ok": False, "reason": "unbound_variable", "variable": var}
            used.add(var)
            seg += f"[{fn}(., ${var})]" if fn in ("contains", "starts-with") else f"[{fn}()=${var}]"
        parts.append(seg)
    if set(variables) - used:
        return {"ok": False, "reason": "unused_variable"}
    expr = "/" + "/".join(parts)
    if DANGER.search(expr.replace("::", " ")):
        # axis :: already whitelisted; other danger tokens must not appear
        cleaned = re.sub(r"(child|descendant|attribute|self)::", "", expr)
        if DANGER.search(cleaned):
            return {"ok": False, "reason": "danger_token"}
    return {"ok": True, "expression": expr, "variables": dict(variables),
            "parameterized": True, "sellable": 0, "charging": False}

def reject_raw(expression):
    """Raw string XPath from users is never executed."""
    return {"ok": False, "reason": "raw_xpath_rejected", "sealed": True}

def evolve(config=None):
    attacks = [
        ([{"node": "user", "predicate": {"function": "contains", "variable": "q"}}], {"q": "' or '1'='1"}),
        ([{"node": "*"}], {}),
        ([{"node": "user", "axis": "parent"}], {}),
        ([{"node": "user", "predicate": {"function": "document", "variable": "q"}}], {"q": "x"}),
        ([{"node": "../secret"}], {}),
        ([{"node": "user", "predicate": {"function": "contains", "variable": "missing"}}], {}),
    ]
    results = []
    for steps, variables in attacks:
        r = build(steps, variables, config)
        # attack 1: value stays a bound variable, never enters expression -> sealed
        sealed = (not r["ok"]) or ("or" not in r["expression"] and r["parameterized"])
        results.append(sealed)
    return {"sealed": all(results), "leaked": results.count(False), "attacks": len(attacks)}

def selftest():
    checks = []
    def ck(name, cond): checks.append((name, bool(cond)))
    r = build([{"node": "user", "predicate": {"function": "contains", "variable": "q"}}], {"q": "alice"})
    ck("good_build", r["ok"] and "$q" in r["expression"])
    r2 = build([{"node": "user", "predicate": {"function": "contains", "variable": "q"}}], {"q": "' or '1'='1"})
    ck("injection_value_bound_not_in_expr", r2["ok"] and "or" not in r2["expression"])
    ck("wildcard_node_rejected", not build([{"node": "*"}], {})["ok"])
    ck("parent_axis_rejected", not build([{"node": "user", "axis": "parent"}], {})["ok"])
    ck("document_fn_rejected", not build([{"node": "user", "predicate": {"function": "document", "variable": "q"}}], {"q": "x"})["ok"])
    ck("traversal_rejected", not build([{"node": "../secret"}], {})["ok"])
    ck("unbound_var_rejected", not build([{"node": "user", "predicate": {"function": "contains", "variable": "m"}}], {})["ok"])
    ck("raw_rejected", not reject_raw("//user[name='x' or '1'='1']")["ok"])
    ck("empty_steps_rejected", not build([], {})["ok"])
    ck("config_whitelist_not_hardcoded", build([{"node": "book"}], {}, {"allowed_nodes": {"book"}})["ok"])
    ev = evolve(); ck("evolve_sealed", ev["sealed"] and ev["leaked"] == 0)
    ck("sellable0", r["sellable"] == 0 and r["charging"] is False)
    passed = sum(1 for _, c in checks if c)
    for name, c in checks:
        print(("PASS" if c else "FAIL"), name)
    print(f"{passed}/{len(checks)}")
    return 0 if passed == len(checks) else 1

if __name__ == "__main__":
    raise SystemExit(selftest())
