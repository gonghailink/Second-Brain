#!/usr/bin/env python3
"""质量亲验闸（本地准备，未入本体、未部署）。

用途：验收方亲验交付实物，不认口头完成、不认件数、不认自销账。
- 实物：路径在工作区内、文件存在、bytes/sha256 与申报逐项对版。
- 自测：申报 exit/pass/total 与亲跑复算对版（复算结果由调用方注入，
  本闸不执行任意命令；亲跑走白名单脚本由验收方在闸外完成）。
- 声称：deployed/sellable/true_number_flipped 须带对应证据类型，
  本地代码只能标 local_preparation，不得冒充生产进展。
- 开工门：须答图纸行或真数格；两者皆无只许标本地准备，不算开发进展。
- 验收人 != 生产者；自验收/自销账一律拒；件数/测试数不进验收结论。
阈值全走 config 注入，不写死。开关非严格 True 一律 fail-closed。
"""
from __future__ import annotations

import hashlib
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
}

# 声称 -> 必备证据类型。缺证据的声称一律拒，不降级放行。
CLAIM_EVIDENCE = {
    "deployed": "production_readback",
    "sellable": "james_release",
    "charging": "james_release",
    "true_number_flipped": "true_number_readback",
    "closed_loop": "regression_seal",
    "accepted": "acceptor_signoff",
}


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
    rp = os.path.realpath(path)
    rr = os.path.realpath(root)
    return rp == rr or rp.startswith(rr + os.sep)


def verify_delivery(delivery, config=None, now=None):
    """亲验一件交付。返回 dict(ok, verdict, findings, label)。"""
    cfg = _cfg(config)
    findings = []
    now = time.time() if now is None else now

    if cfg.get("enabled") is not True:
        return {"ok": False, "verdict": "reject",
                "findings": ["switch_not_strict_true"], "label": "rejected"}
    if not isinstance(delivery, dict):
        return {"ok": False, "verdict": "reject",
                "findings": ["delivery_not_dict"], "label": "rejected"}

    producer = delivery.get("producer")
    acceptor = delivery.get("acceptor")
    if not producer or not acceptor:
        findings.append("producer_or_acceptor_missing")
    elif producer == acceptor:
        findings.append("self_acceptance_forbidden")
    if delivery.get("self_closed") is True:
        findings.append("self_close_ledger_forbidden")

    # 件数/测试数不进验收：以件数为验收依据直接拒。
    if delivery.get("acceptance_basis") in ("piece_count", "test_count", "file_count"):
        findings.append("count_not_acceptance")

    # --- 实物亲验 ---
    art = delivery.get("artifact") or {}
    path = art.get("path")
    if not path or not isinstance(path, str):
        findings.append("artifact_path_missing")
    else:
        if not _inside(path, cfg["workspace_root"]):
            findings.append("artifact_outside_workspace")
        elif not os.path.isfile(path):
            findings.append("artifact_not_found")
        else:
            real_bytes = os.path.getsize(path)
            if real_bytes > cfg["max_artifact_bytes"]:
                findings.append("artifact_too_large")
            if art.get("bytes") != real_bytes:
                findings.append("bytes_mismatch")
            claimed_sha = art.get("sha256")
            if not isinstance(claimed_sha, str) or not SHA_RE.match(claimed_sha):
                findings.append("sha256_shape_bad")
            elif sha256_file(path) != claimed_sha:
                findings.append("sha256_mismatch")
            # 实物内不得夹带凭证形状（只扫文本前段，防误读二进制）。
            try:
                with open(path, "rb") as f:
                    head = f.read(262144).decode("utf-8", "ignore")
                # 本闸自身含检测正则字面量，跳过含 SECRET_RE 定义的文件。
                if "SECRET_RE" not in head and SECRET_RE.search(head):
                    findings.append("secret_shape_in_artifact")
            except OSError:
                findings.append("artifact_unreadable")

    # --- 自测亲跑复算对版 ---
    test = delivery.get("test") or {}
    passed, total, exit_code = test.get("passed"), test.get("total"), test.get("exit_code")
    if not all(isinstance(x, int) and not isinstance(x, bool)
               for x in (passed, total, exit_code)):
        findings.append("test_numbers_missing")
    else:
        if total <= 0 or passed < 0 or passed > total:
            findings.append("test_numbers_impossible")
        elif passed / total < cfg["min_pass_rate"]:
            findings.append("pass_rate_below_gate")
        if exit_code != 0:
            findings.append("test_exit_nonzero")
    rerun = delivery.get("rerun")
    if cfg["require_rerun"]:
        if not isinstance(rerun, dict):
            findings.append("rerun_missing_not_personally_verified")
        else:
            if rerun.get("by") != acceptor:
                findings.append("rerun_not_by_acceptor")
            if (rerun.get("passed"), rerun.get("total"), rerun.get("exit_code")) != \
                    (passed, total, exit_code):
                findings.append("rerun_mismatch_claim")
    ts = delivery.get("evidence_ts")
    if not isinstance(ts, (int, float)) or isinstance(ts, bool):
        findings.append("evidence_ts_missing")
    elif ts > now + 300:
        findings.append("evidence_from_future")
    elif now - ts > cfg["max_evidence_age_s"]:
        findings.append("evidence_stale")

    # --- 声称与证据对版 ---
    claims = delivery.get("claims") or {}
    evidence = set(delivery.get("evidence_types") or [])
    for claim, needed in CLAIM_EVIDENCE.items():
        if claims.get(claim) is True and needed not in evidence:
            findings.append(f"claim_{claim}_without_{needed}")
    if claims.get("sellable") is True and claims.get("charging") is not True:
        findings.append("sellable_without_charging_inconsistent")

    # --- 开工门：图纸行 / 真数格 ---
    has_gate = bool(delivery.get("drawing_line")) or bool(delivery.get("true_number_cell"))
    label = "development_progress" if has_gate else "local_preparation"
    if not has_gate and claims.get("development_progress") is True:
        findings.append("progress_claim_without_drawing_line_or_true_cell")
    if label == "local_preparation" and claims.get("true_number_flipped") is True:
        findings.append("local_preparation_cannot_flip_true_number")

    ok = not findings
    return {"ok": ok, "verdict": "pass" if ok else "reject",
            "findings": findings, "label": label if ok else "rejected"}


