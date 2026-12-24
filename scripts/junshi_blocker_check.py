#!/usr/bin/env python3
"""Junshi blocker check: validate the blocker registry itself.

军师盲测 v2 卡点登记册一道闸: current_check 里卡点只是字符串,
advance_check 只看 pending_blockers 非空; 本件专管 BLOCKERS.json
登记册本身——每个卡点有名/有主/有日期/卡哪一阶段/依赖谁, 解没解
有证据, 保留域卡点席位不能自解. 只校验, 永不开关卡点/推进/点灯/
翻真数: VALID_BLOCKERS != 卡点已解, 真数恒报 0/31 (现况无登记
实件 -> HOLD_NOT_RECORDED), price 恒 null. 入仓注意语义线已有
scripts/blocker_check.py, 本件须改名如 scripts/junshi_blocker_check.py.

BLOCKERS 形态 (主席亲签实件):
{
  "set_id": "junshi-blind-v2",
  "registry_id": "junshi-blind-v2-blockers-<n>",
  "declared_at": "ISO带时区", "declared_by": "deeprhys-chair",
  "blockers": [{
    "blocker_id": "junshi-blocker-<n>", "title": "<真实标题唯一>",
    "category": "reserved_decision|credential|signature|collection|data|code|review|external",
    "owner": "user-helmsman|deeprhys-chair|liudi-seat|sentinel|junshi-pipeline",
    "blocks_stage": "<11 阶段之一>", "severity": "critical|high|medium|low",
    "status": "open|resolved|waived",
    "opened_at": "ISO带时区", "resolved_at": null,
    "resolution": null, "evidence_hash": null,
    "depends_on": ["junshi-blocker-<m>"]
  }],
  "declared_open": <int>, "declared_resolved": <int>,
  "declared_critical_open": <int>,
  "registry_hash": "去 registry_hash 规范 JSON sha256",
  "true_number": "0/31", "price": null
}
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import ledger_check as lc

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
HASH_RE = lc.HASH_RE
STAGES = ["roles", "capability", "authoring_order", "questions", "seal",
          "dispatch", "submit", "unseal", "scores", "judgement", "lights"]
CATEGORIES = {"reserved_decision", "credential", "signature", "collection",
              "data", "code", "review", "external"}
RESERVED_CATS = {"reserved_decision", "credential"}
OWNERS = {"user-helmsman", "deeprhys-chair", "liudi-seat", "sentinel",
          "junshi-pipeline"}
SEVERITIES = {"critical", "high", "medium", "low"}
STATUSES = {"open", "resolved", "waived"}
ID_RE = re.compile(r"^junshi-blind-v2-blockers-[1-9][0-9]*$")
BID_RE = re.compile(r"^junshi-blocker-[1-9][0-9]*$")
PLACEHOLDER_RE = re.compile(r"^(todo|tbd|pending|待定|待补|占位|xxx+|\.+|-+)$", re.I)
TOP_KEYS = {"set_id", "registry_id", "declared_at", "declared_by",
            "blockers", "declared_open", "declared_resolved",
            "declared_critical_open", "registry_hash", "true_number",
            "price", "synthetic", "flips_true_number"}
ENTRY_KEYS = {"blocker_id", "title", "category", "owner", "blocks_stage",
              "severity", "status", "opened_at", "resolved_at",
              "resolution", "evidence_hash", "depends_on", "waived_by"}
FUTURE_TOLERANCE = timedelta(minutes=5)
DEFAULT_STALE_DAYS = 30


def _dt(x):
    if not isinstance(x, str) or not x.strip():
        return None
    try:
        d = datetime.fromisoformat(x.strip().replace("Z", "+00:00"))
    except ValueError:
        return None
    return d if d.tzinfo is not None else None


def _canon(obj):
    return json.dumps(obj, sort_keys=True, separators=(",", ":"),
                      ensure_ascii=False).encode("utf-8")


def registry_digest(reg):
    body = {k: v for k, v in reg.items() if k != "registry_hash"}
    return hashlib.sha256(_canon(body)).hexdigest()


def _real(x):
    return (isinstance(x, str) and bool(x.strip())
            and not PLACEHOLDER_RE.match(x.strip()))


def validate(registry, current=None, as_of=None,
             stale_days=DEFAULT_STALE_DAYS):
    """VALID_BLOCKERS / HOLD_NOT_RECORDED / HOLD_EMPTY / INVALID.

    Never opens, resolves, waives, advances, or flips.
    """
    base = {"true_number": "0/31", "price": None,
            "flips_true_number": False, "recorded": False}
    if registry is None:
        return {**base, "status": "HOLD_NOT_RECORDED", "missing": 3,
                "errors": ["no BLOCKERS registry (not recorded)"]}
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
        errors.append("registry_id must be junshi-blind-v2-blockers-<n>")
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
    blockers = registry.get("blockers")
    if not isinstance(blockers, list):
        errors.append("blockers must be a list")
        blockers = []
    ids, titles, by_id = [], [], {}
    for b in blockers:
        if not isinstance(b, dict):
            errors.append("blocker entry not object")
            continue
        ex = set(b) - ENTRY_KEYS
        if ex:
            errors.append(f"unknown blocker fields: {sorted(ex)}")
        bid = b.get("blocker_id")
        if not BID_RE.match(str(bid or "")):
            errors.append(f"blocker_id malformed: {bid!r}")
        ids.append(bid)
        by_id[bid] = b
        if not _real(b.get("title")):
            errors.append(f"{bid}: title must be real, not placeholder")
        titles.append(b.get("title"))
        cat = b.get("category")
        if cat not in CATEGORIES:
            errors.append(f"{bid}: category not allowed: {cat!r}")
        owner = b.get("owner")
        if owner not in OWNERS:
            errors.append(f"{bid}: owner not a known seat: {owner!r}")
        if cat in RESERVED_CATS and owner != "user-helmsman":
            errors.append(f"{bid}: reserved/credential blocker owner "
                          "must be user-helmsman (seats cannot self-resolve)")
        if b.get("blocks_stage") not in STAGES:
            errors.append(f"{bid}: blocks_stage must be a real stage")
        if b.get("severity") not in SEVERITIES:
            errors.append(f"{bid}: severity not allowed")
        status = b.get("status")
        if status not in STATUSES:
            errors.append(f"{bid}: status not allowed: {status!r}")
        opened = _dt(b.get("opened_at"))
        if opened is None:
            errors.append(f"{bid}: opened_at must be ISO with timezone")
        elif now is not None and opened > now + FUTURE_TOLERANCE:
            errors.append(f"{bid}: opened_at beyond future tolerance")
        resolved = _dt(b.get("resolved_at")) if b.get("resolved_at") else None
        if status == "open":
            if b.get("resolved_at") is not None or b.get("resolution") is not None:
                errors.append(f"{bid}: open blocker carries resolution")
        elif status == "resolved":
            if resolved is None or (opened and resolved <= opened):
                errors.append(f"{bid}: resolved_at must be after opened_at")
            if not _real(b.get("resolution")):
                errors.append(f"{bid}: resolved needs real resolution")
            if not HASH_RE.match(str(b.get("evidence_hash") or "")):
                errors.append(f"{bid}: resolved needs evidence_hash "
                              "(no evidence, not resolved)")
        elif status == "waived":
            if b.get("severity") == "critical":
                errors.append(f"{bid}: critical blocker never waived")
            if b.get("waived_by") != "deeprhys-chair":
                errors.append(f"{bid}: waived only by deeprhys-chair")
            if not _real(b.get("resolution")):
                errors.append(f"{bid}: waived needs real reason")
        deps = b.get("depends_on")
        if not isinstance(deps, list) or not all(
                BID_RE.match(str(d or "")) for d in deps or []):
            errors.append(f"{bid}: depends_on must be blocker ids")
            deps = []
        if bid in deps:
            errors.append(f"{bid}: depends on itself")
    if len(set(ids)) != len(ids):
        errors.append("blocker_id must be unique (same blocker not double-counted)")
    if len(set(titles)) != len(titles):
        errors.append("blocker title must be unique")
    # dependency integrity: known, acyclic, resolved cannot depend on open
    for b in blockers:
        if not isinstance(b, dict):
            continue
        for d in b.get("depends_on") or []:
            if d not in by_id:
                errors.append(f"{b.get('blocker_id')}: depends_on unknown {d}")
            elif (b.get("status") == "resolved"
                    and by_id[d].get("status") == "open"):
                errors.append(f"{b.get('blocker_id')}: resolved while "
                              f"dependency {d} still open")
    visiting, done = set(), set()
    def visit(n, stack):
        if n in done:
            return
        if n in visiting:
            errors.append(f"dependency cycle: {'->'.join(stack + [n])}")
            return
        visiting.add(n)
        for d in (by_id.get(n) or {}).get("depends_on") or []:
            if d in by_id:
                visit(d, stack + [n])
        visiting.discard(n)
        done.add(n)
    for n in list(by_id):
        visit(n, [])
    open_b = [b for b in blockers if isinstance(b, dict)
              and b.get("status") == "open"]
    resolved_b = [b for b in blockers if isinstance(b, dict)
                  and b.get("status") == "resolved"]
    crit_open = [b for b in open_b if b.get("severity") == "critical"]
    for key, want in (("declared_open", len(open_b)),
                      ("declared_resolved", len(resolved_b)),
                      ("declared_critical_open", len(crit_open))):
        if registry.get(key) != want:
            errors.append(f"{key}={registry.get(key)!r} drifts from "
                          f"derived {want}")
    stale = []
    if now is not None:
        for b in open_b:
            opened = _dt(b.get("opened_at"))
            if opened and now - opened > timedelta(days=stale_days):
                stale.append(b.get("blocker_id"))
    if current is not None:
        if not isinstance(current, dict):
            errors.append("current artifact not object")
        else:
            want = sorted(b.get("title") for b in open_b)
            got = sorted(current.get("blockers") or [])
            if want != got:
                errors.append("open blocker titles drift from CURRENT blockers")
    if errors:
        return {**base, "status": "INVALID", "errors": errors,
                "stale_open": stale}
    if not blockers:
        return {**base, "status": "HOLD_EMPTY", "stale_open": [],
                "errors": ["registry recorded with zero blockers; "
                           "not evidence of progress"]}
    return {**base, "status": "VALID_BLOCKERS",
            "open": len(open_b), "resolved": len(resolved_b),
            "critical_open": len(crit_open), "stale_open": stale,
            "errors": []}


def _load(path):
    if path is None:
        return None
    return json.loads(Path(path).read_text(encoding="utf-8"))


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--blockers", default=str(ROOT / "BLOCKERS.json"))
    ap.add_argument("--current")
    ap.add_argument("--as-of")
    ap.add_argument("--stale-days", type=float, default=DEFAULT_STALE_DAYS)
    a = ap.parse_args(argv)
    try:
        reg = _load(a.blockers) if Path(a.blockers).exists() else None
        res = validate(reg, current=_load(a.current), as_of=a.as_of,
                       stale_days=a.stale_days)
    except (OSError, ValueError) as e:
        print(json.dumps({"status": "UNREADABLE", "error": str(e),
                          "true_number": "0/31", "price": None}))
        return 2
    print(json.dumps(res, ensure_ascii=False, sort_keys=True))
    return 0 if res["status"] == "VALID_BLOCKERS" else 1


if __name__ == "__main__":
    sys.exit(main())
