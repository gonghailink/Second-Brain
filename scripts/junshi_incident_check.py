#!/usr/bin/env python3
"""Junshi incident check: validate the incident registry itself.

军师盲测 v2 事故登记册一道闸: blocker_check 管卡点(还没做成的事),
本件专管事故(已经发生的坏事)——破封/泄题/篡改/身份混淆/派发失败/
数据丢失/假活。事故有名有主有时间线, 严重事故不许悄悄关掉: 须根因+
纠正动作+证据哈希, 报告人不能自己结案, 破封/泄题/篡改类必须升级
掌舵人, 判定作废本轮的事故未结不许冒充可继续。只校验, 永不处置/
结案/推进/点灯/翻真数: VALID_INCIDENTS != 事故已处置, 真数恒报
0/31 (现况无登记实件 -> HOLD_NOT_RECORDED), price 恒 null.
入仓注意改名如 scripts/junshi_incident_check.py 防撞名.

INCIDENTS 形态 (主席亲签实件):
{
  "set_id": "junshi-blind-v2",
  "registry_id": "junshi-blind-v2-incidents-<n>",
  "declared_at": "ISO带时区", "declared_by": "deeprhys-chair",
  "incidents": [{
    "incident_id": "junshi-incident-<n>", "title": "<真实标题唯一>",
    "category": "seal_breach|answer_leak|tampering|identity|dispatch|data_loss|fake_work|external",
    "affected_stage": "<11 阶段之一>",
    "severity": "critical|high|medium|low",
    "status": "reported|triaged|contained|resolved|closed|dismissed",
    "occurred_at": "ISO", "reported_at": "ISO>=occurred",
    "reported_by": "<已知席>", "owner": "<已知席>",
    "escalated_to": "user-helmsman|null",
    "contained_at": null, "resolved_at": null, "resolved_by": null,
    "root_cause": null, "corrective_action": null,
    "resolution": null, "evidence_hash": null,
    "invalidates_run": false, "linked_blocker_id": null
  }],
  "declared_open": <int>, "declared_resolved": <int>,
  "declared_critical_open": <int>, "declared_invalidating_open": <int>,
  "registry_hash": "去 registry_hash 规范 JSON sha256",
  "true_number": "0/31", "price": null
}
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import ledger_check as lc
import blocker_check as bc

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
HASH_RE = lc.HASH_RE
STAGES = bc.STAGES
CATEGORIES = {"seal_breach", "answer_leak", "tampering", "identity",
              "dispatch", "data_loss", "fake_work", "external"}
ESCALATE_CATS = {"seal_breach", "answer_leak", "tampering"}
SEATS = bc.OWNERS
SEVERITIES = bc.SEVERITIES
OPEN_STATUSES = {"reported", "triaged", "contained"}
STATUSES = OPEN_STATUSES | {"resolved", "closed", "dismissed"}
ID_RE = re.compile(r"^junshi-blind-v2-incidents-[1-9][0-9]*$")
IID_RE = re.compile(r"^junshi-incident-[1-9][0-9]*$")
PLACEHOLDER_RE = bc.PLACEHOLDER_RE
TOP_KEYS = {"set_id", "registry_id", "declared_at", "declared_by",
            "incidents", "declared_open", "declared_resolved",
            "declared_critical_open", "declared_invalidating_open",
            "registry_hash", "true_number", "price", "synthetic",
            "flips_true_number"}
ENTRY_KEYS = {"incident_id", "title", "category", "affected_stage",
              "severity", "status", "occurred_at", "reported_at",
              "reported_by", "owner", "escalated_to", "contained_at",
              "resolved_at", "resolved_by", "root_cause",
              "corrective_action", "resolution", "evidence_hash",
              "invalidates_run", "linked_blocker_id", "dismissed_by"}
FUTURE_TOLERANCE = timedelta(minutes=5)
DEFAULT_STALE_DAYS = 7


def _dt(x):
    return bc._dt(x)


def registry_digest(reg):
    body = {k: v for k, v in reg.items() if k != "registry_hash"}
    return hashlib.sha256(bc._canon(body)).hexdigest()


def _real(x):
    return bc._real(x)


def validate(registry, blockers=None, as_of=None,
             stale_days=DEFAULT_STALE_DAYS):
    """VALID_INCIDENTS / HOLD_NOT_RECORDED / HOLD_EMPTY / INVALID.

    Never contains, resolves, dismisses, advances, or flips.
    """
    base = {"true_number": "0/31", "price": None,
            "flips_true_number": False, "recorded": False}
    if registry is None:
        return {**base, "status": "HOLD_NOT_RECORDED", "missing": 3,
                "errors": ["no INCIDENTS registry (not recorded)"]}
    if not isinstance(registry, dict):
        return {**base, "status": "INVALID", "errors": ["registry not object"]}
    if (not isinstance(stale_days, (int, float))
            or isinstance(stale_days, bool) or stale_days <= 0):
        return {**base, "status": "INVALID",
                "errors": ["stale_days must be positive"]}
    errors = []
    cred = lc._cred_keys(registry)
    if cred:
        errors.append(f"credential fields present: {sorted(cred)}")
    extra = set(registry) - TOP_KEYS
    if extra:
        errors.append(f"unknown top fields: {sorted(extra)}")
    missing = TOP_KEYS - {"synthetic", "flips_true_number"} - set(registry)
    if missing:
        errors.append(f"missing fields: {sorted(missing)}")
    if registry.get("set_id") != "junshi-blind-v2":
        errors.append("set_id must be junshi-blind-v2")
    if not ID_RE.match(str(registry.get("registry_id") or "")):
        errors.append("registry_id must be junshi-blind-v2-incidents-<n>")
    if registry.get("declared_by") != "deeprhys-chair":
        errors.append("declared_by must be deeprhys-chair (chair only)")
    if registry.get("true_number") != "0/31":
        errors.append("true_number must stay 0/31 (registry never flips)")
    if registry.get("price") is not None:
        errors.append("price must be null")
    if registry.get("synthetic"):
        errors.append("synthetic registry never counts")
    if registry.get("flips_true_number"):
        errors.append("flips_true_number claim rejected")
    if registry.get("registry_hash") != registry_digest(registry):
        errors.append("registry_hash mismatch (recomputed)")
    now = as_of or datetime.now(timezone.utc)
    if isinstance(now, str):
        now = _dt(now)
    declared_at = _dt(registry.get("declared_at"))
    if declared_at is None:
        errors.append("declared_at must be ISO with timezone")
    elif now is not None and declared_at > now + FUTURE_TOLERANCE:
        errors.append("declared_at beyond future tolerance")
    incidents = registry.get("incidents")
    if not isinstance(incidents, list):
        errors.append("incidents must be a list")
        incidents = []
    ids, titles = [], []
    for b in incidents:
        if not isinstance(b, dict):
            errors.append("incident entry not object")
            continue
        ex = set(b) - ENTRY_KEYS
        if ex:
            errors.append(f"unknown incident fields: {sorted(ex)}")
        iid = b.get("incident_id")
        if not IID_RE.match(str(iid or "")):
            errors.append(f"incident_id malformed: {iid!r}")
        ids.append(iid)
        if not _real(b.get("title")):
            errors.append(f"{iid}: title must be real, not placeholder")
        titles.append(b.get("title"))
        cat = b.get("category")
        if cat not in CATEGORIES:
            errors.append(f"{iid}: category not allowed: {cat!r}")
        if cat in ESCALATE_CATS and b.get("escalated_to") != "user-helmsman":
            errors.append(f"{iid}: seal/leak/tampering incident must "
                          "escalate to user-helmsman")
        if b.get("escalated_to") not in (None, "user-helmsman",
                                         "deeprhys-chair"):
            errors.append(f"{iid}: escalated_to not allowed")
        if b.get("affected_stage") not in STAGES:
            errors.append(f"{iid}: affected_stage must be a real stage")
        sev = b.get("severity")
        if sev not in SEVERITIES:
            errors.append(f"{iid}: severity not allowed")
        status = b.get("status")
        if status not in STATUSES:
            errors.append(f"{iid}: status not allowed: {status!r}")
        for seat_key in ("reported_by", "owner"):
            if b.get(seat_key) not in SEATS:
                errors.append(f"{iid}: {seat_key} not a known seat")
        occurred = _dt(b.get("occurred_at"))
        reported = _dt(b.get("reported_at"))
        if occurred is None:
            errors.append(f"{iid}: occurred_at must be ISO with timezone")
        if reported is None:
            errors.append(f"{iid}: reported_at must be ISO with timezone")
        if occurred and reported and reported < occurred:
            errors.append(f"{iid}: reported before it occurred")
        if now is not None and reported and reported > now + FUTURE_TOLERANCE:
            errors.append(f"{iid}: reported_at beyond future tolerance")
        contained = _dt(b.get("contained_at")) if b.get("contained_at") else None
        resolved = _dt(b.get("resolved_at")) if b.get("resolved_at") else None
        if contained and reported and contained < reported:
            errors.append(f"{iid}: contained before reported")
        if resolved and reported and resolved <= reported:
            errors.append(f"{iid}: resolved_at must be after reported_at")
        if resolved and contained and resolved < contained:
            errors.append(f"{iid}: resolved before contained")
        if not isinstance(b.get("invalidates_run"), bool):
            errors.append(f"{iid}: invalidates_run must be bool")
        if sev == "critical" and cat in ESCALATE_CATS \
                and b.get("invalidates_run") is not True:
            errors.append(f"{iid}: critical seal/leak/tampering must "
                          "invalidate the run")
        linked = b.get("linked_blocker_id")
        if linked is not None and not bc.BID_RE.match(str(linked)):
            errors.append(f"{iid}: linked_blocker_id malformed")
        if status in ("reported", "triaged"):
            if b.get("contained_at") is not None \
                    or b.get("resolved_at") is not None \
                    or b.get("resolution") is not None:
                errors.append(f"{iid}: uncontained incident carries "
                              "containment/resolution")
        elif status == "contained":
            if contained is None:
                errors.append(f"{iid}: contained needs contained_at")
            if b.get("resolved_at") is not None \
                    or b.get("resolution") is not None:
                errors.append(f"{iid}: contained incident carries resolution")
        elif status in ("resolved", "closed"):
            if resolved is None:
                errors.append(f"{iid}: resolved needs resolved_at")
            if not _real(b.get("resolution")):
                errors.append(f"{iid}: resolved needs real resolution")
            if not HASH_RE.match(str(b.get("evidence_hash") or "")):
                errors.append(f"{iid}: resolved needs evidence_hash "
                              "(no evidence, not resolved)")
            if b.get("resolved_by") not in SEATS:
                errors.append(f"{iid}: resolved_by not a known seat")
            if sev in ("critical", "high"):
                if not _real(b.get("root_cause")):
                    errors.append(f"{iid}: serious incident needs root_cause")
                if not _real(b.get("corrective_action")):
                    errors.append(f"{iid}: serious incident needs "
                                  "corrective_action")
                if b.get("resolved_by") == b.get("reported_by"):
                    errors.append(f"{iid}: reporter cannot close own "
                                  "serious incident")
            if status == "closed" and contained is None and sev == "critical":
                errors.append(f"{iid}: critical incident closed without "
                              "containment record")
        elif status == "dismissed":
            if sev in ("critical", "high"):
                errors.append(f"{iid}: serious incident never dismissed")
            if b.get("dismissed_by") != "deeprhys-chair":
                errors.append(f"{iid}: dismissed only by deeprhys-chair")
            if not _real(b.get("resolution")):
                errors.append(f"{iid}: dismissed needs real reason")
    if len(set(ids)) != len(ids):
        errors.append("incident_id must be unique (same incident "
                      "not double-counted)")
    if len(set(titles)) != len(titles):
        errors.append("incident title must be unique")
    open_i = [b for b in incidents if isinstance(b, dict)
              and b.get("status") in OPEN_STATUSES]
    resolved_i = [b for b in incidents if isinstance(b, dict)
                  and b.get("status") in ("resolved", "closed")]
    crit_open = [b for b in open_i if b.get("severity") == "critical"]
    inval_open = [b for b in open_i if b.get("invalidates_run") is True]
    for key, want in (("declared_open", len(open_i)),
                      ("declared_resolved", len(resolved_i)),
                      ("declared_critical_open", len(crit_open)),
                      ("declared_invalidating_open", len(inval_open))):
        if registry.get(key) != want:
            errors.append(f"{key}={registry.get(key)!r} drifts from "
                          f"derived {want}")
    stale = []
    if now is not None:
        for b in open_i:
            reported = _dt(b.get("reported_at"))
            if reported and now - reported > timedelta(days=stale_days):
                stale.append(b.get("incident_id"))
    if blockers is not None:
        if not isinstance(blockers, dict) \
                or not isinstance(blockers.get("blockers"), list):
            errors.append("blockers artifact malformed")
        else:
            known = {x.get("blocker_id") for x in blockers["blockers"]
                     if isinstance(x, dict)}
            for b in incidents:
                if isinstance(b, dict) and b.get("linked_blocker_id") \
                        and b["linked_blocker_id"] not in known:
                    errors.append(f"{b.get('incident_id')}: linked blocker "
                                  f"{b['linked_blocker_id']} not in registry")
    if errors:
        return {**base, "status": "INVALID", "errors": errors,
                "stale_open": stale}
    if not incidents:
        return {**base, "status": "HOLD_EMPTY", "stale_open": [],
                "errors": ["registry recorded with zero incidents; "
                           "not evidence of progress"]}
    return {**base, "status": "VALID_INCIDENTS",
            "open": len(open_i), "resolved": len(resolved_i),
            "critical_open": len(crit_open),
            "invalidating_open": len(inval_open),
            "stale_open": stale, "errors": []}


def _load(path):
    if path is None:
        return None
    return json.loads(Path(path).read_text(encoding="utf-8"))


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--incidents", default=str(ROOT / "INCIDENTS.json"))
    ap.add_argument("--blockers")
    ap.add_argument("--as-of")
    ap.add_argument("--stale-days", type=float, default=DEFAULT_STALE_DAYS)
    a = ap.parse_args(argv)
    try:
        reg = _load(a.incidents) if Path(a.incidents).exists() else None
        res = validate(reg, blockers=_load(a.blockers), as_of=a.as_of,
                       stale_days=a.stale_days)
    except (OSError, ValueError) as e:
        print(json.dumps({"status": "UNREADABLE", "error": str(e),
                          "true_number": "0/31", "price": None}))
        return 2
    print(json.dumps(res, ensure_ascii=False, sort_keys=True))
    return 0 if res["status"] == "VALID_INCIDENTS" else 1


if __name__ == "__main__":
    sys.exit(main())
