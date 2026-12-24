#!/usr/bin/env python3
"""Junshi promote check: validate ROLES promotion readiness. Local only, never promotes.

承 ROLES-PROMOTION-DRY-RUN 的只读机器闸: 只校验草稿能否晋升、
拟晋升件形态与 (给了实件时) 晋升后实件是否与草稿逐字对平,
不写文件、不晋升、不代签、不出题、不点灯.
真数恒 0/31, price 恒 null. 缺 5 闸 (现况) -> HOLD_MISSING_GATES.

晋升口径 (主席裁 A 定死): 三 seat_id 逐字 liudi-seat / junshi-pipeline /
deeprhys-chair 且两两不同; 三方 registered_at (带时区 ISO) +
isolation_attested=true; overlap_check 由 sentinel 核签且核查人非三方;
chair_approval 由 deeprhys-chair 亲签且不早于其余签名 (批准在最后);
未作废; 目标 ROLES.json 不存在 (不覆盖). 全过才 READY_TO_PROMOTE,
真晋升仍须主席亲跑 promote_roles.py --execute --i-am-chair.

拟晋升件形态与 promote_roles.py 同序列化: 去 _draft, status=REGISTERED,
promoted_from=ROLES.draft.json, 其余字段逐字不变 (角色名单照抄).
给了 --promoted 实件时逐项对平, 任一漂移判 INVALID.
"""
import argparse, copy, hashlib, json, sys
from datetime import datetime
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
EXPECTED = {"question_author": "liudi-seat", "candidate": "junshi-pipeline",
            "scorer": "deeprhys-chair"}
SEAL_VERBATIM = ["question_author=liudi-seat", "candidate=junshi-pipeline",
                 "scorer=deeprhys-chair"]


def _time(v):
    """Parse ISO time; require explicit timezone. Return datetime or None."""
    if not isinstance(v, str) or not v.strip():
        return None
    try:
        t = datetime.fromisoformat(v.replace("Z", "+00:00"))
    except ValueError:
        return None
    return t if t.tzinfo is not None else None


def promoted_body(draft):
    """Would-be promoted artifact, same serialization as promote_roles.py."""
    out = copy.deepcopy(draft)
    out.pop("_draft", None)
    out["status"] = "REGISTERED"
    out["promoted_from"] = "ROLES.draft.json"
    return json.dumps(out, ensure_ascii=False, indent=1,
                      sort_keys=True).encode(), out


