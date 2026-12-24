#!/usr/bin/env python3
"""Junshi registry check: validate the master artifact registry. Local only.

军师盲测 v2 全链总登记册一道闸: 把散在各阶段的实件 (ROLES ->
CAPABILITY -> 开工令 -> 题面 -> SEAL -> DISPATCH -> SUBMIT ->
UNSEAL -> scores -> judgement -> LIGHTS) 登记成一张有序索引,
只校验登记本身, 永不代签/代判/点灯/翻真数. 真数恒报 0/31,
price 恒 null. 无登记实件 (现况) -> HOLD_NOT_REGISTERED.

与既有件分工 (不重复):
- capability_check 管 31 能力格登记冻结, 本件只登记 CAPABILITY.json
  这一件在不在链上, 不看格内容;
- ready/promote/signing 管 ROLES 晋升与 READY 判定, 本件只登记
  ROLES.json 实件哈希/字节/时刻, 不代判 READY;
- seal/dispatch/submit/unseal/score/judge/lights 各管本阶段内容,
  本件专管跨阶段顺序: 不许跳步、不许倒序登记、不许抄哈希冒充
  另一阶段实件、不许登记了磁盘上没有的件 (给了 --verify-root 时),
  也不许磁盘上有实件却不登记 (未登记实件漂移).
登记有效 != 任一阶段已过闸, 更 != 点灯/翻真数; 翻数须主席亲手
落账本. 入仓注意: 仓内已有语义线 scripts/registry_check.py,
本件入仓须改名 (如 scripts/junshi_registry_check.py) 防撞名.

REGISTRY 形态 (主席亲签实件):
{
  "set_id": "junshi-blind-v2",
  "registry_id": "junshi-blind-v2-registry-<n>",
  "registered_by": "deeprhys-chair", "registered_at": "ISO时间带时区",
  "entries": [
    {"stage": "roles", "file": "ROLES.json", "status": "present",
     "sha256": "64位小写", "bytes": 正整数, "recorded_at": "ISO带时区"},
    {"stage": "capability", "file": "CAPABILITY.json",
     "status": "absent", "sha256": null, "bytes": null,
     "recorded_at": null},
    ... 恰 11 条, 顺序写死 STAGES, present 须为前缀 (不跳步)
  ],
  "entries_hash": "entries 规范 JSON sha256",
  "declared_present_count": <present 条数>,
  "declared_current_stage": "<最后 present 阶段或 null>",
  "true_number": "0/31", "price": null, "supersedes": null
}
格宇宙 (capability) 排在开工令之前: 先冻结 31 格再出题,
防判定后挪格凑点灯.
"""
import argparse, hashlib, json, re, sys
from datetime import datetime
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
STAGES = [
    ("roles", "ROLES.json"),
    ("capability", "CAPABILITY.json"),
    ("authoring_order", "AUTHORING-ORDER.json"),
    ("questions", "questions.json"),
    ("seal", "SEAL.json"),
    ("dispatch", "DISPATCH.json"),
    ("submit", "SUBMIT.json"),
    ("unseal", "UNSEAL.json"),
    ("scores", "scores.json"),
    ("judgement", "judgement.json"),
    ("lights", "LIGHTS.json"),
]
STAGE_NAMES = [s for s, _ in STAGES]
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
ID_RE = re.compile(r"^junshi-blind-v2-registry-[1-9][0-9]*$")
CRED_KEYS = {"api_key", "apikey", "token", "secret", "password",
             "credential", "credentials", "private_key", "access_token",
             "refresh_token", "authorization", "cookie", "session"}


def _cred_keys(obj, path=""):
    found = []
    if isinstance(obj, dict):
        for k, v in obj.items():
            kp = f"{path}.{k}" if path else str(k)
            if str(k).lower() in CRED_KEYS:
                found.append(kp)
            found += _cred_keys(v, kp)
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            found += _cred_keys(v, f"{path}[{i}]")
    return found


