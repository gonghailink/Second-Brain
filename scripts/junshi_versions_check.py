#!/usr/bin/env python3
"""Junshi versions history check: validate VERSIONS registries over time.

军师盲测 v2 版本谱系一道闸: junshi_releases_check 管发布登记(谁批谁发),
本件专管版本号谱系本身——每类实件(11 阶段)版本严格 semver 只进不退,
不许降版/倒填/同版换 id 重用, 每类恰一现行版且必须派生为最高未撤版,
草稿只能是比现行更高的下一版, 大版本跳升必须标 breaking 并写迁移说明,
supersedes 链逐版相扣, 已登记版本不许消失/改口, 撤版(yanked)留痕不隐藏。
旧册有草稿是历史常态, 只最新册有草稿报 PENDING_VERSIONS_HISTORY。
只校验, 永不发布/撤版/点灯/翻真数: VALID_VERSIONS_HISTORY != 已上线,
真数恒报 0/31 (无登记实件 -> HOLD_NOT_RECORDED), price 恒 null.

输入: {"set_id": "junshi-blind-v2", "registries": [<VERSIONS 册>, ...],
  "true_number": "0/31", "price": null}
VERSIONS 册: {"set_id", "registry_id": "junshi-blind-v2-versions-<n>",
  "declared_at", "declared_by": "deeprhys-chair", "versions": [{
    "version_id": "junshi-version-<n>", "artifact_kind": <11阶段>,
    "version": "1.2.3", "status": "draft|current|superseded|yanked",
    "changelog", "breaking_change": bool, "migration_note",
    "supersedes_version": "1.2.2"|null, "artifact_hash": <sha256>,
    "introduced_by", "introduced_at", "yanked_reason"}],
  "declared_versions", "declared_current", "declared_kinds",
  "current_versions": {<kind>: <version>}, "registry_hash",
  "true_number": "0/31", "price": null}
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import blocker_check as bc
import ledger_check as lc

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
REG_NUM_RE = re.compile(r"^junshi-blind-v2-versions-([1-9][0-9]*)$")
VID_RE = re.compile(r"^junshi-version-[1-9][0-9]*$")
SEMVER_RE = re.compile(r"^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$")
TOP_KEYS = {"set_id", "registries", "true_number", "price",
            "synthetic", "flips_true_number"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by",
            "versions", "declared_versions", "declared_current",
            "declared_kinds", "current_versions", "registry_hash",
            "true_number", "price", "synthetic", "flips_true_number"}
ENTRY_KEYS = {"version_id", "artifact_kind", "version", "status",
              "changelog", "breaking_change", "migration_note",
              "supersedes_version", "artifact_hash", "introduced_by",
              "introduced_at", "yanked_reason"}
STATUSES = {"draft", "current", "superseded", "yanked"}
IMMUTABLE = ("artifact_kind", "version", "changelog", "breaking_change",
             "migration_note", "supersedes_version", "artifact_hash",
             "introduced_by", "introduced_at")
ALLOWED = {
    "draft": {"draft", "current", "superseded", "yanked"},
    "current": {"current", "superseded", "yanked"},
    "superseded": {"superseded"},
    "yanked": {"yanked"},
}


def canon_hash(obj, drop="registry_hash"):
    body = {k: v for k, v in obj.items() if k != drop}
    return hashlib.sha256(json.dumps(
        body, ensure_ascii=False, sort_keys=True,
        separators=(",", ":")).encode()).hexdigest()


def _text(v):
    return (isinstance(v, str) and v.strip()
            and not bc.PLACEHOLDER_RE.match(v.strip()))


def _semver(v):
    m = SEMVER_RE.match(str(v or ""))
    return tuple(int(x) for x in m.groups()) if m else None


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
        errors.append("registry_id must be junshi-blind-v2-versions-<n>")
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
    vers = reg.get("versions")
    if not isinstance(vers, list):
        errors.append("versions must be a list")
        vers = []
    ids, kind_ver, hashes = set(), set(), set()
    by_kind = {}
    for r in vers:
        if not isinstance(r, dict):
            errors.append("version entry not object")
            continue
        vid = r.get("version_id")
        tag = vid if isinstance(vid, str) else "?"
        extra = set(r) - ENTRY_KEYS
        if extra:
            errors.append(f"{tag}: unknown fields {sorted(extra)}")
        if not VID_RE.match(str(vid or "")):
            errors.append(f"{tag}: version_id must be junshi-version-<n>")
        if vid in ids:
            errors.append(f"{tag}: duplicate version_id")
        ids.add(vid)
        kind = r.get("artifact_kind")
        if kind not in bc.STAGES:
            errors.append(f"{tag}: artifact_kind must be a stage")
        sv = _semver(r.get("version"))
        if sv is None:
            errors.append(f"{tag}: version must be strict semver x.y.z "
                          "(no v prefix/leading zero/prerelease)")
        kv = (kind, r.get("version"))
        if kv in kind_ver:
            errors.append(f"{tag}: duplicate artifact_kind+version {kv} "
                          "(version never reused)")
        kind_ver.add(kv)
        if not _text(r.get("changelog")):
            errors.append(f"{tag}: changelog missing/placeholder")
        if not isinstance(r.get("breaking_change"), bool):
            errors.append(f"{tag}: breaking_change must be bool")
        elif r["breaking_change"] and not _text(r.get("migration_note")):
            errors.append(f"{tag}: breaking_change needs migration_note")
        if not lc.HASH_RE.match(str(r.get("artifact_hash") or "")):
            errors.append(f"{tag}: artifact_hash must be sha256")
        elif r["artifact_hash"] in hashes:
            errors.append(f"{tag}: artifact_hash reused by another version")
        hashes.add(r.get("artifact_hash"))
        st = r.get("status")
        if st not in STATUSES:
            errors.append(f"{tag}: bad status {st!r}")
            continue
        if r.get("introduced_by") not in bc.OWNERS:
            errors.append(f"{tag}: introduced_by must be a known seat")
        intro = lc._dt(r.get("introduced_at"))
        if intro is None:
            errors.append(f"{tag}: introduced_at must be ISO with timezone")
        elif declared and intro > declared:
            errors.append(f"{tag}: introduced_at after declared_at")
        if st == "draft":
            pending.append(f"{tag}:draft")
        if st == "yanked" and not _text(r.get("yanked_reason")):
            errors.append(f"{tag}: yanked needs yanked_reason (kept, "
                          "never hidden)")
        if st != "yanked" and r.get("yanked_reason"):
            errors.append(f"{tag}: yanked_reason without yanked status")
        if kind in bc.STAGES and sv is not None:
            by_kind.setdefault(kind, []).append(r)
    derived_current = {}
    for kind, rows in by_kind.items():
        rows_sorted = sorted(rows, key=lambda r: _semver(r["version"]))
        # 登记顺序即谱系顺序: 同类版本在册内必须严格递增, 不许倒填
        seq = [_semver(r["version"]) for r in rows]
        if seq != sorted(seq) or len(set(seq)) != len(seq):
            errors.append(f"{kind}: versions must be listed strictly "
                          "increasing (no downgrade/backfill)")
        prev = None
        for r in rows_sorted:
            want_sup = prev["version"] if prev else None
            if r.get("supersedes_version") != want_sup:
                errors.append(f"{r['version_id']}: supersedes_version "
                              f"must be {want_sup!r} (chain扣紧)")
            if prev and _semver(r["version"])[0] > _semver(prev["version"])[0] \
                    and r.get("breaking_change") is not True:
                errors.append(f"{r['version_id']}: major bump must set "
                              "breaking_change")
            prev = r
        live = [r for r in rows_sorted if r["status"] != "yanked"]
        currents = [r for r in rows if r["status"] == "current"]
        non_draft_live = [r for r in live if r["status"] != "draft"]
        if non_draft_live:
            if len(currents) != 1:
                errors.append(f"{kind}: exactly one current version "
                              f"required, got {len(currents)}")
            else:
                top = non_draft_live[-1]
                if currents[0]["version_id"] != top["version_id"]:
                    errors.append(f"{kind}: current must be highest "
                                  f"non-yanked version {top['version']}")
                else:
                    derived_current[kind] = top["version"]
            for r in rows:
                if r["status"] == "draft" and currents and \
                        _semver(r["version"]) <= _semver(currents[0]["version"]):
                    errors.append(f"{r['version_id']}: draft must be "
                                  "higher than current (next version only)")
        elif currents:
            errors.append(f"{kind}: current without live version")
    counts = {"declared_versions": len(vers),
              "declared_current": sum(1 for r in vers if isinstance(r, dict)
                                      and r.get("status") == "current"),
              "declared_kinds": len(by_kind)}
    for k, v in counts.items():
        if reg.get(k) != v:
            errors.append(f"{k} declared {reg.get(k)!r} != derived {v}")
    if reg.get("current_versions") != derived_current:
        errors.append(f"current_versions declared "
                      f"{reg.get('current_versions')!r} != derived "
                      f"{derived_current!r}")
    status = "invalid" if errors else ("pending" if pending else "valid")
    return {"status": status, "errors": errors, "pending": pending}


def validate(payload, as_of=None):
    """VALID/PENDING_VERSIONS_HISTORY / HOLD_NOT_RECORDED / INVALID."""
    base = {"true_number": "0/31", "price": None,
            "flips_true_number": False, "recorded": False}
    if payload is None:
        return {**base, "status": "HOLD_NOT_RECORDED",
                "errors": ["no versions history (not recorded)"]}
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
        for r in reg.get("versions") or []:
            if not isinstance(r, dict) or not VID_RE.match(
                    str(r.get("version_id") or "")):
                continue
            cur[r["version_id"]] = r
            kv = (r.get("artifact_kind"), r.get("version"))
            if kv in seen_kv and seen_kv[kv] != r["version_id"]:
                errors.append(f"{r['version_id']}: artifact_kind+version "
                              f"{kv} already registered as {seen_kv[kv]}")
            seen_kv.setdefault(kv, r["version_id"])
        for vid, old in seen.items():
            if vid not in cur:
                errors.append(f"{vid}: version disappeared in "
                              f"registry[{i}] (never delete a version "
                              "registration)")
                continue
            new = cur[vid]
            for k in IMMUTABLE:
                if new.get(k) != old.get(k):
                    errors.append(f"{vid}: {k} changed across registries")
            if new.get("status") not in ALLOWED.get(old.get("status"), set()):
                errors.append(f"{vid}: status {old.get('status')} -> "
                              f"{new.get('status')} not allowed")
            if old.get("yanked_reason") and \
                    new.get("yanked_reason") != old.get("yanked_reason"):
                errors.append(f"{vid}: yanked_reason revoked/changed")
        seen.update(cur)
    if errors:
        return {**base, "status": "INVALID", "errors": errors}
    last_pending = pending_by_reg[-1] if pending_by_reg else []
    last = regs[-1].get("versions") or []
    out = {**base, "registries": len(regs),
           "versions_seen": len(seen),
           "versions": len(last),
           "current_versions": regs[-1].get("current_versions") or {},
           "superseded": sum(1 for r in last
                             if r.get("status") == "superseded"),
           "yanked": sum(1 for r in last if r.get("status") == "yanked"),
           "old_pending_registries": sum(1 for p in pending_by_reg[:-1] if p),
           "errors": []}
    if last_pending:
        return {**out, "status": "PENDING_VERSIONS_HISTORY",
                "pending": last_pending}
    return {**out, "status": "VALID_VERSIONS_HISTORY", "pending": []}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--history", default=str(ROOT / "VERSIONS-HISTORY.json"))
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
    return 0 if res["status"] == "VALID_VERSIONS_HISTORY" else 1


if __name__ == "__main__":
    sys.exit(main())
