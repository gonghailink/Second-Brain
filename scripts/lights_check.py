#!/usr/bin/env python3
"""Junshi lights check: validate a lighting (点灯) registration. Local only.

承 JUDGEMENT-PREP 点灯隔离 + README「任何题集 PASS 都不点灯, 点灯须军师
管线真跑后主席裁」+ RULING 5「判定 PASS 后另行点灯验收翻真数, 不预批」:
判定过只证明本题集盲测过, 不等于能力格点灯. 本件专管判定之后主席点灯
验收登记一道闸, 与 judge_check (判定表, 内中 lights 恒 false) 不重复.
只校验登记, 永不点灯、永不翻真数: 校验有效 != 已入账, 翻数须主席亲手
落账本. 真数恒报 0/31, price 恒 null. 无登记实件 (现况) -> HOLD_NOT_LIT.

LIGHTS 形态 (主席亲签实件):
{
  "set_id": "junshi-blind-v2",
  "lights_id": "junshi-blind-v2-lights-<n>",
  "decision": "lit" | "not_lit", "reason": "not_lit 必填真理由",
  "lit_by": "deeprhys-chair", "lit_at": "ISO时间带时区",
  "judgement": {"verdict": "过", "judged_at": "ISO", "judgement_hash": "64位",
                "counts": {"pass": >=7, "fail": n, "pending": 0},
                "void_reason": null},
  "pipeline_run": {"ran_by": "junshi-pipeline", "seat_proxy": false,
                   "run_at": "ISO", "run_hash": "64位", "synthetic": false},
  "capability_cells": ["P1", ...]  # 31 格 P1-7/G1-7/L1-8/N1-6/X1-3 子集
  "true_number_before": "0/31", "claimed_after": "<点亮格数>/31",
  "supersedes": null
}
给了 judgement 实件时内调 judge_check 复算并逐字段对版, 漂移停手不点.
"""
import argparse, hashlib, json, re, sys
from datetime import datetime
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(HERE))
CELLS = ([f"P{i}" for i in range(1, 8)] + [f"G{i}" for i in range(1, 8)]
         + [f"L{i}" for i in range(1, 9)] + [f"N{i}" for i in range(1, 7)]
         + [f"X{i}" for i in range(1, 4)])
CELL_SET = set(CELLS)
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
ID_RE = re.compile(r"^junshi-blind-v2-lights-[1-9][0-9]*$")
PLACEHOLDER = {"todo", "tbd", "待定", "待补", "xxx", "placeholder"}
CRED_KEYS = {"api_key", "apikey", "token", "secret", "password",
             "credential", "credentials", "private_key", "access_token",
             "refresh_token", "authorization", "cookie", "session"}


def _cred_keys(obj, path=""):
    found = []
    if isinstance(obj, dict):
        for k, v in obj.items():
            kp = f"{path}.{k}" if path else str(k)
            if str(k).lower() in CRED_KEYS:
                found.append(kp)
            found += _cred_keys(v, kp)
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            found += _cred_keys(v, f"{path}[{i}]")
    return found


def _dt(x):
    if not isinstance(x, str) or not x.strip():
        return None
    try:
        d = datetime.fromisoformat(x.strip().replace("Z", "+00:00"))
    except ValueError:
        return None
    return d if d.tzinfo is not None else None


