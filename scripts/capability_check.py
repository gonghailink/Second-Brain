#!/usr/bin/env python3
"""Junshi capability check: validate the CAPABILITY-31 registry. Local only.

承主席裁「乙能力格主、甲题数格内销」: 真数分母是 31 个能力格
(P7/G7/L8/N6/X3), 10 道盲测题只是格内证据, 题数不等于格数.
本件专管能力格登记冻结一道闸, 与 lights_check (判定 PASS 后点灯
验收, 内中点哪几格) 不重复: 登记只定义格子宇宙与题格映射,
永不点灯、永不翻真数. 格子 status 恒 unlit, 点灯另走 lights.
真数恒报 0/31, price 恒 null. 无登记实件 (现况) -> HOLD_NOT_REGISTERED.

CAPABILITY 形态 (主席亲签实件):
{
  "set_id": "junshi-blind-v2",
  "registry_id": "junshi-blind-v2-capability-<n>",
  "registered_by": "deeprhys-chair", "registered_at": "ISO时间带时区",
  "frozen": true, "frozen_by": "deeprhys-chair",
  "frozen_at": "ISO时间带时区",
  "cells": [{"cell_id": "P1", "group": "P", "name": "格名",
             "definition": "格定义 (非占位)",
             "question_ids": ["Q1"],   # 格内销的题, 可空=本题集不可点
             "status": "unlit"}, ... 恰 31 格],
  "cells_hash": "cells 规范 JSON sha256",
  "eligible_cells": <有题映射的格数>, "lit_cells": 0,
  "true_number": "0/31", "supersedes": null
}
给了 LIGHTS 实件时互证: 点亮格须在本登记内且有题映射 (无题格
不可凭本题集点亮), 点灯时刻须晚于冻结时刻, 登记哈希若被引用
须逐字对平, 漂移停手.
"""
import argparse, hashlib, json, re, sys
from datetime import datetime
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
GROUPS = {"P": 7, "G": 7, "L": 8, "N": 6, "X": 3}
CELLS = [f"{g}{i}" for g, n in GROUPS.items() for i in range(1, n + 1)]
CELL_SET = set(CELLS)
QUESTIONS = {f"Q{i}" for i in range(1, 11)}
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
ID_RE = re.compile(r"^junshi-blind-v2-capability-[1-9][0-9]*$")
PLACEHOLDER = {"todo", "tbd", "待定", "待补", "xxx", "placeholder", "格名"}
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


def cells_hash(cells):
    """规范哈希: 按格宇宙序排, 键排序, 无空白分隔."""
    order = {c: i for i, c in enumerate(CELLS)}
    canon = sorted((c for c in cells if isinstance(c, dict)),
                   key=lambda c: order.get(str(c.get("cell_id")), 99))
    raw = json.dumps(canon, ensure_ascii=False, sort_keys=True,
                     separators=(",", ":")).encode()
    return hashlib.sha256(raw).hexdigest()


