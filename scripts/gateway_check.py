#!/usr/bin/env python3
"""备份 gateway 版本探针回执只读校验（图纸行:备份，只本地只读）。

承 VERSION-APPROVAL 与 manifest 口径：gateway 探不到写 null 并明标
unreachable 不猜；探到了才可填 gateway_version。本件只校验探针
回执快照，不联网、不探活、不读凭证、不改 manifest。
回执形态写死：{checked_at, status, gateway_version, source,
http_status, probe_method, latency_ms, error_kind, note}。
reachable 须版本 X.Y.Z + source=probe + HTTP 200 + 只读方法；
unreachable 须版本 null + source=unreachable + error_kind 明标，
不许拿旧版本或猜测冒充探到。可选 --manifest 与清单
gateway_version/source 互证；--expected-version 单源期望对版，
不符 DRIFT；--as-of/--max-age-hours 查回执新鲜度（未给不臆测）。
白名单外字段判错只报字段名不回显值，防凭证混入回执。
synthetic 回执永不计真。退出码 0=过 1=校验错/DRIFT 2=读不了。
校验过 != 已探活 != 已填 manifest != 已部署 != 翻证（真数仍 0/4）。
"""
import argparse, json, re, sys
from datetime import datetime
from pathlib import Path

VER_RE = re.compile(r"^\d+\.\d+\.\d+$")
FIELDS = {"checked_at", "status", "gateway_version", "source",
          "http_status", "probe_method", "latency_ms",
          "error_kind", "note"}
OPTIONAL = {"synthetic"}
METHODS = {"GET", "HEAD", "MCP_PING"}
ERROR_KINDS = {"dns", "connect", "timeout", "tls", "http", "unknown"}


def _is_int(v):
    return isinstance(v, int) and not isinstance(v, bool)


def _parse_time(v):
    if not isinstance(v, str) or not v.strip():
        return None
    try:
        return datetime.fromisoformat(v.strip().replace("Z", "+00:00"))
    except ValueError:
        return None


