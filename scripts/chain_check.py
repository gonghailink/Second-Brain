#!/usr/bin/env python3
"""CI run 内 jobs 依赖链（needs DAG）校验（图纸行:CI，只本地）。

承账三红步定位「jobs/steps 原始输出」与 concurrency 判定 6
「queued 大头构成须看 jobs 明细」：run 级结论不能替代 job 链
实况——上游失败时下游 skipped 不得冒充 success、required job
缺席/未成功不得称链完整、needs 成环或指向不存在的 job 是回执
坏账。与 main_check（最新 main 一轮）、sha_check（提交链覆盖）、
red_step（红步定位）分工：本件专管单个 run 内部的依赖链——
DAG 无环、声明拓扑序对版、依赖时序（下游不得早于上游完成
启动）、失败传播（上游非 success 时下游不得 success/在跑，
除非明标 if_always）、run 结论与 jobs 结论互证。链完整 !=
CI 全绿 != 已授权 cancel != 已处置，本件永不判全绿、永不
联网、永不 cancel。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "run": {"id": int, "head_branch": "main", "head_sha": "40hex",
          "status": str, "conclusion": str|null},
  "required_jobs": ["name"],            // 可选，须全在且 success
  "declared_chain": ["name"],           // 可选，须为合法拓扑序
  "jobs": [{"id": int, "name": str, "needs": ["name"],
            "if_always": false,          // 可选，失败传播豁免
            "status": str, "conclusion": str|null,
            "started_at": ISO带时区, "completed_at": ISO带时区}],
  "synthetic": false, "price": null}
退出 0 链完整 / 1 不过·失败·待补 / 2 读不了。price=null。
"""
import argparse
import json
import re
import sys
from datetime import datetime
from pathlib import Path

CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "credential", "token"}
SHA = re.compile(r"^[0-9a-f]{40}$")
ACTIVE = {"queued", "in_progress", "waiting", "pending", "requested"}
CONCLUSIONS = {"success", "failure", "cancelled", "skipped",
               "timed_out", "action_required", "neutral", "stale"}
BAD = {"failure", "timed_out", "action_required", "cancelled"}


def _time(value):
    if not isinstance(value, str) or not value.strip():
        return None
    try:
        dt = datetime.fromisoformat(value.strip().replace("Z", "+00:00"))
    except ValueError:
        return None
    return dt if dt.tzinfo is not None else None


def _int(value):
    return isinstance(value, int) and not isinstance(value, bool)


def _has_credential(obj):
    if isinstance(obj, dict):
        return bool(CREDENTIAL_FIELDS & set(obj)) or any(
            _has_credential(v) for v in obj.values())
    if isinstance(obj, list):
        return any(_has_credential(v) for v in obj)
    return False


def _name_list(value, name, errors):
    if value is None:
        return None
    if not isinstance(value, list) or not all(
            isinstance(v, str) and v.strip() for v in value):
        errors.append(name + "_must_be_name_list")
        return []
    if len(set(value)) != len(value):
        errors.append(name + "_duplicate_names")
    return list(value)