def validate(registry, lights=None):
    """status: VALID_REGISTRY / HOLD_NOT_REGISTERED / INVALID."""
    base = {"true_number": "0/31", "price": None,
            "flips_true_number": False, "lit_cells": 0,
            "eligible_cells": 0, "cells": 0}
    if not registry:
        return {"status": "HOLD_NOT_REGISTERED", "missing": 3,
                "errors": ["no CAPABILITY registry (not registered)"],
                **base}
    errors = []
    for kp in _cred_keys(registry):
        errors.append(f"credential field forbidden: {kp}")
    if "price" in registry and registry.get("price") is not None:
        errors.append("price must be null")
    if registry.get("_template") is True or registry.get("template") is True:
        errors.append("template must not masquerade as capability registry")
    if registry.get("synthetic") is True:
        errors.append("synthetic registry never counts")
    if registry.get("set_id") != "junshi-blind-v2":
        errors.append("set_id mismatch")
    if not ID_RE.match(str(registry.get("registry_id") or "")):
        errors.append("registry_id must be junshi-blind-v2-capability-<n>")
    if registry.get("supersedes") == registry.get("registry_id") \
            and registry.get("registry_id"):
        errors.append("supersedes must not reference itself")
    if registry.get("registered_by") != "deeprhys-chair":
        errors.append("registered_by must be deeprhys-chair")
    reg_dt = _dt(registry.get("registered_at"))
    if reg_dt is None:
        errors.append("registered_at must be ISO with timezone")
    if registry.get("frozen") is not True:
        errors.append("frozen must be declared true (未冻结登记不作数)")
    if registry.get("frozen_by") != "deeprhys-chair":
        errors.append("frozen_by must be deeprhys-chair")
    frozen_dt = _dt(registry.get("frozen_at"))
    if frozen_dt is None:
        errors.append("frozen_at must be ISO with timezone")
    if reg_dt is not None and frozen_dt is not None and frozen_dt < reg_dt:
        errors.append("frozen_at must not precede registered_at")

    cells = registry.get("cells")
    if not isinstance(cells, list) or not all(
            isinstance(c, dict) for c in cells or []):
        errors.append("cells must be a list of cell objects")
        cells = []
    ids = [str(c.get("cell_id") or "") for c in cells]
    if len(cells) != 31:
        errors.append(f"cells must be exactly 31, got {len(cells)}")
    if len(ids) != len(set(ids)):
        errors.append("cell_id must not repeat")
    unknown = sorted(set(ids) - CELL_SET)
    if unknown:
        errors.append(f"unknown capability cells: {unknown}")
    missing_cells = sorted(CELL_SET - set(ids))
    if missing_cells:
        errors.append(f"missing capability cells: {missing_cells}")
    for g, n in GROUPS.items():
        got = sum(1 for c in cells if c.get("group") == g)
        if got != n:
            errors.append(f"group {g} must have {n} cells, got {got}")

    names, eligible, mapped_q = [], 0, set()
    for c in cells:
        cid = str(c.get("cell_id") or "?")
        if cid in CELL_SET and c.get("group") != cid[0]:
            errors.append(f"{cid} group must be {cid[0]}")
        name = str(c.get("name") or "").strip()
        if not name or name.lower() in PLACEHOLDER:
            errors.append(f"{cid} name must be real (no placeholder)")
        names.append(name)
        definition = str(c.get("definition") or "").strip()
        if len(definition) < 4 or definition.lower() in PLACEHOLDER:
            errors.append(f"{cid} definition must be real (no placeholder)")
        if c.get("status") != "unlit":
            errors.append(f"{cid} status must be unlit "
                          "(registry never lights; lights_check owns that)")
        qids = c.get("question_ids")
        if not isinstance(qids, list) or not all(
                isinstance(q, str) for q in qids or []):
            errors.append(f"{cid} question_ids must be a list")
            qids = []
        if len(qids) != len(set(qids)):
            errors.append(f"{cid} question_ids must not repeat")
        bad_q = sorted(set(qids) - QUESTIONS)
        if bad_q:
            errors.append(f"{cid} unknown questions: {bad_q}")
        if qids:
            eligible += 1
            mapped_q |= set(qids)
    if len(names) != len(set(names)):
        errors.append("cell names must be distinct (同名格冒充两格)")
    unmapped = sorted(QUESTIONS - mapped_q)
    if unmapped:
        errors.append(f"questions mapped to no cell: {unmapped} "
                      "(甲题数格内销: 每题须落格)")
    if registry.get("eligible_cells") != eligible:
        errors.append(f"eligible_cells {registry.get('eligible_cells')} "
                      f"!= derived {eligible} (cells with question mapping)")
    if registry.get("lit_cells") != 0:
        errors.append("lit_cells must be 0 in registry (登记不点灯)")
    if registry.get("true_number") != "0/31":
        errors.append("true_number must be 0/31 (no invented flip)")
    declared_hash = str(registry.get("cells_hash") or "")
    if not HASH_RE.match(declared_hash):
        errors.append("cells_hash must be 64-char lowercase sha256")
    elif cells and declared_hash != cells_hash(cells):
        errors.append("cells_hash != recomputed (registry drifted post-freeze)")

    if lights is not None:
        lit = lights.get("capability_cells") or []
        by_id = {str(c.get("cell_id")): c for c in cells}
        for cid in lit:
            cell = by_id.get(cid)
            if cell is None:
                errors.append(f"lights cell {cid} not in registry")
            elif not cell.get("question_ids"):
                errors.append(f"lights cell {cid} has no question mapping "
                              "(无题格不可凭本题集点亮)")
        ref = lights.get("capability_hash") or lights.get("cells_hash")
        if ref is not None and ref != declared_hash:
            errors.append("lights capability_hash != registry cells_hash")
        lit_dt = _dt(lights.get("lit_at"))
        if lit_dt is not None and frozen_dt is not None \
                and lit_dt <= frozen_dt:
            errors.append("lit_at must follow frozen_at (先冻结后点灯)")

    out = {**base, "eligible_cells": eligible, "cells": len(cells)}
    if errors:
        return {"status": "INVALID", "errors": errors, **out}
    return {"status": "VALID_REGISTRY", "errors": [], **out}


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("--registry", default=str(ROOT / "CAPABILITY.json"))
    p.add_argument("--lights", help="LIGHTS JSON for cross-check")
    p.add_argument("--json", action="store_true")
    a = p.parse_args(argv)
    rp = Path(a.registry)
    if not rp.exists():
        report = validate(None)
        print(json.dumps(report, ensure_ascii=False) if a.json
              else f"{report['status']} missing={report['missing']} "
                   f"true={report['true_number']}")
        return 1
    try:
        registry = json.loads(rp.read_text())
        lights = json.loads(Path(a.lights).read_text()) if a.lights else None
    except Exception as e:
        print(f"READ_ERROR {e}")
        return 2
    report = validate(registry, lights)
    if a.json:
        print(json.dumps(report, ensure_ascii=False, indent=1))
    else:
        print(f"{report['status']} cells={report['cells']}/31 "
              f"eligible={report['eligible_cells']} "
              f"errors={len(report['errors'])} true={report['true_number']}")
        for e in report["errors"]:
            print(" -", e)
    return 0 if report["status"] == "VALID_REGISTRY" else 1


if __name__ == "__main__":
    sys.exit(main())