def check_gateway(receipt, manifest=None, expected_version=None,
                  as_of=None, max_age_hours=None):
    """receipt/manifest 为 dict；as_of 为带时区 datetime 或 None。"""
    errors, drift = [], False
    if not isinstance(receipt, dict):
        return {"ok": False, "errors": ["gateway 回执须为对象"],
                "drift": False, "status": None, "gateway_version": None,
                "synthetic_not_counted": False}
    extra = sorted(set(receipt) - FIELDS - OPTIONAL)
    if extra:
        errors.append(f"多出白名单外字段 {extra}，疑含凭证，判错不回显值")
    missing = sorted(FIELDS - set(receipt))
    if missing:
        errors.append(f"缺字段 {missing}，回执不齐不算探针证据")
    synthetic = receipt.get("synthetic") is True
    if "synthetic" in receipt and not isinstance(receipt["synthetic"], bool):
        errors.append("synthetic 须布尔")
    checked = _parse_time(receipt.get("checked_at"))
    if checked is None:
        errors.append("checked_at 须 ISO 时间")
    elif checked.tzinfo is None:
        errors.append("checked_at 须带时区，不靠猜")
        checked = None
    if as_of is not None and checked is not None:
        if checked > as_of:
            errors.append("checked_at 晚于 as_of，疑时钟/回执错位停手")
            drift = True
        elif max_age_hours is not None:
            age_h = (as_of - checked).total_seconds() / 3600
            if age_h > max_age_hours:
                errors.append(f"回执已 {age_h:.1f}h，超新鲜度上限 {max_age_hours}h，旧探针不冒充现况")
                drift = True
    status = receipt.get("status")
    version = receipt.get("gateway_version")
    source = receipt.get("source")
    http = receipt.get("http_status")
    method = receipt.get("probe_method")
    latency = receipt.get("latency_ms")
    error_kind = receipt.get("error_kind")
    note = receipt.get("note")
    if method not in METHODS:
        errors.append(f"probe_method 须只读方法 {sorted(METHODS)}，写方法探针判错")
    if latency is not None and (not _is_int(latency) or latency < 0):
        errors.append("latency_ms 须非负整数或 null")
    if status == "reachable":
        if not isinstance(version, str) or not VER_RE.match(version):
            errors.append("reachable 须 gateway_version X.Y.Z 实探版本，未知不填")
            version = None
        if source != "probe":
            errors.append("reachable 须 source=probe，旧值/猜测不算探到")
        if http != 200 or isinstance(http, bool):
            errors.append("reachable 须 http_status=200")
        if error_kind is not None:
            errors.append("reachable 时 error_kind 须 null，不自相矛盾")
        if expected_version is not None and version is not None \
                and version != expected_version:
            errors.append(f"DRIFT gateway_version={version} 与期望 {expected_version} 不符，停步查单源")
            drift = True
    elif status == "unreachable":
        if version is not None:
            errors.append("unreachable 时 gateway_version 须 null，不猜不填旧版")
        if source != "unreachable":
            errors.append("unreachable 须 source=unreachable 明标")
        if error_kind not in ERROR_KINDS:
            errors.append(f"unreachable 须 error_kind 明标 {sorted(ERROR_KINDS)}")
        if http is not None and (not _is_int(http) or http == 200):
            errors.append("unreachable 时 http_status 须 null 或非 200 整数")
        if not isinstance(note, str) or not note.strip():
            errors.append("unreachable 须 note 写明探不到，不静默")
        version = None
    else:
        errors.append("status 只许 reachable/unreachable，不猜中间态")
        version = None
    if manifest is not None:
        if not isinstance(manifest, dict):
            errors.append("manifest 须为对象才可互证")
        elif status == "reachable" and version is not None:
            if manifest.get("gateway_version") != version:
                errors.append("manifest.gateway_version 与探针实探版本不一致")
                drift = True
            if manifest.get("gateway_version_source") == "unreachable":
                errors.append("探针 reachable 而 manifest 标 unreachable，口径矛盾")
                drift = True
        elif status == "unreachable":
            if manifest.get("gateway_version") is not None:
                errors.append("探针 unreachable 而 manifest 填了版本，疑猜测/旧值")
                drift = True
            if manifest.get("gateway_version_source") != "unreachable":
                errors.append("探针 unreachable 时 manifest 须明标 unreachable")
                drift = True
    ok = not errors and not synthetic
    if synthetic:
        errors.append("synthetic 回执永不计真探针")
    return {"ok": ok, "errors": errors, "drift": drift,
            "status": status if status in ("reachable", "unreachable") else None,
            "gateway_version": version,
            "manifest_checked": manifest is not None,
            "synthetic_not_counted": synthetic}


def _load(path):
    raw = sys.stdin.read() if path == "-" else Path(path).read_text(encoding="utf-8")
    return json.loads(raw)


def main(argv=None):
    ap = argparse.ArgumentParser(description="gateway 探针回执只读校验，不联网不探活")
    ap.add_argument("receipt", help="探针回执 JSON 路径，- 为 stdin")
    ap.add_argument("--manifest", help="manifest JSON，与 gateway 字段互证")
    ap.add_argument("--expected-version", help="期望 gateway_version（单源传入）")
    ap.add_argument("--as-of", help="新鲜度基准 ISO 带时区")
    ap.add_argument("--max-age-hours", type=float, help="回执最大年龄小时")
    a = ap.parse_args(argv)
    try:
        receipt = _load(a.receipt)
        manifest = _load(a.manifest) if a.manifest else None
        as_of = _parse_time(a.as_of) if a.as_of else None
        if a.as_of and (as_of is None or as_of.tzinfo is None):
            raise ValueError("--as-of 须带时区 ISO")
        if a.max_age_hours is not None and a.max_age_hours < 0:
            raise ValueError("--max-age-hours 须非负")
    except (OSError, ValueError) as e:
        print(f"READ_ERROR {e}")
        return 2
    r = check_gateway(receipt, manifest, a.expected_version,
                      as_of, a.max_age_hours)
    print(json.dumps(r, ensure_ascii=False))
    return 0 if r["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