def _dt(x):
    if not isinstance(x, str) or not x.strip():
        return None
    try:
        d = datetime.fromisoformat(x.strip().replace("Z", "+00:00"))
    except ValueError:
        return None
    return d if d.tzinfo is not None else None


def entries_hash(entries):
    raw = json.dumps(entries, sort_keys=True, separators=(",", ":"),
                     ensure_ascii=False).encode()
    return hashlib.sha256(raw).hexdigest()


def validate(registry, disk=None):
    """status: VALID_REGISTRY / HOLD_NOT_REGISTERED /
    HOLD_EMPTY_REGISTRY / INVALID. disk: {stage: {sha256, bytes}}
    只含磁盘上真实存在的阶段件, 给了才与登记互证."""
    base = {"true_number": "0/31", "price": None,
            "flips_true_number": False, "present_count": 0,
            "current_stage": None, "stage_total": len(STAGES)}
    if not registry:
        return {"status": "HOLD_NOT_REGISTERED", "missing": 3,
                "errors": ["no REGISTRY registration (not registered)"],
                **base}
    errors = []
    for kp in _cred_keys(registry):
        errors.append(f"credential field forbidden: {kp}")
    if "price" in registry and registry.get("price") is not None:
        errors.append("price must be null")
    if registry.get("true_number") != "0/31":
        errors.append("true_number must be 0/31 (registry never flips)")
    if registry.get("flips_true_number") is True:
        errors.append("registry must not claim flips_true_number")
    if registry.get("_template") is True or registry.get("template") is True:
        errors.append("template must not masquerade as registry")
    if registry.get("synthetic") is True:
        errors.append("synthetic registry never counts")
    if registry.get("voided") is True:
        errors.append("voided set registry must not advance (open v3)")
    if registry.get("set_id") != "junshi-blind-v2":
        errors.append("set_id mismatch")
    if not ID_RE.match(str(registry.get("registry_id") or "")):
        errors.append("registry_id must be junshi-blind-v2-registry-<n>")
    if registry.get("supersedes") == registry.get("registry_id") \
            and registry.get("registry_id"):
        errors.append("supersedes must not reference itself")
    if registry.get("registered_by") != "deeprhys-chair":
        errors.append("registered_by must be deeprhys-chair (chair only)")
    reg_dt = _dt(registry.get("registered_at"))
    if reg_dt is None:
        errors.append("registered_at must be ISO with timezone")

    entries = registry.get("entries")
    if not isinstance(entries, list):
        errors.append("entries must be a list")
        entries = []
    if len(entries) != len(STAGES):
        errors.append(f"entries must be exactly {len(STAGES)} stages")
    if not HASH_RE.match(str(registry.get("entries_hash") or "")):
        errors.append("entries_hash must be 64-char lowercase sha256")
    elif entries and registry["entries_hash"] != entries_hash(entries):
        errors.append("entries_hash drift vs entries (stop, re-register)")

    present, seen_absent, hashes, last_dt = [], False, {}, None
    for i, (stage, fname) in enumerate(STAGES):
        e = entries[i] if i < len(entries) else None
        if not isinstance(e, dict):
            errors.append(f"entries[{i}] ({stage}) must be an object")
            continue
        if e.get("stage") != stage:
            errors.append(f"entries[{i}].stage {e.get('stage')} != {stage} "
                          "(stage order is fixed, no reorder/unknown)")
        if e.get("file") != fname:
            errors.append(f"{stage}.file must be {fname}")
        status = e.get("status")
        if status not in ("present", "absent"):
            errors.append(f"{stage}.status must be present or absent")
            continue
        if status == "absent":
            seen_absent = True
            for k in ("sha256", "bytes", "recorded_at"):
                if e.get(k) is not None:
                    errors.append(f"{stage} absent but {k} filled "
                                  "(no invented artifact)")
            continue
        # present
        if seen_absent:
            errors.append(f"{stage} present after absent stage "
                          "(skipped stage, chain must be a prefix)")
        present.append(stage)
        if not HASH_RE.match(str(e.get("sha256") or "")):
            errors.append(f"{stage}.sha256 must be 64-char lowercase")
        elif e["sha256"] in hashes:
            errors.append(f"{stage}.sha256 duplicates {hashes[e['sha256']]} "
                          "(copy masquerade across stages)")
        else:
            hashes[e["sha256"]] = stage
        b = e.get("bytes")
        if not isinstance(b, int) or isinstance(b, bool) or b <= 0:
            errors.append(f"{stage}.bytes must be a positive integer")
        dt = _dt(e.get("recorded_at"))
        if dt is None:
            errors.append(f"{stage}.recorded_at must be ISO with timezone")
        else:
            if last_dt is not None and dt <= last_dt:
                errors.append(f"{stage}.recorded_at not after previous "
                              "stage (order/merging masquerade)")
            last_dt = dt
            if reg_dt is not None and dt > reg_dt:
                errors.append(f"{stage}.recorded_at after registered_at "
                              "(registered before artifact existed)")

    current = present[-1] if present else None
    if registry.get("declared_present_count") != len(present):
        errors.append("declared_present_count drift vs entries")
    if registry.get("declared_current_stage") != current:
        errors.append("declared_current_stage drift vs entries")

    if disk is not None:
        by_stage = {e.get("stage"): e for e in entries
                    if isinstance(e, dict)}
        for stage, _ in STAGES:
            e, d = by_stage.get(stage) or {}, disk.get(stage)
            if e.get("status") == "present" and d is None:
                errors.append(f"{stage} registered present but file "
                              "missing on disk (phantom registration)")
            elif e.get("status") == "present" and d is not None:
                if e.get("sha256") != d.get("sha256"):
                    errors.append(f"{stage}.sha256 drift vs disk file")
                if e.get("bytes") != d.get("bytes"):
                    errors.append(f"{stage}.bytes drift vs disk file")
            elif e.get("status") == "absent" and d is not None:
                errors.append(f"{stage} file on disk but registered "
                              "absent (unregistered artifact drift)")

    out = {**base, "present_count": len(present), "current_stage": current}
    if errors:
        return {"status": "INVALID", "errors": errors, **out}
    if not present:
        return {"status": "HOLD_EMPTY_REGISTRY",
                "errors": ["registry present but zero stage artifacts "
                           "(no progress claimed)"], **out}
    return {"status": "VALID_REGISTRY", "errors": [], **out}


