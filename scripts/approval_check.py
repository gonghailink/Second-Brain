#!/usr/bin/env python3
"""Junshi approval check: validate chair_approval signing. Local only.

承 CHAIR-APPROVAL-FILL-PREP 填前四核与执行步骤的只读机器闸,
主攻 chair_approval 两格 (approved_by / approved_at) 主席亲填形态:
只校验、不代填、不预填时刻、不冒充主席、不写文件、不联网、
不晋升、不点灯. 真数恒 0/31, price 恒 null.
现况草稿两格全空 -> HOLD_NOT_APPROVED, 一格不预填.

与既有件分工 (不重复):
- signing_check.py 管签名五闸总账, chair_approval 只占其中一闸;
- overlap_check.py 专管 overlap 亲核三格, 本件只引用其结果作前置;
- promote_check.py 管晋升缺闸与 would_be, 本件不晋升 ROLES.json;
- 本件专管主席批准本身: 填前四核、批准人、时刻真实性口径.
  approval 过闸只销 chair_approval 一闸 (缺闸 1->0, 前提 1-4 已齐),
  不连带晋升/READY_TO_AUTHOR/出题开工令.

口径 (填格准备写死):
- 填前四核: 签名清单第 1-4 项全签齐才许填 -- question_author /
  candidate / scorer 三方 registered_at + isolation_attested=true,
  overlap pairwise_distinct=true + checked_by=sentinel + checked_at;
  任一未齐却已填 chair_approval 判错 (未签齐先批准不算).
- 三 seat_id 逐字 liudi-seat/junshi-pipeline/deeprhys-chair (裁 A),
  overlap 核查人 sentinel 不在三方; 漂移判错, 同人两角整集作废.
- 批准人只许主席本人 deeprhys-chair: 六弟/管线/Sentinel/子席
  换名代填判错. 主席兼 scorer 与批准同人不作废 (硬规矩只禁
  三方 seat_id 重叠与核查人入三方), 但裁 A 选人 != 批准登记.
- approved_at 须填时真实时刻带时区 ISO8601: 无时区不猜判错;
  不得早于任一前置签名时刻 (签名未齐先批准), 不得与 scorer
  签名时刻 17:07:30 逐秒相同 (不抄时刻), 不得等于裁 A 时刻
  (两步合并冒充).
- 半填 (两格只填一格) 判 HOLD 缺闸, 不冒充已批准; 模板冒充
  实件 (_template 在场 / NOT_REGISTERED 却填两格) 判错;
  作废集不许当 approval 有效.
- 凭证形态字段整单拒绝且只报字段名不回显值.

判定: VALID_APPROVAL / HOLD_NOT_APPROVED / HOLD_MISSING_GATES / INVALID.
VALID_APPROVAL 只证 chair_approval 两格亲填过闸, 不等于已晋升
ROLES.json / READY_TO_AUTHOR / 已下开工令 / 出题点灯.
退出码 0 有效 / 1 HOLD 或 INVALID / 2 读不了.
"""
import argparse
import json
import sys
from datetime import datetime
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
EXPECTED = {"question_author": "liudi-seat", "candidate": "junshi-pipeline",
            "scorer": "deeprhys-chair"}
APPROVER = "deeprhys-chair"
CHECKER = "sentinel"
SECRET_KEYS = {"api_key", "apikey", "token", "access_token", "secret",
               "password", "passphrase", "private_key", "credential",
               "credentials", "authorization"}


def _time(v):
    """Parse ISO time; require explicit timezone. Return datetime or None."""
    if not isinstance(v, str) or not v.strip():
        return None
    try:
        t = datetime.fromisoformat(v.replace("Z", "+00:00"))
    except ValueError:
        return None
    return t if t.tzinfo is not None else None


def _secret_fields(obj, prefix=""):
    """Collect credential-shaped field names (names only, never values)."""
    found = []
    if isinstance(obj, dict):
        for k, v in obj.items():
            path = f"{prefix}{k}"
            if str(k).lower() in SECRET_KEYS:
                found.append(path)
            found += _secret_fields(v, path + ".")
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            found += _secret_fields(v, f"{prefix}{i}.")
    return found