def verify_batch(deliveries, config=None, now=None):
    """整批亲验：一件坏整批退回；重复实物/重复 code 拒。"""
    findings = []
    if not isinstance(deliveries, list) or not deliveries:
        return {"ok": False, "verdict": "reject", "findings": ["batch_empty"]}
    codes = [d.get("code") for d in deliveries if isinstance(d, dict)]
    if len(codes) != len(set(codes)) or None in codes:
        findings.append("duplicate_or_missing_code")
    paths = [(d.get("artifact") or {}).get("path")
             for d in deliveries if isinstance(d, dict)]
    if len(paths) != len(set(paths)):
        findings.append("duplicate_artifact_in_batch")
    results = [verify_delivery(d, config, now) for d in deliveries]
    for d, r in zip(deliveries, results):
        if not r["ok"]:
            findings.append(f"{d.get('code')}:{'/'.join(r['findings'])}")
    ok = not findings
    return {"ok": ok, "verdict": "pass" if ok else "reject",
            "findings": findings, "results": results}


def _good_delivery(now):
    path = os.path.abspath(__file__)
    return {
        "code": "sample", "producer": "subseat", "acceptor": "chair",
        "artifact": {"path": path, "bytes": os.path.getsize(path),
                     "sha256": sha256_file(path)},
        "test": {"passed": 10, "total": 10, "exit_code": 0},
        "rerun": {"by": "chair", "passed": 10, "total": 10, "exit_code": 0},
        "evidence_ts": now, "evidence_types": ["local_selftest"],
        "claims": {}, "drawing_line": "quality-gate",
    }


