#!/usr/bin/env python3
"""CI 操作系统覆盖校验（图纸行:CI，只本地）。

与 label_check（runs-on 标签声明）、runner_check（舰队实物）、
matrix_check（单 job 矩阵展开）分工：本件专管一个 workflow
全部 job 的操作系统覆盖面——要求覆盖的 OS 是否真有 job 在跑、
OS 名/版本是否受支持（退役版本无机器）、latest 浮动不冒充
钉版、OS 与架构组合是否真实存在（macos-13 无 ARM64、
windows-2022 无 ARM64）、声明的各 OS job 数与派生对版。
覆盖对版 != 有机器在线 != CI 全绿 != 已授权 cancel，永不联网。
合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区,
  "required_os": ["linux", "windows", "macos"],
  "jobs": [{"id": "test-linux", "os": "linux",
            "version": "24.04", "arch": "x64"},
           {"id": "test-win", "os": "windows",
            "version": "2022", "arch": "x64"},
           {"id": "test-mac", "os": "macos",
            "version": "14", "arch": "arm64"}],
  "declared_job_count": int,
  "declared_os_counts": {"linux": 1, "windows": 1, "macos": 1},
  "synthetic": false, "price": null}
退出 0 覆盖对版 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import re
import sys
from datetime import datetime
from pathlib import Path

# canonical os -> supported versions (GitHub-hosted families)
SUPPORTED = {
    "linux": {"22.04", "24.04"},
    "windows": {"2022", "2025"},
    "macos": {"13", "14", "15"},
}
RETIRED = {
    "linux": {"16.04", "18.04", "20.04"},
    "windows": {"2016", "2019"},
    "macos": {"10.15", "11", "12"},
}
ALIASES = {"ubuntu": "linux", "win": "windows", "mac": "macos",
           "osx": "macos", "darwin": "macos"}
ARCHES = {"x64", "arm64"}
# (os, version) pairs that exist only on x64 hosted runners
X64_ONLY = {("macos", "13"), ("windows", "2022")}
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


def _canonical_os(value):
    if not isinstance(value, str):
        return None
    name = value.strip().lower()
    name = ALIASES.get(name, name)
    return name if name in SUPPORTED else None


def check(receipt):
    base = {"ci_green": False, "cancel_authorized": False, "price": None,
            "job_count": None, "os_counts": None,
            "covered_os": None, "missing_os": None}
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

    required_raw = receipt.get("required_os")
    required = []
    if not isinstance(required_raw, list) or not required_raw:
        pending.append("required_os_missing_not_evidence")
    else:
        for item in required_raw:
            canon = _canonical_os(item)
            if canon is None:
                errors.append("required_os_unknown:%s" % item)
            elif canon in required:
                errors.append("required_os_duplicate:" + canon)
            else:
                required.append(canon)

    jobs = receipt.get("jobs")
    if not isinstance(jobs, list):
        errors.append("jobs_missing")
        jobs = []
    elif not jobs:
        pending.append("jobs_empty_not_evidence")

    seen_ids = set()
    os_counts = {name: 0 for name in SUPPORTED}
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
        os_name = _canonical_os(job.get("os"))
        if os_name is None:
            errors.append("os_unknown:%s:%s" % (job_id, job.get("os")))
            continue
        os_counts[os_name] += 1
        version = job.get("version")
        if not isinstance(version, str) or not version.strip():
            pending.append("os_version_missing:" + job_id)
            version = None
        else:
            version = version.strip().lower()
            if version == "latest":
                # floating alias is not a pinned, reproducible OS
                pending.append("os_version_latest_unpinned:" + job_id)
            elif version in RETIRED[os_name]:
                errors.append("os_version_retired:%s:%s-%s"
                              % (job_id, os_name, version))
            elif version not in SUPPORTED[os_name]:
                errors.append("os_version_unknown:%s:%s-%s"
                              % (job_id, os_name, version))
        arch = job.get("arch")
        if arch is None:
            pending.append("arch_missing:" + job_id)
        elif not isinstance(arch, str) or arch.strip().lower() not in ARCHES:
            errors.append("arch_unknown:%s:%s" % (job_id, arch))
        elif arch.strip().lower() == "arm64" \
                and (os_name, version) in X64_ONLY:
            errors.append("os_arch_combination_unavailable:%s:%s-%s-arm64"
                          % (job_id, os_name, version))

    covered = sorted(name for name, count in os_counts.items() if count)
    missing = sorted(set(required) - set(covered))
    for name in missing:
        errors.append("required_os_not_covered:" + name)
    for name in sorted(set(covered) - set(required)):
        if required:
            pending.append("os_covered_but_not_required:" + name)

    base.update(job_count=len(seen_ids), os_counts=os_counts,
                covered_os=covered, missing_os=missing)
    declared_jobs = receipt.get("declared_job_count")
    if declared_jobs is not None and (not _int(declared_jobs)
                                      or declared_jobs != len(seen_ids)):
        errors.append("declared_job_count_mismatch")
    declared_counts = receipt.get("declared_os_counts")
    if declared_counts is not None:
        if not isinstance(declared_counts, dict):
            errors.append("declared_os_counts_not_object")
        else:
            for name in sorted(set(declared_counts) | set(os_counts)):
                declared = declared_counts.get(name)
                if name not in os_counts:
                    errors.append("declared_os_counts_unknown_os:" + name)
                elif declared is not None and (not _int(declared)
                                               or declared != os_counts[name]):
                    errors.append("declared_os_counts_mismatch:" + name)

    errors, pending = sorted(set(errors)), sorted(set(pending))
    verdict = "invalid" if errors else "pending" if pending else "ok"
    return dict(base, verdict=verdict, errors=errors, pending=pending)


def main(argv=None):
    ap = argparse.ArgumentParser(description="CI 操作系统覆盖校验（只本地）")
    ap.add_argument("--fixture", help="OS 覆盖回执 JSON 路径")
    ap.add_argument("receipt", nargs="?", help="OS 覆盖回执 JSON 路径")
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
