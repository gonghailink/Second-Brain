#!/usr/bin/env python3
"""Dual-protocol single Key box (drawing line: 双协议单Key框).

One input, auto-detect OpenAI-compatible vs Claude native by prefix.
BYO-Key stays in user layer, never on bus, whole key never registered
(only first 7 chars prefix). Switch default off, fail-closed.
Local prototype only: not deployed, sellable=0, charging=false.
"""
import sys

PLACEHOLDER = "填 Claude / OpenAI 的 Key，系统自动识别"
SWITCH_DEFAULT = "off"  # membership switch, default off fail-closed

def detect(key: str) -> str:
    """Return 'claude' | 'openai' | 'unknown' from prefix only."""
    if not key or not isinstance(key, str):
        return "unknown"
    k = key.strip()
    if k.startswith("sk-ant-"):
        return "claude"
    if k.startswith("sk-"):
        return "openai"
    return "unknown"

def register(key: str, switch: str = SWITCH_DEFAULT) -> dict:
    """Register BYO key in user layer. Whole key never stored."""
    proto = detect(key)
    if switch != "on":
        return {"ok": False, "reason": "switch_off", "protocol": proto,
                "layer": "user", "stored": None, "sellable": 0, "charging": False}
    if proto == "unknown":
        return {"ok": False, "reason": "unknown_protocol", "protocol": proto,
                "layer": "user", "stored": None, "sellable": 0, "charging": False}
    return {"ok": True, "protocol": proto, "layer": "user",
            "stored": {"prefix7": key.strip()[:7], "protocol": proto},
            "placeholder": PLACEHOLDER, "sellable": 0, "charging": False}

def selftest() -> int:
    cases = []
    cases.append(detect("sk-ant-api03-xxxx") == "claude")
    cases.append(detect("sk-proj-xxxx") == "openai")
    cases.append(detect("sk-xxxx") == "openai")
    cases.append(detect("AIzaSyxxxx") == "unknown")
    cases.append(detect("") == "unknown")
    cases.append(register("sk-ant-123456789")["ok"] is False)  # switch off default
    r = register("sk-ant-123456789", switch="on")
    cases.append(r["ok"] and r["protocol"] == "claude" and r["layer"] == "user")
    cases.append(r["stored"]["prefix7"] == "sk-ant-" and "123456789" not in str(r["stored"]))
    r2 = register("sk-proj-abcdefghi", switch="on")
    cases.append(r2["ok"] and r2["protocol"] == "openai")
    cases.append(register("bogus", switch="on")["ok"] is False)  # fail-closed
    cases.append(PLACEHOLDER == "填 Claude / OpenAI 的 Key，系统自动识别")
    cases.append(r["sellable"] == 0 and r["charging"] is False)
    ok = sum(cases)
    print(f"selftest {ok}/{len(cases)}")
    return 0 if ok == len(cases) else 1

if __name__ == "__main__":
    sys.exit(selftest() if "--selftest" in sys.argv else 0)
