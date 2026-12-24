#!/usr/bin/env python3
"""Junshi advance check: validate the append-only stage-advance ledger.

军师盲测 v2 推进账本一道闸: stage_check 只验一次 from->to 推进登记,
registry_check 只验总登记册索引; 本件专管历次推进排成的 append-only
账本链本身 (ADVANCE.json): 顺序不跳步/不倒退/不重复, 席位逐阶段
对版, 时刻严格递增, 哈希链防改史/删条/重排, 当前阶段与下一步
(阶段+席位) 派生与声明对版. 只校验, 永不推进/代签/点灯/翻真数.
真数恒报 0/31, price 恒 null. 无账本实件 (现况) -> HOLD_NOT_ADVANCED.
下一步有真实 blocker 时判 HOLD_BLOCKED (明标卡点, 不冒充已推进);
blocker 写占位词判 INVALID. STAGES/ACTORS 与 stage_check 逐字一致,
测试钉死防漂移.

ADVANCE 形态 (主席亲签实件):
{
  "set_id": "junshi-blind-v2",
  "ledger_id": "junshi-blind-v2-advance-<n>",
  "recorded_by": "deeprhys-chair",
  "recorded_at": "ISO时间带时区",
  "entries": [{
    "seq": 1, "from_stage": null, "to_stage": "roles",
    "actor": "deeprhys-chair", "claimed_at": "ISO时间带时区",
    "artifact_file": "ROLES.json", "artifact_hash": "64位小写",
    "prev_entry_hash": "创世全零, 其后链上一条 entry_hash",
    "entry_hash": "本条去 entry_hash 规范 JSON sha256"
  }],
  "declared_current_stage": "<末条 to_stage, 空账本 null>",
  "declared_next_stage": "<紧邻下一阶段, lights 后 null>",
  "declared_next_actor": "<下一阶段固定席位, 无下一步 null>",
  "pending_blockers": [],
  "entries_hash": "entries 规范 JSON sha256",
  "true_number": "0/31", "price": null, "supersedes": null
}
"""
import argparse, hashlib, json, re, sys
from datetime import datetime
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
STAGES = [
    ("roles", "ROLES.json"), ("capability", "CAPABILITY.json"),
    ("authoring_order", "AUTHORING-ORDER.json"),
    ("questions", "questions.json"), ("seal", "SEAL.json"),
    ("dispatch", "DISPATCH.json"), ("submit", "SUBMIT.json"),
    ("unseal", "UNSEAL.json"), ("scores", "scores.json"),
    ("judgement", "judgement.json"), ("lights", "LIGHTS.json"),
]
STAGE_NAMES = [s for s, _ in STAGES]
STAGE_FILE = dict(STAGES)
ACTORS = {
    "roles": "deeprhys-chair", "capability": "deeprhys-chair",
    "authoring_order": "deeprhys-chair", "questions": "liudi-seat",
    "seal": "deeprhys-chair", "dispatch": "deeprhys-chair",
    "submit": "junshi-pipeline", "unseal": "deeprhys-chair",
    "scores": "deeprhys-chair", "judgement": "deeprhys-chair",
    "lights": "deeprhys-chair",
}
GENESIS = "0" * 64
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
ID_RE = re.compile(r"^junshi-blind-v2-advance-[1-9][0-9]*$")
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


def _digest(obj):
    raw = json.dumps(obj, sort_keys=True, separators=(",", ":"),
                     ensure_ascii=False).encode()
    return hashlib.sha256(raw).hexdigest()


def entry_digest(entry):
    return _digest({k: v for k, v in entry.items() if k != "entry_hash"})


def derive(entries):
    """(current_stage, next_stage, next_actor) 纯派生, 不看声明."""
    current = entries[-1]["to_stage"] if entries else None
    if current is None:
        nxt = STAGE_NAMES[0]
    else:
        i = STAGE_NAMES.index(current)
        nxt = STAGE_NAMES[i + 1] if i + 1 < len(STAGE_NAMES) else None
    return current, nxt, (ACTORS[nxt] if nxt else None)