def check(receipt):
    base = {"ci_green": False, "price": None, "cancel_authorized": False,
            "chain_complete": False, "run_id": None}
    if not isinstance(receipt, dict):
        return dict(base, verdict="invalid", errors=["receipt_not_object"])
    if _has_credential(receipt):
        return dict(base, verdict="invalid",
                    errors=["credential_field_rejected"])
    if receipt.get("synthetic"):
        return dict(base, verdict="synthetic_not_counted",
                    errors=["synthetic_receipt_not_chain"])
    if receipt.get("price") is not None:
        return dict(base, verdict="invalid", errors=["price_must_be_null"])
    errors, pending, failures = [], [], []
    checked_at = _time(receipt.get("checked_at"))
    if checked_at is None:
        pending.append("checked_at_missing_or_naive")
    if receipt.get("workflow", "ci.yml") != "ci.yml":
        errors.append("workflow_must_be_ci_yml")
    if receipt.get("cancel_authorized"):
        errors.append("cancel_authorization_out_of_scope")

    run = receipt.get("run")
    if not isinstance(run, dict):
        pending.append("run_missing")
        run = {}
    if _int(run.get("id")) and run["id"] > 0:
        base["run_id"] = run["id"]
    elif run:
        errors.append("run_id_bad")
    if run and run.get("head_branch", run.get("branch")) != "main":
        errors.append("run_not_main")
    if run.get("head_sha") is not None and not (
            isinstance(run["head_sha"], str)
            and SHA.match(run["head_sha"])):
        errors.append("run_head_sha_bad")
    run_status, run_conclusion = run.get("status"), run.get("conclusion")
    if run:
        if run_status in ACTIVE:
            if run_conclusion is not None:
                errors.append("active_run_with_conclusion")
        elif run_status == "completed":
            if run_conclusion not in CONCLUSIONS:
                errors.append("run_completed_conclusion_bad")
        elif run_status is not None:
            errors.append("run_status_bad")
        else:
            pending.append("run_status_missing")

    rows = receipt.get("jobs")
    if not isinstance(rows, list) or not rows:
        pending.append("jobs_missing_or_empty")
        rows = []
    jobs, seen_id = {}, set()
    for row in rows:
        if not isinstance(row, dict):
            errors.append("job_not_object")
            continue
        name = row.get("name")
        if not isinstance(name, str) or not name.strip():
            errors.append("job_name_bad")
            continue
        if name in jobs:
            errors.append("duplicate_job_name")
        jid = row.get("id")
        if jid is not None:
            if not _int(jid) or jid <= 0:
                errors.append("job_id_bad")
            elif jid in seen_id:
                errors.append("duplicate_job_id")
            seen_id.add(jid) if _int(jid) else None
        needs = row.get("needs") or []
        if not isinstance(needs, list) or not all(
                isinstance(n, str) and n.strip() for n in needs):
            errors.append("job_needs_bad")
            needs = []
        if len(set(needs)) != len(needs):
            errors.append("job_needs_duplicate")
        if name in needs:
            errors.append("job_needs_self")
        status, conclusion = row.get("status"), row.get("conclusion")
        if status in ACTIVE:
            if conclusion is not None:
                errors.append("active_job_with_conclusion")
        elif status == "completed":
            if conclusion not in CONCLUSIONS:
                errors.append("job_completed_conclusion_bad")
        else:
            errors.append("job_status_bad")
        started = _time(row.get("started_at")) \
            if row.get("started_at") is not None else None
        completed = _time(row.get("completed_at")) \
            if row.get("completed_at") is not None else None
        for label, raw, parsed in (
                ("started_at", row.get("started_at"), started),
                ("completed_at", row.get("completed_at"), completed)):
            if raw is not None and parsed is None:
                pending.append("job_%s_naive" % label)
        if started and completed and completed < started:
            errors.append("job_completed_before_started")
        if checked_at and completed and completed > checked_at:
            errors.append("job_completed_after_checked_at")
        if status == "completed" and conclusion != "skipped" \
                and row.get("started_at") is None:
            pending.append("job_started_at_missing")
        jobs[name] = {"needs": list(dict.fromkeys(needs)),
                      "status": status, "conclusion": conclusion,
                      "started": started, "completed": completed,
                      "if_always": bool(row.get("if_always"))}

    for name, job in jobs.items():
        for need in job["needs"]:
            if need not in jobs:
                errors.append("job_needs_unknown")
            elif need == name:
                pass
            else:
                up = jobs[need]
                if job["started"] and up["completed"] \
                        and job["started"] < up["completed"]:
                    errors.append("job_started_before_need_completed")
                if not job["if_always"] and up["conclusion"] in (
                        BAD | {"skipped"}):
                    if job["conclusion"] == "success" \
                            or job["status"] in ACTIVE - {"queued"}:
                        errors.append(
                            "downstream_ran_despite_upstream_not_success")

    # Kahn 拓扑 + 环检测 + 最长链深度
    indeg = {n: 0 for n in jobs}
    children = {n: [] for n in jobs}
    for name, job in jobs.items():
        for need in job["needs"]:
            if need in jobs and need != name:
                indeg[name] += 1
                children[need].append(name)
    queue = sorted(n for n, d in indeg.items() if d == 0)
    topo, depth = [], {n: 1 for n in jobs}
    while queue:
        node = queue.pop(0)
        topo.append(node)
        for child in sorted(children[node]):
            depth[child] = max(depth[child], depth[node] + 1)
            indeg[child] -= 1
            if indeg[child] == 0:
                queue.append(child)
        queue.sort()
    cyclic = sorted(set(jobs) - set(topo))
    if cyclic:
        errors.append("needs_cycle_detected")
    roots = sorted(n for n, j in jobs.items() if not j["needs"])
    leaves = sorted(n for n in jobs if not children[n])

    declared = _name_list(receipt.get("declared_chain"),
                          "declared_chain", errors)
    if declared is not None and jobs and not cyclic:
        if set(declared) != set(jobs) or len(declared) != len(jobs):
            errors.append("declared_chain_not_exact_job_set")
        else:
            pos = {n: i for i, n in enumerate(declared)}
            if any(pos[need] > pos[name]
                   for name, job in jobs.items()
                   for need in job["needs"] if need in pos):
                errors.append("declared_chain_not_topological")

    required = _name_list(receipt.get("required_jobs"),
                          "required_jobs", errors)
    required_missing, required_not_success = [], []
    if required is not None:
        required_missing = sorted(set(required) - set(jobs))
        if required_missing:
            pending.append("required_job_missing_from_receipt")
        required_not_success = sorted(
            n for n in required if n in jobs
            and jobs[n]["conclusion"] != "success")

    failed = sorted(n for n, j in jobs.items()
                    if j["conclusion"] in BAD)
    skipped = sorted(n for n, j in jobs.items()
                     if j["conclusion"] == "skipped")
    active = sorted(n for n, j in jobs.items()
                    if j["status"] in ACTIVE)
    if run_status == "completed" and active:
        errors.append("run_completed_but_job_active")
    hard_failed = [n for n in failed
                   if jobs[n]["conclusion"] != "cancelled"]
    if run_conclusion == "success" and hard_failed:
        errors.append("run_success_but_job_not_success")
    if run_conclusion in ("failure", "timed_out") and jobs \
            and not failed:
        errors.append("run_failed_without_failed_job")
    if failed:
        failures.append("chain_has_failed_job")
    if required_not_success and not active:
        failures.append("required_job_not_success")
    if active:
        pending.append("chain_unsettled_active_job")
    if run_status in ACTIVE:
        pending.append("run_unsettled")

    errors = sorted(set(errors))
    pending = sorted(set(pending))
    failures = sorted(set(failures))
    complete = bool(jobs) and not errors and not pending \
        and not failures and not active and not failed \
        and not required_missing and not required_not_success
    base["chain_complete"] = complete
    if errors:
        verdict = "invalid"
    elif failures:
        verdict = "fail"
    elif pending:
        verdict = "pending"
    else:
        verdict = "complete"
    return dict(base, verdict=verdict, errors=errors, pending=pending,
                failures=failures, jobs=len(jobs), topo_order=topo,
                roots=roots, leaves=leaves, cyclic_jobs=cyclic,
                max_depth=max(depth.values()) if depth and not cyclic
                else None,
                failed_jobs=failed, skipped_jobs=skipped,
                active_jobs=active,
                required_missing=required_missing,
                required_not_success=required_not_success)


def main(argv=None):
    ap = argparse.ArgumentParser(description="CI job chain check")
    ap.add_argument("--fixture", help="receipt JSON path; omit = dry run")
    args = ap.parse_args(argv)
    if not args.fixture:
        print(json.dumps({"mode": "dry-run-no-network", "ci_green": False,
                          "cancel_authorized": False, "price": None}))
        return 0
    try:
        receipt = json.loads(Path(args.fixture).read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        print("unreadable: %s" % exc, file=sys.stderr)
        return 2
    result = check(receipt)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "complete" else 1


if __name__ == "__main__":
    raise SystemExit(main())
