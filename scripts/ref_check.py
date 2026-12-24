#!/usr/bin/env python3
"""CI refs 快照回执自洽校验（图纸行:CI，只本地）。

与 head_check（单分支 head 与最新 run 对版）、release_check
（v* run 未被取消）、candidate/keep（队列处置分类）分工：本件
专管一份 refs 清单回执本身——分支/标签命名合 git ref 规则、
不重名不大小写撞名、main 与 HEAD symref 对版、annotated tag
须带 peeled commit、声明计数与派生对版、截断明标 pending
不冒充全量。refs 清单自洽 != CI 全绿 != 已授权 cancel !=
已处置，永不联网、永不 cancel。合成永不计，凭证字段整单
拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "default_branch": "main",
  "head_symref": "refs/heads/main",
  "refs": [{"ref": "refs/heads/main", "sha": "40hex小写",
            "object_type": "commit", "protected": true},
           {"ref": "refs/tags/v1.0.0", "sha": "40hex",
            "object_type": "tag", "peeled_sha": "40hex"}],
  "total_count": int, "truncated": bool,
  "declared_ref_count": int, "declared_branch_count": int,
  "declared_tag_count": int, "declared_release_tag_count": int,
  "declared_sorted": bool,
  "synthetic": false, "price": null}
退出 0 清单自洽完整 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import re
import sys
from datetime import datetime
from pathlib import Path

SHA_RE = re.compile(r"^[0-9a-f]{40}$")
ZERO = "0" * 40
RELEASE_TAG_RE = re.compile(r"^v[0-9]")
BAD_NAME_CHARS = set(" ~^:?*[\\")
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


def _has_credential(obj):
    if isinstance(obj, dict):
        return bool(CREDENTIAL_FIELDS & set(obj)) or any(
            _has_credential(v) for v in obj.values())
    if isinstance(obj, list):
        return any(_has_credential(v) for v in obj)
    return False


def _name_ok(name):
    """git check-ref-format 核心规则（分支/标签短名部分）。"""
    if not name or name in ("@", "HEAD"):
        return False
    if name.startswith(("/", ".")) or name.endswith(("/", ".")):
        return False
    if ".." in name or "//" in name or "@{" in name:
        return False
    if any(ord(c) < 0x20 or ord(c) == 0x7f for c in name):
        return False
    if any(c in BAD_NAME_CHARS for c in name):
        return False
    for part in name.split("/"):
        if not part or part.startswith(".") or part.endswith(".lock"):
            return False
    return True


def check(receipt):
    base = {"ci_green": False, "cancel_authorized": False, "price": None,
            "ref_count": None, "branch_count": None, "tag_count": None,
            "release_tag_count": None}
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
    if _time(receipt.get("checked_at")) is None:
        errors.append("checked_at_missing_or_no_timezone")
    default = receipt.get("default_branch", "main")
    if not isinstance(default, str) or not _name_ok(default):
        errors.append("default_branch_invalid")
        default = "main"

    refs = receipt.get("refs")
    if not isinstance(refs, list):
        errors.append("refs_missing")
        refs = []
    elif not refs:
        pending.append("refs_empty_not_evidence")

    names, branches, tags, release_tags = [], [], [], []
    seen_lower = {}
    for entry in refs:
        if not isinstance(entry, dict):
            errors.append("ref_entry_not_object")
            continue
        ref = entry.get("ref")
        if not isinstance(ref, str):
            errors.append("ref_name_missing")
            continue
        if ref.startswith("refs/heads/"):
            kind, short = "branch", ref[len("refs/heads/"):]
        elif ref.startswith("refs/tags/"):
            kind, short = "tag", ref[len("refs/tags/"):]
        else:
            errors.append("ref_namespace_unsupported:" + ref)
            continue
        if not _name_ok(short):
            errors.append("ref_name_invalid:" + ref)
        if ref in names:
            errors.append("ref_duplicate:" + ref)
        lower = ref.lower()
        if lower in seen_lower and seen_lower[lower] != ref:
            errors.append("ref_case_collision:" + ref)
        seen_lower[lower] = ref
        names.append(ref)
        (branches if kind == "branch" else tags).append(short)
        if kind == "tag" and RELEASE_TAG_RE.match(short):
            release_tags.append(short)

        sha = entry.get("sha")
        if not _sha_ok(sha):
            errors.append("ref_sha_not_40hex_lower:" + ref)
            sha = None
        obj = entry.get("object_type")
        peeled = entry.get("peeled_sha")
        if obj not in ("commit", "tag"):
            errors.append("ref_object_type_bad:" + ref)
        elif kind == "branch" and obj != "commit":
            errors.append("branch_must_point_to_commit:" + ref)
        elif obj == "tag":
            if not _sha_ok(peeled):
                errors.append("annotated_tag_peeled_missing:" + ref)
            elif sha is not None and peeled == sha:
                errors.append("annotated_tag_peeled_equals_tag:" + ref)
        elif peeled is not None and peeled != sha:
            errors.append("lightweight_ref_peeled_mismatch:" + ref)
        protected = entry.get("protected")
        if protected is not None and not isinstance(protected, bool):
            errors.append("ref_protected_not_bool:" + ref)
        if ref == "refs/heads/" + default and protected is False:
            pending.append("default_branch_not_protected")

    base.update(ref_count=len(names), branch_count=len(branches),
                tag_count=len(tags),
                release_tag_count=len(release_tags))
    if refs and default not in branches:
        errors.append("default_branch_ref_missing")
    symref = receipt.get("head_symref")
    if symref is None:
        pending.append("head_symref_missing")
    elif symref != "refs/heads/" + default:
        errors.append("head_symref_mismatch_default_branch")

    total = receipt.get("total_count")
    truncated = receipt.get("truncated")
    if truncated is not None and not isinstance(truncated, bool):
        errors.append("truncated_not_bool")
    if total is not None:
        if not isinstance(total, int) or isinstance(total, bool) \
                or total < len(names):
            errors.append("total_count_below_listed")
        elif total > len(names) and not truncated:
            errors.append("total_above_listed_without_truncation_flag")
    if truncated:
        pending.append("refs_truncated_not_complete")

    declared_sorted = receipt.get("declared_sorted")
    if declared_sorted is not None:
        if not isinstance(declared_sorted, bool):
            errors.append("declared_sorted_not_bool")
        elif declared_sorted != (names == sorted(names)):
            errors.append("declared_sorted_mismatch")
    for field, derived in (
            ("declared_ref_count", len(names)),
            ("declared_branch_count", len(branches)),
            ("declared_tag_count", len(tags)),
            ("declared_release_tag_count", len(release_tags))):
        declared = receipt.get(field)
        if declared is not None and (
                not isinstance(declared, int)
                or isinstance(declared, bool) or declared != derived):
            errors.append(field + "_mismatch")

    errors = sorted(set(errors))
    pending = sorted(set(pending))
    if errors:
        verdict = "invalid"
    elif pending:
        verdict = "pending"
    else:
        verdict = "ok"
    return dict(base, verdict=verdict, default_branch=default,
                errors=errors, pending=pending)


def main(argv=None):
    ap = argparse.ArgumentParser(description="CI refs 快照校验（只本地）")
    ap.add_argument("--fixture", help="refs 快照回执 JSON 路径")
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
