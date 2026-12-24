#!/usr/bin/env python3
"""Junshi changelog history check: validate CHANGELOG registries over time.

军师盲测 v2 变更日志一道闸: junshi_versions_check 管版本谱系(哪版现行),
junshi_releases_check 管发布登记(谁批谁发), 本件专管变更条目本身——
每条变更按 Keep-a-Changelog 六类(added/changed/deprecated/removed/
fixed/security)登记, 未发布(unreleased)条目不许冒充已发布, 已发布条目
须带版本号/发布时刻/证据哈希, removed 必标 breaking 并写迁移说明,
写错的条目不许悄悄改口/删除, 只能新增 corrects_change_id 订正条目
或 retracted 撤回留痕。旧册有未发布条目是历史常态, 只最新册有未发布
报 PENDING_CHANGELOG_HISTORY。只校验, 永不发布/撤回/点灯/翻真数:
VALID_CHANGELOG_HISTORY != 已上线, 真数恒报 0/31 (无登记实件 ->
HOLD_NOT_RECORDED), price 恒 null.

输入: {"set_id": "junshi-blind-v2", "registries": [<CHANGELOG 册>, ...],
  "true_number": "0/31", "price": null}
CHANGELOG 册: {"set_id", "registry_id": "junshi-blind-v2-changelog-<n>",
  "declared_at", "declared_by": "deeprhys-chair", "entries": [{
    "change_id": "junshi-change-<n>", "artifact_kind": <11阶段>,
    "category": "added|changed|deprecated|removed|fixed|security",
    "summary", "status": "unreleased|released|retracted",
    "version": "1.2.3"|null, "breaking_change": bool, "migration_note",
    "corrects_change_id": "junshi-change-<n>"|null,
    "evidence_hash": <sha256>|null, "recorded_by", "recorded_at",
    "released_at", "retract_reason"}],
  "declared_entries", "declared_released", "declared_unreleased",
  "declared_retracted", "declared_kinds", "declared_by_category",
  "latest_versions": {<kind>: <version>}, "registry_hash",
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
REG_NUM_RE = re.compile(r"^junshi-blind-v2-changelog-([1-9][0-9]*)$")
CID_RE = re.compile(r"^junshi-change-([1-9][0-9]*)$")
SEMVER_RE = re.compile(r"^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$")
TOP_KEYS = {"set_id", "registries", "true_number", "price",
            "synthetic", "flips_true_number"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by",
            "entries", "declared_entries", "declared_released",
            "declared_unreleased", "declared_retracted", "declared_kinds",
            "declared_by_category", "latest_versions", "registry_hash",
            "true_number", "price", "synthetic", "flips_true_number"}
ENTRY_KEYS = {"change_id", "artifact_kind", "category", "summary",
              "status", "version", "breaking_change", "migration_note",
              "corrects_change_id", "evidence_hash", "recorded_by",
              "recorded_at", "released_at", "retract_reason"}
CATEGORIES = {"added", "changed", "deprecated", "removed", "fixed",
              "security"}
STATUSES = {"unreleased", "released", "retracted"}
# 身份字段跨册不许改口; version/released_at 只许 unreleased->released 时
# 一次赋定, retract_reason 只许撤回时一次写下 (见 validate 转移校验)
IMMUTABLE = ("artifact_kind", "category", "summary", "breaking_change",
             "migration_note", "corrects_change_id",
             "recorded_by", "recorded_at")
ALLOWED = {
    "unreleased": {"unreleased", "released", "retracted"},
    "released": {"released", "retracted"},
    "retracted": {"retracted"},
}


def canon_hash(obj, drop="registry_hash"):
    body = {k: v for k, v in obj.items() if k != drop}
    return hashlib.sha256(json.dumps(
        body, ensure_ascii=False, sort_keys=True,
        separators=(",", ":")).encode()).hexdigest()


def _text(v):
    return (isinstance(v, str) and len(v.strip()) >= 8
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
        errors.append("registry_id must be junshi-blind-v2-changelog-<n>")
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
    entries = reg.get("entries")
    if not isinstance(entries, list):
        errors.append("entries must be a list")
        entries = []
    if not entries:
        pending.append("no_entries")
    ids, summaries, corrected = set(), set(), set()
    by_id = {}
    prev_num, prev_recorded = None, None
    kind_top = {}  # kind -> 已见最高已发布版本 (防倒填旧版条目)
    for r in entries:
        if not isinstance(r, dict):
            errors.append("changelog entry not object")
            continue
        cid = r.get("change_id")
        tag = cid if isinstance(cid, str) else "?"
        extra = set(r) - ENTRY_KEYS
        if extra:
            errors.append(f"{tag}: unknown fields {sorted(extra)}")
        m = CID_RE.match(str(cid or ""))
        if not m:
            errors.append(f"{tag}: change_id must be junshi-change-<n>")
        else:
            num = int(m.group(1))
            if prev_num is not None and num <= prev_num:
                errors.append(f"{tag}: change_id numbers must be listed "
                              "strictly increasing")
            prev_num = num
        if cid in ids:
            errors.append(f"{tag}: duplicate change_id")
        ids.add(cid)
        kind = r.get("artifact_kind")
        if kind not in bc.STAGES:
            errors.append(f"{tag}: artifact_kind must be a stage")
        cat = r.get("category")
        if cat not in CATEGORIES:
            errors.append(f"{tag}: category must be one of "
                          f"{sorted(CATEGORIES)}")
        if not _text(r.get("summary")):
            errors.append(f"{tag}: summary missing/too short/placeholder")
        dup_key = (kind, cat, str(r.get("summary") or "").strip(),
                   r.get("version"))
        if dup_key in summaries:
            errors.append(f"{tag}: duplicate change (same kind/category/"
                          "summary/version registered twice)")
        summaries.add(dup_key)
        if not isinstance(r.get("breaking_change"), bool):
            errors.append(f"{tag}: breaking_change must be bool")
        elif r["breaking_change"] and not _text(r.get("migration_note")):
            errors.append(f"{tag}: breaking_change needs migration_note")
        if cat == "removed" and r.get("breaking_change") is not True:
            errors.append(f"{tag}: removed must set breaking_change")
        if cat in ("removed", "deprecated") and \
                not _text(r.get("migration_note")):
            errors.append(f"{tag}: {cat} needs migration_note "
                          "(users must know where it went)")
        st = r.get("status")
        if st not in STATUSES:
            errors.append(f"{tag}: bad status {st!r}")
            continue
        if r.get("recorded_by") not in bc.OWNERS:
            errors.append(f"{tag}: recorded_by must be a known seat")
        recorded = lc._dt(r.get("recorded_at"))
        if recorded is None:
            errors.append(f"{tag}: recorded_at must be ISO with timezone")
        else:
            if declared and recorded > declared:
                errors.append(f"{tag}: recorded_at after declared_at")
            if prev_recorded and recorded < prev_recorded:
                errors.append(f"{tag}: entries must be listed in "
                              "recorded_at order (no backfill)")
            prev_recorded = recorded
        sv = _semver(r.get("version"))
        if st == "unreleased":
            pending.append(f"{tag}:unreleased")
            if r.get("version") is not None or \
                    r.get("released_at") is not None:
                errors.append(f"{tag}: unreleased must not carry "
                              "version/released_at (not yet published)")
        if st == "released":
            if sv is None:
                errors.append(f"{tag}: released needs strict semver "
                              "version x.y.z")
            released = lc._dt(r.get("released_at"))
            if released is None:
                errors.append(f"{tag}: released needs released_at ISO "
                              "with timezone")
            else:
                if recorded and released < recorded:
                    errors.append(f"{tag}: released_at before recorded_at")
                if declared and released > declared:
                    errors.append(f"{tag}: released_at after declared_at")
            if not lc.HASH_RE.match(str(r.get("evidence_hash") or "")):
                errors.append(f"{tag}: released needs evidence_hash "
                              "sha256")
            if kind in bc.STAGES and sv is not None:
                top = kind_top.get(kind)
                if top is not None and sv < top:
                    errors.append(f"{tag}: version {r['version']} "
                                  f"backfilled after {'.'.join(map(str, top))} "
                                  f"for {kind} (changelog never rewrites "
                                  "an older release)")
                kind_top[kind] = max(top or sv, sv)
        if st == "retracted":
            if not _text(r.get("retract_reason")):
                errors.append(f"{tag}: retracted needs retract_reason "
                              "(kept visible, never deleted)")
            if r.get("version") is not None and sv is None:
                errors.append(f"{tag}: retracted version must be strict "
                              "semver or null")
        elif r.get("retract_reason"):
            errors.append(f"{tag}: retract_reason without retracted status")
        if r.get("evidence_hash") is not None and \
                not lc.HASH_RE.match(str(r["evidence_hash"])):
            errors.append(f"{tag}: evidence_hash must be sha256 or null")
        target = r.get("corrects_change_id")
        if target is not None:
            if target == cid:
                errors.append(f"{tag}: entry cannot correct itself")
            elif target not in by_id:
                errors.append(f"{tag}: corrects_change_id {target!r} "
                              "must name an earlier entry in this "
                              "registry")
            elif by_id[target].get("status") == "unreleased":
                errors.append(f"{tag}: cannot correct an unreleased "
                              "entry (fix it before release, or retract)")
            elif target in corrected:
                errors.append(f"{tag}: {target} already corrected "
                              "(correct the correction instead)")
            corrected.add(target)
        if isinstance(cid, str):
            by_id[cid] = r
    by_cat = {}
    for r in entries:
        if isinstance(r, dict) and r.get("category") in CATEGORIES:
            by_cat[r["category"]] = by_cat.get(r["category"], 0) + 1
    latest = {}
    for r in entries:
        if isinstance(r, dict) and r.get("status") == "released" and \
                r.get("artifact_kind") in bc.STAGES and \
                _semver(r.get("version")) is not None:
            k = r["artifact_kind"]
            if k not in latest or \
                    _semver(r["version"]) > _semver(latest[k]):
                latest[k] = r["version"]
    counts = {
        "declared_entries": len(entries),
        "declared_released": sum(1 for r in entries
                                 if isinstance(r, dict)
                                 and r.get("status") == "released"),
        "declared_unreleased": sum(1 for r in entries
                                   if isinstance(r, dict)
                                   and r.get("status") == "unreleased"),
        "declared_retracted": sum(1 for r in entries
                                  if isinstance(r, dict)
                                  and r.get("status") == "retracted"),
        "declared_kinds": len({r["artifact_kind"] for r in entries
                               if isinstance(r, dict)
                               and r.get("artifact_kind") in bc.STAGES}),
    }
    for k, v in counts.items():
        if reg.get(k) != v:
            errors.append(f"{k} declared {reg.get(k)!r} != derived {v}")
    if reg.get("declared_by_category") != by_cat:
        errors.append(f"declared_by_category declared "
                      f"{reg.get('declared_by_category')!r} != derived "
                      f"{by_cat!r}")
    if reg.get("latest_versions") != latest:
        errors.append(f"latest_versions declared "
                      f"{reg.get('latest_versions')!r} != derived "
                      f"{latest!r}")
    status = "invalid" if errors else ("pending" if pending else "valid")
    return {"status": status, "errors": errors, "pending": pending}


def validate(payload, as_of=None):
    """VALID/PENDING_CHANGELOG_HISTORY / HOLD_NOT_RECORDED / INVALID."""
    base = {"true_number": "0/31", "price": None,
            "flips_true_number": False, "recorded": False}
    if payload is None:
        return {**base, "status": "HOLD_NOT_RECORDED",
                "errors": ["no changelog history (not recorded)"]}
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
    prev_num, prev_declared, seen = None, None, {}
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
        for r in reg.get("entries") or []:
            if not isinstance(r, dict) or not CID_RE.match(
                    str(r.get("change_id") or "")):
                continue
            cur[r["change_id"]] = r
        for cid, old in seen.items():
            if cid not in cur:
                errors.append(f"{cid}: changelog entry disappeared in "
                              f"registry[{i}] (never delete a change; "
                              "correct or retract it)")
                continue
            new = cur[cid]
            for k in IMMUTABLE:
                if new.get(k) != old.get(k):
                    errors.append(f"{cid}: {k} changed across registries "
                                  "(add a correction entry instead)")
            if new.get("status") not in ALLOWED.get(old.get("status"), set()):
                errors.append(f"{cid}: status {old.get('status')} -> "
                              f"{new.get('status')} not allowed")
            # version/released_at: 只许发布那一刻一次赋定, 之后不许改口
            if old.get("status") in ("released", "retracted") and \
                    old.get("version") is not None:
                if new.get("version") != old.get("version") or \
                        new.get("released_at") != old.get("released_at"):
                    errors.append(f"{cid}: version/released_at changed "
                                  "after release")
            if old.get("status") == "unreleased" and \
                    new.get("status") == "retracted" and \
                    new.get("version") is not None:
                errors.append(f"{cid}: retracted before release must "
                              "not gain a version")
            if old.get("evidence_hash") and \
                    new.get("evidence_hash") != old.get("evidence_hash"):
                errors.append(f"{cid}: evidence_hash changed after set")
            if old.get("retract_reason") and \
                    new.get("retract_reason") != old.get("retract_reason"):
                errors.append(f"{cid}: retract_reason revoked/changed")
        seen.update(cur)
    if errors:
        return {**base, "status": "INVALID", "errors": errors}
    last_pending = pending_by_reg[-1] if pending_by_reg else []
    last = regs[-1].get("entries") or []
    out = {**base, "registries": len(regs),
           "entries_seen": len(seen),
           "entries": len(last),
           "released": sum(1 for r in last if r.get("status") == "released"),
           "retracted": sum(1 for r in last
                            if r.get("status") == "retracted"),
           "corrections": sum(1 for r in last
                              if r.get("corrects_change_id")),
           "latest_versions": regs[-1].get("latest_versions") or {},
           "old_pending_registries": sum(1 for p in pending_by_reg[:-1] if p),
           "errors": []}
    if last_pending:
        return {**out, "status": "PENDING_CHANGELOG_HISTORY",
                "pending": last_pending}
    return {**out, "status": "VALID_CHANGELOG_HISTORY", "pending": []}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--history", default=str(ROOT / "CHANGELOG-HISTORY.json"))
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
    return 0 if res["status"] == "VALID_CHANGELOG_HISTORY" else 1


if __name__ == "__main__":
    sys.exit(main())
