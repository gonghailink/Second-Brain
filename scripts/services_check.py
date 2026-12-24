#!/usr/bin/env python3
"""CI job services 声明校验（图纸行:CI，只本地）。

与 container_check（job 本身跑在哪个容器）、env_check
（环境变量面）、health 语义的 wait_check（等队列）分工：
本件专管一个 workflow 全部 job 级 `services:` 声明面——
postgres/redis 这类旁车服务容器。镜像不钉版本（无 tag 或
:latest）让回执不可复现判 pending 不冒充对版；同一 job 内
host 端口撞车判错；关键服务没有 health-cmd 健康检查，
测试步可能在服务没起来时就跑判 pending 点名；env 只登记
键名永不带值，凭证字段整单拒绝不回显。services 对版 !=
CI 全绿 != 已授权 cancel，永不联网。合成永不计。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"job_id": str, "service_id": str, "image": str,
               "ports": [int|"host:container"],
               "options": str|null, "health_cmd": bool,
               "env_keys": [str], "critical": bool}],
  "declared_entry_count": int, "declared_critical_count": int,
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
                     "credential", "token", "authorization",
                     "env_value", "secret_value"}
ENV_KEY_RE = re.compile(r"^[A-Z][A-Z0-9_]*$")
DIGEST_RE = re.compile(r"@sha256:[0-9a-f]{64}$")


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


def _image_state(image):
    """返回 pinned / unpinned；无 tag 或 latest 不可复现。"""
    text = image.strip()
    if DIGEST_RE.search(text):
        return "pinned"
    tail = text.rsplit("/", 1)[-1]
    if ":" not in tail:
        return "unpinned"
    tag = tail.rsplit(":", 1)[-1]
    if not tag or tag == "latest":
        return "unpinned"
    return "pinned"


def _host_port(port):
    """解析端口声明，返回 (host_port, error|None)。"""
    if _int(port):
        host = port
    elif isinstance(port, str) and re.fullmatch(r"\d+:\d+", port.strip()):
        host = int(port.strip().split(":")[0])
        container = int(port.strip().split(":")[1])
        if not 1 <= container <= 65535:
            return None, "container_port_out_of_range"
    else:
        return None, "port_invalid"
    if not 1 <= host <= 65535:
        return None, "host_port_out_of_range"
    return host, None


def check(receipt):
    base = {"ci_green": False, "cancel_authorized": False, "price": None,
            "entry_count": None, "critical_count": None,
            "host_ports": None}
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

    criticals = 0
    host_ports = {}
    seen = set()
    for entry in entries:
        if not isinstance(entry, dict):
            errors.append("entry_not_object")
            continue
        job_id = entry.get("job_id")
        service_id = entry.get("service_id")
        if not isinstance(job_id, str) or not job_id.strip() \
                or not isinstance(service_id, str) \
                or not service_id.strip():
            errors.append("job_or_service_id_missing")
            continue
        label = job_id + "/" + service_id
        if label in seen:
            errors.append("entry_duplicate:" + label)
        seen.add(label)
        critical = entry.get("critical")
        if not isinstance(critical, bool):
            errors.append("critical_not_bool:" + label)
            critical = False
        if critical:
            criticals += 1
        image = entry.get("image")
        if not isinstance(image, str) or not image.strip():
            errors.append("image_missing:" + label)
        elif _image_state(image) == "unpinned":
            pending.append("image_unpinned_not_reproducible:" + label)
        ports = entry.get("ports")
        if ports is None:
            ports = []
        if not isinstance(ports, list):
            errors.append("ports_not_list:" + label)
            ports = []
        job_ports = host_ports.setdefault(job_id, {})
        for port in ports:
            host, err = _host_port(port)
            if err:
                errors.append(err + ":" + label)
                continue
            if host in job_ports:
                errors.append("host_port_conflict:%s:%d" % (job_id, host))
            job_ports[host] = service_id
            if host < 1024:
                pending.append("privileged_host_port:%s:%d"
                               % (label, host))
        options = entry.get("options")
        if options is not None and not isinstance(options, str):
            errors.append("options_not_string:" + label)
            options = None
        health = entry.get("health_cmd")
        if not isinstance(health, bool):
            errors.append("health_cmd_not_bool:" + label)
            health = False
        in_options = bool(options) and "--health-cmd" in options
        if health and not in_options:
            pending.append("health_cmd_claimed_not_in_options:" + label)
        if in_options and not health:
            pending.append("health_cmd_in_options_not_declared:" + label)
        if critical and not health and not in_options:
            pending.append("critical_service_no_health_cmd:" + label)
        env_keys = entry.get("env_keys")
        if env_keys is None:
            env_keys = []
        if not isinstance(env_keys, list):
            errors.append("env_keys_not_list:" + label)
            env_keys = []
        seen_keys = set()
        for key in env_keys:
            if not isinstance(key, str) or not ENV_KEY_RE.match(key):
                errors.append("env_key_invalid:" + label)
                continue
            if key in seen_keys:
                errors.append("env_key_duplicate:" + label + ":" + key)
            seen_keys.add(key)

    base.update(entry_count=len(entries), critical_count=criticals,
                host_ports={job: sorted(ports)
                            for job, ports in host_ports.items()})
    declared = receipt.get("declared_entry_count")
    if declared is not None and (not _int(declared)
                                 or declared != len(entries)):
        errors.append("declared_entry_count_mismatch")
    declared_c = receipt.get("declared_critical_count")
    if declared_c is not None and (not _int(declared_c)
                                   or declared_c != criticals):
        errors.append("declared_critical_count_mismatch")

    errors, pending = sorted(set(errors)), sorted(set(pending))
    verdict = "invalid" if errors else "pending" if pending else "ok"
    return dict(base, verdict=verdict, errors=errors, pending=pending)


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="CI job services 校验（只本地）")
    ap.add_argument("--fixture", help="services 回执 JSON 路径")
    ap.add_argument("receipt", nargs="?", help="services 回执 JSON 路径")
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
