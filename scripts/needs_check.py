#!/usr/bin/env python3
"""CI workflow 定义期 needs 声明校验（图纸行:CI，只本地）。

与 chain_check（单次 run 内 jobs 时序/失败传播）、workflow_check
（workflow 清单）、job_check（单 job 回执）分工：本件专管
workflow 定义本身的 needs 声明——job id 合法、needs 指向存在
的 job id（不是显示名）、无自指/重复/成环、needs.* 引用只能
引用已声明 needs 的 result/outputs 且 output 须在上游声明、
if 里判 needs.*.result 为 failure/cancelled/skipped 却无
always()/failure()/cancelled() 状态函数时该条件永假（隐含
success()）、gate job 须传递依赖全部其它 job（漏依赖的 gate
会假绿）、直连 needs 已被传递依赖覆盖判 pending（gate 除外，
直连是其本职）。定义对版 != CI 全绿 != 已授权 cancel，
永不联网。合成永不计，凭证字段整单拒绝不回显。price=null。
退出 0 对版 / 1 不过·待补 / 2 读不了。

输入 JSON：{"checked_at": ISO带时区,
  "workflow_path": ".github/workflows/ci.yml",
  "jobs": {"build": {"outputs": ["version"]},
           "test": {"needs": "build",
                    "references": ["needs.build.outputs.version"]},
           "gate": {"needs": ["test"], "if": "always()"}},
  "gate_jobs": ["gate"],                  // 可选
  "declared_job_count": 3, "declared_edge_count": 2,
  "declared_roots": ["build"],            // 可选，须对版
  "declared_leaves": ["gate"],            // 可选，须对版
  "declared_max_depth": 3,                // 可选，须对版
  "synthetic": false, "price": null}
"""
import argparse
import json
import re
import sys
from datetime import datetime
from pathlib import Path

CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "credential", "token", "authorization"}
JOB_ID = re.compile(r"^[A-Za-z_][A-Za-z0-9_-]*$")
OUTPUT_NAME = re.compile(r"^[A-Za-z_][A-Za-z0-9_-]*$")
PATH_RE = re.compile(r"^\.github/workflows/[A-Za-z0-9._-]+\.(yml|yaml)$")
REF_RE = re.compile(
    r"needs\.(\*|[A-Za-z_][A-Za-z0-9_-]*)\."
    r"(result|outputs\.([A-Za-z_][A-Za-z0-9_-]*))")
STATUS_FN = ("always()", "failure()", "cancelled()")
NON_SUCCESS = ("failure", "cancelled", "skipped")


def _time(value):
    if not isinstance(value, str) or not value.strip():
        return None
    try:
        dt = datetime.fromisoformat(value.strip().replace("Z", "+00:00"))
    except ValueError:
        return None
    return dt if dt.tzinfo is not None else None


def _has_credential(obj):
    if isinstance(obj, dict):
        return bool(CREDENTIAL_FIELDS & set(obj)) or any(
            _has_credential(v) for v in obj.values())
    if isinstance(obj, list):
        return any(_has_credential(v) for v in obj)
    return False


def _str_list(value):
    return isinstance(value, list) and all(
        isinstance(v, str) and v.strip() for v in value)


