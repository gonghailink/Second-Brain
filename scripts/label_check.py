#!/usr/bin/env python3
"""CI runs-on 标签声明校验（图纸行:CI，只本地）。

与 runner_check（runner 舰队实物 labels）、job_check（单个 job
实际 labels）、runtime_check（job 实际跑在哪台机）分工：本件专管
一个 workflow 全部 job 的 runs-on 声明本身——拼错的托管标签
（ubuntu-24.4）会让 job 永远排队、已退役标签（ubuntu-20.04/
macos-12/windows-2019）不再有机器、self-hosted 与托管标签混写
永远匹配不到、同一 job 两个 OS/两个架构标签互相矛盾、自定义
标签不带 self-hosted 疑似拼错、group 形式只许 group+labels、
矩阵表达式未给取值不冒充已解析、可复用 workflow job 无
runs-on 不误报。声明对版 != 有机器在线 != CI 全绿 != 已授权
cancel，永不联网。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区,
  "jobs": [{"id": "test", "runs_on": "ubuntu-24.04"},
           {"id": "mac", "runs_on": ["self-hosted", "macOS", "ARM64"]},
           {"id": "grp", "runs_on": {"group": "gpu", "labels": ["linux"]}},
           {"id": "mx", "runs_on": "${{ matrix.os }}",
            "matrix_values": ["ubuntu-24.04", "macos-14"]},
           {"id": "reuse", "uses": "./.github/workflows/x.yml"}],
  "declared_job_count": int, "declared_hosted_count": int,
  "declared_self_hosted_count": int, "declared_matrix_count": int,
  "declared_unique_label_sets": int,
  "synthetic": false, "price": null}
退出 0 声明对版 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import re
import sys
from datetime import datetime
from pathlib import Path

HOSTED = {
    "ubuntu-latest", "ubuntu-24.04", "ubuntu-22.04",
    "ubuntu-24.04-arm", "ubuntu-22.04-arm",
    "windows-latest", "windows-2025", "windows-2022",
    "macos-latest", "macos-15", "macos-14", "macos-13",
}
RETIRED = {
    "ubuntu-20.04", "ubuntu-18.04", "ubuntu-16.04",
    "windows-2019", "windows-2016",
    "macos-12", "macos-11", "macos-10.15",
}
HOSTED_PREFIX = ("ubuntu-", "windows-", "macos-")
GENERIC_OS = {"linux", "windows", "macos"}
ARCH = {"x64", "arm64", "arm", "x86"}
LABEL_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]*$")
JOB_ID_RE = re.compile(r"^[A-Za-z_][A-Za-z0-9_-]*$")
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


def _family(label):
    for prefix in HOSTED_PREFIX:
        if label.startswith(prefix):
            return prefix[:-1]
    return None


def _check_label_set(job_id, labels, errors, pending, group=False):
    """校验一组 AND 标签，返回类别 hosted/self/custom/None。"""
    lowered = []
    for label in labels:
        if not isinstance(label, str) or not label \
                or label != label.strip() or not LABEL_RE.match(label):
            errors.append("label_invalid:%s:%s" % (job_id, label))
            continue
        lowered.append(label.lower())
    if len(set(lowered)) != len(lowered):
        errors.append("label_duplicate_case_insensitive:" + job_id)
    uniq = set(lowered)
    hosted = sorted(uniq & HOSTED)
    retired = sorted(uniq & RETIRED)
    for label in retired:
        errors.append("retired_runner_label:%s:%s" % (job_id, label))
    for label in sorted(uniq):
        if label not in HOSTED and label not in RETIRED \
                and label.startswith(HOSTED_PREFIX):
            # looks hosted but unknown: typo queues forever
            errors.append("unknown_hosted_label:%s:%s" % (job_id, label))
    families = {_family(label) for label in hosted}
    if len(hosted) > 1:
        errors.append("multiple_hosted_labels:%s:%s"
                      % (job_id, ",".join(hosted)))
    generic = uniq & GENERIC_OS
    if len(generic) > 1:
        errors.append("multiple_os_labels:" + job_id)
    if generic and families and not generic <= families:
        errors.append("os_label_conflicts_hosted:" + job_id)
    arch = uniq & ARCH
    if len(arch) > 1:
        errors.append("multiple_arch_labels:" + job_id)
    self_hosted = "self-hosted" in uniq or group
    if hosted and self_hosted:
        errors.append("hosted_label_with_self_hosted:" + job_id)
    if hosted:
        return "hosted"
    if self_hosted:
        return "self"
    if uniq:
        pending.append("custom_label_without_self_hosted:" + job_id)
        return "custom"
    return None


def check(receipt):
    base = {"ci_green": False, "cancel_authorized": False, "price": None,
            "job_count": None, "hosted_count": None,
            "self_hosted_count": None, "matrix_count": None,
            "reusable_count": None, "unique_label_sets": None}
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
    if receipt.get("ci_green") or receipt.get("cancel_authorized"):
        return dict(base, verdict="invalid",
                    errors=["claim_out_of_scope"], pending=[])

    errors, pending = [], []
    if _time(receipt.get("checked_at")) is None:
        errors.append("checked_at_missing_or_no_timezone")
    jobs = receipt.get("jobs")
    if not isinstance(jobs, list):
        errors.append("jobs_missing")
        jobs = []
    elif not jobs:
        pending.append("jobs_empty_not_evidence")

    seen_ids = set()
    hosted_n = self_n = matrix_n = reusable_n = 0
    label_sets = set()
    for job in jobs:
        if not isinstance(job, dict):
            errors.append("job_entry_not_object")
            continue
        job_id = job.get("id")
        if not isinstance(job_id, str) or not JOB_ID_RE.match(job_id):
            errors.append("job_id_invalid:%s" % job_id)
            continue
        if job_id in seen_ids:
            errors.append("job_id_duplicate:" + job_id)
        seen_ids.add(job_id)
        runs_on = job.get("runs_on")
        if runs_on is None:
            if isinstance(job.get("uses"), str) and job["uses"].strip():
                reusable_n += 1
            else:
                errors.append("runs_on_missing:" + job_id)
            continue
        if isinstance(runs_on, str) and "${{" in runs_on:
            matrix_n += 1
            values = job.get("matrix_values")
            if not isinstance(values, list) or not values:
                pending.append("dynamic_runs_on_unresolved:" + job_id)
                continue
            for value in values:
                labels = [value] if isinstance(value, str) else value
                if not isinstance(labels, list) or not labels:
                    errors.append("matrix_value_invalid:" + job_id)
                    continue
                kind = _check_label_set(job_id, labels, errors, pending)
                if kind == "hosted":
                    hosted_n += 1
                elif kind == "self":
                    self_n += 1
                label_sets.add(tuple(sorted(
                    str(v).lower() for v in labels)))
            continue
        if isinstance(runs_on, dict):
            extra = set(runs_on) - {"group", "labels"}
            if extra:
                errors.append("runs_on_group_unknown_keys:%s:%s"
                              % (job_id, ",".join(sorted(extra))))
            group = runs_on.get("group")
            if not isinstance(group, str) or not group.strip():
                errors.append("runs_on_group_missing:" + job_id)
            labels = runs_on.get("labels", [])
            if not isinstance(labels, list):
                errors.append("runs_on_group_labels_not_list:" + job_id)
                labels = []
            _check_label_set(job_id, labels, errors, pending, group=True)
            self_n += 1
            label_sets.add(("group:" + str(group).lower(),) + tuple(
                sorted(str(v).lower() for v in labels)))
            continue
        labels = [runs_on] if isinstance(runs_on, str) else runs_on
        if not isinstance(labels, list) or not labels:
            errors.append("runs_on_invalid:" + job_id)
            continue
        kind = _check_label_set(job_id, labels, errors, pending)
        if kind == "hosted":
            hosted_n += 1
        elif kind == "self":
            self_n += 1
        label_sets.add(tuple(sorted(str(v).lower() for v in labels)))

    base.update(job_count=len(seen_ids), hosted_count=hosted_n,
                self_hosted_count=self_n, matrix_count=matrix_n,
                reusable_count=reusable_n,
                unique_label_sets=len(label_sets))
    for field, derived in (
            ("declared_job_count", len(seen_ids)),
            ("declared_hosted_count", hosted_n),
            ("declared_self_hosted_count", self_n),
            ("declared_matrix_count", matrix_n),
            ("declared_unique_label_sets", len(label_sets))):
        declared = receipt.get(field)
        if declared is not None and (not _int(declared)
                                     or declared != derived):
            errors.append(field + "_mismatch")

    errors, pending = sorted(set(errors)), sorted(set(pending))
    verdict = "invalid" if errors else "pending" if pending else "ok"
    return dict(base, verdict=verdict, errors=errors, pending=pending)


def main(argv=None):
    ap = argparse.ArgumentParser(description="CI runs-on 标签校验（只本地）")
    ap.add_argument("--fixture", help="标签声明回执 JSON 路径")
    ap.add_argument("receipt", nargs="?", help="标签声明回执 JSON 路径")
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
