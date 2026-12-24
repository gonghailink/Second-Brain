#!/usr/bin/env python3
"""CI run head_sha 与 main 提交链对版校验（图纸行:CI，只本地）。

承 CONCURRENCY-EFFICACY 判定 5「最新 main 有 CI」与已定口径
「被取代的中间提交丢 CI 证据」：中间提交无 run 可以，但必须
明账列出、不得冒充全覆盖；链尖提交必须有 run 且不得只有
cancelled。与 main_check（最新 main 一轮本身）、candidate_check
（逐轮分类资格）、keep_check（保留集连续性）分工：本件专管
sha 对版面——提交链 first-parent 连续、每轮 head_sha 须在链上、
逐提交覆盖派生与声明对平、同 sha 重跑 attempt 不重复、短 sha
前缀歧义点名。sha 对版过 != CI 全绿 != 已授权 cancel != 已处置，
本件永不判全绿、永不联网、永不 cancel。合成永不计，凭证字段
整单拒绝且不回显值。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "head_sha": "40位小写hex",            // 可选，须等于链尖
  "declared_covered_shas": ["40hex"],    // 可选，须与派生一致
  "declared_uncovered_shas": ["40hex"],  // 可选，须与派生一致
  "short_shas": ["7-39位小写hex"],       // 可选，须唯一解析到链上
  "commits": [{"sha": "40hex",           // 新->旧
               "parents": ["40hex"],     // 可选，first parent 须为下一条
               "committed_at": ISO带时区}],
  "runs": [{"id": int, "head_branch": "main", "head_sha": "40hex",
            "status": str, "conclusion": str|null,
            "run_attempt": int,          // 可选，缺省 1
            "created_at": ISO带时区}],
  "synthetic": false, "price": null}
覆盖口径：completed 且 conclusion 非 cancelled = 有证据覆盖；
只有 active 轮 = pending 覆盖；无轮或只有 cancelled = 未覆盖。
退出 0 链尖已覆盖且对版 / 1 不过·失败·待补 / 2 读不了。
price=null。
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
SHORT = re.compile(r"^[0-9a-f]{7,39}$")
ZERO = "0" * 40
ACTIVE = {"queued", "in_progress", "waiting", "pending", "requested"}
CONCLUSIONS = {"success", "failure", "cancelled", "skipped",
               "timed_out", "action_required", "neutral", "stale"}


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


def _sha_ok(value):
    return isinstance(value, str) and bool(SHA.match(value)) \
        and value != ZERO


def _sha_list(value, name, errors):
    if value is None:
        return None
    if not isinstance(value, list) or not all(_sha_ok(v) for v in value):
        errors.append(name + "_must_be_full_sha_list")
        return []
    if len(set(value)) != len(value):
        errors.append(name + "_duplicate_shas")
    return list(value)


def check(receipt):
    base = {"ci_green": False, "price": None, "cancel_authorized": False,
            "head_sha": None, "head_covered": False}
    if not isinstance(receipt, dict):
        return dict(base, verdict="invalid", errors=["receipt_not_object"])
    if _has_credential(receipt):
        return dict(base, verdict="invalid",
                    errors=["credential_field_rejected"])
    if receipt.get("synthetic"):
        return dict(base, verdict="synthetic_not_counted",
                    errors=["synthetic_receipt_not_sha"])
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

    commits = receipt.get("commits")
    if not isinstance(commits, list) or not commits:
        pending.append("commits_missing_or_empty")
        commits = []
    chain, seen_sha, commit_times = [], set(), []
    for row in commits:
        if not isinstance(row, dict):
            errors.append("commit_not_object")
            continue
        sha = row.get("sha")
        if not _sha_ok(sha):
            errors.append("commit_sha_bad")
            continue
        if sha in seen_sha:
            errors.append("duplicate_commit_sha")
        seen_sha.add(sha)
        parents = row.get("parents")
        if parents is not None and (
                not isinstance(parents, list)
                or not all(_sha_ok(p) for p in parents)):
            errors.append("commit_parents_bad")
            parents = None
        if parents and sha in parents:
            errors.append("commit_parent_is_self")
        when = _time(row.get("committed_at")) \
            if row.get("committed_at") is not None else None
        if row.get("committed_at") is not None and when is None:
            pending.append("committed_at_naive")
        elif when is not None and checked_at is not None \
                and when > checked_at:
            errors.append("committed_after_checked_at")
        chain.append({"sha": sha, "parents": parents})
        commit_times.append(when)
    timed = [t for t in commit_times if t is not None]
    if len(timed) == len(commit_times) and len(timed) > 1 \
            and timed != sorted(timed, reverse=True):
        errors.append("commits_not_newest_first")
    for i, row in enumerate(chain[:-1]):
        if row["parents"]:
            if row["parents"][0] != chain[i + 1]["sha"]:
                errors.append("first_parent_chain_broken")
    chain_set = {row["sha"] for row in chain}
    if chain:
        base["head_sha"] = chain[0]["sha"]
        declared_head = receipt.get("head_sha")
        if declared_head is not None:
            if not _sha_ok(declared_head):
                errors.append("head_sha_bad")
            elif declared_head != chain[0]["sha"]:
                errors.append("head_sha_mismatch_chain_tip")

    prefixes = {}
    for sha in chain_set:
        prefixes.setdefault(sha[:7], []).append(sha)
    ambiguous = sorted(p for p, v in prefixes.items() if len(v) > 1)
    short = receipt.get("short_shas")
    if short is not None:
        if not isinstance(short, list) or not all(
                isinstance(s, str) and SHORT.match(s) for s in short):
            errors.append("short_shas_bad")
        else:
            for item in short:
                hits = [s for s in chain_set if s.startswith(item)]
                if not hits:
                    errors.append("short_sha_not_on_chain")
                elif len(hits) > 1:
                    errors.append("short_sha_ambiguous")

    runs = receipt.get("runs")
    if not isinstance(runs, list):
        pending.append("runs_missing")
        runs = []
    seen_id, seen_attempt = set(), set()
    evidence, active_only, cancelled_only = set(), set(), set()
    off_chain = []
    for row in runs:
        if not isinstance(row, dict):
            errors.append("run_not_object")
            continue
        rid = row.get("id")
        if not _int(rid) or rid <= 0:
            errors.append("run_id_bad")
            continue
        if rid in seen_id:
            errors.append("duplicate_run_id")
        seen_id.add(rid)
        if row.get("head_branch", row.get("branch")) != "main":
            errors.append("non_main_run_in_receipt")
        sha = row.get("head_sha")
        if sha is None:
            pending.append("run_head_sha_missing")
            continue
        if isinstance(sha, str) and SHORT.match(sha):
            errors.append("run_head_sha_abbreviated")
            continue
        if not _sha_ok(sha):
            errors.append("run_head_sha_bad")
            continue
        attempt = row.get("run_attempt", 1)
        if not _int(attempt) or attempt <= 0:
            errors.append("run_attempt_bad")
            attempt = 1
        if (sha, attempt) in seen_attempt:
            errors.append("duplicate_sha_attempt")
        seen_attempt.add((sha, attempt))
        status, conclusion = row.get("status"), row.get("conclusion")
        if status in ACTIVE:
            if conclusion is not None:
                errors.append("active_run_with_conclusion")
        elif status == "completed":
            if conclusion not in CONCLUSIONS:
                errors.append("completed_conclusion_bad")
        else:
            errors.append("status_bad")
        created = _time(row.get("created_at")) \
            if row.get("created_at") is not None else None
        if row.get("created_at") is not None and created is None:
            pending.append("run_created_at_naive")
        elif created is not None and checked_at is not None \
                and created > checked_at:
            errors.append("run_created_after_checked_at")
        if sha not in chain_set:
            off_chain.append(rid)
            continue
        if status == "completed" and conclusion != "cancelled" \
                and conclusion in CONCLUSIONS:
            evidence.add(sha)
        elif status in ACTIVE:
            active_only.add(sha)
        elif conclusion == "cancelled":
            cancelled_only.add(sha)
    if off_chain:
        errors.append("run_sha_not_on_chain")
    active_only -= evidence
    cancelled_only -= evidence | active_only
    covered = [row["sha"] for row in chain if row["sha"] in evidence]
    pending_cov = [row["sha"] for row in chain
                   if row["sha"] in active_only]
    uncovered = [row["sha"] for row in chain
                 if row["sha"] not in evidence
                 and row["sha"] not in active_only]
    for name, derived in (("declared_covered_shas", covered),
                          ("declared_uncovered_shas", uncovered)):
        declared = _sha_list(receipt.get(name), name, errors)
        if declared is not None and set(declared) != set(derived):
            errors.append(name + "_mismatch_derived")
    if chain:
        tip = chain[0]["sha"]
        base["head_covered"] = tip in evidence
        if tip in active_only:
            pending.append("head_coverage_pending_active")
        elif tip not in evidence:
            failures.append("head_commit_no_ci_evidence")
    errors = sorted(set(errors))
    pending = sorted(set(pending))
    failures = sorted(set(failures))
    if errors:
        verdict = "invalid"
    elif failures:
        verdict = "fail"
    elif pending:
        verdict = "pending"
    else:
        verdict = "verified"
    return dict(base, verdict=verdict, errors=errors, pending=pending,
                failures=failures, commits=len(chain), runs=len(runs),
                covered_shas=covered, pending_shas=pending_cov,
                uncovered_shas=uncovered,
                cancelled_only_shas=sorted(cancelled_only),
                off_chain_run_ids=sorted(off_chain),
                ambiguous_prefixes=ambiguous)


def main(argv=None):
    ap = argparse.ArgumentParser(description="CI sha chain check")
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
    return 0 if result["verdict"] == "verified" else 1


if __name__ == "__main__":
    raise SystemExit(main())
