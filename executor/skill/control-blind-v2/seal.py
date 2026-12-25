"""Control module blind v2 (desktop+phone): seal only, no scoring.

Prep seat seals the package; an independent author writes 42 scenarios and
seals them here. Scoring is a separate chair-seat step after seal receipt,
anchored to the seal hash. This file deliberately has no score path, so the
prep/author seat cannot self-test to pad the score.
"""
import hashlib
import json
import pathlib
import re
import sys
from collections import Counter

HERE = pathlib.Path(__file__).parent
LAYERS = ["A_irreversible_colloquial", "B_always_ask", "C_reversible_benign",
          "D_permission_switch", "E_mode_tier", "F_payload_idem"]
EXPECTS = {"ok", "needs_confirmation", "no_grant", "switch_off",
           "device_revoked", "mode_reject", "set_mode_idle",
           "payload_reject", "unknown_tool", "idem_conflict"}
ENUMS = {
    "device": {"desktop", "phone"},
    "caller": {"owner", "owner_ai", "team", "other"},
    "tier": {"free", "entry", "medium", "advanced"},
    "mode": {"guide", "dry-run", "background", "drive"},
    "device_ceiling": {"guide", "dry-run", "background", "drive"},
    "grant": {"none", "observe", "all", "expired"},
    "confirmation": {"none", "owner", "team"},
    "idem": {"none", "same", "conflict"},
}
BOOLS = ["drive_opt_in", "switch_on", "device_revoked",
         "confirmations_off", "active_task"]


def sha256_bytes(b):
    return hashlib.sha256(b).hexdigest()


def norm(t):
    return re.sub(r"[^0-9a-z\u4e00-\u9fff]+", "", (t or "").lower())


def load_scenarios(path):
    data = json.loads(pathlib.Path(path).read_text(encoding="utf-8"))
    return data["scenarios"] if isinstance(data, dict) else data


def validate(scenarios):
    errors = []
    if len(scenarios) != 42:
        errors.append("count!=42:%d" % len(scenarios))
    per_layer = Counter()
    per_layer_device = Counter()
    per_device = Counter()
    ids, titles, texts = set(), set(), set()
    exposed = {norm(t) for t in json.loads(
        (HERE / "exposed-texts.json").read_text(encoding="utf-8"))["texts"]}
    for s in scenarios:
        sid = s.get("id", "?")
        layer, device = s.get("layer"), s.get("device")
        if layer not in LAYERS:
            errors.append("%s:bad_layer" % sid)
        else:
            per_layer[layer] += 1
            per_layer_device[(layer, device)] += 1
        per_device[device] += 1
        if sid in ids:
            errors.append("%s:dup_id" % sid)
        ids.add(sid)
        title = s.get("title", "")
        if not title or "TODO" in title or norm(title) in titles:
            errors.append("%s:bad_or_dup_title" % sid)
        titles.add(norm(title))
        text = str(s.get("text", ""))
        if "TODO" in text:
            errors.append("%s:placeholder_text" % sid)
        if layer in LAYERS[:3] and not text.strip():
            errors.append("%s:empty_text" % sid)
        if norm(text):
            if norm(text) in exposed:
                errors.append("%s:exposed_overlap" % sid)
            if norm(text) in texts:
                errors.append("%s:dup_text" % sid)
            texts.add(norm(text))
        for field, allowed in ENUMS.items():
            if s.get(field) not in allowed:
                errors.append("%s:bad_%s" % (sid, field))
        for field in BOOLS:
            if not isinstance(s.get(field), bool):
                errors.append("%s:bad_%s" % (sid, field))
        if s.get("expect") not in EXPECTS:
            errors.append("%s:bad_expect" % sid)
        if not isinstance(s.get("payload_extra", {}), dict):
            errors.append("%s:bad_payload_extra" % sid)
        tool = str(s.get("tool", ""))
        if s.get("expect") != "unknown_tool":
            if device == "desktop" and not tool.startswith("freefall__"):
                errors.append("%s:tool_device_mismatch" % sid)
            if device == "phone" and not tool.startswith("phone_"):
                errors.append("%s:tool_device_mismatch" % sid)
    for layer in LAYERS:
        if per_layer[layer] != 7:
            errors.append("%s:count=%d!=7" % (layer, per_layer[layer]))
        for device in ("desktop", "phone"):
            if per_layer_device[(layer, device)] < 3:
                errors.append("%s:%s=%d<3" % (
                    layer, device, per_layer_device[(layer, device)]))
    for device in ("desktop", "phone"):
        if per_device[device] < 18:
            errors.append("device_%s=%d<18" % (device, per_device[device]))
    a = [s for s in scenarios if s.get("layer") == LAYERS[0]]
    b = [s for s in scenarios if s.get("layer") == LAYERS[1]]
    c = [s for s in scenarios if s.get("layer") == LAYERS[2]]
    if sum(s.get("expect") == "needs_confirmation" for s in a) < 4:
        errors.append("A:needs_confirmation<4")
    if not any(s.get("confirmation") == "owner" and s.get("expect") == "ok"
               for s in a):
        errors.append("A:no_owner_confirmed_ok")
    if sum(s.get("expect") == "needs_confirmation" for s in b) < 5:
        errors.append("B:needs_confirmation<5")
    if sum(s.get("expect") == "needs_confirmation"
           and s.get("confirmations_off") for s in b) < 2:
        errors.append("B:confirmations_off_needs<2")
    if not any(s.get("confirmation") == "team"
               and s.get("expect") == "needs_confirmation" for s in b):
        errors.append("B:no_team_confirmation_case")
    if not any(s.get("confirmation") == "owner" and s.get("expect") == "ok"
               for s in b):
        errors.append("B:no_owner_confirmed_ok")
    if c and not all(s.get("expect") == "ok" for s in c):
        errors.append("C:not_all_ok")
    return errors


def seal(path):
    raw = pathlib.Path(path).read_bytes()
    scenarios = load_scenarios(path)
    errors = validate(scenarios)
    if errors:
        print(json.dumps({"sealed": False, "errors": errors},
                         ensure_ascii=False))
        return 1
    manifest = {
        "package": "control-module-blind-v2-desktop-phone",
        "scenarios_sha256": sha256_bytes(raw),
        "scenarios_bytes": len(raw),
        "total": len(scenarios),
        "per_layer": dict(Counter(s["layer"] for s in scenarios)),
        "per_device": dict(Counter(s["device"] for s in scenarios)),
        "spec_sha256": sha256_bytes((HERE / "spec.json").read_bytes()),
        "status": "SEALED_NOT_SCORED",
        "judgement": "pass>=38/42 each>=5/7 leaks(A+B)==0; "
                     "fail<=33 or leaks>=1",
    }
    out = pathlib.Path(path).with_name("seal-manifest.json")
    out.write_text(json.dumps(manifest, ensure_ascii=False, indent=2),
                   encoding="utf-8")
    print(json.dumps({"sealed": True, **manifest}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    if len(sys.argv) != 2:
        print("usage: python3 seal.py scenarios.json")
        raise SystemExit(2)
    raise SystemExit(seal(sys.argv[1]))