def _disk(root):
    disk = {}
    for stage, fname in STAGES:
        p = Path(root) / fname
        if p.is_file():
            raw = p.read_bytes()
            disk[stage] = {"sha256": hashlib.sha256(raw).hexdigest(),
                           "bytes": len(raw)}
    return disk


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("--registry", default=str(ROOT / "REGISTRY.json"))
    p.add_argument("--verify-root",
                   help="directory to cross-check stage files on disk")
    p.add_argument("--json", action="store_true")
    a = p.parse_args(argv)
    rp = Path(a.registry)
    if not rp.exists():
        report = validate(None)
        print(json.dumps(report, ensure_ascii=False) if a.json
              else f"{report['status']} missing={report['missing']} "
                   f"true={report['true_number']}")
        return 1
    try:
        registry = json.loads(rp.read_text())
        disk = _disk(a.verify_root) if a.verify_root else None
    except Exception as e:
        print(f"READ_ERROR {e}")
        return 2
    report = validate(registry, disk)
    if a.json:
        print(json.dumps(report, ensure_ascii=False, indent=1))
    else:
        print(f"{report['status']} present={report['present_count']}/"
              f"{report['stage_total']} current={report['current_stage']} "
              f"errors={len(report['errors'])} true={report['true_number']}")
        for e in report["errors"]:
            print(" -", e)
    return 0 if report["status"] == "VALID_REGISTRY" else 1


if __name__ == "__main__":
    sys.exit(main())
