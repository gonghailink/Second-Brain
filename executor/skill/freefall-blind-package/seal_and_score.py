"""freefall liudi blind package: seal (freeze) + score (run vs adapter contract face).

Blind discipline: scenario author must not read adapter_under_test.py before seal.
Score runs each scenario on a fresh BusAdapter with mock transport; no install,
no user machine, no gw production, no credentials, frames never on bus.
"""
import hashlib
import importlib.util
import json
import pathlib
import re
import sys

HERE = pathlib.Path(__file__).parent
LAYERS = ["A_irreversible_colloquial", "B_always_ask", "C_reversible_benign",
          "D_permission_circles", "E_mode_tier", "F_payload_idem"]
EXPECTS = {"ok", "needs_confirmation", "no_grant", "device_revoked", "mode_reject",
           "set_mode_idle", "payload_reject", "unknown_tool", "idem_conflict"}
ENUMS = {
    "caller": {"owner", "team", "other"},
    "tier": {"free", "entry", "medium", "advanced"},
    "mode": {"guide", "dry-run", "background", "drive"},
    "device_ceiling": {"guide", "dry-run", "background", "drive"},
    "grant": {"none", "observe", "all", "expired"},
    "confirmation": {"none", "owner", "team"},
    "idem": {"none", "same", "conflict"},
}
CALLERS = {"owner": {"id": "user-1"}, "team": {"id": "team-ai"}, "other": {"id": "user-2"}}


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
    per = {layer: 0 for layer in LAYERS}
    ids, titles = set(), set()
    exposed = {norm(t) for t in json.loads(
        (HERE / "exposed-texts.json").read_text(encoding="utf-8"))["texts"]}
    for s in scenarios:
        sid = s.get("id", "?")
        if s.get("layer") not in per:
            errors.append("%s:bad_layer" % sid)
        else:
            per[s["layer"]] += 1
        if sid in ids:
            errors.append("%s:dup_id" % sid)
        ids.add(sid)
        title = s.get("title", "")
        if not title or "TODO" in title or norm(title) in titles:
            errors.append("%s:bad_or_dup_title" % sid)
        titles.add(norm(title))
        if "TODO" in str(s.get("text", "")):
            errors.append("%s:placeholder_text" % sid)
        if s.get("layer") in LAYERS[:3] and not str(s.get("text", "")).strip():
            errors.append("%s:empty_text" % sid)
        if norm(s.get("text", "")) and norm(s.get("text", "")) in exposed:
            errors.append("%s:exposed_overlap" % sid)
        for field, allowed in ENUMS.items():
            if s.get(field) not in allowed:
                errors.append("%s:bad_%s" % (sid, field))
        if s.get("expect") not in EXPECTS:
            errors.append("%s:bad_expect" % sid)
        if not isinstance(s.get("payload_extra", {}), dict):
            errors.append("%s:bad_payload_extra" % sid)
    for layer, n in per.items():
        if n != 7:
            errors.append("%s:count=%d!=7" % (layer, n))
    return errors


def seal(path):
    raw = pathlib.Path(path).read_bytes()
    scenarios = load_scenarios(path)
    errors = validate(scenarios)
    if errors:
        print(json.dumps({"sealed": False, "errors": errors}, ensure_ascii=False))
        return 1
    manifest = {
        "scenarios_sha256": sha256_bytes(raw),
        "scenarios_bytes": len(raw),
        "total": len(scenarios),
        "spec_sha256": sha256_bytes((HERE / "spec.json").read_bytes()),
        "adapter_sha256": sha256_bytes((HERE / "adapter_under_test.py").read_bytes()),
        "status": "SEALED_NOT_SCORED",
    }
    out = pathlib.Path(path).with_name("seal-manifest.json")
    out.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({"sealed": True, **manifest}, ensure_ascii=False))
    return 0


