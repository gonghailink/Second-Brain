#!/usr/bin/env python3
"""Junshi overlap check: validate Sentinel overlap signing. Local only.

承 SENTINEL-OVERLAP-EXECUTION-PREP 核前四核与执行步骤的只读机器闸,
主攻 overlap_check 三格 (pairwise_distinct / checked_by / checked_at)
亲核登记形态: 只校验、不代核、不代签、不预填时刻、不写文件、
不联网、不晋升、不点灯. 真数恒 0/31, price 恒 null.
现况草稿三格全空 -> HOLD_NOT_CHECKED, 一格不预填.

与既有件分工 (不重复):
- sentinel_overlap_check.py (上级目录) 只读干跑复算两两不同, 不看签名格;
- signing_check.py 管签名五闸 G1-G5 总账, overlap 只占其中 G3/G4;
- 本件专管 overlap 亲核本身: 三格完整性、核查人非三方、复算对版、
  时刻真实性口径. overlap 过闸只销 G3/G4 两闸 (缺闸 5->3),
  不连带销 candidate/chair_approval 等他人闸.

口径 (执行准备写死):
- 三 seat_id 逐字 question_author=liudi-seat / candidate=junshi-pipeline /
  scorer=deeprhys-chair (裁 A 定版), 未被换名; 本件独立复算两两不同,
  不只信 pairwise_distinct 自报: 复算重叠却报 true 判错, 同人两角
  整集作废开 v3; pairwise_distinct=false 与复算矛盾或确认重叠均判错.
- 核查人只许 sentinel 本身亲核 (非三方): checked_by 为三方之一判错
  (整集作废), 为其他名字判错 (席位代核不算), 缺席判缺闸不冒充已核.
- checked_at 须核时真实时刻带时区 ISO8601: 无时区不猜判错;
  不得早于裁 A 定版时刻 (座位未定先核不算), 不得与主席 scorer
  签名时刻逐秒相同 (不抄主席时刻, 执行准备步 2).
- 半签 (三格只填一部分) 判 HOLD 缺闸, 不冒充已核; 模板冒充实件
  (_template 在场 / NOT_REGISTERED 却填三格) 判错; 作废集不许当
  overlap 有效. _candidate_checker 注记可保留, 不算签名.
- 凭证形态字段整单拒绝且只报字段名不回显值.

判定: VALID_OVERLAP / HOLD_NOT_CHECKED / HOLD_MISSING_GATES / INVALID.
VALID_OVERLAP 只证 overlap 三格亲核登记过闸, 不等于 candidate 已签 /
chair_approval 已批 / 已晋升 ROLES.json / READY_TO_AUTHOR / 出题点灯.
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
    """Return report dict. Pure check: writes nothing, signs nothing."""
    base = {"true_number": "0/31", "price": None, "lights": False,
            "checked_by_this_tool": False}
    if not data:
        return {"status": "HOLD_NOT_CHECKED", "errors": [],
                "missing_gates": ["G3 overlap_check.pairwise_distinct "
                                  "unsigned",
                                  "G4 overlap_check checked_by/checked_at "
                                  "unsigned"],
                "missing_count": 2, **base}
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
        errors.append("voided set: reopen as v3, never valid-overlap")

    # --- seats: verbatim + independently recomputed pairwise distinct ---
    roles = data.get("roles") or {}
    seats = {}
    for role, seat in EXPECTED.items():
        got = (roles.get(role) or {}).get("seat_id")
        seats[role] = got
        if got is None:
            missing.append(f"roles.{role}.seat_id unregistered")
        elif got != seat:
            errors.append(f"roles.{role}.seat_id must be {seat} "
                          f"(verbatim, renamed seat voids the set)")
    present = [s for s in seats.values() if s]
    recomputed_distinct = (len(present) == 3
                           and len(set(present)) == 3)
    if len(present) == 3 and not recomputed_distinct:
        errors.append("seat_id not pairwise distinct (one person, two "
                      "roles: void set, reopen v3)")

    # --- overlap three cells ---
    oc = data.get("overlap_check") or {}
    distinct = oc.get("pairwise_distinct")
    checked_by = oc.get("checked_by")
    checked_at_raw = oc.get("checked_at")
    checked_at = _time(checked_at_raw)

    if distinct is None:
        missing.append("G3 overlap_check.pairwise_distinct unsigned")
    elif distinct is True:
        if len(present) == 3 and not recomputed_distinct:
            errors.append("pairwise_distinct=true contradicts recomputed "
                          "overlap (self-report never overrides recompute)")
        elif len(present) < 3:
            errors.append("pairwise_distinct=true before all seats "
                          "registered (cannot check what is not seated)")
    elif distinct is False:
        errors.append("pairwise_distinct=false: overlap confirmed or "
                      "contradicts recompute, void set and reopen v3")
    else:
        errors.append("pairwise_distinct must be true/false/null")

    if checked_by is None or checked_at_raw is None:
        missing.append("G4 overlap_check checked_by/checked_at unsigned")
    if checked_by is not None:
        if checked_by in present:
            errors.append("checked_by is a role party (checker must be "
                          "non-role; void set, reopen v3)")
        elif checked_by != CHECKER:
            errors.append(f"checked_by must be {CHECKER} itself "
                          f"(no seat proxy-checking)")
    if checked_at_raw is not None and checked_at is None:
        errors.append("checked_at must be ISO8601 with timezone "
                      "(no guessing naive times)")
    if checked_at is not None:
        decided = _time((data.get("chair_decision_ref") or {})
                        .get("decided_at"))
        if decided is not None and checked_at < decided:
            errors.append("checked_at before chair option-A seat decision "
                          "(seats not fixed yet, check does not count)")
        scorer_at = _time((roles.get("scorer") or {}).get("registered_at"))
        if scorer_at is not None and checked_at == scorer_at:
            errors.append("checked_at identical to chair scorer signing "
                          "time (copied time, not a real check moment)")

    filled = any(v is not None
                 for v in (distinct, checked_by, checked_at_raw))
    if data.get("status") == "NOT_REGISTERED" and filled:
        errors.append("status NOT_REGISTERED but overlap cells filled "
                      "(half-registered, register honestly)")

    if errors:
        status = "INVALID"
    elif missing:
        status = ("HOLD_NOT_CHECKED" if not filled
                  else "HOLD_MISSING_GATES")
    else:
        status = "VALID_OVERLAP"
    return {"status": status, "errors": errors, "missing_gates": missing,
            "missing_count": len(missing),
            "recomputed_pairwise_distinct": recomputed_distinct,
            "seats": seats, **base}


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("--roles", default=str(ROOT / "ROLES.draft.json"),
                   help="ROLES draft/artifact carrying overlap_check")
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
              f"(not checked by this tool)")
        for e in report["errors"]:
            print(" -", e)
        for m in report["missing_gates"]:
            print(" ~", m)
    return 0 if report["status"] == "VALID_OVERLAP" else 1


if __name__ == "__main__":
    sys.exit(main())
