#!/usr/bin/env python3
"""CI 构建证明 attestation 声明校验（图纸行:CI，只本地）。

与 oidc_check（云 OIDC 联合身份面）、permissions_check
（GITHUB_TOKEN 权限面）、artifact_check（制品面）分工：本件
专管构建证明/溯源声明面——attest 须 id-token+attestations
双 write、subject 摘要须 sha256 真形、predicate 与证明
种类对版、fork PR 不许出证明、contents 只读。
证明声明对版 != 证明已生成/已验签 != 供应链可信
!= CI 全绿 != 已授权 cancel，永不联网。合成永不计，
凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "release.yml",
  "entries": [{"job_id": "attest", "kind": "build_provenance",
               "subject_digest": "sha256:<64hex>",
               "predicate_type": "https://slsa.dev/provenance/v1",
               "id_token": "write", "attestations": "write",
               "contents": "read", "trigger": "push",
               "fork_pr": false}],
  "declared_entry_count": int, "declared_provenance_count": int,
  "synthetic": false, "price": null}
退出 0 对版 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import re
import sys
from datetime import datetime
from pathlib import Path

CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "secret_value", "credential", "token", "jwt",
                     "oidc_token", "id_token_value", "authorization",
                     "access_key", "session_token", "sigstore_key",
                     "signing_key", "private_key"}
KINDS = {"build_provenance", "sbom"}
PREDICATES = {
    "build_provenance": {"https://slsa.dev/provenance/v1",
                         "https://slsa.dev/provenance/v0.2"},
    "sbom": {"https://spdx.dev/Document/v2.3",
             "https://cyclonedx.org/bom"},
}
PERMS = {"write", "read", "none"}
TRIGGERS = {"push", "pull_request", "pull_request_target",
            "workflow_dispatch", "release", "schedule", "reusable"}
DIGEST = re.compile(r"^sha256:[0-9a-f]{64}$")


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
            "entry_count": None, "provenance_count": None,
            "kinds": None}
    if not isinstance(receipt, dict):
        return dict(base, verdict="invalid",
                    errors=["receipt_not_object"], pending=[])
    if _has_credential(receipt):
        return dict(base, verdict="invalid",
                    errors=["credential_field_rejected"], pending=[])
    errors, pending = [], []
    if receipt.get("synthetic") is not False:
        errors.append("synthetic_not_false")
    if receipt.get("price") is not None:
        errors.append("price_not_null")
    if receipt.get("ci_green") or receipt.get("cancel_authorized"):
        errors.append("green_or_cancel_claim_rejected")
    if _time(receipt.get("checked_at")) is None:
        errors.append("checked_at_invalid")
    if not isinstance(receipt.get("workflow"), str) \
            or not receipt["workflow"].strip():
        errors.append("workflow_missing")
    entries = receipt.get("entries")
    if not isinstance(entries, list):
        errors.append("entries_not_list")
        entries = []
    if not entries:
        pending.append("no_attestation_entries_recorded")
    seen = set()
    provenance_count = 0
    kinds = set()
    for i, e in enumerate(entries):
        tag = f"entry[{i}]"
        if not isinstance(e, dict):
            errors.append(f"{tag}_not_object")
            continue
        job = e.get("job_id")
        if not isinstance(job, str) or not job.strip():
            errors.append(f"{tag}_job_id_missing")
        kind = e.get("kind")
        if kind not in KINDS:
            errors.append(f"{tag}_kind_invalid")
        else:
            kinds.add(kind)
            if kind == "build_provenance":
                provenance_count += 1
        digest = e.get("subject_digest")
        if not isinstance(digest, str) or not DIGEST.match(digest):
            errors.append(f"{tag}_subject_digest_invalid")
        predicate = e.get("predicate_type")
        if kind in PREDICATES and predicate not in PREDICATES[kind]:
            errors.append(f"{tag}_predicate_kind_mismatch")
        key = (job, kind, digest)
        if key in seen:
            errors.append(f"{tag}_duplicate_attestation")
        else:
            seen.add(key)
        for field in ("id_token", "attestations", "contents"):
            if e.get(field) not in PERMS:
                errors.append(f"{tag}_{field}_invalid")
        if e.get("id_token") != "write":
            errors.append(f"{tag}_attest_without_id_token_write")
        if e.get("attestations") != "write":
            errors.append(f"{tag}_attest_without_attestations_write")
        if e.get("contents") == "write":
            pending.append(f"{tag}_contents_write_broad")
        trigger = e.get("trigger")
        if trigger not in TRIGGERS:
            errors.append(f"{tag}_trigger_invalid")
        fork = e.get("fork_pr")
        if not isinstance(fork, bool):
            errors.append(f"{tag}_fork_pr_not_bool")
            fork = False
        if fork:
            errors.append(f"{tag}_fork_pr_attestation")
        if trigger == "pull_request_target":
            pending.append(f"{tag}_prt_attestation_review")
        if trigger == "pull_request" and not fork:
            pending.append(f"{tag}_pr_attestation_unmerged_code")
    if entries and provenance_count == 0:
        pending.append("no_build_provenance_entry")
    for field, derived in (("declared_entry_count", len(entries)),
                           ("declared_provenance_count",
                            provenance_count)):
        value = receipt.get(field)
        if not _int(value):
            errors.append(f"{field}_not_int")
        elif value != derived:
            errors.append(f"{field}_mismatch")
    verdict = "invalid" if errors else ("pending" if pending else "ok")
    return dict(base, verdict=verdict, errors=errors, pending=pending,
                entry_count=len(entries),
                provenance_count=provenance_count,
                kinds=sorted(kinds))


def main(argv=None):
    parser = argparse.ArgumentParser()
    parser.add_argument("path", nargs="?")
    args = parser.parse_args(argv)
    if not args.path:
        print(json.dumps({"verdict": "pending",
                          "pending": ["dry-run-no-network"],
                          "ci_green": False,
                          "cancel_authorized": False,
                          "price": None}, ensure_ascii=False))
        return 1
    try:
        receipt = json.loads(Path(args.path).read_text())
    except (OSError, ValueError):
        print(json.dumps({"verdict": "unreadable", "ci_green": False,
                          "cancel_authorized": False, "price": None}))
        return 2
    result = check(receipt)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "ok" else 1


if __name__ == "__main__":
    sys.exit(main())
