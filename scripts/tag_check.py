#!/usr/bin/env python3
"""CI 版本标签回执校验（图纸行:CI，只本地）。

与 release_check（v* run 未被取消）、ref_check（refs 清单命名/
计数/peeled）、head_check（分支 head 对版）分工：本件专管版本
标签本身——完整 semver 才算发布标签（v2.1/version-notes 不冒充）、
最新稳定版按 semver 派生而非字典序且 prerelease 不抢稳定版、
同名标签在两次观测间 sha/peeled 变化判 tag_moved（标签不可
移动）、旧标签无故消失判删除、期望标签的触发 run 须 event=push
且 head_branch/head_sha 与标签对版、发布标签 run 被取消判错。
标签回执自洽 != 已发布 != CI 全绿 != 已授权 cancel，永不联网、
永不 cancel、永不打标签。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区,
  "tags": [{"name": "v1.2.3", "sha": "40hex小写",
            "object_type": "tag|commit", "peeled_sha": "40hex",
            "created_at": ISO带时区}],
  "previous_tags": [{"name": str, "sha": str, "peeled_sha": str}],
  "expected_tag": "v1.2.3",
  "trigger_run": {"id": int, "event": "push", "head_branch": "v1.2.3",
                  "head_sha": "40hex", "status": str,
                  "conclusion": str|null},
  "total_count": int, "truncated": bool,
  "declared_latest_stable": str, "declared_release_count": int,
  "declared_prerelease_count": int, "declared_other_count": int,
  "synthetic": false, "price": null}
退出 0 标签回执自洽 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import re
import sys
from datetime import datetime
from pathlib import Path

SHA_RE = re.compile(r"^[0-9a-f]{40}$")
ZERO = "0" * 40
SEMVER_RE = re.compile(
    r"^v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)"
    r"(?:-([0-9A-Za-z.-]+))?(?:\+([0-9A-Za-z.-]+))?$")
INSTALLER_RE = re.compile(r"^installer-v[0-9]")
STATUSES = {"queued", "in_progress", "completed", "waiting",
            "requested", "pending"}
CONCLUSIONS = {"success", "failure", "cancelled", "skipped",
               "timed_out", "action_required", "neutral", "stale"}
CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "credential", "token", "authorization"}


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


def _int(value):
    return isinstance(value, int) and not isinstance(value, bool)


def _has_credential(obj):
    if isinstance(obj, dict):
        return bool(CREDENTIAL_FIELDS & set(obj)) or any(
            _has_credential(v) for v in obj.values())
    if isinstance(obj, list):
        return any(_has_credential(v) for v in obj)
    return False


def _semver(name):
    """返回 (core_tuple, prerelease_tuple|None) 或 None。"""
    if not isinstance(name, str):
        return None
    m = SEMVER_RE.match(name)
    if not m:
        return None
    core = tuple(int(m.group(i)) for i in (1, 2, 3))
    pre = m.group(4)
    if pre is None:
        return core, None
    parts = pre.split(".")
    if any(p == "" for p in parts):
        return None
    # semver: numeric prerelease identifiers must not have leading zeros
    if any(p.isdigit() and len(p) > 1 and p[0] == "0" for p in parts):
        return None
    key = tuple((0, int(p), "") if p.isdigit() else (1, 0, p)
                for p in parts)
    return core, key


def _precedence(parsed):
    core, pre = parsed
    # stable (no prerelease) outranks any prerelease of same core
    return core + ((1,) if pre is None else (0, pre))


def check(receipt):
    base = {"ci_green": False, "cancel_authorized": False, "price": None,
            "tag_count": None, "release_count": None,
            "prerelease_count": None, "other_count": None,
            "installer_count": None, "latest_stable": None,
            "latest_release": None, "moved_tags": []}
    if not isinstance(receipt, dict):
        return dict(base, verdict="invalid", errors=["receipt_not_object"],
                    pending=[])
    if _has_credential(receipt):
        return dict(base, verdict="invalid",
                    errors=["credential_field_rejected"], pending=[])
    if receipt.get("price") is not None:
        return dict(base, verdict="invalid",
                    errors=["price_must_be_null"], pending=[])
    if receipt.get("synthetic"):
        return dict(base, verdict="synthetic_not_counted", errors=[],
                    pending=[])
    if receipt.get("cancel_authorized"):
        return dict(base, verdict="invalid",
                    errors=["cancel_authorization_out_of_scope"], pending=[])

    errors, pending = [], []
    checked_at = _time(receipt.get("checked_at"))
    if checked_at is None:
        errors.append("checked_at_missing_or_no_timezone")

    tags = receipt.get("tags")
    if not isinstance(tags, list):
        errors.append("tags_missing")
        tags = []
    elif not tags:
        pending.append("tags_empty_not_evidence")

    by_name, seen_lower = {}, {}
    release, prerelease, other, installer = [], [], [], []
    for entry in tags:
        if not isinstance(entry, dict):
            errors.append("tag_entry_not_object")
            continue
        name = entry.get("name")
        if not isinstance(name, str) or not name.strip() \
                or name != name.strip() or "/" in name \
                or name.startswith(".") or ".." in name:
            errors.append("tag_name_invalid:%s" % name)
            continue
        if name in by_name:
            errors.append("tag_duplicate:" + name)
        lower = name.lower()
        if lower in seen_lower and seen_lower[lower] != name:
            errors.append("tag_case_collision:" + name)
        seen_lower[lower] = name
        by_name[name] = entry

        sha, peeled = entry.get("sha"), entry.get("peeled_sha")
        if not _sha_ok(sha):
            errors.append("tag_sha_not_40hex_lower:" + name)
            sha = None
        obj = entry.get("object_type")
        if obj not in ("tag", "commit"):
            errors.append("tag_object_type_bad:" + name)
        elif obj == "tag":  # annotated
            if not _sha_ok(peeled):
                errors.append("annotated_tag_peeled_missing:" + name)
            elif sha is not None and peeled == sha:
                errors.append("annotated_tag_peeled_equals_tag:" + name)
        elif peeled is not None and peeled != sha:  # lightweight
            errors.append("lightweight_tag_peeled_mismatch:" + name)
        created = entry.get("created_at")
        if created is not None:
            when = _time(created)
            if when is None:
                errors.append("tag_created_at_bad:" + name)
            elif checked_at is not None and when > checked_at:
                errors.append("tag_created_after_checked:" + name)

        parsed = _semver(name)
        if parsed is not None:
            (prerelease if parsed[1] is not None else release).append(
                (name, parsed))
        elif INSTALLER_RE.match(name):
            installer.append(name)
        else:
            other.append(name)
            if re.match(r"^v[0-9]", name):
                # looks like a release tag but is not full semver
                pending.append("v_tag_not_full_semver:" + name)

    def _latest(rows):
        if not rows:
            return None
        best = max(_precedence(p) for _, p in rows)
        winners = [n for n, p in rows if _precedence(p) == best]
        return winners

    stable_winners = _latest(release)
    all_winners = _latest(release + prerelease)
    latest_stable = stable_winners[0] if stable_winners else None
    latest_release = all_winners[0] if all_winners else None
    if stable_winners and len(stable_winners) > 1:
        errors.append("latest_stable_ambiguous_build_metadata:%s"
                      % ",".join(sorted(stable_winners)))
    if not release and tags:
        pending.append("no_stable_release_tag")
    base.update(tag_count=len(by_name),
                release_count=len(release),
                prerelease_count=len(prerelease),
                other_count=len(other), installer_count=len(installer),
                latest_stable=latest_stable,
                latest_release=latest_release)

    # tag immutability across observations
    previous = receipt.get("previous_tags")
    truncated = receipt.get("truncated")
    if truncated is not None and not isinstance(truncated, bool):
        errors.append("truncated_not_bool")
        truncated = None
    if previous is not None:
        if not isinstance(previous, list):
            errors.append("previous_tags_must_be_list")
        else:
            moved = []
            for old in previous:
                if not isinstance(old, dict) \
                        or not isinstance(old.get("name"), str):
                    errors.append("previous_tag_entry_bad")
                    continue
                name = old["name"]
                now = by_name.get(name)
                if now is None:
                    if truncated:
                        pending.append("previous_tag_unseen_truncated:"
                                       + name)
                    else:
                        errors.append("tag_deleted:" + name)
                    continue
                old_target = old.get("peeled_sha") or old.get("sha")
                new_target = now.get("peeled_sha") or now.get("sha")
                if old.get("sha") != now.get("sha") \
                        or old_target != new_target:
                    moved.append(name)
            if moved:
                errors.append("tag_moved:%s" % ",".join(sorted(moved)))
            base["moved_tags"] = sorted(moved)

    total = receipt.get("total_count")
    if total is not None:
        if not _int(total) or total < len(by_name):
            errors.append("total_count_below_listed")
        elif total > len(by_name) and not truncated:
            errors.append("total_above_listed_without_truncation_flag")
    if truncated:
        pending.append("tags_truncated_not_complete")

    for field, derived in (
            ("declared_release_count", len(release)),
            ("declared_prerelease_count", len(prerelease)),
            ("declared_other_count", len(other))):
        declared = receipt.get(field)
        if declared is not None and (not _int(declared)
                                     or declared != derived):
            errors.append(field + "_mismatch")
    declared_latest = receipt.get("declared_latest_stable")
    if declared_latest is not None and declared_latest != latest_stable:
        errors.append("declared_latest_stable_mismatch")

    # expected tag + its trigger run
    expected = receipt.get("expected_tag")
    run = receipt.get("trigger_run")
    if expected is not None:
        if not isinstance(expected, str) or _semver(expected) is None:
            errors.append("expected_tag_not_full_semver")
        elif expected not in by_name:
            if truncated:
                pending.append("expected_tag_unseen_truncated")
            else:
                errors.append("expected_tag_missing:" + expected)
        elif run is None:
            pending.append("trigger_run_missing_for_expected_tag")
    if run is not None:
        if expected is None:
            errors.append("trigger_run_without_expected_tag")
        elif not isinstance(run, dict) or not _int(run.get("id")):
            errors.append("trigger_run_bad")
        else:
            if run.get("event") != "push":
                errors.append("trigger_run_event_not_push")
            if run.get("head_branch") != expected:
                errors.append("trigger_run_head_branch_not_tag")
            entry = by_name.get(expected) or {}
            target = entry.get("peeled_sha") or entry.get("sha")
            if not _sha_ok(run.get("head_sha")):
                errors.append("trigger_run_head_sha_bad")
            elif target is not None and run["head_sha"] != target:
                errors.append("trigger_run_head_sha_not_tag_target")
            status, conclusion = run.get("status"), run.get("conclusion")
            if status not in STATUSES:
                errors.append("trigger_run_status_bad")
            if conclusion is not None and conclusion not in CONCLUSIONS:
                errors.append("trigger_run_conclusion_bad")
            if status == "completed" and conclusion is None:
                errors.append("trigger_run_completed_no_conclusion")
            if status != "completed" and conclusion is not None:
                errors.append("trigger_run_unfinished_with_conclusion")
            if conclusion == "cancelled":
                errors.append("release_tag_run_cancelled")
            elif status != "completed":
                pending.append("trigger_run_not_completed")
            elif conclusion != "success":
                errors.append("trigger_run_not_success:%s" % conclusion)

    errors, pending = sorted(set(errors)), sorted(set(pending))
    verdict = "invalid" if errors else "pending" if pending else "ok"
    return dict(base, verdict=verdict, errors=errors, pending=pending)


def main(argv=None):
    ap = argparse.ArgumentParser(description="CI 版本标签校验（只本地）")
    ap.add_argument("--fixture", help="标签回执 JSON 路径")
    ap.add_argument("receipt", nargs="?", help="标签回执 JSON 路径")
    args = ap.parse_args(argv)
    path = args.fixture or args.receipt
    if not path:
        print(json.dumps({"mode": "dry-run-no-network",
                          "ci_green": False,
                          "cancel_authorized": False, "price": None},
                         ensure_ascii=False))
        return 0
    try:
        receipt = json.loads(Path(path).read_text())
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