def validate(ledger, registry_present=None):
    """status: VALID_ADVANCE / HOLD_NOT_ADVANCED / HOLD_EMPTY_LEDGER /
    HOLD_BLOCKED / INVALID. registry_present 给了才与登记册对版."""
    base = {"true_number": "0/31", "price": None,
            "flips_true_number": False, "advanced": 0,
            "current_stage": None, "next_stage": STAGE_NAMES[0],
            "next_actor": ACTORS[STAGE_NAMES[0]]}
    if ledger is None:
        return {**base, "status": "HOLD_NOT_ADVANCED", "missing": 3,
                "issues": ["no ADVANCE.json ledger"]}
    if not isinstance(ledger, dict):
        return {**base, "status": "INVALID",
                "issues": ["ledger must be an object"]}
    issues = []
    cred = _cred_keys(ledger)
    if cred:
        issues.append("credential fields rejected: " + ",".join(cred))
    if ledger.get("set_id") != "junshi-blind-v2":
        issues.append("set_id must be junshi-blind-v2")
    if not ID_RE.match(str(ledger.get("ledger_id") or "")):
        issues.append("ledger_id shape invalid")
    if ledger.get("recorded_by") != "deeprhys-chair":
        issues.append("recorded_by must be deeprhys-chair")
    recorded_at = _dt(ledger.get("recorded_at"))
    if recorded_at is None:
        issues.append("recorded_at must carry timezone")
    if ledger.get("true_number") != "0/31":
        issues.append("true_number claim drift, must stay 0/31")
    if ledger.get("price") is not None:
        issues.append("price must be null")
    if ledger.get("synthetic") is True or ledger.get("template") is True:
        issues.append("synthetic/template ledger never counts")
    if ledger.get("voided") is True:
        issues.append("voided set must not advance")
    if ledger.get("lit") is True or ledger.get("flips_true_number") is True:
        issues.append("advance ledger never lights or flips true number")
    if ledger.get("supersedes") is not None and \
            ledger.get("supersedes") == ledger.get("ledger_id"):
        issues.append("supersedes must not self-reference")

    entries = ledger.get("entries")
    if not isinstance(entries, list):
        issues.append("entries must be a list")
        entries = []
    if len(entries) > len(STAGES):
        issues.append("entries exceed 11 stages")

    seen_artifact, prev_hash, prev_claimed = set(), GENESIS, None
    for i, e in enumerate(entries):
        tag = f"entries[{i}]"
        if not isinstance(e, dict):
            issues.append(f"{tag} must be an object")
            continue
        want_to = STAGE_NAMES[i] if i < len(STAGES) else None
        want_from = STAGE_NAMES[i - 1] if i else None
        if e.get("seq") != i + 1:
            issues.append(f"{tag}.seq must be {i + 1} (gap = deleted entry)")
        if e.get("to_stage") != want_to:
            issues.append(f"{tag}.to_stage must be {want_to} (no skip/repeat)")
        if e.get("from_stage") != want_from:
            issues.append(f"{tag}.from_stage must be {want_from}")
        if want_to and e.get("actor") != ACTORS[want_to]:
            issues.append(f"{tag}.actor must be {ACTORS[want_to]}")
        if want_to and e.get("artifact_file") != STAGE_FILE[want_to]:
            issues.append(f"{tag}.artifact_file must be {STAGE_FILE[want_to]}")
        ah = e.get("artifact_hash")
        if not HASH_RE.match(str(ah or "")):
            issues.append(f"{tag}.artifact_hash must be 64 lowercase hex")
        elif ah in seen_artifact:
            issues.append(f"{tag}.artifact_hash duplicates earlier stage")
        else:
            seen_artifact.add(ah)
        if e.get("prev_entry_hash") != prev_hash:
            issues.append(f"{tag}.prev_entry_hash breaks the chain")
        eh = e.get("entry_hash")
        if not HASH_RE.match(str(eh or "")):
            issues.append(f"{tag}.entry_hash must be 64 lowercase hex")
        elif eh != entry_digest(e):
            issues.append(f"{tag}.entry_hash does not recompute")
        claimed = _dt(e.get("claimed_at"))
        if claimed is None:
            issues.append(f"{tag}.claimed_at must carry timezone")
        else:
            if prev_claimed is not None and claimed <= prev_claimed:
                issues.append(f"{tag}.claimed_at must strictly increase")
            if recorded_at is not None and claimed > recorded_at:
                issues.append(f"{tag}.claimed_at after recorded_at")
            prev_claimed = claimed
        prev_hash = eh if isinstance(eh, str) else prev_hash

    # 派生只认合法前缀; 链坏时 current 退回已核前缀口径
    good = 0
    for i, e in enumerate(entries):
        if isinstance(e, dict) and e.get("to_stage") == STAGE_NAMES[i]:
            good = i + 1
        else:
            break
    current, nxt, nxt_actor = derive(entries[:good])

    if "declared_current_stage" in ledger and \
            ledger.get("declared_current_stage") != current:
        issues.append("declared_current_stage drifts from derived")
    if "declared_next_stage" in ledger and \
            ledger.get("declared_next_stage") != nxt:
        issues.append("declared_next_stage drifts from derived")
    if "declared_next_actor" in ledger and \
            ledger.get("declared_next_actor") != nxt_actor:
        issues.append("declared_next_actor drifts from derived")
    if "entries_hash" in ledger and ledger.get("entries_hash") != _digest(entries):
        issues.append("entries_hash does not recompute")
    if registry_present is not None and \
            list(registry_present) != STAGE_NAMES[:len(entries)]:
        issues.append("registry present prefix drifts from advance ledger")

    blockers = ledger.get("pending_blockers", [])
    if not isinstance(blockers, list):
        issues.append("pending_blockers must be a list")
        blockers = []
    for b in blockers:
        if not isinstance(b, str) or not b.strip() or PLACEHOLDER_RE.match(b.strip()):
            issues.append("pending_blockers must be real, not placeholder")

    out = {**base, "advanced": good, "current_stage": current,
           "next_stage": nxt, "next_actor": nxt_actor, "issues": issues}
    if issues:
        return {**out, "status": "INVALID"}
    if not entries:
        return {**out, "status": "HOLD_EMPTY_LEDGER",
                "issues": ["ledger recorded but zero advances"]}
    if blockers and nxt is not None:
        return {**out, "status": "HOLD_BLOCKED", "blockers": blockers}
    return {**out, "status": "VALID_ADVANCE"}


def _load(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--ledger", default=str(ROOT / "ADVANCE.json"))
    ap.add_argument("--registry", default=None,
                    help="REGISTRY.json path for present-prefix cross-check")
    args = ap.parse_args(argv)
    try:
        ledger = _load(args.ledger) if Path(args.ledger).exists() else None
        registry_present = None
        if args.registry:
            reg = _load(args.registry)
            registry_present = [e["stage"] for e in reg.get("entries", [])
                                if isinstance(e, dict) and e.get("present")]
    except (OSError, ValueError) as exc:
        print(f"unreadable: {exc}", file=sys.stderr)
        return 2
    result = validate(ledger, registry_present=registry_present)
    print(json.dumps(result, ensure_ascii=False, sort_keys=True))
    return 0 if result["status"] == "VALID_ADVANCE" else 1


if __name__ == "__main__":
    raise SystemExit(main())