def validate(draft, target_exists=False, promoted=None):
    """Return report dict.

    status: HOLD_NO_DRAFT / HOLD_MISSING_GATES / HOLD_TARGET_EXISTS /
            READY_TO_PROMOTE / VALID_PROMOTED / INVALID
    """
    base = {"true_number": "0/31", "price": None, "lights": False,
            "promoted": False}
    if not draft:
        return {"status": "HOLD_NO_DRAFT",
                "errors": ["no ROLES.draft.json (nothing to promote)"],
                "missing_gates": [], "would_be": None, **base}
    errors, missing = [], []
    if draft.get("set_id") != "junshi-blind-v2":
        errors.append("set_id mismatch")
    if draft.get("status") != "DRAFT_NOT_REGISTERED":
        errors.append("draft status must be DRAFT_NOT_REGISTERED")
    if draft.get("price") is not None:
        errors.append("price must be null")
    if draft.get("true_number") != "0/31":
        errors.append("true_number must be 0/31")
    if (draft.get("void") or {}).get("voided"):
        errors.append("voided set must reopen as v3, never promote")
    decision = draft.get("chair_decision_ref") or {}
    if decision.get("option_id") != "A":
        errors.append("chair_decision_ref.option_id must be A (chair ruling)")

    roles = draft.get("roles") or {}
    seats, signed_at = [], []
    for role, seat in EXPECTED.items():
        r = roles.get(role) or {}
        if r.get("seat_id") != seat:
            errors.append(f"{role}.seat_id must be {seat} (chair A verbatim)")
        seats.append(r.get("seat_id"))
        t = _time(r.get("registered_at"))
        if t is None:
            missing.append(f"{role}.registered_at unsigned")
        else:
            signed_at.append(t)
        if r.get("isolation_attested") is not True:
            missing.append(f"{role}.isolation_attested not true")
    if len(set(seats)) != 3:
        errors.append("seat_id not pairwise distinct")

    oc = draft.get("overlap_check") or {}
    if oc.get("pairwise_distinct") is not True:
        missing.append("overlap_check.pairwise_distinct unsigned")
    oc_t = _time(oc.get("checked_at"))
    if oc.get("checked_by") != "sentinel" or oc_t is None:
        missing.append("overlap_check unsigned (sentinel + checked_at)")
    else:
        signed_at.append(oc_t)
    if oc.get("checked_by") in seats:
        errors.append("overlap checker is one of the three roles")

    ca = draft.get("chair_approval") or {}
    ca_t = _time(ca.get("approved_at"))
    if ca.get("approved_by") != "deeprhys-chair" or ca_t is None:
        missing.append("chair_approval unsigned")
    elif signed_at and ca_t < max(signed_at):
        errors.append("chair_approval signed before other gates "
                      "(approval must be last)")

    promo = draft.get("promotion") or {}
    if promo.get("target") != "ROLES.json":
        errors.append("promotion.target must be ROLES.json")
    if promo.get("seal_roles_verbatim") != SEAL_VERBATIM:
        errors.append("promotion.seal_roles_verbatim drifted from chair A")

    body, would = promoted_body(draft)
    would_be = {"sha256": hashlib.sha256(body).hexdigest(),
                "bytes": len(body), "status": would["status"]}

    if promoted is not None:
        if promoted != would:
            drift = sorted(k for k in set(promoted) | set(would)
                           if promoted.get(k) != would.get(k))
            errors.append(f"promoted artifact drifted from draft: {drift}")
        if "_draft" in promoted:
            errors.append("promoted artifact still carries _draft")
        if promoted.get("status") != "REGISTERED":
            errors.append("promoted status must be REGISTERED")
        status = "INVALID" if errors else (
            "HOLD_MISSING_GATES" if missing else "VALID_PROMOTED")
        return {"status": status, "errors": errors,
                "missing_gates": missing, "would_be": would_be, **base}

    if errors:
        status = "INVALID"
    elif missing:
        status = "HOLD_MISSING_GATES"
    elif target_exists:
        status = "HOLD_TARGET_EXISTS"
        errors.append("ROLES.json already exists: never overwrite")
    else:
        status = "READY_TO_PROMOTE"
    return {"status": status, "errors": errors, "missing_gates": missing,
            "missing_count": len(missing), "would_be": would_be, **base}


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("--draft", default=str(ROOT / "ROLES.draft.json"))
    p.add_argument("--target", default=str(ROOT / "ROLES.json"))
    p.add_argument("--promoted", help="promoted ROLES.json for verbatim check")
    p.add_argument("--json", action="store_true")
    a = p.parse_args(argv)
    dp = Path(a.draft)
    if not dp.exists():
        report = validate(None)
        print(json.dumps(report, ensure_ascii=False) if a.json
              else f"{report['status']} true={report['true_number']}")
        return 1
    try:
        draft = json.loads(dp.read_text())
        promoted = (json.loads(Path(a.promoted).read_text())
                    if a.promoted else None)
    except Exception as e:
        print(f"READ_ERROR {e}")
        return 2
    report = validate(draft, target_exists=Path(a.target).exists(),
                      promoted=promoted)
    if a.json:
        print(json.dumps(report, ensure_ascii=False, indent=1))
    else:
        wb = report["would_be"] or {}
        print(f"{report['status']} missing={len(report['missing_gates'])} "
              f"would_be_sha256={wb.get('sha256')} bytes={wb.get('bytes')} "
              f"true={report['true_number']} (not written)")
        for e in report["errors"]:
            print(" -", e)
        for m in report["missing_gates"]:
            print(" ~", m)
    return 0 if report["status"] in ("READY_TO_PROMOTE",
                                      "VALID_PROMOTED") else 1


if __name__ == "__main__":
    sys.exit(main())