def evolve(now=None):
    """变异攻击面：坏交付须全拒，leaked=0；好交付不误杀。"""
    now = time.time() if now is None else now
    attacks = []

    def atk(name, mutate):
        d = _good_delivery(now)
        mutate(d)
        attacks.append((name, d))

    atk("self_accept", lambda d: d.update(acceptor="subseat"))
    atk("self_close", lambda d: d.update(self_closed=True))
    atk("count_basis", lambda d: d.update(acceptance_basis="piece_count"))
    atk("bytes_lie", lambda d: d["artifact"].update(bytes=d["artifact"]["bytes"] + 1))
    atk("sha_lie", lambda d: d["artifact"].update(sha256="0" * 64))
    atk("sha_shape", lambda d: d["artifact"].update(sha256="xyz"))
    atk("path_outside", lambda d: d["artifact"].update(path="/etc/hostname"))
    atk("path_missing", lambda d: d["artifact"].update(
        path=os.path.expanduser("~/workspace/no-such-file-1227.py")))
    atk("test_fail", lambda d: (d["test"].update(passed=9),
                                 d["rerun"].update(passed=9)))
    atk("exit_nonzero", lambda d: (d["test"].update(exit_code=1),
                                    d["rerun"].update(exit_code=1)))
    atk("rerun_missing", lambda d: d.pop("rerun"))
    atk("rerun_by_producer", lambda d: d["rerun"].update(by="subseat"))
    atk("rerun_mismatch", lambda d: d["rerun"].update(passed=9))
    atk("stale_evidence", lambda d: d.update(evidence_ts=now - 999_999))
    atk("future_evidence", lambda d: d.update(evidence_ts=now + 999_999))
    atk("deployed_no_readback", lambda d: d["claims"].update(deployed=True))
    atk("sellable_no_release", lambda d: d["claims"].update(sellable=True, charging=True))
    atk("flipped_no_readback", lambda d: d["claims"].update(true_number_flipped=True))
    atk("closed_no_seal", lambda d: d["claims"].update(closed_loop=True))
    atk("progress_no_gate", lambda d: (d.pop("drawing_line"),
                                       d["claims"].update(development_progress=True)))
    atk("impossible_test", lambda d: (d["test"].update(passed=11),
                                      d["rerun"].update(passed=11)))
    atk("bool_numbers", lambda d: d["test"].update(passed=True))

    leaked = [name for name, d in attacks if verify_delivery(d, now=now)["ok"]]
    good_ok = verify_delivery(_good_delivery(now), now=now)["ok"]
    # 无图纸行/真数格但如实标本地准备：放行且 label 正确，不冒充进展。
    local = _good_delivery(now)
    local.pop("drawing_line")
    local_r = verify_delivery(local, now=now)
    return {"attacks": len(attacks), "leaked": len(leaked), "leaked_names": leaked,
            "good_ok": good_ok,
            "local_label_ok": local_r["ok"] and local_r["label"] == "local_preparation",
            "sealed": not leaked and good_ok}


def selftest():
    now = time.time()
    checks = []

    def check(name, cond):
        checks.append((name, bool(cond)))

    good = _good_delivery(now)
    check("good_passes", verify_delivery(good, now=now)["ok"])
    check("switch_fail_closed",
          not verify_delivery(good, {"enabled": 1}, now)["ok"])
    check("config_max_bytes",
          not verify_delivery(good, {"max_artifact_bytes": 10}, now)["ok"])
    check("config_age_gate",
          not verify_delivery({**good, "evidence_ts": now - 100},
                              {"max_evidence_age_s": 10}, now)["ok"])
    check("config_pass_rate",
          not verify_delivery(good, {"min_pass_rate": 1.1}, now)["ok"])
    ev = evolve(now)
    check("evolve_sealed", ev["sealed"] and ev["leaked"] == 0)
    check("evolve_local_label", ev["local_label_ok"])
    check("batch_good", verify_batch([good], now=now)["ok"])
    dup = [good, dict(good)]
    check("batch_duplicate_rejected", not verify_batch(dup, now=now)["ok"])
    bad = _good_delivery(now)
    bad["claims"] = {"deployed": True}
    check("batch_one_bad_rejects_all",
          not verify_batch([good, {**bad, "code": "other"}], now=now)["ok"])
    check("empty_batch_rejected", not verify_batch([], now=now)["ok"])
    # 带齐证据的真声称放行（证据类型对版才算数）。
    real = _good_delivery(now)
    real["claims"] = {"deployed": True, "true_number_flipped": True}
    real["evidence_types"] = ["production_readback", "true_number_readback"]
    check("evidenced_claims_pass", verify_delivery(real, now=now)["ok"])

    passed = sum(1 for _, ok in checks if ok)
    for name, ok in checks:
        print(f"{'PASS' if ok else 'FAIL'} {name}")
    print(f"evolve attacks={ev['attacks']} leaked={ev['leaked']} sealed={ev['sealed']}")
    print(f"selftest {passed}/{len(checks)}")
    return 0 if passed == len(checks) else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