def validate(lights, judgement=None, judgement_sha256=None):
    """status: VALID_LIT / VALID_NOT_LIT / HOLD_NOT_LIT / INVALID."""
    base = {"true_number": "0/31", "price": None,
            "flips_true_number": False, "lit_cells": 0}
    if not lights:
        return {"status": "HOLD_NOT_LIT", "missing": 3,
                "errors": ["no LIGHTS registration (not lit)"],
                "decision": None, **base}
    errors = []
    for kp in _cred_keys(lights):
        errors.append(f"credential field forbidden: {kp}")
    if "price" in lights and lights.get("price") is not None:
        errors.append("price must be null")
    if lights.get("_template") is True or lights.get("template") is True:
        errors.append("template must not masquerade as lights registration")
    if lights.get("synthetic") is True:
        errors.append("synthetic registration never counts")
    if lights.get("set_id") != "junshi-blind-v2":
        errors.append("set_id mismatch")
    if not ID_RE.match(str(lights.get("lights_id") or "")):
        errors.append("lights_id must be junshi-blind-v2-lights-<n>")
    if lights.get("supersedes") == lights.get("lights_id") \
            and lights.get("lights_id"):
        errors.append("supersedes must not reference itself")
    decision = lights.get("decision")
    if decision not in ("lit", "not_lit"):
        errors.append("decision must be lit or not_lit")
    if decision == "not_lit":
        reason = str(lights.get("reason") or "").strip()
        if not reason or reason.lower() in PLACEHOLDER:
            errors.append("not_lit requires a real reason")
    if lights.get("lit_by") != "deeprhys-chair":
        errors.append("lit_by must be deeprhys-chair (chair acceptance only)")
    lit_dt = _dt(lights.get("lit_at"))
    if lit_dt is None:
        errors.append("lit_at must be ISO with timezone")

    j = lights.get("judgement") or {}
    judged_dt = _dt(j.get("judged_at"))
    if j.get("verdict") != "过":
        errors.append("judgement verdict must be 过 (no pass, no lighting)")
    if j.get("void_reason") is not None:
        errors.append("voided judgement must not light")
    counts = j.get("counts") or {}
    if not isinstance(counts.get("pass"), int) or counts["pass"] < 7:
        errors.append("judgement counts.pass must be >=7")
    if counts.get("pending") != 0:
        errors.append("judgement counts.pending must be 0")
    if judged_dt is None:
        errors.append("judgement.judged_at must be ISO with timezone")
    if not HASH_RE.match(str(j.get("judgement_hash") or "")):
        errors.append("judgement_hash must be 64-char lowercase sha256")

    run = lights.get("pipeline_run") or {}
    run_dt = _dt(run.get("run_at"))
    if run.get("ran_by") != "junshi-pipeline":
        errors.append("pipeline_run.ran_by must be junshi-pipeline itself")
    if "seat_proxy" not in run:
        errors.append("seat_proxy must be declared explicitly (no default)")
    elif run.get("seat_proxy") is not False:
        errors.append("seat proxy answer must not light (代答不点灯)")
    if run.get("synthetic") is True:
        errors.append("synthetic pipeline run never counts")
    if run_dt is None:
        errors.append("pipeline_run.run_at must be ISO with timezone")
    if not HASH_RE.match(str(run.get("run_hash") or "")):
        errors.append("run_hash must be 64-char lowercase sha256")
    if j.get("judgement_hash") and j.get("judgement_hash") == run.get("run_hash"):
        errors.append("judgement_hash == run_hash (copy masquerade)")

    # 时序: 判定 < 管线真跑 < 主席点灯, 逐秒相同判合并冒充
    for name, a, b in (("judged_at<run_at", judged_dt, run_dt),
                       ("run_at<lit_at", run_dt, lit_dt)):
        if a is not None and b is not None:
            if a == b:
                errors.append(f"{name} equal (steps must not merge)")
            elif a > b:
                errors.append(f"{name} violated (out of order)")

    cells = lights.get("capability_cells")
    if not isinstance(cells, list) or not all(
            isinstance(c, str) for c in cells or []):
        errors.append("capability_cells must be a list of cell ids")
        cells = []
    unknown = [c for c in cells if c not in CELL_SET]
    if unknown:
        errors.append(f"unknown capability cells: {sorted(set(unknown))}")
    if len(cells) != len(set(cells)):
        errors.append("capability_cells must not repeat")
    if decision == "lit" and not cells:
        errors.append("lit decision must name at least one capability cell")
    if decision == "not_lit" and cells:
        errors.append("not_lit decision must light zero cells")
    if lights.get("true_number_before") != "0/31":
        errors.append("true_number_before must be 0/31 (no invented base)")
    want_after = f"{len(cells) if decision == 'lit' else 0}/31"
    if lights.get("claimed_after") != want_after:
        errors.append(f"claimed_after {lights.get('claimed_after')} "
                      f"!= {want_after} (lit cells / 31, no invented flip)")

    if judgement is not None:
        import judge_check
        jr = judge_check.validate(judgement)
        if jr["status"] != "VALID" or jr["verdict"] != "过":
            errors.append("judgement file not VALID pass (stop, do not light)")
        if judgement_sha256 and j.get("judgement_hash") != judgement_sha256:
            errors.append("judgement_hash != judgement file sha256 (drift)")
        if j.get("judged_at") != judgement.get("judged_at"):
            errors.append("judged_at drift vs judgement file")
        if counts != judgement.get("counts"):
            errors.append("counts drift vs judgement file")
        if judgement.get("lights") is not False:
            errors.append("judgement.lights must be false (pass != lighting)")

    if errors:
        return {"status": "INVALID", "errors": errors,
                "decision": decision, **base}
    return {"status": "VALID_LIT" if decision == "lit" else "VALID_NOT_LIT",
            "errors": [], "decision": decision,
            **{**base, "lit_cells": len(cells) if decision == "lit" else 0}}


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("--lights", default=str(ROOT / "LIGHTS.json"))
    p.add_argument("--judgement", help="judgement JSON for cross-check")
    p.add_argument("--json", action="store_true")
    a = p.parse_args(argv)
    lp = Path(a.lights)
    if not lp.exists():
        report = validate(None)
        print(json.dumps(report, ensure_ascii=False) if a.json
              else f"{report['status']} missing={report['missing']} "
                   f"true={report['true_number']}")
        return 1
    try:
        lights = json.loads(lp.read_text())
        judgement = judgement_hash = None
        if a.judgement:
            raw = Path(a.judgement).read_bytes()
            judgement = json.loads(raw)
            judgement_hash = hashlib.sha256(raw).hexdigest()
    except Exception as e:
        print(f"READ_ERROR {e}")
        return 2
    report = validate(lights, judgement, judgement_hash)
    if a.json:
        print(json.dumps(report, ensure_ascii=False, indent=1))
    else:
        print(f"{report['status']} lit_cells={report['lit_cells']}/31 "
              f"errors={len(report['errors'])} true={report['true_number']}")
        for e in report["errors"]:
            print(" -", e)
    return 0 if report["status"] == "VALID_LIT" else 1


if __name__ == "__main__":
    sys.exit(main())
