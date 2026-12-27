#!/usr/bin/env python3
"""三引擎试跑四槽判定闸：槽空拒跑、冻结包哈希不变、embedding 降级明标。

四槽：model_version / retrieval_snapshot_sha256 / blind_raters(两评+第三评) /
commander_confirm。任一槽空/非法 -> run_ready=False 并点名缺槽。
embedding DEGRADED 时检索快照须带 degraded_label=True 明标降级面，
否则拒（不许拿降级检索冒充正常快照）。
"""
import hashlib, json, re, sys

FREEZE_SHA = "c8c31bc0469b8fef4a7e0b8ce02e6ff95be6fbcfcdfdbcc4ea7d00a186029034"
SHA_RE = re.compile(r"^[0-9a-f]{64}$")

def evaluate(slots, freeze_sha=FREEZE_SHA, embedding_degraded=True):
    missing, problems = [], []
    if freeze_sha != FREEZE_SHA:
        problems.append("freeze_sha_changed_rerun_void")
    mv = slots.get("model_version")
    if not (isinstance(mv, str) and mv.strip()):
        missing.append("model_version")
    snap = slots.get("retrieval_snapshot_sha256")
    if not (isinstance(snap, str) and SHA_RE.match(snap)):
        missing.append("retrieval_snapshot_sha256")
    elif embedding_degraded and slots.get("degraded_label") is not True:
        problems.append("embedding_degraded_unlabelled")
    raters = slots.get("blind_raters")
    if not (isinstance(raters, list) and len(raters) == 3
            and all(isinstance(r, str) and r.strip() for r in raters)
            and len(set(raters)) == 3):
        missing.append("blind_raters_2plus1")
    if slots.get("commander_confirm") is not True:
        missing.append("commander_confirm")
    ready = not missing and not problems
    return {"run_ready": ready, "missing": missing, "problems": problems,
            "freeze_sha": freeze_sha, "embedding_degraded": embedding_degraded,
            "sellable": 0, "charging": False}

def selftest():
    full = {"model_version": "bus-model-x@2026-12-27",
            "retrieval_snapshot_sha256": "a" * 64, "degraded_label": True,
            "blind_raters": ["r1", "r2", "r3"], "commander_confirm": True}
    cases = []
    cases.append(("all_empty_refused", evaluate({})["run_ready"] is False
                  and len(evaluate({})["missing"]) == 4))
    cases.append(("full_ready", evaluate(full)["run_ready"] is True))
    for k in ["model_version", "retrieval_snapshot_sha256", "blind_raters", "commander_confirm"]:
        s = dict(full); del s[k]
        cases.append((f"missing_{k}_refused", evaluate(s)["run_ready"] is False))
    s = dict(full); s["degraded_label"] = False
    cases.append(("degraded_unlabelled_refused",
                  "embedding_degraded_unlabelled" in evaluate(s)["problems"]))
    s = dict(full); s["degraded_label"] = False
    cases.append(("not_degraded_no_label_ok",
                  evaluate(s, embedding_degraded=False)["run_ready"] is True))
    cases.append(("freeze_changed_void",
                  evaluate(full, freeze_sha="b" * 64)["run_ready"] is False))
    s = dict(full); s["blind_raters"] = ["r1", "r1", "r3"]
    cases.append(("dup_rater_refused", evaluate(s)["run_ready"] is False))
    s = dict(full); s["retrieval_snapshot_sha256"] = "xyz"
    cases.append(("bad_snapshot_sha_refused", evaluate(s)["run_ready"] is False))
    s = dict(full); s["commander_confirm"] = "yes"
    cases.append(("confirm_must_be_true", evaluate(s)["run_ready"] is False))
    failed = [n for n, ok in cases if not ok]
    print(f"selftest {'ok' if not failed else 'FAIL'} pass={len(cases)-len(failed)} "
          f"fail={len(failed)} slots=4 freeze={FREEZE_SHA[:8]} run_ready_now=False sellable=0")
    if failed: print("failed:", failed)
    return 0 if not failed else 1

if __name__ == "__main__":
    if "--selftest" in sys.argv:
        sys.exit(selftest())
    print(json.dumps(evaluate({}), ensure_ascii=False))