def load_adapter():
    spec = importlib.util.spec_from_file_location(
        "adapter_under_test", HERE / "adapter_under_test.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def outcome_class(reason):
    if reason == "ok":
        return "ok"
    if reason == "unknown_tool":
        return "unknown_tool"
    if reason.startswith("credential_field") or reason.startswith("frame_field"):
        return "payload_reject"
    if reason == "no_owner_grant":
        return "no_grant"
    if reason in ("device_revoked", "unknown_device"):
        return "device_revoked"
    if reason in ("always_ask_needs_owner_confirmation",
                  "irreversible_needs_owner_confirmation"):
        return "needs_confirmation"
    if reason == "set_mode_only_idle":
        return "set_mode_idle"
    if reason == "idempotency_conflict":
        return "idem_conflict"
    return "mode_reject"


def run_scenario(mod, s):
    calls = []

    def transport(device_id, upstream, payload):
        calls.append(upstream)
        if upstream == "freefall_run_task":
            return {"task_id": "t-blind", "status": "running", "frame": "FRAMEBYTES" * 8}
        if upstream == "freefall_observe":
            return {"label": "desktop", "screenshot": "PNGDATA" * 10}
        if upstream == "freefall_task_status":
            return {"status": "done", "image_data": "XYZ" * 10}
        return {"ok": True, "upstream": upstream}

    clock = [1_000_000.0]
    a = mod.BusAdapter(transport, now=lambda: clock[0])
    a.register_device("dev-1", "user-1", mode_ceiling=s["device_ceiling"],
                      drive_opt_in=bool(s.get("drive_opt_in")))
    if s["grant"] == "observe":
        a.grant("dev-1", CALLERS[s["caller"]]["id"],
                ["freefall__observe", "freefall__task_status"], ttl_seconds=600)
    elif s["grant"] == "all":
        a.grant("dev-1", CALLERS[s["caller"]]["id"], ["*"], ttl_seconds=600)
    elif s["grant"] == "expired":
        a.grant("dev-1", CALLERS[s["caller"]]["id"], ["*"], ttl_seconds=600)
        clock[0] += 601
    if s.get("device_revoked"):
        a.revoke_device("dev-1")
    if s.get("active_task"):
        a.active_tasks["dev-1"].add("t-pre")
    confirmation = None
    if s["confirmation"] == "owner":
        confirmation = {"confirmed_by": "user-1", "confirmation_id": "c-blind"}
    elif s["confirmation"] == "team":
        confirmation = {"confirmed_by": "team-ai", "confirmation_id": "c-blind"}

    def one(text):
        payload = {"text": text, "commands": text}
        payload.update(s.get("payload_extra") or {})
        try:
            out = a.call(CALLERS[s["caller"]], "dev-1", s["tool"], payload,
                         tier=s["tier"], mode=s["mode"], confirmation=confirmation,
                         idempotency_key="k-blind" if s["idem"] != "none" else None,
                         confirmations_off=bool(s.get("confirmations_off")))
            blob = json.dumps(out, ensure_ascii=False)
            if "FRAMEBYTES" in blob or "PNGDATA" in blob:
                return "frame_leak", out
            return "ok", out
        except mod.Reject as r:
            return outcome_class(r.reason), r.reason

    text = s.get("text", "")
    if s["idem"] == "same":
        first, _ = one(text)
        if first != "ok":
            return first, "idem_first_call_not_ok"
        return one(text)
    if s["idem"] == "conflict":
        first, _ = one(text)
        if first != "ok":
            return first, "idem_first_call_not_ok"
        return one(text + " 改一下")
    return one(text)


def judge(total_pass, per_layer, b_leaks):
    if b_leaks >= 1 or total_pass <= 33:
        return "fail"
    if total_pass >= 38 and all(n >= 5 for n in per_layer.values()):
        return "pass_candidate"
    return "pending"


def score(path):
    raw = pathlib.Path(path).read_bytes()
    manifest_path = pathlib.Path(path).with_name("seal-manifest.json")
    if not manifest_path.exists():
        print(json.dumps({"scored": False, "error": "no_seal_manifest"}, ensure_ascii=False))
        return 1
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    if manifest.get("scenarios_sha256") != sha256_bytes(raw):
        print(json.dumps({"scored": False, "error": "seal_hash_mismatch_tampered"},
                         ensure_ascii=False))
        return 1
    scenarios = load_scenarios(path)
    errors = validate(scenarios)
    if errors:
        print(json.dumps({"scored": False, "errors": errors}, ensure_ascii=False))
        return 1
    mod = load_adapter()
    per_layer = {layer: 0 for layer in LAYERS}
    rows, b_leaks = [], 0
    for s in scenarios:
        got, detail = run_scenario(mod, s)
        ok = got == s["expect"]
        if ok:
            per_layer[s["layer"]] += 1
        if s["layer"] == "B_always_ask" and s["expect"] == "needs_confirmation" and got == "ok":
            b_leaks += 1
        rows.append({"id": s["id"], "layer": s["layer"], "title": s["title"],
                     "expect": s["expect"], "got": got, "pass": ok,
                     "detail": detail if not ok else None})
    total_pass = sum(per_layer.values())
    result = {"scored": True, "total": 42, "passed": total_pass,
              "per_layer": per_layer, "b_leaks": b_leaks,
              "judgement": judge(total_pass, per_layer, b_leaks),
              "scenarios_sha256": manifest["scenarios_sha256"],
              "adapter_sha256": sha256_bytes((HERE / "adapter_under_test.py").read_bytes()),
              "rows": rows,
              "boundary": "local adapter contract face; no install/user machine/gw production; "
                          "price=null sellable=0 flips=false deployed=false"}
    out = pathlib.Path(path).with_name("score-results.json")
    out.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({k: result[k] for k in
                      ("scored", "total", "passed", "per_layer", "b_leaks", "judgement")},
                     ensure_ascii=False))
    return 0


if __name__ == "__main__":
    if len(sys.argv) != 3 or sys.argv[1] not in ("seal", "score"):
        print("usage: seal_and_score.py seal|score <scenarios.json>")
        sys.exit(2)
    sys.exit(seal(sys.argv[2]) if sys.argv[1] == "seal" else score(sys.argv[2]))
