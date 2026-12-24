#!/usr/bin/env python3
"""Junshi releases history check: validate a series of RELEASES registries.

军师盲测 v2 发布登记册历史一道闸: 无单册 release_check 在案, 本件
自带单册校验并专管多册排成的历史——册号/声明时刻只进不退, 已登记
发布不许消失, 身份字段(标题/实件类别/版本/哈希/字节/制备席与时刻)
不许改口, 状态只许向前(draft->approved->released->superseded,
withdrawn 为终态), 已写下的批准/发布/取代/撤回回执不许改写,
同实件同版本不许换 id 重发。旧册有未发布是历史常态, 只最新册
未发布才报 PENDING_RELEASES_HISTORY。只校验, 永不发布/批准/撤回/
点灯/翻真数: VALID_RELEASES_HISTORY != 已发布, 真数恒报 0/31
(现况无登记实件 -> HOLD_NOT_RECORDED), price 恒 null.

输入形态: {"set_id": "junshi-blind-v2",
  "registries": [<RELEASES 册>, ...] (按时间序),
  "true_number": "0/31", "price": null}
RELEASES 册: {"set_id", "registry_id": "junshi-blind-v2-releases-<n>",
  "declared_at", "declared_by": "deeprhys-chair", "releases": [{
    "release_id": "junshi-release-<n>", "title", "artifact_kind": <11阶段>,
    "version": "1.2.3", "artifact_hash": <sha256>, "artifact_bytes": >0,
    "status": "draft|approved|released|superseded|withdrawn",
    "prepared_by", "prepared_at", "approved_by", "approved_at",
    "released_at", "superseded_by", "withdrawn_reason", "evidence_hash"}],
  "declared_releases", "declared_released", "declared_open",
  "registry_hash", "true_number": "0/31", "price": null}
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import blocker_check as bc
import ledger_check as lc

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
REG_NUM_RE = re.compile(r"^junshi-blind-v2-releases-([1-9][0-9]*)$")
RID_RE = re.compile(r"^junshi-release-[1-9][0-9]*$")
VER_RE = re.compile(r"^[0-9]+(\.[0-9]+){0,3}$")
TOP_KEYS = {"set_id", "registries", "true_number", "price",
            "synthetic", "flips_true_number"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by",
            "releases", "declared_releases", "declared_released",
            "declared_open", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number"}
ENTRY_KEYS = {"release_id", "title", "artifact_kind", "version",
              "artifact_hash", "artifact_bytes", "status", "prepared_by",
              "prepared_at", "approved_by", "approved_at", "released_at",
              "superseded_by", "withdrawn_reason", "evidence_hash"}
STATUSES = {"draft", "approved", "released", "superseded", "withdrawn"}
OPEN_STATUSES = {"draft", "approved"}
IMMUTABLE = ("title", "artifact_kind", "version", "artifact_hash",
             "artifact_bytes", "prepared_by", "prepared_at")
RECEIPTS = ("approved_by", "approved_at", "released_at", "superseded_by",
            "withdrawn_reason", "evidence_hash")
ALLOWED = {
    "draft": {"draft", "approved", "withdrawn"},
    "approved": {"approved", "released", "withdrawn"},
    "released": {"released", "superseded", "withdrawn"},
    "superseded": {"superseded"},
    "withdrawn": {"withdrawn"},
}


def canon_hash(obj, drop="registry_hash"):
    body = {k: v for k, v in obj.items() if k != drop}
    return hashlib.sha256(json.dumps(
        body, ensure_ascii=False, sort_keys=True,
        separators=(",", ":")).encode()).hexdigest()


def _text(v):
    return (isinstance(v, str) and v.strip()
            and not bc.PLACEHOLDER_RE.match(v.strip()))


def check_registry(reg, as_of=None):
    """单册校验: 返回 {status: valid|pending|invalid, errors, pending}."""
    errors, pending = [], []
    if not isinstance(reg, dict):
        return {"status": "invalid", "errors": ["registry not object"],
                "pending": []}
    extra = set(reg) - REG_KEYS
    if extra:
        errors.append(f"unknown registry fields: {sorted(extra)}")
    if reg.get("set_id") != "junshi-blind-v2":
        errors.append("set_id must be junshi-blind-v2")
    if not REG_NUM_RE.match(str(reg.get("registry_id") or "")):
        errors.append("registry_id must be junshi-blind-v2-releases-<n>")
    declared = lc._dt(reg.get("declared_at"))
    if declared is None:
        errors.append("declared_at must be ISO with timezone")
    now = as_of or datetime.now(timezone.utc)
    if isinstance(now, str):
        now = lc._dt(now)
    if declared and now and declared > now + timedelta(minutes=5):
        errors.append("declared_in_future")
    if reg.get("declared_by") != "deeprhys-chair":
        errors.append("declared_by must be deeprhys-chair")
    if reg.get("true_number") != "0/31":
        errors.append("true_number must stay 0/31")
    if reg.get("price") is not None:
        errors.append("price must be null")
    if reg.get("synthetic"):
        errors.append("synthetic registry never counts")
    if reg.get("flips_true_number"):
        errors.append("flips_true_number claim rejected")
    if reg.get("registry_hash") != canon_hash(reg):
        errors.append("registry_hash mismatch (registry changed口)")
    rels = reg.get("releases")
    if not isinstance(rels, list):
        errors.append("releases must be a list")
        rels = []
    ids, kind_ver = set(), set()
    for r in rels:
        if not isinstance(r, dict):
            errors.append("release entry not object")
            continue
        rid = r.get("release_id")
        tag = rid if isinstance(rid, str) else "?"
        extra = set(r) - ENTRY_KEYS
        if extra:
            errors.append(f"{tag}: unknown fields {sorted(extra)}")
        if not RID_RE.match(str(rid or "")):
            errors.append(f"{tag}: release_id must be junshi-release-<n>")
        if rid in ids:
            errors.append(f"{tag}: duplicate release_id")
        ids.add(rid)
        if not _text(r.get("title")):
            errors.append(f"{tag}: title missing/placeholder")
        if r.get("artifact_kind") not in bc.STAGES:
            errors.append(f"{tag}: artifact_kind must be a stage")
        if not VER_RE.match(str(r.get("version") or "")):
            errors.append(f"{tag}: version must be numeric dotted")
        kv = (r.get("artifact_kind"), r.get("version"))
        if kv in kind_ver:
            errors.append(f"{tag}: duplicate artifact_kind+version {kv}")
        kind_ver.add(kv)
        if not lc.HASH_RE.match(str(r.get("artifact_hash") or "")):
            errors.append(f"{tag}: artifact_hash must be sha256")
        b = r.get("artifact_bytes")
        if not isinstance(b, int) or isinstance(b, bool) or b <= 0:
            errors.append(f"{tag}: artifact_bytes must be positive int")
        st = r.get("status")
        if st not in STATUSES:
            errors.append(f"{tag}: bad status {st!r}")
            continue
        if r.get("prepared_by") not in bc.OWNERS:
            errors.append(f"{tag}: prepared_by must be a known seat")
        prep = lc._dt(r.get("prepared_at"))
        if prep is None:
            errors.append(f"{tag}: prepared_at must be ISO with timezone")
        elif declared and prep > declared:
            errors.append(f"{tag}: prepared_at after declared_at")
        appr, rel_at = lc._dt(r.get("approved_at")), lc._dt(r.get("released_at"))
        if st == "draft":
            if any(r.get(k) for k in RECEIPTS):
                errors.append(f"{tag}: draft carries approval/release receipts")
            pending.append(f"{tag}:draft")
        if st in ("approved", "released", "superseded"):
            if r.get("approved_by") not in bc.OWNERS:
                errors.append(f"{tag}: approved_by must be a known seat")
            if r.get("approved_by") == r.get("prepared_by"):
                errors.append(f"{tag}: approver must differ from preparer")
            if appr is None or (prep and appr < prep):
                errors.append(f"{tag}: approved_at missing/before prepared_at")
        if st == "approved":
            if r.get("released_at"):
                errors.append(f"{tag}: approved but carries released_at")
            pending.append(f"{tag}:approved_not_released")
        if st in ("released", "superseded"):
            if rel_at is None or (appr and rel_at < appr):
                errors.append(f"{tag}: released_at missing/before approved_at")
            if declared and rel_at and rel_at > declared:
                errors.append(f"{tag}: released_at after declared_at")
            if not lc.HASH_RE.match(str(r.get("evidence_hash") or "")):
                errors.append(f"{tag}: released needs evidence_hash sha256")
        if st == "superseded":
            sb = r.get("superseded_by")
            if not RID_RE.match(str(sb or "")) or sb == rid:
                errors.append(f"{tag}: superseded_by must be another release")
        elif r.get("superseded_by"):
            errors.append(f"{tag}: superseded_by without superseded status")
        if st == "withdrawn" and not _text(r.get("withdrawn_reason")):
            errors.append(f"{tag}: withdrawn needs withdrawn_reason")
        if st != "withdrawn" and r.get("withdrawn_reason"):
            errors.append(f"{tag}: withdrawn_reason without withdrawn status")
    for r in rels:
        if isinstance(r, dict) and r.get("status") == "superseded":
            if r.get("superseded_by") not in ids:
                errors.append(f"{r.get('release_id')}: superseded_by "
                              "not in registry")
    counts = {"declared_releases": len(rels),
              "declared_released": sum(1 for r in rels if isinstance(r, dict)
                                       and r.get("status") == "released"),
              "declared_open": sum(1 for r in rels if isinstance(r, dict)
                                   and r.get("status") in OPEN_STATUSES)}
    for k, v in counts.items():
        if reg.get(k) != v:
            errors.append(f"{k} declared {reg.get(k)!r} != derived {v}")
    status = "invalid" if errors else ("pending" if pending else "valid")
    return {"status": status, "errors": errors, "pending": pending}


def validate(payload, as_of=None):
    """VALID/PENDING_RELEASES_HISTORY / HOLD_NOT_RECORDED / INVALID."""
    base = {"true_number": "0/31", "price": None,
            "flips_true_number": False, "recorded": False}
    if payload is None:
        return {**base, "status": "HOLD_NOT_RECORDED",
                "errors": ["no releases history (not recorded)"]}
    if not isinstance(payload, dict):
        return {**base, "status": "INVALID", "errors": ["payload not object"]}
    errors = []
    cred = lc._cred_keys(payload)
    if cred:
        errors.append(f"credential fields present: {sorted(cred)}")
    extra = set(payload) - TOP_KEYS
    if extra:
        errors.append(f"unknown top fields: {sorted(extra)}")
    if payload.get("set_id") != "junshi-blind-v2":
        errors.append("set_id must be junshi-blind-v2")
    if payload.get("true_number") != "0/31":
        errors.append("true_number must stay 0/31 (history never flips)")
    if payload.get("price") is not None:
        errors.append("price must be null")
    if payload.get("synthetic"):
        errors.append("synthetic history never counts")
    if payload.get("flips_true_number"):
        errors.append("flips_true_number claim rejected")
    regs = payload.get("registries")
    if not isinstance(regs, list) or not regs:
        errors.append("registries must be a non-empty list")
        regs = []
    now = as_of or datetime.now(timezone.utc)
    if isinstance(now, str):
        now = lc._dt(now)
    prev_num, prev_declared, seen, seen_kv = None, None, {}, {}
    pending_by_reg = []
    for i, reg in enumerate(regs):
        if not isinstance(reg, dict):
            errors.append(f"registry[{i}] not object")
            pending_by_reg.append([])
            continue
        declared = lc._dt(reg.get("declared_at"))
        if declared and now and declared > now + timedelta(minutes=5):
            errors.append(f"registry[{i}] declared_in_future")
        # 单册以其声明时刻为 as_of 校验: 旧册不因年代久远判错
        res = check_registry(reg, as_of=declared or now)
        if res["status"] == "invalid":
            errors.append(f"registry[{i}] invalid: {res['errors']}")
        pending_by_reg.append(res.get("pending") or [])
        m = REG_NUM_RE.match(str(reg.get("registry_id") or ""))
        num = int(m.group(1)) if m else None
        if prev_num is not None and num is not None and num <= prev_num:
            errors.append(f"registry[{i}] number not increasing")
        prev_num = num if num is not None else prev_num
        if (prev_declared is not None and declared is not None
                and declared <= prev_declared):
            errors.append(f"registry[{i}] declared_at not increasing")
        prev_declared = declared or prev_declared
        cur = {}
        for r in reg.get("releases") or []:
            if not isinstance(r, dict) or not RID_RE.match(
                    str(r.get("release_id") or "")):
                continue
            cur[r["release_id"]] = r
            kv = (r.get("artifact_kind"), r.get("version"))
            if kv in seen_kv and seen_kv[kv] != r["release_id"]:
                errors.append(f"{r['release_id']}: artifact_kind+version "
                              f"{kv} already released as {seen_kv[kv]}")
            seen_kv.setdefault(kv, r["release_id"])
        for rid, old in seen.items():
            if rid not in cur:
                errors.append(f"{rid}: release disappeared in "
                              f"registry[{i}] (never delete a release "
                              "registration)")
                continue
            new = cur[rid]
            for k in IMMUTABLE:
                if new.get(k) != old.get(k):
                    errors.append(f"{rid}: {k} changed across registries")
            if new.get("status") not in ALLOWED.get(old.get("status"), set()):
                errors.append(f"{rid}: status {old.get('status')} -> "
                              f"{new.get('status')} not allowed")
            for k in RECEIPTS:
                if old.get(k) and new.get(k) != old.get(k):
                    errors.append(f"{rid}: receipt {k} revoked/changed")
        seen.update(cur)
    if errors:
        return {**base, "status": "INVALID", "errors": errors}
    last_pending = pending_by_reg[-1] if pending_by_reg else []
    last = regs[-1].get("releases") or []
    out = {**base, "registries": len(regs),
           "releases_seen": len(seen),
           "releases": len(last),
           "released": sum(1 for r in last if r.get("status") == "released"),
           "superseded": sum(1 for r in last
                             if r.get("status") == "superseded"),
           "withdrawn": sum(1 for r in last
                            if r.get("status") == "withdrawn"),
           "old_pending_registries": sum(1 for p in pending_by_reg[:-1] if p),
           "errors": []}
    if last_pending:
        return {**out, "status": "PENDING_RELEASES_HISTORY",
                "pending": last_pending}
    return {**out, "status": "VALID_RELEASES_HISTORY", "pending": []}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--history", default=str(ROOT / "RELEASES-HISTORY.json"))
    ap.add_argument("--as-of")
    a = ap.parse_args(argv)
    try:
        payload = (json.loads(Path(a.history).read_text(encoding="utf-8"))
                   if Path(a.history).exists() else None)
        res = validate(payload, as_of=a.as_of)
    except (OSError, ValueError) as e:
        print(json.dumps({"status": "UNREADABLE", "error": str(e),
                          "true_number": "0/31", "price": None}))
        return 2
    print(json.dumps(res, ensure_ascii=False, sort_keys=True))
    return 0 if res["status"] == "VALID_RELEASES_HISTORY" else 1


if __name__ == "__main__":
    sys.exit(main())
