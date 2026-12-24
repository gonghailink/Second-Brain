#!/usr/bin/env python3
"""Junshi stage check: validate one stage-advance claim. Local only.

军师盲测 v2 单步推进一道闸: 全链 11 阶段 (roles -> capability ->
authoring_order -> questions -> seal -> dispatch -> submit -> unseal
-> scores -> judgement -> lights) 每一步只能从紧邻前一阶段推进,
只校验推进登记本身, 永不代签/代答/代判/点灯/翻真数. 真数恒报
0/31, price 恒 null. 无推进登记实件 (现况) -> HOLD_NOT_STAGED.

与既有件分工 (不重复):
- registry_check 管全链总登记册索引 (present 前缀/哈希/磁盘互证),
  本件只管一次 from_stage -> to_stage 推进合不合法, 给了登记册
  才与之对版 (前置须恰为已登记前缀, 已登记到 to_stage 判重复推进);
- capability/ready/promote/signing/seal/dispatch/submit/unseal/
  score/judge/lights 各管本阶段内容过不过闸, 本件不看内容,
  只看顺序/席位/时序/前置清单/blocker: 内容没过闸的阶段就算
  推进登记 VALID 也不等于该阶段已过闸, 更 != 点灯/翻真数;
- 每阶段只许固定席位推进 (出题 liudi-seat / 交卷 junshi-pipeline /
  其余 deeprhys-chair), 代推进判错, 同人两角作废开 v3 的口径不变.
有真实 blocker 时判 HOLD_BLOCKED (明标卡点, 不冒充已推进);
blocker 写占位词判 INVALID. STAGES 与 registry_check 逐字一致,
测试钉死防漂移 (入仓改名时两件同步).

STAGE 形态 (推进方亲签实件):
{
  "set_id": "junshi-blind-v2",
  "stage_id": "junshi-blind-v2-stage-<n>",
  "from_stage": "<紧邻前一阶段, 首步 roles 时 null>",
  "to_stage": "<本次推进到的阶段>",
  "actor": "<该阶段固定席位>",
  "claimed_at": "ISO时间带时区",
  "artifact_file": "<to_stage 对应实件名>",
  "artifact_hash": "64位小写",
  "prev_artifact_hash": "<from_stage 实件哈希, 首步 null>",
  "prev_recorded_at": "<from_stage 登记时刻, 首步 null>",
  "prerequisite_stages": ["<to_stage 之前全部阶段, 顺序写死>"],
  "blockers": [],
  "true_number": "0/31", "price": null, "supersedes": null
}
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
STAGE_FILE = dict(STAGES)
ACTORS = {
    "roles": "deeprhys-chair",
    "capability": "deeprhys-chair",
    "authoring_order": "deeprhys-chair",
    "questions": "liudi-seat",
    "seal": "deeprhys-chair",
    "dispatch": "deeprhys-chair",
    "submit": "junshi-pipeline",
    "unseal": "deeprhys-chair",
    "scores": "deeprhys-chair",
    "judgement": "deeprhys-chair",
    "lights": "deeprhys-chair",
}
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
ID_RE = re.compile(r"^junshi-blind-v2-stage-[1-9][0-9]*$")
PLACEHOLDER_RE = re.compile(
    r"^(todo|tbd|pending|待定|待补|占位|xxx+|\.+|-+)$", re.I)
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


def next_stage(stage):
    """stage 之后紧邻阶段; None 表示首步之前, lights 之后为 None."""
    if stage is None:
        return STAGE_NAMES[0]
    i = STAGE_NAMES.index(stage)
    return STAGE_NAMES[i + 1] if i + 1 < len(STAGE_NAMES) else None


def validate(claim, registry_present=None, artifact=None):
    """status: VALID_STAGE / HOLD_NOT_STAGED / HOLD_BLOCKED / INVALID.
    registry_present: 登记册 present 阶段列表 (给了才对版);
    artifact: {sha256, bytes} 实件摘要 (给了才与 artifact_hash 对版)."""
    base = {"true_number": "0/31", "price": None,
            "flips_true_number": False, "from_stage": None,
            "to_stage": None, "next_stage": None, "next_actor": None,
            "blocker_count": 0}
    if not claim:
        return {"status": "HOLD_NOT_STAGED", "missing": 3,
                "errors": ["no STAGE advance claim (not staged)"],
                **base}
    errors = []
    for kp in _cred_keys(claim):
        errors.append(f"credential field forbidden: {kp}")
    if "price" in claim and claim.get("price") is not None:
        errors.append("price must be null")
    if claim.get("true_number") != "0/31":
        errors.append("true_number must be 0/31 (stage never flips)")
    if claim.get("flips_true_number") is True:
        errors.append("stage claim must not claim flips_true_number")
    if claim.get("lit") is True or claim.get("lights") is True:
        errors.append("stage claim must not claim lit "
                      "(lights_check owns lighting)")
    if claim.get("_template") is True or claim.get("template") is True:
        errors.append("template must not masquerade as stage claim")
    if claim.get("synthetic") is True:
        errors.append("synthetic stage claim never counts")
    if claim.get("voided") is True:
        errors.append("voided set stage claim must not advance (open v3)")
    if claim.get("set_id") != "junshi-blind-v2":
        errors.append("set_id mismatch")
    if not ID_RE.match(str(claim.get("stage_id") or "")):
        errors.append("stage_id must be junshi-blind-v2-stage-<n>")
    if claim.get("supersedes") == claim.get("stage_id") \
            and claim.get("stage_id"):
        errors.append("supersedes must not reference itself")

    if "from_stage" not in claim:
        errors.append("from_stage must be declared (null for first step)")
    from_stage = claim.get("from_stage")
    to_stage = claim.get("to_stage")
    if from_stage is not None and from_stage not in STAGE_NAMES:
        errors.append(f"from_stage {from_stage} unknown")
        from_stage = None
    if to_stage not in STAGE_NAMES:
        errors.append(f"to_stage {to_stage} unknown")
        to_stage = None
    expected_to = next_stage(from_stage) \
        if (from_stage is None or from_stage in STAGE_NAMES) else None
    if to_stage is not None and expected_to is None:
        errors.append("no stage after lights (chain complete, "
                      "no further advance)")
    elif to_stage is not None and to_stage != expected_to:
        errors.append(f"advance {from_stage} -> {to_stage} is not a "
                      f"single step (next is {expected_to}; no skip, "
                      "no backward, no repeat)")

    if to_stage is not None:
        if claim.get("actor") != ACTORS[to_stage]:
            errors.append(f"actor must be {ACTORS[to_stage]} for "
                          f"{to_stage} (no proxy advance)")
        if claim.get("artifact_file") != STAGE_FILE[to_stage]:
            errors.append(f"artifact_file must be {STAGE_FILE[to_stage]}")
        prereq = STAGE_NAMES[:STAGE_NAMES.index(to_stage)]
        if claim.get("prerequisite_stages") != prereq:
            errors.append("prerequisite_stages drift vs fixed order "
                          f"(must be {prereq})")
    if not HASH_RE.match(str(claim.get("artifact_hash") or "")):
        errors.append("artifact_hash must be 64-char lowercase sha256")

    claimed_dt = _dt(claim.get("claimed_at"))
    if claimed_dt is None:
        errors.append("claimed_at must be ISO with timezone")
    if from_stage is None:
        if claim.get("prev_artifact_hash") is not None:
            errors.append("first step prev_artifact_hash must be null")
        if claim.get("prev_recorded_at") is not None:
            errors.append("first step prev_recorded_at must be null")
    else:
        prev_hash = claim.get("prev_artifact_hash")
        if not HASH_RE.match(str(prev_hash or "")):
            errors.append("prev_artifact_hash must be 64-char lowercase")
        elif prev_hash == claim.get("artifact_hash"):
            errors.append("artifact_hash duplicates prev stage "
                          "(copy masquerade across stages)")
        prev_dt = _dt(claim.get("prev_recorded_at"))
        if prev_dt is None:
            errors.append("prev_recorded_at must be ISO with timezone")
        elif claimed_dt is not None and claimed_dt <= prev_dt:
            errors.append("claimed_at not after prev_recorded_at "
                          "(order/merging masquerade)")

    blockers = claim.get("blockers")
    if not isinstance(blockers, list):
        errors.append("blockers must be a list (empty to advance)")
        blockers = []
    for b in blockers:
        if not isinstance(b, str) or not b.strip() \
                or PLACEHOLDER_RE.match(b.strip()):
            errors.append("blocker must be a real named blocker, "
                          "not a placeholder")

    if registry_present is not None and to_stage is not None:
        prereq = STAGE_NAMES[:STAGE_NAMES.index(to_stage)]
        if to_stage in registry_present:
            errors.append(f"{to_stage} already registered present "
                          "(duplicate advance)")
        elif list(registry_present) != prereq:
            errors.append("registry present prefix drift vs "
                          "prerequisites (advance only from the "
                          "registered frontier)")
    if artifact is not None:
        if claim.get("artifact_hash") != artifact.get("sha256"):
            errors.append("artifact_hash drift vs artifact file "
                          "(stop, re-claim)")

    nxt = next_stage(to_stage) if to_stage else None
    out = {**base, "from_stage": from_stage, "to_stage": to_stage,
           "next_stage": nxt,
           "next_actor": ACTORS[nxt] if nxt else None,
           "blocker_count": len(blockers)}
    if errors:
        return {"status": "INVALID", "errors": errors, **out}
    if blockers:
        return {"status": "HOLD_BLOCKED",
                "errors": [f"blocked: {b}" for b in blockers], **out}
    return {"status": "VALID_STAGE", "errors": [], **out}


def _registry_present(path):
    """读登记册 present 前缀; 无登记册返回 [] (首步 roles 可推进,
    其余步会因前置漂移判错). 只读 present 名单, 不代判登记册本身
    (那是 registry_check 的事, 调用方先验登记册)."""
    p = Path(path)
    if not p.exists():
        return []
    reg = json.loads(p.read_text())
    return [e["stage"] for e in reg.get("entries") or []
            if isinstance(e, dict) and e.get("status") == "present"]


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("--stage", default=str(ROOT / "STAGE.json"))
    p.add_argument("--registry",
                   help="REGISTRY.json to cross-check the frontier")
    p.add_argument("--artifact",
                   help="artifact file to cross-check artifact_hash")
    p.add_argument("--json", action="store_true")
    a = p.parse_args(argv)
    sp = Path(a.stage)
    if not sp.exists():
        report = validate(None)
        print(json.dumps(report, ensure_ascii=False) if a.json
              else f"{report['status']} missing={report['missing']} "
                   f"true={report['true_number']}")
        return 1
    try:
        claim = json.loads(sp.read_text())
        present = _registry_present(a.registry) if a.registry else None
        artifact = None
        if a.artifact:
            raw = Path(a.artifact).read_bytes()
            artifact = {"sha256": hashlib.sha256(raw).hexdigest(),
                        "bytes": len(raw)}
    except Exception as e:
        print(f"READ_ERROR {e}")
        return 2
    report = validate(claim, present, artifact)
    if a.json:
        print(json.dumps(report, ensure_ascii=False, indent=1))
    else:
        print(f"{report['status']} {report['from_stage']} -> "
              f"{report['to_stage']} next={report['next_stage']} "
              f"blockers={report['blocker_count']} "
              f"errors={len(report['errors'])} "
              f"true={report['true_number']}")
        for e in report["errors"]:
            print(" -", e)
    return 0 if report["status"] == "VALID_STAGE" else 1


if __name__ == "__main__":
    sys.exit(main())
