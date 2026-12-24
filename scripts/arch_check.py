#!/usr/bin/env python3
"""CI 架构覆盖校验（图纸行:CI，只本地）。

与 os_check（操作系统覆盖）、label_check（runs-on 标签）、
runner_check（舰队实物）分工：本件专管一个 workflow 全部 job
的 CPU 架构覆盖面——要求覆盖的架构是否真有原生 job 在跑
（模拟/仿真不冒充原生覆盖）、架构别名归一（amd64/x86_64=x64、
aarch64=arm64）、未知/不受支持架构（armv7/x86 在托管 runner
无机器）、OS×架构组合是否真实存在、声明的各架构 job 数对版。
覆盖对版 != 有机器在线 != CI 全绿 != 已授权 cancel，永不联网。
合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区,
  "required_arch": ["x64", "arm64"],
  "jobs": [{"id": "test-x64", "os": "linux", "version": "24.04",
            "arch": "amd64", "native": true},
           {"id": "test-arm", "os": "macos", "version": "14",
            "arch": "aarch64", "native": true}],
  "declared_job_count": int,
  "declared_arch_counts": {"x64": 1, "arm64": 1},
  "synthetic": false, "price": null}
退出 0 覆盖对版 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import re
import sys
from datetime import datetime
from pathlib import Path

ALIASES = {"x64": "x64", "amd64": "x64", "x86_64": "x64",
           "x86-64": "x64", "arm64": "arm64", "aarch64": "arm64"}
UNSUPPORTED = {"x86", "i386", "i686", "arm", "armv6", "armv7",
               "armhf", "ppc64le", "s390x", "riscv64"}
OS_ALIASES = {"ubuntu": "linux", "win": "windows", "mac": "macos",
              "osx": "macos", "darwin": "macos"}
OSES = {"linux", "windows", "macos"}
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


def _canonical_arch(value):
    if not isinstance(value, str):
        return None
    return ALIASES.get(value.strip().lower())


def check(receipt):
    base = {"ci_green": False, "cancel_authorized": False, "price": None,
            "job_count": None, "arch_counts": None,
            "native_arch_counts": None,
            "covered_arch": None, "missing_arch": None}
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

    required_raw = receipt.get("required_arch")
    required = []
    if not isinstance(required_raw, list) or not required_raw:
        pending.append("required_arch_missing_not_evidence")
    else:
        for item in required_raw:
            canon = _canonical_arch(item)
            if canon is None:
                errors.append("required_arch_unknown:%s" % item)
            elif canon in required:
                errors.append("required_arch_duplicate:" + canon)
            else:
                required.append(canon)

    jobs = receipt.get("jobs")
    if not isinstance(jobs, list):
        errors.append("jobs_missing")
        jobs = []
    elif not jobs:
        pending.append("jobs_empty_not_evidence")

    seen_ids = set()
    arch_counts = {"x64": 0, "arm64": 0}
    native_counts = {"x64": 0, "arm64": 0}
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
        raw_arch = job.get("arch")
        if raw_arch is None:
            pending.append("arch_missing:" + job_id)
            continue
        if isinstance(raw_arch, str) \
                and raw_arch.strip().lower() in UNSUPPORTED:
            errors.append("arch_unsupported:%s:%s" % (job_id, raw_arch))
            continue
        arch = _canonical_arch(raw_arch)
        if arch is None:
            errors.append("arch_unknown:%s:%s" % (job_id, raw_arch))
            continue
        arch_counts[arch] += 1
        native = job.get("native")
        if native is None:
            pending.append("native_missing:" + job_id)
        elif not isinstance(native, bool):
            errors.append("native_not_bool:" + job_id)
        elif native:
            native_counts[arch] += 1
        os_raw = job.get("os")
        if os_raw is not None:
            os_name = OS_ALIASES.get(str(os_raw).strip().lower(),
                                     str(os_raw).strip().lower())
            if os_name not in OSES:
                errors.append("os_unknown:%s:%s" % (job_id, os_raw))
            else:
                version = job.get("version")
                version = version.strip().lower() \
                    if isinstance(version, str) else None
                if arch == "arm64" and (os_name, version) in X64_ONLY:
                    errors.append(
                        "os_arch_combination_unavailable:%s:%s-%s-arm64"
                        % (job_id, os_name, version))

    covered = sorted(a for a, c in native_counts.items() if c)
    missing = sorted(set(required) - set(covered))
    for arch in missing:
        if arch_counts.get(arch):
            # present only via emulation / unproven native: not coverage
            pending.append("required_arch_emulated_only:" + arch)
        else:
            errors.append("required_arch_not_covered:" + arch)
    for arch in sorted(set(covered) - set(required)):
        if required:
            pending.append("arch_covered_but_not_required:" + arch)

    base.update(job_count=len(seen_ids), arch_counts=arch_counts,
                native_arch_counts=native_counts,
                covered_arch=covered, missing_arch=missing)
    declared_jobs = receipt.get("declared_job_count")
    if declared_jobs is not None and (not _int(declared_jobs)
                                      or declared_jobs != len(seen_ids)):
        errors.append("declared_job_count_mismatch")
    declared_counts = receipt.get("declared_arch_counts")
    if declared_counts is not None:
        if not isinstance(declared_counts, dict):
            errors.append("declared_arch_counts_not_object")
        else:
            for name in sorted(set(declared_counts) | set(arch_counts)):
                declared = declared_counts.get(name)
                if name not in arch_counts:
                    errors.append("declared_arch_counts_unknown_arch:"
                                  + name)
                elif declared is not None and (not _int(declared)
                                               or declared
                                               != arch_counts[name]):
                    errors.append("declared_arch_counts_mismatch:" + name)

    errors, pending = sorted(set(errors)), sorted(set(pending))
    verdict = "invalid" if errors else "pending" if pending else "ok"
    return dict(base, verdict=verdict, errors=errors, pending=pending)


def main(argv=None):
    ap = argparse.ArgumentParser(description="CI 架构覆盖校验（只本地）")
    ap.add_argument("--fixture", help="架构覆盖回执 JSON 路径")
    ap.add_argument("receipt", nargs="?", help="架构覆盖回执 JSON 路径")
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
