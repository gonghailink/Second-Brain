#!/usr/bin/env python3
"""CI runner 舰队清单回执校验（图纸行:CI，只本地）。

与 runtime_check（单个 job 实际跑在哪台机、labels 是否被满足）、
queue/wait（排队等待）、job/run_check（job/run 回执）分工：
本件专管 runner 舰队清单本身——每台 runner 的身份（id/name 唯一）、
状态自洽（offline 不得 busy、busy 必须有 current_job、idle 不得
挂 job）、labels 自洽（自托管必须带 self-hosted 标签、GitHub 托管
不得冒充 self-hosted、OS/arch 标签与声明对版、标签不重复）、
自托管 runner 版本须为完整 semver 且不低于声明下限（低于判
pending 不冒充已升级）、ephemeral runner 离线残留判 pending
（用完应注销）、online 但 last_seen 过旧判 pending（假在线）、
last_seen 在未来判错、公开仓挂自托管 runner 判错（fork PR 可在
自托管机跑任意代码）、期望 labels 须有 online runner 全满足
（缺容量判 pending 不冒充能跑，如 macOS 抽签）、排队需求大于
空闲容量判 pending、声明计数与派生对版。舰队对版 != CI 全绿
!= 已授权 cancel != 已处置，永不联网、永不 cancel、永不改
runner 注册。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "repo_visibility":
  "public|private", "runners": [{"id": int, "name": str,
    "os": "Linux|Windows|macOS", "arch": "X64|ARM64|X86|ARM",
    "status": "online|offline", "busy": bool,
    "current_job": str|null, "labels": [str],
    "hosted": "github|self", "version": "2.320.0",
    "ephemeral": bool, "group": str,
    "last_seen_at": ISO带时区}],
  "minimum_version": "2.300.0",        // 可选，自托管版本下限
  "expected_labels": [["macos-14"]],    // 可选，每组须有 online 全满足
  "queued_job_count": int,              // 可选，与空闲容量对照
  "declared_runner_count": int, "declared_online_count": int,
  "declared_busy_count": int, "declared_idle_count": int,
  "declared_offline_count": int,
  "synthetic": false, "price": null}
退出 0 舰队对版完整 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import re
import sys
from datetime import datetime
from pathlib import Path

KNOWN_OS = {"Linux", "Windows", "macOS"}
KNOWN_ARCH = {"X64", "ARM64", "X86", "ARM"}
OS_LABEL = {"Linux": "linux", "Windows": "windows", "macOS": "macos"}
ARCH_LABEL = {"X64": "x64", "ARM64": "arm64", "X86": "x86",
              "ARM": "arm"}
VERSION_RE = re.compile(r"^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$")
CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "credential", "token", "authorization"}
STALE_ONLINE_SECONDS = 15 * 60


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


def _version(value):
    if not isinstance(value, str):
        return None
    m = VERSION_RE.match(value.strip())
    return tuple(int(g) for g in m.groups()) if m else None


def check(receipt):
    errors, pending = [], []
    out = {"verdict": "fail", "errors": errors, "pending": pending,
           "runner_count": 0, "online_count": 0, "busy_count": 0,
           "idle_count": 0, "offline_count": 0,
           "missing_label_groups": [], "ci_green": False,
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
    if receipt.get("ci_green") is True:
        errors.append("ci_green_claimed")
    if receipt.get("synthetic") is True:
        errors.append("synthetic_not_counted")
    elif receipt.get("synthetic") is not False:
        errors.append("synthetic_not_declared_false")
    checked_at = _time(receipt.get("checked_at"))
    if checked_at is None:
        errors.append("checked_at_invalid")
    visibility = receipt.get("repo_visibility")
    if visibility not in ("public", "private"):
        errors.append("repo_visibility_invalid")
    minimum = receipt.get("minimum_version")
    minimum_v = _version(minimum) if minimum is not None else None
    if minimum is not None and minimum_v is None:
        errors.append("minimum_version_invalid")

    runners = receipt.get("runners")
    if not isinstance(runners, list) or not runners:
        pending.append("no_runners")
        runners = runners if isinstance(runners, list) else []

    seen_ids, seen_names, online_label_sets = set(), set(), []
    for i, runner in enumerate(runners):
        tag = f"runners[{i}]"
        if not isinstance(runner, dict):
            errors.append(f"{tag}_not_object")
            continue
        rid, name = runner.get("id"), runner.get("name")
        if not _int(rid) or rid <= 0:
            errors.append(f"{tag}_id_invalid")
            continue
        if rid in seen_ids:
            errors.append(f"{tag}_id_duplicate")
        seen_ids.add(rid)
        if not isinstance(name, str) or not name.strip():
            errors.append(f"{tag}_name_invalid")
            continue
        name = name.strip()
        if name.lower() in seen_names:
            errors.append(f"{name}_name_duplicate")
        seen_names.add(name.lower())
        out["runner_count"] += 1

        status, busy = runner.get("status"), runner.get("busy")
        if status not in ("online", "offline"):
            errors.append(f"{name}_status_invalid")
            continue
        if not isinstance(busy, bool):
            errors.append(f"{name}_busy_invalid")
            continue
        current_job = runner.get("current_job")
        if status == "offline":
            out["offline_count"] += 1
            if busy:
                errors.append(f"{name}_offline_busy")
            if current_job is not None:
                errors.append(f"{name}_offline_with_job")
            if runner.get("ephemeral") is True:
                pending.append(f"{name}_stale_ephemeral_offline")
        else:
            out["online_count"] += 1
            if busy:
                out["busy_count"] += 1
                if not isinstance(current_job, str) \
                        or not current_job.strip():
                    errors.append(f"{name}_busy_without_job")
            else:
                out["idle_count"] += 1
                if current_job is not None:
                    errors.append(f"{name}_idle_with_job")

        hosted = runner.get("hosted")
        if hosted not in ("github", "self"):
            errors.append(f"{name}_hosted_invalid")
        elif hosted == "self" and visibility == "public":
            errors.append(f"{name}_self_hosted_on_public_repo")

        runner_os, arch = runner.get("os"), runner.get("arch")
        if runner_os not in KNOWN_OS:
            errors.append(f"{name}_os_invalid")
        if arch not in KNOWN_ARCH:
            errors.append(f"{name}_arch_invalid")

        labels = _labels(runner.get("labels"))
        if labels is None or not labels:
            errors.append(f"{name}_labels_invalid")
            labels = labels or []
        if len(set(labels)) != len(labels):
            errors.append(f"{name}_labels_duplicate")
        if hosted == "self" and "self-hosted" not in labels:
            errors.append(f"{name}_self_hosted_label_missing")
        if hosted == "github" and "self-hosted" in labels:
            errors.append(f"{name}_github_hosted_claims_self_hosted")
        if runner_os in KNOWN_OS and OS_LABEL[runner_os] not in labels:
            errors.append(f"{name}_os_label_missing")
        for other_os, other_label in OS_LABEL.items():
            if runner_os in KNOWN_OS and other_os != runner_os \
                    and other_label in labels:
                errors.append(f"{name}_os_label_mismatch")
        if arch in KNOWN_ARCH and ARCH_LABEL[arch] not in labels:
            errors.append(f"{name}_arch_label_missing")
        for other_arch, other_label in ARCH_LABEL.items():
            if arch in KNOWN_ARCH and other_arch != arch \
                    and other_label in labels:
                errors.append(f"{name}_arch_label_mismatch")
        if not isinstance(runner.get("ephemeral"), bool):
            errors.append(f"{name}_ephemeral_invalid")
        group = runner.get("group")
        if not isinstance(group, str) or not group.strip():
            errors.append(f"{name}_group_invalid")
        if status == "online":
            online_label_sets.append(set(labels))

        if hosted == "self":
            version = _version(runner.get("version"))
            if version is None:
                errors.append(f"{name}_version_invalid")
            elif minimum_v is not None and version < minimum_v:
                pending.append(f"{name}_version_below_minimum")

        last_seen = runner.get("last_seen_at")
        if last_seen is None and status == "online":
            pending.append(f"{name}_online_last_seen_missing")
        if last_seen is not None:
            seen_at = _time(last_seen)
            if seen_at is None:
                errors.append(f"{name}_last_seen_invalid")
            elif checked_at is not None:
                age = (checked_at - seen_at).total_seconds()
                if age < 0:
                    errors.append(f"{name}_last_seen_in_future")
                elif status == "online" and age > STALE_ONLINE_SECONDS:
                    pending.append(f"{name}_stale_online")

    expected = receipt.get("expected_labels")
    if expected is not None:
        if not isinstance(expected, list):
            errors.append("expected_labels_invalid")
        else:
            for group in expected:
                want = _labels(group)
                if want is None or not want:
                    errors.append("expected_labels_invalid")
                    continue
                if not any(set(want) <= have
                           for have in online_label_sets):
                    out["missing_label_groups"].append(want)
                    pending.append(
                        "no_online_runner_for_" + "+".join(want))

    queued = receipt.get("queued_job_count")
    if queued is not None:
        if not _int(queued) or queued < 0:
            errors.append("queued_job_count_invalid")
        elif queued > out["idle_count"]:
            pending.append("queued_exceeds_idle_capacity")

    for field, derived in (
            ("declared_runner_count", out["runner_count"]),
            ("declared_online_count", out["online_count"]),
            ("declared_busy_count", out["busy_count"]),
            ("declared_idle_count", out["idle_count"]),
            ("declared_offline_count", out["offline_count"])):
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
        description="CI runner 舰队清单回执校验（只本地）")
    ap.add_argument("--fixture", help="runner 舰队回执 JSON 路径")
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
