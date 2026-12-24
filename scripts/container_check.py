#!/usr/bin/env python3
"""CI job 容器面校验（图纸行:CI，只本地）。

与 job_check（单 job 结构）、runner_check（舰队实物）、
permissions_check（令牌权限）分工：本件专管 job container 与
service containers——镜像必须钉版（digest 最强、tag 可变判
pending、latest/无 tag 判错）、--privileged/--network=host/
--pid=host/宿主根目录挂载/seccomp=unconfined 等逃逸选项
判错、--cap-add 判错、私有仓库凭证只许 secrets.* 引用不许
明文、容器用户 root/未声明判 pending、service 必须有健康
检查命令（无=步骤抢跑判 pending）、service 端口合法不重复。
容器对版 != 镜像可信 != CI 全绿 != 已授权 cancel，永不联网。
合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区,
  "jobs": [{"id": "test",
    "container": {"image": "node@sha256:<64hex>",
      "credentials_ref": "secrets.REGISTRY_TOKEN" 或 null,
      "options": ["--cpus=2"], "user": "1001"} 或 null,
    "services": [{"id": "db", "image": "postgres@sha256:<64hex>",
      "ports": [5432], "options": [],
      "health_cmd": "pg_isready", "credentials_ref": null}]}],
  "declared_job_count": int, "declared_container_count": int,
  "declared_service_count": int, "synthetic": false, "price": null}
退出 0 对版 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import re
import sys
from datetime import datetime
from pathlib import Path

ID_RE = re.compile(r"^[A-Za-z_][A-Za-z0-9_-]*$")
DIGEST_RE = re.compile(r"@sha256:[0-9a-f]{64}$")
SECRET_REF_RE = re.compile(r"^secrets\.[A-Z][A-Z0-9_]*$")
CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "credential", "token", "authorization",
                     "registry_password"}
FORBIDDEN_OPTION_PREFIXES = ("--privileged", "--cap-add",
                             "--network=host", "--pid=host",
                             "--ipc=host", "--uts=host")
FORBIDDEN_OPTION_PAIRS = {("--network", "host"), ("--pid", "host"),
                          ("--ipc", "host"), ("--uts", "host"),
                          ("--security-opt", "seccomp=unconfined"),
                          ("--security-opt", "apparmor=unconfined")}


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


def _check_image(image, label, errors, pending):
    if not isinstance(image, str) or not image.strip():
        errors.append("image_missing:" + label)
        return
    image = image.strip()
    if any(ch.isspace() for ch in image) or "://" in image:
        errors.append("image_malformed:" + label)
        return
    if DIGEST_RE.search(image):
        return
    if "@" in image:
        errors.append("image_digest_malformed:" + label)
        return
    last = image.rsplit("/", 1)[-1]
    if ":" not in last:
        errors.append("image_unpinned_no_tag:" + label)
        return
    tag = last.rsplit(":", 1)[-1]
    if tag == "latest":
        errors.append("image_latest_tag:" + label)
    elif not tag:
        errors.append("image_unpinned_no_tag:" + label)
    else:
        pending.append("image_tag_mutable_not_digest:%s:%s"
                       % (label, tag))


def _check_options(options, label, errors, pending):
    if options is None:
        return
    if not isinstance(options, list):
        errors.append("options_not_list:" + label)
        return
    opts = []
    for opt in options:
        if not isinstance(opt, str) or not opt.strip():
            errors.append("option_not_string:" + label)
            continue
        opts.append(opt.strip())
    for i, opt in enumerate(opts):
        low = opt.lower()
        if any(low == p or low.startswith(p + "=")
               for p in FORBIDDEN_OPTION_PREFIXES):
            errors.append("option_forbidden:%s:%s" % (label, opt))
        if low.startswith("--security-opt") and "unconfined" in low:
            errors.append("option_forbidden:%s:%s" % (label, opt))
        if i + 1 < len(opts) and (low, opts[i + 1].lower()) in \
                FORBIDDEN_OPTION_PAIRS:
            errors.append("option_forbidden:%s:%s %s"
                          % (label, opt, opts[i + 1]))
        if low in ("-v", "--volume") and i + 1 < len(opts):
            mount = opts[i + 1]
            src = mount.split(":", 1)[0]
            if src in ("/", "/etc", "/var/run/docker.sock",
                       "/run/docker.sock"):
                errors.append("host_mount_forbidden:%s:%s"
                              % (label, mount))
        if low.startswith(("-v/", "--volume=/", "--mount")) and \
                "docker.sock" in low:
            errors.append("host_mount_forbidden:%s:%s" % (label, opt))


def _check_credentials_ref(ref, label, errors):
    if ref is None:
        return
    if not isinstance(ref, str) or not SECRET_REF_RE.match(ref.strip()):
        errors.append("credentials_ref_not_secret_ref:" + label)


def _check_container(spec, label, errors, pending, is_service=False):
    if not isinstance(spec, dict):
        errors.append("container_not_object:" + label)
        return
    _check_image(spec.get("image"), label, errors, pending)
    _check_options(spec.get("options"), label, errors, pending)
    _check_credentials_ref(spec.get("credentials_ref"), label, errors)
    if not is_service:
        user = spec.get("user")
        if user is None:
            pending.append("container_user_undeclared_maybe_root:"
                           + label)
        elif str(user).strip() in ("root", "0", "0:0"):
            pending.append("container_runs_as_root:" + label)


def check(receipt):
    base = {"ci_green": False, "cancel_authorized": False,
            "price": None, "job_count": None,
            "container_count": None, "service_count": None}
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
    container_count = 0
    service_count = 0
    for job in jobs:
        if not isinstance(job, dict):
            errors.append("job_entry_not_object")
            continue
        jid = job.get("id")
        if not isinstance(jid, str) or not ID_RE.match(jid):
            errors.append("job_id_invalid:%s" % jid)
            continue
        if jid in seen_ids:
            errors.append("job_id_duplicate:" + jid)
        seen_ids.add(jid)

        container = job.get("container")
        if container is not None:
            container_count += 1
            _check_container(container, jid, errors, pending)

        services = job.get("services")
        if services is None:
            services = []
        if not isinstance(services, list):
            errors.append("services_not_list:" + jid)
            services = []
        seen_svc = set()
        seen_ports = set()
        for svc in services:
            if not isinstance(svc, dict):
                errors.append("service_entry_not_object:" + jid)
                continue
            sid = svc.get("id")
            if not isinstance(sid, str) or not ID_RE.match(sid):
                errors.append("service_id_invalid:%s:%s" % (jid, sid))
                continue
            if sid in seen_svc:
                errors.append("service_id_duplicate:%s:%s" % (jid, sid))
            seen_svc.add(sid)
            service_count += 1
            label = "%s/%s" % (jid, sid)
            _check_container(svc, label, errors, pending,
                             is_service=True)
            health = svc.get("health_cmd")
            if not isinstance(health, str) or len(health.strip()) < 3:
                pending.append("service_without_health_cmd:" + label)
            ports = svc.get("ports")
            if ports is None:
                ports = []
            if not isinstance(ports, list):
                errors.append("ports_not_list:" + label)
                ports = []
            for port in ports:
                if not _int(port) or not 1 <= port <= 65535:
                    errors.append("port_invalid:%s:%s" % (label, port))
                    continue
                if port in seen_ports:
                    errors.append("port_duplicate:%s:%d" % (jid, port))
                seen_ports.add(port)

    base.update(job_count=len(seen_ids),
                container_count=container_count,
                service_count=service_count)
    for key, derived in (("declared_job_count", len(seen_ids)),
                         ("declared_container_count", container_count),
                         ("declared_service_count", service_count)):
        declared = receipt.get(key)
        if declared is not None and (not _int(declared)
                                     or declared != derived):
            errors.append(key + "_mismatch")

    errors, pending = sorted(set(errors)), sorted(set(pending))
    verdict = "invalid" if errors else "pending" if pending else "ok"
    return dict(base, verdict=verdict, errors=errors, pending=pending)


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="CI job 容器面校验（只本地）")
    ap.add_argument("--fixture", help="容器回执 JSON 路径")
    ap.add_argument("receipt", nargs="?", help="容器回执 JSON 路径")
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
