#!/usr/bin/env python3
"""验收代码（本地准备，未入本体、未部署）。

用途：把「交付 -> 验收 -> 销账 -> 补位」做成可跑的验收闸，
不认口头完成、不认件数、不认自验收/自销账。
- 验收标准开工前冻结：criteria 规范化哈希，交付后改标准即拒；
  标准须答图纸行或真数格，两者皆无只许标本地准备。
- 阶段顺序：dispatch <= begin_ack <= taken <= delivery <= verify <= decision，
  缺阶段/倒序/未来时间一律拒；证据过期拒（上限走 config）。
- 实物亲验：路径在工作区内、bytes/sha256 与申报对版、实物无凭证形状；
  自测须验收人亲跑复算对版（复算结果注入，本闸不执行任意命令）。
- 销账只许验收人在 accept 之后；reject 不许销账，须留 findings 并补位重做。
- 进度同步：验收同时进度要知道——progress 记录的实物哈希须与交付对版，
  两席清单哈希须一致，更新时间在交付后、裁定前，缺一不许 accept。
- 整批验收：一批一封信（同一 letter_id），一件坏整批不许部分验收；
  重复 code/实物拒；件数/测试数不进验收依据。
- 声称 deployed/sellable/charging/true_number_flipped/closed_loop
  须带对应证据类型，缺证据拒，不降级放行。
阈值全走 config 注入，不写死。开关非严格 True 一律 fail-closed。
sellable=0、charging=false、true_number_flipped=false（本件自身）。
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import time

SHA_RE = re.compile(r"^[0-9a-f]{64}$")
SECRET_RE = re.compile(
    r"(sk-[A-Za-z0-9]{16,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----"
    r"|password\s*[:=]\s*\S+|api[_-]?key\s*[:=]\s*\S+)",
    re.I,
)

DEFAULT_CONFIG = {
    "enabled": True,
    "max_artifact_bytes": 5_000_000,
    "max_evidence_age_s": 86_400,
    "min_pass_rate": 1.0,
    "workspace_root": os.path.expanduser("~/workspace"),
    "require_rerun": True,
    "require_progress_sync": True,
    "allowed_acceptors": None,  # None=不限制名单；给了名单只认名单内验收人
    "future_skew_s": 300,
}

CLAIM_EVIDENCE = {
    "deployed": "production_readback",
    "sellable": "james_release",
    "charging": "james_release",
    "true_number_flipped": "true_number_readback",
    "closed_loop": "regression_seal",
}

# 验收标准至少含一类实证，纯文档/件数标准不算验收标准。
EVIDENCE_KINDS = {"runnable", "readback", "true_number", "regression_seal"}
STAGES = ("dispatch_ts", "begin_ack_ts", "taken_ts",
          "delivery_ts", "verify_ts", "decision_ts")


def _cfg(config):
    cfg = dict(DEFAULT_CONFIG)
    if isinstance(config, dict):
        cfg.update(config)
    return cfg


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def _inside(path, root):
    rp, rr = os.path.realpath(path), os.path.realpath(root)
    return rp == rr or rp.startswith(rr + os.sep)


def _is_num(x):
    return isinstance(x, (int, float)) and not isinstance(x, bool)


def freeze_criteria(criteria):
    """冻结验收标准：校验形状并返回规范化 sha256；坏标准返回 (None, findings)。"""
    findings = []
    if not isinstance(criteria, dict):
        return None, ["criteria_not_dict"]
    items = criteria.get("items")
    if not isinstance(items, list) or not items:
        findings.append("criteria_items_empty")
        items = []
    ids = []
    for it in items:
        if not isinstance(it, dict) or not it.get("id"):
            findings.append("criteria_item_missing_id")
            continue
        ids.append(it["id"])
        if it.get("evidence_kind") not in EVIDENCE_KINDS:
            findings.append(f"criteria_{it['id']}_evidence_kind_bad")
    if len(ids) != len(set(ids)):
        findings.append("criteria_duplicate_id")
    has_gate = bool(criteria.get("drawing_line")) or bool(criteria.get("true_number_cell"))
    if not has_gate and criteria.get("label") != "local_preparation":
        findings.append("criteria_no_drawing_line_or_true_cell_unlabelled")
    if findings:
        return None, findings
    canon = json.dumps(criteria, ensure_ascii=False, sort_keys=True,
                       separators=(",", ":")).encode("utf-8")
    return hashlib.sha256(canon).hexdigest(), []


def check_acceptance(record, config=None, now=None):
    """验一件验收记录。返回 dict(ok, verdict, findings, label)。"""
    cfg = _cfg(config)
    now = time.time() if now is None else now
    if cfg.get("enabled") is not True:
        return {"ok": False, "verdict": "reject",
                "findings": ["switch_not_strict_true"], "label": "rejected"}
    if not isinstance(record, dict):
        return {"ok": False, "verdict": "reject",
                "findings": ["record_not_dict"], "label": "rejected"}
    f = []

    producer, acceptor = record.get("producer"), record.get("acceptor")
    if not producer or not acceptor:
        f.append("producer_or_acceptor_missing")
    elif producer == acceptor:
        f.append("self_acceptance_forbidden")
    allowed = cfg.get("allowed_acceptors")
    if allowed is not None and acceptor not in allowed:
        f.append("acceptor_not_in_allowed_list")
    if record.get("acceptance_basis") in ("piece_count", "test_count", "file_count"):
        f.append("count_not_acceptance")

    # --- 标准冻结：哈希对版且冻结不晚于派单，交付后改标准即拒 ---
    criteria = record.get("criteria")
    frozen_hash, cf = freeze_criteria(criteria)
    f.extend(cf)
    if frozen_hash and record.get("criteria_hash") != frozen_hash:
        f.append("criteria_hash_mismatch_changed_after_freeze")
    frozen_at = record.get("criteria_frozen_ts")
    if not _is_num(frozen_at):
        f.append("criteria_frozen_ts_missing")
    elif _is_num(record.get("dispatch_ts")) and frozen_at > record["dispatch_ts"]:
        f.append("criteria_frozen_after_dispatch")

    # --- 阶段顺序与时效 ---
    ts = {}
    for s in STAGES:
        v = record.get(s)
        if not _is_num(v):
            f.append(f"{s}_missing")
        else:
            ts[s] = v
            if v > now + cfg["future_skew_s"]:
                f.append(f"{s}_from_future")
    ordered = [ts[s] for s in STAGES if s in ts]
    if ordered != sorted(ordered):
        f.append("stage_order_broken")
    if "delivery_ts" in ts and now - ts["delivery_ts"] > cfg["max_evidence_age_s"]:
        f.append("evidence_stale")

    # --- 实物亲验 ---
    art = record.get("artifact") or {}
    path = art.get("path")
    if not path or not isinstance(path, str):
        f.append("artifact_path_missing")
    elif not _inside(path, cfg["workspace_root"]):
        f.append("artifact_outside_workspace")
    elif not os.path.isfile(path):
        f.append("artifact_not_found")
    else:
        real_bytes = os.path.getsize(path)
        if real_bytes > cfg["max_artifact_bytes"]:
            f.append("artifact_too_large")
        if art.get("bytes") != real_bytes:
            f.append("bytes_mismatch")
        claimed = art.get("sha256")
        if not isinstance(claimed, str) or not SHA_RE.match(claimed):
            f.append("sha256_shape_bad")
        elif sha256_file(path) != claimed:
            f.append("sha256_mismatch")
        try:
            with open(path, "rb") as fh:
                head = fh.read(262144).decode("utf-8", "ignore")
            if "SECRET_RE" not in head and SECRET_RE.search(head):
                f.append("secret_shape_in_artifact")
        except OSError:
            f.append("artifact_unreadable")

    # --- 自测 + 验收人亲跑复算 ---
    test = record.get("test") or {}
    passed, total, exit_code = test.get("passed"), test.get("total"), test.get("exit_code")
    if not all(isinstance(x, int) and not isinstance(x, bool)
               for x in (passed, total, exit_code)):
        f.append("test_numbers_missing")
    else:
        if total <= 0 or passed < 0 or passed > total:
            f.append("test_numbers_impossible")
        elif passed / total < cfg["min_pass_rate"]:
            f.append("pass_rate_below_gate")
        if exit_code != 0:
            f.append("test_exit_nonzero")
    if cfg["require_rerun"]:
        rerun = record.get("rerun")
        if not isinstance(rerun, dict):
            f.append("rerun_missing_not_personally_verified")
        else:
            if rerun.get("by") != acceptor:
                f.append("rerun_not_by_acceptor")
            if (rerun.get("passed"), rerun.get("total"), rerun.get("exit_code")) != \
                    (passed, total, exit_code):
                f.append("rerun_mismatch_claim")

    # --- 逐项标准结果：accept 须全过，缺项/多项/未过一律拒 ---
    decision = record.get("decision")
    if decision not in ("accept", "reject"):
        f.append("decision_bad")
    results = record.get("criteria_results")
    if not isinstance(results, dict):
        f.append("criteria_results_missing")
        results = {}
    if isinstance(criteria, dict) and isinstance(criteria.get("items"), list):
        want = {it.get("id") for it in criteria["items"] if isinstance(it, dict)}
        if set(results) != want:
            f.append("criteria_results_not_exactly_criteria_items")
        if decision == "accept" and any(v != "pass" for v in results.values()):
            f.append("accept_with_unpassed_criteria")

    # --- 声称与证据 ---
    claims = record.get("claims") or {}
    evidence = set(record.get("evidence_types") or [])
    for claim, needed in CLAIM_EVIDENCE.items():
        if claims.get(claim) is True and needed not in evidence:
            f.append(f"claim_{claim}_without_{needed}")
    has_gate = isinstance(criteria, dict) and (
        bool(criteria.get("drawing_line")) or bool(criteria.get("true_number_cell")))
    label = "development_progress" if has_gate else "local_preparation"
    if label == "local_preparation" and claims.get("true_number_flipped") is True:
        f.append("local_preparation_cannot_flip_true_number")
    if label == "local_preparation" and claims.get("development_progress") is True:
        f.append("progress_claim_without_drawing_line_or_true_cell")

    # --- 进度同步：验收同时进度要知道，两席清单同版 ---
    if cfg["require_progress_sync"] and decision == "accept":
        prog = record.get("progress")
        if not isinstance(prog, dict):
            f.append("progress_sync_missing")
        else:
            if prog.get("artifact_sha256") != art.get("sha256"):
                f.append("progress_artifact_hash_mismatch")
            seat_a, seat_b = prog.get("checklist_sha_seat_a"), prog.get("checklist_sha_seat_b")
            if not (isinstance(seat_a, str) and SHA_RE.match(seat_a)) or seat_a != seat_b:
                f.append("checklist_not_same_version_both_seats")
            upd = prog.get("updated_ts")
            if not _is_num(upd):
                f.append("progress_updated_ts_missing")
            elif "delivery_ts" in ts and upd < ts["delivery_ts"]:
                f.append("progress_updated_before_delivery_stale")
            elif "decision_ts" in ts and upd > ts["decision_ts"]:
                f.append("progress_updated_after_decision_not_simultaneous")
            if prog.get("label") != label:
                f.append("progress_label_mismatch")

    # --- 销账与补位 ---
    close = record.get("ledger_close")
    if decision == "accept":
        if not isinstance(close, dict):
            f.append("ledger_close_missing_after_accept")
        else:
            if close.get("by") != acceptor:
                f.append("ledger_close_not_by_acceptor")
            if close.get("by") == producer:
                f.append("self_close_ledger_forbidden")
            cts = close.get("ts")
            if not _is_num(cts):
                f.append("ledger_close_ts_missing")
            elif "decision_ts" in ts and cts < ts["decision_ts"]:
                f.append("ledger_close_before_decision")
        if not record.get("next_job"):
            f.append("refill_next_job_missing_after_accept")
    elif decision == "reject":
        if close:
            f.append("ledger_closed_on_reject")
        if not record.get("findings"):
            f.append("reject_without_findings")
        if not record.get("next_job"):
            f.append("refill_next_job_missing_after_reject")

    ok = not f
    return {"ok": ok, "verdict": decision if ok else "reject",
            "findings": f, "label": label if ok else "rejected"}


def check_batch(records, config=None, now=None):
    """整批验收：一批一封信，一件坏整批不许部分验收。"""
    f = []
    if not isinstance(records, list) or not records:
        return {"ok": False, "verdict": "reject", "findings": ["batch_empty"]}
    codes = [r.get("code") for r in records if isinstance(r, dict)]
    if len(codes) != len(set(codes)) or None in codes:
        f.append("duplicate_or_missing_code")
    paths = [(r.get("artifact") or {}).get("path")
             for r in records if isinstance(r, dict)]
    if len(paths) != len(set(paths)):
        f.append("duplicate_artifact_in_batch")
    letters = {r.get("letter_id") for r in records if isinstance(r, dict)}
    if len(letters) != 1 or None in letters:
        f.append("batch_not_one_letter")
    results = [check_acceptance(r, config, now) for r in records]
    for r, res in zip(records, results):
        if not res["ok"]:
            f.append(f"{r.get('code')}:{'/'.join(res['findings'])}")
    if any(r.get("decision") == "accept" for r in records if isinstance(r, dict)) and \
            any(not res["ok"] for res in results):
        f.append("partial_acceptance_forbidden")
    ok = not f
    return {"ok": ok, "verdict": "accept" if ok else "reject",
            "findings": f, "results": results}


def _good_record(now):
    path = os.path.abspath(__file__)
    sha = sha256_file(path)
    criteria = {
        "drawing_line": "accept-gate",
        "items": [
            {"id": "runnable", "evidence_kind": "runnable"},
            {"id": "readback", "evidence_kind": "readback"},
        ],
    }
    chash, _ = freeze_criteria(criteria)
    checklist_sha = hashlib.sha256(b"checklist-v1").hexdigest()
    return {
        "code": "sample", "letter_id": "L1",
        "producer": "subseat", "acceptor": "chair",
        "criteria": criteria, "criteria_hash": chash,
        "criteria_frozen_ts": now - 600, "dispatch_ts": now - 500,
        "begin_ack_ts": now - 490, "taken_ts": now - 480,
        "delivery_ts": now - 120, "verify_ts": now - 60,
        "decision_ts": now - 30, "decision": "accept",
        "criteria_results": {"runnable": "pass", "readback": "pass"},
        "artifact": {"path": path, "bytes": os.path.getsize(path), "sha256": sha},
        "test": {"passed": 10, "total": 10, "exit_code": 0},
        "rerun": {"by": "chair", "passed": 10, "total": 10, "exit_code": 0},
        "evidence_types": ["local_selftest"], "claims": {},
        "progress": {"artifact_sha256": sha,
                     "checklist_sha_seat_a": checklist_sha,
                     "checklist_sha_seat_b": checklist_sha,
                     "updated_ts": now - 45, "label": "development_progress"},
        "ledger_close": {"by": "chair", "ts": now - 20},
        "next_job": "next-real-job",
    }


def evolve(now=None):
    """变异攻击面：坏验收须全拒，leaked=0；好验收/如实 reject 不误杀。"""
    now = time.time() if now is None else now
    attacks = []

    def atk(name, mutate):
        r = _good_record(now)
        mutate(r)
        attacks.append((name, r))

    atk("self_accept", lambda r: r.update(acceptor="subseat"))
    atk("count_basis", lambda r: r.update(acceptance_basis="piece_count"))
    atk("criteria_changed", lambda r: r["criteria"].update(drawing_line="other"))
    atk("criteria_frozen_late", lambda r: r.update(criteria_frozen_ts=now - 400))
    atk("criteria_doc_only", lambda r: (
        r["criteria"]["items"][0].update(evidence_kind="document"),
        r.update(criteria_hash=freeze_criteria(r["criteria"])[0])))
    atk("stage_missing", lambda r: r.pop("taken_ts"))
    atk("stage_reversed", lambda r: r.update(verify_ts=now - 200))
    atk("future_decision", lambda r: r.update(decision_ts=now + 999_999))
    atk("stale_evidence", lambda r: r.update(delivery_ts=now - 999_999,
                                              verify_ts=now - 999_900,
                                              decision_ts=now - 999_800))
    atk("bytes_lie", lambda r: r["artifact"].update(bytes=r["artifact"]["bytes"] + 1))
    atk("sha_lie", lambda r: r["artifact"].update(sha256="0" * 64))
    atk("path_outside", lambda r: r["artifact"].update(path="/etc/hostname"))
    atk("test_fail", lambda r: (r["test"].update(passed=9),
                                 r["rerun"].update(passed=9)))
    atk("rerun_missing", lambda r: r.pop("rerun"))
    atk("rerun_by_producer", lambda r: r["rerun"].update(by="subseat"))
    atk("accept_unpassed", lambda r: r["criteria_results"].update(readback="fail"))
    atk("accept_missing_result", lambda r: r["criteria_results"].pop("readback"))
    atk("accept_extra_result", lambda r: r["criteria_results"].update(extra="pass"))
    atk("deployed_no_readback", lambda r: r["claims"].update(deployed=True))
    atk("sellable_no_release", lambda r: r["claims"].update(sellable=True, charging=True))
    atk("progress_missing", lambda r: r.pop("progress"))
    atk("progress_hash_lie", lambda r: r["progress"].update(artifact_sha256="0" * 64))
    atk("checklist_seats_differ", lambda r: r["progress"].update(
        checklist_sha_seat_b=hashlib.sha256(b"other").hexdigest()))
    atk("progress_stale", lambda r: r["progress"].update(updated_ts=now - 300))
    atk("progress_after_decision", lambda r: r["progress"].update(updated_ts=now - 10))
    atk("progress_label_lie", lambda r: r["progress"].update(label="local_preparation"))
    atk("close_by_producer", lambda r: r["ledger_close"].update(by="subseat"))
    atk("close_before_decision", lambda r: r["ledger_close"].update(ts=now - 40))
    atk("close_missing", lambda r: r.pop("ledger_close"))
    atk("no_refill", lambda r: r.pop("next_job"))
    atk("reject_but_closed", lambda r: r.update(
        decision="reject", findings=["bad"],
        criteria_results={"runnable": "fail", "readback": "pass"}))
    atk("reject_no_findings", lambda r: (r.update(decision="reject"),
                                         r.pop("ledger_close")))
    atk("bool_numbers", lambda r: r["test"].update(passed=True))

    leaked = [n for n, r in attacks if check_acceptance(r, now=now)["ok"]]
    good_ok = check_acceptance(_good_record(now), now=now)["ok"]
    # 如实 reject：不销账、留 findings、补位重做，应放行该记录本身。
    rej = _good_record(now)
    rej.update(decision="reject", findings=["readback_fail"],
               criteria_results={"runnable": "pass", "readback": "fail"})
    rej.pop("ledger_close")
    reject_ok = check_acceptance(rej, now=now)["ok"]
    # 本地准备如实标注：无图纸行/真数格但 label 对版，不冒充进展。
    local = _good_record(now)
    local["criteria"] = {"label": "local_preparation",
                         "items": local["criteria"]["items"]}
    local["criteria_hash"] = freeze_criteria(local["criteria"])[0]
    local["progress"]["label"] = "local_preparation"
    local_r = check_acceptance(local, now=now)
    return {"attacks": len(attacks), "leaked": len(leaked), "leaked_names": leaked,
            "good_ok": good_ok, "reject_ok": reject_ok,
            "local_label_ok": local_r["ok"] and local_r["label"] == "local_preparation",
            "sealed": not leaked and good_ok and reject_ok}


def selftest():
    now = time.time()
    checks = []

    def check(name, cond):
        checks.append((name, bool(cond)))

    good = _good_record(now)
    check("good_passes", check_acceptance(good, now=now)["ok"])
    check("switch_fail_closed", not check_acceptance(good, {"enabled": 1}, now)["ok"])
    check("config_max_bytes",
          not check_acceptance(good, {"max_artifact_bytes": 10}, now)["ok"])
    check("config_age_gate",
          not check_acceptance(good, {"max_evidence_age_s": 10}, now)["ok"])
    check("config_acceptor_list",
          not check_acceptance(good, {"allowed_acceptors": ["commander"]}, now)["ok"])
    check("config_acceptor_list_pass",
          check_acceptance(good, {"allowed_acceptors": ["chair"]}, now)["ok"])
    check("config_progress_sync_off",
          check_acceptance({k: v for k, v in good.items() if k != "progress"},
                           {"require_progress_sync": False}, now)["ok"])
    ev = evolve(now)
    check("evolve_sealed", ev["sealed"] and ev["leaked"] == 0)
    check("evolve_reject_ok", ev["reject_ok"])
    check("evolve_local_label", ev["local_label_ok"])
    check("batch_good", check_batch([good], now=now)["ok"])
    check("batch_duplicate_rejected", not check_batch([good, dict(good)], now=now)["ok"])
    other_letter = {**_good_record(now), "code": "other", "letter_id": "L2"}
    check("batch_two_letters_rejected",
          not check_batch([good, other_letter], now=now)["ok"])
    bad = {**_good_record(now), "code": "bad", "claims": {"deployed": True}}
    check("batch_partial_accept_rejected",
          not check_batch([good, bad], now=now)["ok"])
    check("empty_batch_rejected", not check_batch([], now=now)["ok"])
    real = _good_record(now)
    real["claims"] = {"deployed": True, "true_number_flipped": True}
    real["evidence_types"] = ["production_readback", "true_number_readback"]
    check("evidenced_claims_pass", check_acceptance(real, now=now)["ok"])

    passed = sum(1 for _, ok in checks if ok)
    for name, ok in checks:
        print(f"{'PASS' if ok else 'FAIL'} {name}")
    print(f"evolve attacks={ev['attacks']} leaked={ev['leaked']} sealed={ev['sealed']}")
    print(f"selftest {passed}/{len(checks)}")
    return 0 if passed == len(checks) else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