def check(receipt):
    base = {"ci_green": False, "price": None,
            "cancel_authorized": False, "needs_valid": False}
    if not isinstance(receipt, dict):
        return dict(base, verdict="invalid",
                    errors=["receipt_not_object"])
    if _has_credential(receipt):
        return dict(base, verdict="invalid",
                    errors=["credential_field_rejected"])
    errors, pending = [], []
    if receipt.get("synthetic") is True:
        errors.append("synthetic_not_counted")
    elif receipt.get("synthetic") is not False:
        errors.append("synthetic_not_declared_false")
    if receipt.get("price") is not None:
        errors.append("price_must_be_null")
    if receipt.get("cancel_authorized") is True:
        errors.append("cancel_claimed_authorized")
    if _time(receipt.get("checked_at")) is None:
        pending.append("checked_at_missing_or_naive")
    path = receipt.get("workflow_path")
    if not isinstance(path, str) or not PATH_RE.match(path):
        errors.append("workflow_path_shape_invalid")

    raw = receipt.get("jobs")
    if not isinstance(raw, dict) or not raw:
        pending.append("jobs_missing_or_empty")
        raw = raw if isinstance(raw, dict) else {}
    jobs = {}
    for jid, spec in raw.items():
        if not isinstance(jid, str) or not JOB_ID.match(jid):
            errors.append("job_id_invalid:%s" % jid)
            continue
        if not isinstance(spec, dict):
            errors.append("job_%s_not_object" % jid)
            spec = {}
        needs = spec.get("needs", [])
        if isinstance(needs, str):
            needs = [needs] if needs.strip() else []
        if not _str_list(needs):
            errors.append("job_%s_needs_bad" % jid)
            needs = []
        if len(set(needs)) != len(needs):
            errors.append("job_%s_needs_duplicate" % jid)
        if jid in needs:
            errors.append("job_%s_needs_self" % jid)
        outputs = spec.get("outputs", [])
        if not _str_list(outputs) or not all(
                OUTPUT_NAME.match(o) for o in outputs):
            errors.append("job_%s_outputs_bad" % jid)
            outputs = []
        if len(set(outputs)) != len(outputs):
            errors.append("job_%s_outputs_duplicate" % jid)
        refs = spec.get("references", [])
        if not _str_list(refs):
            errors.append("job_%s_references_bad" % jid)
            refs = []
        cond = spec.get("if")
        if cond is not None and not (isinstance(cond, str)
                                     and cond.strip()):
            errors.append("job_%s_if_bad" % jid)
            cond = None
        if spec.get("matrix") is not None and not isinstance(
                spec.get("matrix"), bool):
            errors.append("job_%s_matrix_not_bool" % jid)
        jobs[jid] = {"needs": list(dict.fromkeys(needs)),
                     "outputs": list(dict.fromkeys(outputs)),
                     "references": list(refs), "if": cond,
                     "matrix": spec.get("matrix") is True}

    for jid, job in jobs.items():
        for need in job["needs"]:
            if need not in jobs:
                errors.append("job_%s_needs_unknown:%s" % (jid, need))

    # Kahn 拓扑 + 环 + 深度 + 祖先集
    children = {n: [] for n in jobs}
    indeg = {n: 0 for n in jobs}
    for jid, job in jobs.items():
        for need in job["needs"]:
            if need in jobs and need != jid:
                children[need].append(jid)
                indeg[jid] += 1
    queue = sorted(n for n, d in indeg.items() if d == 0)
    topo, depth = [], {n: 1 for n in jobs}
    ancestors = {n: set() for n in jobs}
    while queue:
        node = queue.pop(0)
        topo.append(node)
        for child in sorted(children[node]):
            depth[child] = max(depth[child], depth[node] + 1)
            ancestors[child] |= {node} | ancestors[node]
            indeg[child] -= 1
            if indeg[child] == 0:
                queue.append(child)
        queue.sort()
    cyclic = sorted(set(jobs) - set(topo))
    if cyclic:
        errors.append("needs_cycle_detected")
    roots = sorted(n for n, j in jobs.items() if not j["needs"])
    leaves = sorted(n for n in jobs if not children[n])
    edges = sum(len(j["needs"]) for j in jobs.values())

    gate_jobs = receipt.get("gate_jobs", [])
    if not _str_list(gate_jobs):
        errors.append("gate_jobs_bad")
        gate_jobs = []
    gate_missing = {}
    for gate in gate_jobs:
        if gate not in jobs:
            errors.append("gate_job_unknown:%s" % gate)
            continue
        missing = sorted(set(jobs) - {gate} - set(gate_jobs)
                         - ancestors[gate])
        if missing:
            gate_missing[gate] = missing
            errors.append("gate_%s_missing_dependencies" % gate)

    redundant = {}
    for jid, job in jobs.items():
        if jid in gate_jobs:
            continue
        red = sorted(
            need for need in job["needs"]
            if any(need in ancestors[other]
                   for other in job["needs"] if other != need))
        if red:
            redundant[jid] = red
    if redundant:
        pending.append("needs_redundant_transitive")

    for jid, job in jobs.items():
        texts = list(job["references"])
        if job["if"]:
            texts.append(job["if"])
        for text in texts:
            for target, _kind, output in REF_RE.findall(text):
                if target == "*":
                    if not job["needs"]:
                        errors.append(
                            "job_%s_wildcard_needs_without_needs"
                            % jid)
                    elif output:
                        for need in job["needs"]:
                            if need in jobs and output not in \
                                    jobs[need]["outputs"]:
                                errors.append(
                                    "job_%s_wildcard_output_"
                                    "undeclared:%s.%s"
                                    % (jid, need, output))
                    continue
                if target not in job["needs"]:
                    errors.append(
                        "job_%s_references_undeclared_need:%s"
                        % (jid, target))
                elif output and target in jobs and \
                        output not in jobs[target]["outputs"]:
                    errors.append(
                        "job_%s_references_undeclared_output:%s.%s"
                        % (jid, target, output))
        cond = job["if"] or ""
        if cond and not any(fn in cond for fn in STATUS_FN):
            for value in NON_SUCCESS:
                if re.search(r"needs\.[A-Za-z0-9_*-]+\.result\s*"
                             r"==\s*'%s'" % value, cond):
                    errors.append(
                        "job_%s_unreachable_needs_result_condition"
                        % jid)

    if receipt.get("declared_job_count") != len(jobs):
        errors.append("declared_job_count_mismatch")
    if receipt.get("declared_edge_count") != edges:
        errors.append("declared_edge_count_mismatch")
    for key, derived in (("declared_roots", roots),
                         ("declared_leaves", leaves)):
        if key in receipt and receipt.get(key) != derived:
            errors.append(key + "_mismatch")
    max_depth = max(depth.values()) if depth and not cyclic else None
    if "declared_max_depth" in receipt and \
            receipt.get("declared_max_depth") != max_depth:
        errors.append("declared_max_depth_mismatch")

    errors = sorted(set(errors))
    pending = sorted(set(pending))
    verdict = "invalid" if errors else (
        "pending" if pending else "pass")
    base["needs_valid"] = verdict == "pass"
    return dict(base, verdict=verdict, errors=errors,
                pending=pending, job_count=len(jobs),
                edge_count=edges, topo_order=topo, roots=roots,
                leaves=leaves, cyclic_jobs=cyclic,
                max_depth=max_depth,
                matrix_jobs=sorted(n for n, j in jobs.items()
                                   if j["matrix"]),
                gate_missing_dependencies=gate_missing,
                redundant_needs=redundant)


def main(argv=None):
    ap = argparse.ArgumentParser(description="CI needs check")
    ap.add_argument("path", nargs="?")
    args = ap.parse_args(argv)
    if not args.path:
        print(json.dumps({"mode": "dry-run-no-network",
                          "ci_green": False,
                          "cancel_authorized": False,
                          "price": None}))
        return 0
    try:
        receipt = json.loads(Path(args.path).read_text(
            encoding="utf-8"))
    except (OSError, ValueError) as exc:
        print("unreadable: %s" % exc, file=sys.stderr)
        return 2
    result = check(receipt)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "pass" else 1


if __name__ == "__main__":
    raise SystemExit(main())
