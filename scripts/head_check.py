#!/usr/bin/env python3
"""CI 分支 head 指针与最新 run 对版校验（图纸行:CI，只本地）。

与 sha_check（提交链覆盖）、main_check（最新 main 一轮选取）、
run_check（单个 run 回执）分工：本件专管「分支 head 现在指到哪、
最新一轮跑的是不是这个 head」——ref 指针、head_commit、声明
head_sha 三处须同指一提交；最新 run 的 head_sha/head_branch
与分支 head 对版，不对版时用 first-parent 链算落后几提交并明标
pending（新 head 还没轮到跑，不冒充已覆盖）；previous_head
须为链上祖先，防 force-push 后拿旧账冒充。head 对版 != CI
全绿 != 已授权 cancel != 已处置，永不联网、永不 cancel。
合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "expected_branch": "main",
  "ref": {"ref": "refs/heads/main", "sha": "40hex小写"},
  "head_sha": "40hex",                       // 可选声明
  "head_commit": {"id": "40hex", "tree_sha": "40hex",
                  "parents": ["40hex"], "committed_at": ISO},
  "previous_head_sha": "40hex",              // 可选
  "commits": ["40hex"],                      // 可选 新->旧 first-parent
  "chain_complete": bool,                    // 可选
  "latest_run": {"id": int, "head_branch": "main",
                 "head_sha": "40hex", "status": str,
                 "conclusion": str|null, "created_at": ISO},
  "declared_run_matches_head": bool,
  "declared_commits_behind_head": int,
  "declared_head_age_minutes": int,
  "declared_head_age_band": "fresh|aging|stale",
  "synthetic": false, "price": null}
退出 0 head 与最新 run 对版 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import re
import sys
from datetime import datetime
from pathlib import Path

SHA_RE = re.compile(r"^[0-9a-f]{40}$")
ZERO = "0" * 40
ACTIVE = {"queued", "in_progress", "waiting", "pending", "requested"}
CONCLUSIONS = {"success", "failure", "cancelled", "skipped",
               "timed_out", "action_required", "neutral", "stale"}
CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "credential", "token", "authorization"}
FRESH_MINUTES = 60
STALE_MINUTES = 1440


def _time(value):
    if not isinstance(value, str) or not value.strip():
        return None
    try:
        dt = datetime.fromisoformat(value.strip().replace("Z", "+00:00"))
    except ValueError:
        return None
    return dt if dt.tzinfo is not None else None


def _sha_ok(value):
    return isinstance(value, str) and bool(SHA_RE.match(value)) \
        and value != ZERO


def _has_credential(obj):
    if isinstance(obj, dict):
        return bool(CREDENTIAL_FIELDS & set(obj)) or any(
            _has_credential(v) for v in obj.values())
    if isinstance(obj, list):
        return any(_has_credential(v) for v in obj)
    return False


def _band(minutes):
    if minutes > STALE_MINUTES:
        return "stale"
    if minutes > FRESH_MINUTES:
        return "aging"
    return "fresh"


def check(receipt):
    base = {"ci_green": False, "cancel_authorized": False, "price": None,
            "head_sha": None, "run_matches_head": None}
    if not isinstance(receipt, dict):
        return dict(base, verdict="invalid", errors=["receipt_not_object"])
    if _has_credential(receipt):
        return dict(base, verdict="invalid",
                    errors=["credential_field_rejected"])
    if receipt.get("price") is not None:
        return dict(base, verdict="invalid", errors=["price_must_be_null"])
    if receipt.get("synthetic"):
        return dict(base, verdict="synthetic_not_counted", errors=[])
    if receipt.get("cancel_authorized"):
        return dict(base, verdict="invalid",
                    errors=["cancel_authorization_out_of_scope"])
    errors, pending = [], []
    checked = _time(receipt.get("checked_at"))
    if checked is None:
        errors.append("checked_at_missing_or_no_timezone")
    branch = receipt.get("expected_branch", "main")
    if not isinstance(branch, str) or not branch.strip() \
            or "/" in branch.strip():
        errors.append("expected_branch_invalid")
        branch = "main"

    ref = receipt.get("ref")
    ref_sha = None
    if not isinstance(ref, dict):
        errors.append("ref_missing")
    else:
        if ref.get("ref") != "refs/heads/" + branch:
            errors.append("ref_name_mismatch_branch")
        ref_sha = ref.get("sha")
        if not _sha_ok(ref_sha):
            errors.append("ref_sha_not_40hex_lower")
            ref_sha = None

    head = receipt.get("head_commit")
    head_id, committed = None, None
    if not isinstance(head, dict):
        errors.append("head_commit_missing")
    else:
        head_id = head.get("id")
        if not _sha_ok(head_id):
            errors.append("head_commit_id_not_40hex_lower")
            head_id = None
        tree = head.get("tree_sha")
        if tree is not None and not _sha_ok(tree):
            errors.append("head_tree_sha_not_40hex_lower")
        parents = head.get("parents")
        if parents is not None:
            if not isinstance(parents, list) \
                    or not all(_sha_ok(p) for p in parents):
                errors.append("head_parents_bad")
            else:
                if len(set(parents)) != len(parents):
                    errors.append("head_parents_duplicate")
                if head_id in parents:
                    errors.append("head_parent_is_self")
        committed_raw = head.get("committed_at")
        committed = _time(committed_raw)
        if committed_raw is not None and committed is None:
            errors.append("head_committed_at_no_timezone")
        if committed is not None and checked is not None \
                and committed > checked:
            errors.append("head_committed_after_checked_at")

    if ref_sha is not None and head_id is not None and ref_sha != head_id:
        errors.append("ref_sha_mismatch_head_commit")
    declared_head = receipt.get("head_sha")
    if declared_head is not None:
        if not _sha_ok(declared_head):
            errors.append("declared_head_sha_not_40hex_lower")
        elif ref_sha is not None and declared_head != ref_sha:
            errors.append("declared_head_sha_mismatch_ref")
    head_sha = ref_sha or head_id
    base["head_sha"] = head_sha

    age_minutes = band = None
    if committed is not None and checked is not None:
        age_minutes = int((checked - committed).total_seconds() // 60)
        if age_minutes < 0:
            errors.append("head_age_negative")
            age_minutes = None
        else:
            band = _band(age_minutes)

    commits = receipt.get("commits")
    chain = []
    if commits is not None:
        if not isinstance(commits, list) \
                or not all(_sha_ok(c) for c in commits):
            errors.append("commits_must_be_full_sha_list")
        else:
            chain = list(commits)
            if len(set(chain)) != len(chain):
                errors.append("commits_duplicate_shas")
            if chain and head_sha is not None and chain[0] != head_sha:
                errors.append("chain_tip_mismatch_head")
    previous = receipt.get("previous_head_sha")
    if previous is not None:
        if not _sha_ok(previous):
            errors.append("previous_head_sha_not_40hex_lower")
        elif previous == head_sha:
            errors.append("previous_head_equals_head")
        elif chain:
            if previous not in chain[1:]:
                if receipt.get("chain_complete"):
                    errors.append("previous_head_not_ancestor_force_push")
                else:
                    pending.append("previous_head_not_in_partial_chain")

    run = receipt.get("latest_run")
    matches = behind = None
    if not isinstance(run, dict):
        pending.append("latest_run_missing")
    else:
        rid = run.get("id")
        if not isinstance(rid, int) or isinstance(rid, bool) or rid <= 0:
            errors.append("latest_run_id_invalid")
        if run.get("head_branch") != branch:
            errors.append("latest_run_branch_mismatch")
        run_sha = run.get("head_sha")
        if not _sha_ok(run_sha):
            errors.append("latest_run_head_sha_not_40hex_lower")
            run_sha = None
        status, conclusion = run.get("status"), run.get("conclusion")
        if status in ACTIVE:
            if conclusion is not None:
                errors.append("active_run_with_conclusion")
        elif status == "completed":
            if conclusion not in CONCLUSIONS:
                errors.append("completed_conclusion_bad")
        else:
            errors.append("latest_run_status_unknown")
        created_raw = run.get("created_at")
        created = _time(created_raw)
        if created_raw is not None and created is None:
            errors.append("latest_run_created_at_no_timezone")
        if created is not None and checked is not None \
                and created > checked:
            errors.append("latest_run_created_after_checked_at")
        if run_sha is not None and head_sha is not None:
            matches = run_sha == head_sha
            if matches:
                behind = 0
            elif chain and run_sha in chain:
                behind = chain.index(run_sha)
            elif chain and receipt.get("chain_complete"):
                errors.append("latest_run_sha_not_on_chain")
            else:
                pending.append("run_behind_distance_unknown_no_chain")
            if not matches:
                pending.append("head_has_no_latest_run_yet")
    base["run_matches_head"] = matches

    declared = receipt.get("declared_run_matches_head")
    if declared is not None and declared is not matches:
        errors.append("declared_run_matches_head_mismatch")
    declared = receipt.get("declared_commits_behind_head")
    if declared is not None:
        if behind is None or not isinstance(declared, int) \
                or isinstance(declared, bool) or declared != behind:
            errors.append("declared_commits_behind_head_mismatch")
    declared = receipt.get("declared_head_age_minutes")
    if declared is not None:
        if age_minutes is None or not isinstance(declared, int) \
                or isinstance(declared, bool) \
                or abs(declared - age_minutes) > 1:
            errors.append("declared_head_age_minutes_mismatch")
    declared = receipt.get("declared_head_age_band")
    if declared is not None and declared != band:
        errors.append("declared_head_age_band_mismatch")

    errors = sorted(set(errors))
    pending = sorted(set(pending))
    if errors:
        verdict = "invalid"
    elif pending:
        verdict = "pending"
    elif matches:
        verdict = "ok"
    else:
        verdict = "pending"
    return dict(base, verdict=verdict, branch=branch,
                head_age_minutes=age_minutes, head_age_band=band,
                commits_behind_head=behind,
                errors=errors, pending=pending)


def main(argv=None):
    ap = argparse.ArgumentParser(description="CI head 指针校验（只本地）")
    ap.add_argument("--fixture", help="head 回执 JSON 路径")
    args = ap.parse_args(argv)
    if not args.fixture:
        print(json.dumps({"mode": "dry-run-no-network",
                          "ci_green": False,
                          "cancel_authorized": False, "price": None},
                         ensure_ascii=False))
        return 0
    try:
        receipt = json.loads(Path(args.fixture).read_text())
    except (OSError, ValueError) as exc:
        print(json.dumps({"verdict": "unreadable", "error": str(exc),
                          "ci_green": False, "price": None},
                         ensure_ascii=False))
        return 2
    result = check(receipt)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "ok" else 1


if __name__ == "__main__":
    sys.exit(main())
