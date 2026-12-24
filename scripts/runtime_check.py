#!/usr/bin/env python3
"""CI 运行环境（runner 舰队）回执校验（图纸行:CI，只本地）。

与 version_check（工具/Action 版本钉版）、job_check（单个 job
回执）、run_check（单个 run 回执）、queue/wait（排队等待）分工：
本件专管一轮 CI 各 job 实际跑在什么机器上——runs-on 请求的
labels 是否被实际 runner 满足（跑错机器判错）、runner_os/arch
与 labels 自洽（ubuntu 标签不得跑在 macOS、arm64 标签不得跑在
X64）、image 须钉具体版本（ubuntu-latest 浮动判 pending 不冒充
可复现）、image_version 缺失判 pending、排队中 job 不得已有
runner、在跑/已完成 job 必须有 runner、同一 runner 不得同时
跑两个 in_progress job、自托管 runner 用在公开仓判错（平台
明确不推荐，fork PR 可在自托管机上跑任意代码）、期望 OS 矩阵
缺席判 pending（macOS 没跑到不冒充全平台）、声明计数与派生
对版。环境对版 != CI 全绿 != 已授权 cancel != 已处置，永不
联网、永不 cancel、永不改 workflow。合成永不计，凭证字段整单
拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "head_sha": "40hex小写", "repo_visibility": "public|private",
  "jobs": [{"name": str, "status": "queued|in_progress|completed",
    "requested_labels": [str], "actual_labels": [str],
    "runner_name": str|null, "runner_os": "Linux|Windows|macOS",
    "runner_arch": "X64|ARM64|X86|ARM",
    "image": "ubuntu-24.04", "image_version": "20241201.1.0",
    "hosted": "github|self"}],
  "expected_os": ["Linux", "macOS"],   // 可选，矩阵须全覆盖
  "declared_job_count": int, "declared_github_hosted_count": int,
  "declared_self_hosted_count": int,
  "synthetic": false, "price": null}
退出 0 环境对版完整 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import re
import sys
from datetime import datetime
from pathlib import Path

SHA_RE = re.compile(r"^[0-9a-f]{40}$")
ZERO = "0" * 40
KNOWN_OS = {"Linux", "Windows", "macOS"}
KNOWN_ARCH = {"X64", "ARM64", "X86", "ARM"}
# label 前缀 -> 应有 OS；含 arm 的 label -> 应有 arch
LABEL_OS = (("ubuntu", "Linux"), ("linux", "Linux"),
            ("macos", "macOS"), ("windows", "Windows"))
# image 名 -> OS；-latest 浮动单独判 pending
IMAGE_OS = (("ubuntu-", "Linux"), ("macos-", "macOS"),
            ("windows-", "Windows"))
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


def _labels(value):
    if not isinstance(value, list):
        return None
    out = []
    for v in value:
        if not isinstance(v, str) or not v.strip():
            return None
        out.append(v.strip().lower())
    return out


def check(receipt):
    errors, pending = [], []
    out = {"verdict": "fail", "errors": errors, "pending": pending,
           "job_count": 0, "github_hosted_count": 0,
           "self_hosted_count": 0, "os_counts": {},
           "missing_os": [], "ci_green": False,
           "cancel_authorized": False, "price": None}
    if not isinstance(receipt, dict):
        errors.append("receipt_not_object")
        return out
    if _has_credential(receipt):
        errors.append("credential_field_present")
        return out
    if receipt.get("price") is not None:
        errors.append("price_not_null")
    if receipt.get("cancel_authorized") is True:
        errors.append("cancel_claimed_authorized")
    if receipt.get("synthetic") is True:
        errors.append("synthetic_not_counted")
    elif receipt.get("synthetic") is not False:
        errors.append("synthetic_not_declared_false")
    if _time(receipt.get("checked_at")) is None:
        errors.append("checked_at_invalid")
    if receipt.get("workflow") != "ci.yml":
        errors.append("workflow_not_ci_yml")
    head = receipt.get("head_sha")
    if not (isinstance(head, str) and SHA_RE.match(head)
            and head != ZERO):
        errors.append("head_sha_invalid")
    visibility = receipt.get("repo_visibility")
    if visibility not in ("public", "private"):
        errors.append("repo_visibility_invalid")

    jobs = receipt.get("jobs")
    if not isinstance(jobs, list) or not jobs:
        pending.append("no_runtime_jobs")
        jobs = jobs if isinstance(jobs, list) else []

    busy_runners = {}
    seen_names = set()
    for i, job in enumerate(jobs):
        tag = f"jobs[{i}]"
        if not isinstance(job, dict):
            errors.append(f"{tag}_not_object")
            continue
        name = job.get("name")
        if not isinstance(name, str) or not name.strip():
            errors.append(f"{tag}_name_invalid")
            continue
        name = name.strip()
        if name in seen_names:
            errors.append(f"{name}_duplicate_job")
        seen_names.add(name)
        out["job_count"] += 1
        status = job.get("status")
        if status not in ("queued", "in_progress", "completed"):
            errors.append(f"{name}_status_invalid")
            continue
        runner = job.get("runner_name")
        if status == "queued":
            if runner is not None:
                errors.append(f"{name}_queued_with_runner")
            continue
        if not isinstance(runner, str) or not runner.strip():
            errors.append(f"{name}_runner_missing")
            continue
        runner = runner.strip()
        if status == "in_progress":
            if runner in busy_runners:
                errors.append(f"{name}_runner_double_booked")
            busy_runners[runner] = name

        hosted = job.get("hosted")
        if hosted == "github":
            out["github_hosted_count"] += 1
        elif hosted == "self":
            out["self_hosted_count"] += 1
            if visibility == "public":
                errors.append(f"{name}_self_hosted_on_public_repo")
        else:
            errors.append(f"{name}_hosted_invalid")

        runner_os, arch = job.get("runner_os"), job.get("runner_arch")
        if runner_os not in KNOWN_OS:
            errors.append(f"{name}_runner_os_invalid")
        else:
            out["os_counts"][runner_os] = \
                out["os_counts"].get(runner_os, 0) + 1
        if arch not in KNOWN_ARCH:
            errors.append(f"{name}_runner_arch_invalid")

        requested = _labels(job.get("requested_labels"))
        actual = _labels(job.get("actual_labels"))
        if requested is None or not requested:
            errors.append(f"{name}_requested_labels_invalid")
            requested = requested or []
        if actual is None:
            errors.append(f"{name}_actual_labels_invalid")
            actual = []
        missing = [lb for lb in requested if lb not in actual]
        if missing:
            errors.append(f"{name}_labels_not_satisfied")
        for lb in requested:
            for prefix, want_os in LABEL_OS:
                if lb.startswith(prefix) and runner_os in KNOWN_OS \
                        and runner_os != want_os:
                    errors.append(f"{name}_os_label_mismatch")
            if "arm64" in lb and arch in KNOWN_ARCH \
                    and arch != "ARM64":
                errors.append(f"{name}_arch_label_mismatch")
            if lb.endswith("-latest"):
                pending.append(f"{name}_floating_label")

        image = job.get("image")
        if hosted == "github":
            if not isinstance(image, str) or not image.strip():
                pending.append(f"{name}_image_missing")
            else:
                image = image.strip().lower()
                matched = [want for prefix, want in IMAGE_OS
                           if image.startswith(prefix)]
                if not matched:
                    pending.append(f"{name}_image_unknown")
                elif runner_os in KNOWN_OS and matched[0] != runner_os:
                    errors.append(f"{name}_image_os_mismatch")
                if image.endswith("-latest"):
                    pending.append(f"{name}_floating_image")
            version = job.get("image_version")
            if not isinstance(version, str) or not version.strip():
                pending.append(f"{name}_image_version_missing")

    expected_os = receipt.get("expected_os")
    if expected_os is not None:
        if not isinstance(expected_os, list) or \
                any(o not in KNOWN_OS for o in expected_os):
            errors.append("expected_os_invalid")
        else:
            for want in expected_os:
                if out["os_counts"].get(want, 0) == 0:
                    out["missing_os"].append(want)
                    pending.append(f"expected_os_missing_{want}")

    for field, derived in (
            ("declared_job_count", out["job_count"]),
            ("declared_github_hosted_count",
             out["github_hosted_count"]),
            ("declared_self_hosted_count",
             out["self_hosted_count"])):
        value = receipt.get(field)
        if value is not None and (not _int(value) or value != derived):
            errors.append(f"{field}_mismatch")

    if errors:
        out["verdict"] = "fail"
    elif pending:
        out["verdict"] = "pending"
    else:
        out["verdict"] = "ok"
    return out


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="CI 运行环境回执校验（只本地）")
    ap.add_argument("--fixture", help="运行环境回执 JSON 路径")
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
