#!/usr/bin/env python3
"""CI Action 钉版(pin)校验（图纸行:CI，只本地）。

与 step_check（单个 step 回执）、workflow_check（workflow 登记）、
permissions_check（权限面）分工：本件专管一个 workflow 全部
`uses:` 引用的钉版面——第三方 action 必须钉完整 40 位 commit SHA，
tag/分支是可变引用（上游改 tag 即换代码），短 SHA 可碰撞冒充，
同一 action 在不同 job 钉不同 SHA 是版本漂移。
钉版对版 != CI 全绿 != 已授权 cancel，永不联网。
合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "actions": [{"uses": "actions/checkout@<40hex>", "job_id": "test",
               "version_comment": "v4.2.2"}],
  "declared_action_count": int, "declared_pinned_count": int,
  "synthetic": false, "price": null}
本地 action（./path）与 docker://image@sha256:<64hex> 为合法例外形态。
退出 0 对版 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import re
import sys
from datetime import datetime
from pathlib import Path

FULL_SHA_RE = re.compile(r"^[0-9a-f]{40}$")
SHORT_SHA_RE = re.compile(r"^[0-9a-f]{7,39}$")
TAG_RE = re.compile(r"^v?\d+(\.\d+){0,3}([-.+][A-Za-z0-9.-]+)?$")
BRANCHES = {"main", "master", "develop", "HEAD", "latest"}
REPO_RE = re.compile(r"^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+(/[A-Za-z0-9_./-]+)?$")
DIGEST_RE = re.compile(r"^sha256:[0-9a-f]{64}$")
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


def _int(value):
    return isinstance(value, int) and not isinstance(value, bool)


def _has_credential(obj):
    if isinstance(obj, dict):
        return bool(CREDENTIAL_FIELDS & set(obj)) or any(
            _has_credential(v) for v in obj.values())
    if isinstance(obj, list):
        return any(_has_credential(v) for v in obj)
    return False


def check(receipt):
    base = {"ci_green": False, "cancel_authorized": False, "price": None,
            "action_count": None, "pinned_count": None,
            "unpinned": None, "local_count": None}
    if not isinstance(receipt, dict):
        return dict(base, verdict="invalid", errors=["receipt_not_object"], pending=[])
    if _has_credential(receipt):
        return dict(base, verdict="invalid", errors=["credential_field_rejected"], pending=[])
    if receipt.get("price") is not None:
        return dict(base, verdict="invalid", errors=["price_must_be_null"], pending=[])
    if receipt.get("synthetic"):
        return dict(base, verdict="synthetic_not_counted", errors=[], pending=[])
    if receipt.get("ci_green") or receipt.get("cancel_authorized"):
        return dict(base, verdict="invalid", errors=["claim_out_of_scope"], pending=[])

    errors, pending = [], []
    if _time(receipt.get("checked_at")) is None:
        errors.append("checked_at_missing_or_no_timezone")
    if not isinstance(receipt.get("workflow"), str) or not receipt["workflow"].strip():
        pending.append("workflow_missing_not_evidence")

    actions = receipt.get("actions")
    if not isinstance(actions, list):
        errors.append("actions_missing")
        actions = []
    elif not actions:
        pending.append("actions_empty_not_evidence")

    pinned, local, unpinned = 0, 0, []
    pins_by_repo = {}
    for entry in actions:
        if not isinstance(entry, dict):
            errors.append("action_entry_not_object")
            continue
        uses = entry.get("uses")
        if not isinstance(uses, str) or not uses.strip() or uses != uses.strip():
            errors.append("uses_invalid:%s" % uses)
            continue
        if not isinstance(entry.get("job_id"), str) or not entry["job_id"].strip():
            pending.append("job_id_missing:" + uses)
        comment = entry.get("version_comment")
        if comment is not None and (not isinstance(comment, str)
                                    or not TAG_RE.match(comment)):
            errors.append("version_comment_invalid:" + uses)

        if uses.startswith("./"):
            if "@" in uses:
                errors.append("local_action_must_not_have_ref:" + uses)
            elif uses in ("./", "./."):
                errors.append("local_action_path_empty:" + uses)
            else:
                local += 1
            continue
        if uses.startswith("../") or uses.startswith("/"):
            errors.append("local_action_escapes_repo:" + uses)
            continue
        if uses.startswith("docker://"):
            image, sep, ref = uses[len("docker://"):].rpartition("@")
            if not image:
                errors.append("docker_image_missing:" + uses)
            elif sep and DIGEST_RE.match(ref):
                pinned += 1
            elif sep:
                unpinned.append(uses)
                pending.append("docker_not_digest_pinned:" + uses)
            else:
                unpinned.append(uses)
                errors.append("docker_missing_digest:" + uses)
            continue

        repo, sep, ref = uses.rpartition("@")
        if not sep or not ref:
            errors.append("uses_missing_ref:" + uses)
            unpinned.append(uses)
            continue
        if not REPO_RE.match(repo):
            errors.append("uses_repo_invalid:" + uses)
            continue
        if FULL_SHA_RE.match(ref):
            pinned += 1
            prior = pins_by_repo.setdefault(repo, ref)
            if prior != ref:
                errors.append("inconsistent_pin:" + repo)
        elif SHORT_SHA_RE.match(ref):
            errors.append("short_sha_not_pinned:" + uses)
            unpinned.append(uses)
        elif ref in BRANCHES:
            errors.append("branch_ref_not_pinned:" + uses)
            unpinned.append(uses)
        elif TAG_RE.match(ref):
            pending.append("tag_ref_mutable_not_pinned:" + uses)
            unpinned.append(uses)
            if comment is not None and comment.lstrip("v") != ref.lstrip("v"):
                errors.append("version_comment_mismatch:" + uses)
        else:
            errors.append("ref_unrecognized:" + uses)
            unpinned.append(uses)

    base.update(action_count=len(actions), pinned_count=pinned,
                unpinned=sorted(unpinned), local_count=local)
    declared = receipt.get("declared_action_count")
    if declared is not None and (not _int(declared) or declared != len(actions)):
        errors.append("declared_action_count_mismatch")
    declared_pinned = receipt.get("declared_pinned_count")
    if declared_pinned is not None and (not _int(declared_pinned)
                                        or declared_pinned != pinned):
        errors.append("declared_pinned_count_mismatch")

    errors, pending = sorted(set(errors)), sorted(set(pending))
    verdict = "invalid" if errors else "pending" if pending else "ok"
    return dict(base, verdict=verdict, errors=errors, pending=pending)


def main(argv=None):
    ap = argparse.ArgumentParser(description="CI Action 钉版校验（只本地）")
    ap.add_argument("--fixture", help="钉版回执 JSON 路径")
    ap.add_argument("receipt", nargs="?", help="钉版回执 JSON 路径")
    args = ap.parse_args(argv)
    path = args.fixture or args.receipt
    if not path:
        print(json.dumps({"mode": "dry-run-no-network", "ci_green": False,
                          "cancel_authorized": False, "price": None},
                         ensure_ascii=False))
        return 0
    try:
        receipt = json.loads(Path(path).read_text())
    except (OSError, ValueError) as exc:
        print(json.dumps({"verdict": "unreadable", "error": str(exc),
                          "ci_green": False, "price": None}, ensure_ascii=False))
        return 2
    result = check(receipt)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "ok" else 1


if __name__ == "__main__":
    sys.exit(main())
