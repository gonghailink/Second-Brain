#!/usr/bin/env python3
"""CI container/service volumes 挂载声明校验（图纸行:CI，只本地）。

与 container_check（镜像/逃逸选项）、services_check（旁车
声明/端口/health）分工：本件专管 job container 与 service
containers 的 `volumes:` 挂载面——命名卷与宿主路径须分清，
宿主敏感路径（/、/etc、/root、/home、docker.sock、/proc、
/sys、/dev）挂进容器判错（等于把宿主机交出去），宿主路径
可写挂载判 pending 点名（容器能改宿主文件），挂载目标盖住
系统目录判错、同 owner 目标重复判错、匿名卷判 pending
（数据不持久不共享，别冒充共享卷）、表达式路径判 pending
未审计。volumes 对版 != 挂载安全 != CI 全绿 != 已授权
cancel，永不联网。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"job_id": "test", "owner_kind": "container",
               "owner_id": "test", "source_kind": "named",
               "source": "cache_vol", "target": "/cache",
               "read_only": false}],
  "declared_entry_count": int, "declared_host_path_count": int,
  "declared_read_only_count": int,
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
                     "secret_value", "credential", "token",
                     "authorization", "volume_content", "content"}
OWNER_KINDS = {"container", "service"}
SOURCE_KINDS = {"named", "host_path", "tmpfs", "anonymous"}
NAMED_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_.-]*$")
SENSITIVE_HOST = {"/", "/etc", "/root", "/home", "/proc", "/sys",
                  "/dev", "/var/run/docker.sock", "/run/docker.sock"}
SYSTEM_TARGETS = {"/", "/etc", "/usr", "/bin", "/sbin", "/lib",
                  "/lib64", "/proc", "/sys", "/dev", "/boot"}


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


def _norm(path):
    return path.rstrip("/") or "/"


def check(receipt):
    base = {"ci_green": False, "cancel_authorized": False, "price": None,
            "entry_count": None, "host_path_count": None,
            "read_only_count": None, "source_kinds": None}
    if not isinstance(receipt, dict):
        return dict(base, verdict="invalid",
                    errors=["receipt_not_object"], pending=[])
    if _has_credential(receipt):
        return dict(base, verdict="invalid",
                    errors=["credential_field_rejected"], pending=[])
    if receipt.get("price") is not None:
        return dict(base, verdict="invalid",
                    errors=["price_must_be_null"], pending=[])
    if receipt.get("synthetic"):
        return dict(base, verdict="synthetic_not_counted",
                    errors=[], pending=[])
    if receipt.get("ci_green") or receipt.get("cancel_authorized"):
        return dict(base, verdict="invalid",
                    errors=["claim_out_of_scope"], pending=[])

    errors, pending = [], []
    if _time(receipt.get("checked_at")) is None:
        errors.append("checked_at_missing_or_no_timezone")
    if not isinstance(receipt.get("workflow"), str) \
            or not receipt["workflow"].strip():
        pending.append("workflow_missing_not_evidence")

    entries = receipt.get("entries")
    if not isinstance(entries, list):
        errors.append("entries_missing")
        entries = []
    elif not entries:
        pending.append("entries_empty_not_evidence")

    host_path_count = 0
    read_only_count = 0
    kinds = {}
    seen_targets = set()
    seen_mounts = set()
    for idx, entry in enumerate(entries):
        where = "entry_" + str(idx)
        if not isinstance(entry, dict):
            errors.append("entry_not_object:" + where)
            continue
        job = entry.get("job_id")
        owner = entry.get("owner_id")
        if not isinstance(job, str) or not job.strip():
            errors.append("job_id_missing:" + where)
            job = "?"
        if not isinstance(owner, str) or not owner.strip():
            errors.append("owner_id_missing:" + where)
            owner = "?"
        job, owner = job.strip(), owner.strip()
        where = job + ":" + owner

        owner_kind = entry.get("owner_kind")
        if owner_kind not in OWNER_KINDS:
            errors.append("owner_kind_unknown:" + where + ":"
                          + str(owner_kind))

        kind = entry.get("source_kind")
        if kind not in SOURCE_KINDS:
            errors.append("source_kind_unknown:" + where + ":" + str(kind))
        else:
            kinds[kind] = kinds.get(kind, 0) + 1

        source = entry.get("source")
        target = entry.get("target")
        read_only = entry.get("read_only")
        if read_only is True:
            read_only_count += 1
        elif read_only is not False:
            pending.append("read_only_not_declared:" + where)

        if not isinstance(target, str) or not target.strip():
            errors.append("target_missing:" + where)
            target = ""
        else:
            target = target.strip()
            if "${{" in target:
                pending.append("target_expression_unaudited:" + where)
            elif not target.startswith("/"):
                errors.append("target_not_absolute:" + where)
            elif ".." in target.split("/"):
                errors.append("target_parent_traversal:" + where)
            elif _norm(target) in SYSTEM_TARGETS:
                errors.append("target_shadows_system_dir:" + where)
        tkey = (job, owner_kind, owner, _norm(target))
        if target and tkey in seen_targets:
            errors.append("duplicate_mount_target:" + where + ":" + target)
        seen_targets.add(tkey)

        if kind == "named":
            if not isinstance(source, str) or not NAMED_RE.match(source):
                errors.append("named_volume_name_invalid:" + where)
        elif kind == "host_path":
            host_path_count += 1
            if not isinstance(source, str) or not source.strip():
                errors.append("host_path_source_missing:" + where)
            else:
                source = source.strip()
                if "${{" in source:
                    pending.append(
                        "host_path_expression_unaudited:" + where)
                elif not source.startswith("/"):
                    errors.append("host_path_not_absolute:" + where)
                elif ".." in source.split("/"):
                    errors.append("host_path_parent_traversal:" + where)
                elif _norm(source) in SENSITIVE_HOST or \
                        _norm(source).startswith(("/etc/", "/root/",
                                                  "/proc/", "/sys/",
                                                  "/dev/")):
                    errors.append("sensitive_host_path_mounted:" + where)
                elif read_only is not True:
                    pending.append("writable_host_path_mount:" + where)
        elif kind in ("tmpfs", "anonymous"):
            if source is not None:
                errors.append(kind + "_must_not_name_source:" + where)
            if kind == "anonymous":
                pending.append(
                    "anonymous_volume_not_shared_or_persistent:" + where)

        mkey = (job, owner_kind, owner, kind, str(source), _norm(target))
        if mkey in seen_mounts:
            errors.append("duplicate_mount:" + where)
        seen_mounts.add(mkey)

    base.update(entry_count=len(entries),
                host_path_count=host_path_count,
                read_only_count=read_only_count,
                source_kinds={k: kinds[k] for k in sorted(kinds)})
    for field, actual in (
            ("declared_entry_count", len(entries)),
            ("declared_host_path_count", host_path_count),
            ("declared_read_only_count", read_only_count)):
        declared = receipt.get(field)
        if declared is not None and (not _int(declared)
                                     or declared != actual):
            errors.append(field + "_mismatch")

    errors, pending = sorted(set(errors)), sorted(set(pending))
    verdict = "invalid" if errors else "pending" if pending else "ok"
    return dict(base, verdict=verdict, errors=errors, pending=pending)


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="CI volumes 挂载校验（只本地）")
    ap.add_argument("--fixture", help="volumes 回执 JSON 路径")
    ap.add_argument("receipt", nargs="?", help="volumes 回执 JSON 路径")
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
                          "ci_green": False, "price": None},
                         ensure_ascii=False))
        return 2
    result = check(receipt)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "ok" else 1


if __name__ == "__main__":
    sys.exit(main())