def validate(data):
    """Return report dict. Pure check: writes nothing, approves nothing."""
    base = {"true_number": "0/31", "price": None, "lights": False,
            "approved_by_this_tool": False}
    if not data:
        return {"status": "HOLD_NOT_APPROVED", "errors": [],
                "missing_gates": ["chair_approval unsigned"],
                "missing_count": 1, **base}
    errors, missing = [], []

    for name in _secret_fields(data):
        errors.append(f"credential-shaped field refused: {name}")
    if "_template" in data:
        errors.append("template masquerading as artifact (_template present)")
    if data.get("set_id") != "junshi-blind-v2":
        errors.append("set_id mismatch")
    if data.get("price") is not None:
        errors.append("price must be null")
    if data.get("true_number") not in (None, "0/31"):
        errors.append("true_number must be 0/31")
    if (data.get("void") or {}).get("voided"):
        errors.append("voided set: reopen as v3, never valid-approval")

    # --- seats verbatim + items 1-3 signing (precondition核一) ---
    roles = data.get("roles") or {}
    seats, prior_times = {}, []
    for role, seat in EXPECTED.items():
        cell = roles.get(role) or {}
        got = cell.get("seat_id")
        seats[role] = got
        if got is None:
            missing.append(f"roles.{role}.seat_id unregistered")
        elif got != seat:
            errors.append(f"roles.{role}.seat_id must be {seat} "
                          f"(verbatim, renamed seat voids the set)")
        reg_raw = cell.get("registered_at")
        reg = _time(reg_raw)
        if reg_raw is None:
            missing.append(f"roles.{role}.registered_at unsigned")
        elif reg is None:
            errors.append(f"roles.{role}.registered_at must be ISO8601 "
                          f"with timezone")
        else:
            prior_times.append((f"roles.{role}.registered_at", reg))
        if cell.get("isolation_attested") is not True:
            if cell.get("isolation_attested") is None:
                missing.append(f"roles.{role}.isolation_attested unsigned")
            else:
                errors.append(f"roles.{role}.isolation_attested must be "
                              f"true (false attestation voids signing)")
    present = [s for s in seats.values() if s]
    if len(present) == 3 and len(set(present)) != 3:
        errors.append("seat_id not pairwise distinct (one person, two "
                      "roles: void set, reopen v3)")

    # --- item 4 overlap result as precondition (核一/核二) ---
    oc = data.get("overlap_check") or {}
    if oc.get("pairwise_distinct") is not True:
        if oc.get("pairwise_distinct") is None:
            missing.append("overlap_check.pairwise_distinct unsigned")
        else:
            errors.append("overlap_check.pairwise_distinct must be true "
                          "before chair approval")
    checked_by = oc.get("checked_by")
    checked_raw = oc.get("checked_at")
    checked_at = _time(checked_raw)
    if checked_by is None or checked_raw is None:
        missing.append("overlap_check checked_by/checked_at unsigned")
    if checked_by is not None:
        if checked_by in present:
            errors.append("overlap checked_by is a role party (checker "
                          "must be non-role; void set, reopen v3)")
        elif checked_by != CHECKER:
            errors.append(f"overlap checked_by must be {CHECKER} itself")
    if checked_raw is not None and checked_at is None:
        errors.append("overlap checked_at must be ISO8601 with timezone")
    elif checked_at is not None:
        prior_times.append(("overlap_check.checked_at", checked_at))

    # --- chair_approval two cells (item 5) ---
    precondition_missing = len(missing)
    ca = data.get("chair_approval") or {}
    approved_by = ca.get("approved_by")
    approved_raw = ca.get("approved_at")
    approved_at = _time(approved_raw)
    filled = approved_by is not None or approved_raw is not None

    if not filled:
        missing.append("chair_approval unsigned")
    elif approved_by is None or approved_raw is None:
        missing.append("chair_approval half-filled "
                       "(approved_by/approved_at both required)")
    if approved_by is not None and approved_by != APPROVER:
        errors.append(f"approved_by must be {APPROVER} itself "
                      f"(no proxy approval by author/candidate/checker)")
    if approved_raw is not None and approved_at is None:
        errors.append("approved_at must be ISO8601 with timezone "
                      "(no guessing naive times)")
    if filled and precondition_missing:
        errors.append("chair_approval filled before items 1-4 signed "
                      "(fill only when missing gate is chair_approval "
                      "alone)")
    if approved_at is not None:
        for name, t in prior_times:
            if approved_at < t:
                errors.append(f"approved_at before {name} "
                              f"(approval precedes signing it approves)")
        scorer_at = _time((roles.get("scorer") or {}).get("registered_at"))
        if scorer_at is not None and approved_at == scorer_at:
            errors.append("approved_at identical to chair scorer signing "
                          "time (copied time, not a real fill moment)")
        decided = _time((data.get("chair_decision_ref") or {})
                        .get("decided_at"))
        if decided is not None and approved_at == decided:
            errors.append("approved_at identical to option-A decision "
                          "time (seat choice is not approval registration)")
    if data.get("status") == "NOT_REGISTERED" and filled:
        errors.append("status NOT_REGISTERED but chair_approval filled "
                      "(half-registered, register honestly)")

    if errors:
        status = "INVALID"
    elif missing:
        status = ("HOLD_NOT_APPROVED" if not filled
                  else "HOLD_MISSING_GATES")
    else:
        status = "VALID_APPROVAL"
    return {"status": status, "errors": errors, "missing_gates": missing,
            "missing_count": len(missing), "seats": seats, **base}


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("--roles", default=str(ROOT / "ROLES.draft.json"),
                   help="ROLES draft/artifact carrying chair_approval")
    p.add_argument("--json", action="store_true")
    a = p.parse_args(argv)
    try:
        data = (json.loads(Path(a.roles).read_text())
                if Path(a.roles).exists() else None)
    except Exception as e:
        print(f"READ_ERROR {e}")
        return 2
    report = validate(data)
    if a.json:
        print(json.dumps(report, ensure_ascii=False, indent=1))
    else:
        print(f"{report['status']} missing={report['missing_count']} "
              f"true={report['true_number']} "
              f"(not approved by this tool)")
        for e in report["errors"]:
            print(" -", e)
        for m in report["missing_gates"]:
            print(" ~", m)
    return 0 if report["status"] == "VALID_APPROVAL" else 1


if __name__ == "__main__":
    sys.exit(main())
