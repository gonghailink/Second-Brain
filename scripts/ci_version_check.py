#!/usr/bin/env python3
"""CI 工具/Action 版本钉版校验（图纸行:CI，只本地）。

与 tag_check（发布标签本身）、release_check（v* run 未被取消）、
ref_check（refs 清单）、run/job/step（回执本身）分工：本件专管
一轮 CI 里用到的版本钉没钉死——Action 的 uses 引用须钉到完整
40 位 sha 或完整 semver（@main/@latest/@v4 大版本浮动标签判
floating，不冒充钉版）、已知弃用大版本（node16 时代的
checkout/setup-*/artifact/cache 旧大版本）判 deprecated、sha 钉版
缺 resolved_version 无法核弃用判 pending 不冒充已核、运行时
（node/python 等）声明版本须与实测 observed 对版（声明 20 只认
20.x，声明 latest/lts/* 浮动判错）、observed 低于调用方给的
minimum_version 判 below_minimum、同名工具声明冲突判错、声明
计数与派生对版。版本钉死 != CI 全绿 != 已授权 cancel != 已处置，
永不联网、永不 cancel、永不改 workflow。合成永不计，凭证字段
整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "head_sha": "40hex小写",
  "entries": [
    {"name": "actions/checkout", "kind": "action",
     "declared_ref": "40hex|v4.2.2", "resolved_version": "v4.2.2"},
    {"name": "node", "kind": "runtime", "declared_version": "22",
     "observed_version": "22.11.0", "minimum_version": "20"}],
  "declared_action_count": int, "declared_runtime_count": int,
  "declared_pinned_count": int, "declared_floating_count": int,
  "synthetic": false, "price": null}
退出 0 全部钉版且达下限 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import re
import sys
from datetime import datetime
from pathlib import Path

SHA_RE = re.compile(r"^[0-9a-f]{40}$")
ZERO = "0" * 40
SEMVER_RE = re.compile(
    r"^v?(0|[1-9][0-9]*)(?:\.(0|[1-9][0-9]*))?"
    r"(?:\.(0|[1-9][0-9]*))?(?:-([0-9A-Za-z.-]+))?$")
FULL_SEMVER_RE = re.compile(
    r"^v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)"
    r"(?:-([0-9A-Za-z.-]+))?$")
FLOATING_REFS = {"main", "master", "latest", "head", "stable",
                 "lts", "lts/*", "*", "x", "current"}
# node16 时代弃用大版本下限（低于此大版本判 deprecated）：
# checkout/setup-node/cache v4 起 node20，setup-python v5 起 node20，
# upload/download-artifact v4 起 node20 且旧版已被平台停用。
DEPRECATED_BELOW = {
    "actions/checkout": 4,
    "actions/setup-node": 4,
    "actions/setup-python": 5,
    "actions/setup-go": 5,
    "actions/setup-java": 4,
    "actions/cache": 4,
    "actions/upload-artifact": 4,
    "actions/download-artifact": 4,
}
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


def _parse_version(value):
    """返回 (parts_tuple, specified_len, prerelease|None) 或 None。"""
    if not isinstance(value, str):
        return None
    m = SEMVER_RE.match(value.strip())
    if not m:
        return None
    given = [g for g in m.groups()[:3] if g is not None]
    parts = tuple(int(g) for g in given) + (0,) * (3 - len(given))
    return parts, len(given), m.group(4)


def _version_key(parsed):
    parts, _, pre = parsed
    # prerelease 低于同号正式版
    return parts + ((0,) if pre else (1,))


def _matches_declared(declared, observed):
    """声明 22 只认 22.x；声明 22.11 只认 22.11.x；完整版须逐字等。"""
    d, o = _parse_version(declared), _parse_version(observed)
    if d is None or o is None:
        return None
    if d[2] or o[2]:
        return declared.strip().lstrip("v") == \
            observed.strip().lstrip("v")
    return d[0][:d[1]] == o[0][:d[1]]


def check(receipt):
    errors, pending = [], []
    out = {"verdict": "fail", "errors": errors, "pending": pending,
           "action_count": 0, "runtime_count": 0, "pinned_count": 0,
           "floating_count": 0, "deprecated": [], "below_minimum": [],
           "ci_green": False, "cancel_authorized": False,
           "price": None}
    if not isinstance(receipt, dict):
        errors.append("receipt_not_object")
        return out
    if _has_credential(receipt):
        errors.append("credential_field_present")
        return out
    if receipt.get("price") is not None:
        errors.append("price_not_null")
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

    entries = receipt.get("entries")
    if not isinstance(entries, list) or not entries:
        pending.append("no_version_entries")
        entries = entries if isinstance(entries, list) else []

    seen = {}
    for i, e in enumerate(entries):
        tag = f"entries[{i}]"
        if not isinstance(e, dict):
            errors.append(f"{tag}_not_object")
            continue
        name, kind = e.get("name"), e.get("kind")
        if not isinstance(name, str) or not name.strip():
            errors.append(f"{tag}_name_invalid")
            continue
        name = name.strip()
        if kind not in ("action", "runtime"):
            errors.append(f"{name}_kind_invalid")
            continue
        declared = e.get("declared_ref") if kind == "action" \
            else e.get("declared_version")
        key = (kind, name.lower())
        if key in seen and seen[key] != declared:
            errors.append(f"{name}_conflicting_declared")
        seen.setdefault(key, declared)

        if kind == "action":
            out["action_count"] += 1
            ref = declared.strip() if isinstance(declared, str) else ""
            pinned = False
            effective = None
            if SHA_RE.match(ref) and ref != ZERO:
                pinned = True
                effective = e.get("resolved_version")
                if effective is None:
                    pending.append(f"{name}_sha_pin_unresolved")
            elif FULL_SEMVER_RE.match(ref):
                pinned = True
                effective = ref
                resolved = e.get("resolved_version")
                if resolved is not None and \
                        _matches_declared(ref, resolved) is not True:
                    errors.append(f"{name}_resolved_mismatch")
            elif ref.lower() in FLOATING_REFS or \
                    re.match(r"^v[0-9]+$", ref) or \
                    re.match(r"^v[0-9]+\.[0-9]+$", ref):
                out["floating_count"] += 1
                errors.append(f"{name}_floating_ref")
                effective = e.get("resolved_version") or ref
            else:
                errors.append(f"{name}_declared_ref_invalid")
            if pinned:
                out["pinned_count"] += 1
            floor = DEPRECATED_BELOW.get(name.lower())
            if floor is not None and effective is not None:
                parsed = _parse_version(
                    effective if isinstance(effective, str) else "")
                if parsed is None:
                    errors.append(f"{name}_effective_version_invalid")
                elif parsed[0][0] < floor:
                    out["deprecated"].append(name)
                    errors.append(f"{name}_deprecated_major")
        else:
            out["runtime_count"] += 1
            declared_v = declared.strip() \
                if isinstance(declared, str) else ""
            observed = e.get("observed_version")
            if declared_v.lower() in FLOATING_REFS or \
                    declared_v.lower().startswith("lts"):
                out["floating_count"] += 1
                errors.append(f"{name}_floating_declared")
            elif _parse_version(declared_v) is None:
                errors.append(f"{name}_declared_version_invalid")
            else:
                out["pinned_count"] += 1
            if observed is None:
                pending.append(f"{name}_observed_missing")
            elif _parse_version(observed) is None:
                errors.append(f"{name}_observed_version_invalid")
            else:
                if declared_v.lower() not in FLOATING_REFS and \
                        _matches_declared(declared_v, observed) \
                        is not True:
                    errors.append(f"{name}_observed_mismatch")
                minimum = e.get("minimum_version")
                if minimum is not None:
                    mp, op = _parse_version(minimum), \
                        _parse_version(observed)
                    if mp is None:
                        errors.append(f"{name}_minimum_invalid")
                    elif _version_key(op) < _version_key(mp):
                        out["below_minimum"].append(name)
                        errors.append(f"{name}_below_minimum")

    for field, derived in (
            ("declared_action_count", out["action_count"]),
            ("declared_runtime_count", out["runtime_count"]),
            ("declared_pinned_count", out["pinned_count"]),
            ("declared_floating_count", out["floating_count"])):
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
        description="CI 工具/Action 版本钉版校验（只本地）")
    ap.add_argument("--fixture", help="版本回执 JSON 路径")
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
