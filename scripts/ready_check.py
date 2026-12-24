#!/usr/bin/env python3
"""Junshi ready check: validate READY_TO_AUTHOR judgement. Local only.

承 READY-JUDGEMENT-PREP (签名清单第 7 项) 的只读机器闸:
晋升后登记闸判定记录 + ROLES.json 回读四项, 只校验、不代判、
不预填判定、不晋升、不下开工令、不写文件、不联网、不点灯.
真数恒 0/31, price 恒 null. 现况 ROLES.json 不存在 ->
HOLD_NOT_REGISTERED, 一格不预填.

与既有件分工 (不重复):
- promote_check.py 管草稿能否晋升与晋升件逐字对平, 本件不晋升;
- approval_check.py / overlap_check.py 管单闸亲签, 本件只引用结果;
- 上级 check_roles_registration.py 是登记闸本体, 但不核 status /
  seat 逐字 / approved_by / voided (判定准备明说靠回读补核),
  也不管判定留痕; 本件专管回读四项 + 判定记录本身;
- author_check.py 管开工令, 本件只产 ready_verdict 供其引用.
  VALID_READY 只开出题门, 不等于已下开工令/已出题/封存/发题/点灯.

口径 (判定准备写死):
- 判定前四核: 第 1-5 项签齐 + chair_approval 亲填 (缺闸 0),
  晋升已执行 (status=REGISTERED, 无 _draft/_template 残留),
  回读四项 status/set_id/seat 逐字/approved_by/voided 全对,
  判定只跑登记闸一遍并留痕, 不连带出题/封存/发题.
- 三 seat_id 逐字 liudi-seat/junshi-pipeline/deeprhys-chair 且
  两两不同; overlap 核查人 sentinel 非三方; 批准人 deeprhys-chair
  且批准时刻不早于其余签名 (批准在最后).
- 6-7 不可换序不可合并: 未晋升 (草稿/缺件) 却有 READY 判定
  判错; 判定人只许主席 deeprhys-chair, 代判判错; judged_at
  带时区、不早于 approved_at、不与批准时刻逐秒相同 (合并冒充).
- 判定记录: verdict 逐字 READY_TO_AUTHOR 才算 READY; verdict 为
  NOT_REGISTERED/INVALID 是诚实未 READY (HOLD_NOT_READY, 停手
  不出题), 不是过闸; exit_code 须 0 且 gate_output 原文以
  READY_TO_AUTHOR 开头, 三者任一不符判错.
- 留痕对平: roles_sha256 64 位小写 hex、roles_bytes 正整数,
  给了实件哈希/字节时逐字对平, 漂移判错停手不改件凑 READY.
- READY 不连带: 判定记录声称已开工/封存/发题/点灯判错;
  price 非 null、true_number 非 0/31、作废集判错.
- 凭证形态字段整单拒绝且只报字段名不回显值.

判定: VALID_READY / HOLD_NOT_REGISTERED / HOLD_MISSING_GATES /
HOLD_NOT_JUDGED / HOLD_NOT_READY / INVALID.
退出码 0 有效 / 1 HOLD 或 INVALID / 2 读不了.
"""
import argparse
import hashlib
import json
import re
import sys
from datetime import datetime
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
EXPECTED = {"question_author": "liudi-seat", "candidate": "junshi-pipeline",
            "scorer": "deeprhys-chair"}
JUDGE = "deeprhys-chair"
CHECKER = "sentinel"
VERDICT = "READY_TO_AUTHOR"
SECRET_KEYS = {"api_key", "apikey", "token", "access_token", "secret",
               "password", "passphrase", "private_key", "credential",
               "credentials", "authorization"}
SHA_RE = re.compile(r"^[0-9a-f]{64}$")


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


def validate(roles, judgement=None, roles_sha256=None, roles_bytes=None):
    """Return report dict. Pure check: writes nothing, judges nothing."""
    base = {"true_number": "0/31", "price": None, "lights": False,
            "judged_by_this_tool": False, "ready_to_author": False}
    if not roles:
        missing = ["ROLES.json absent (not promoted)",
                   "ready judgement not recorded"]
        return {"status": "HOLD_NOT_REGISTERED", "errors": [],
                "missing_gates": missing, "missing_count": len(missing),
                **base}
    errors, missing = [], []

    for name in _secret_fields(roles) + _secret_fields(judgement or {}):
        errors.append(f"credential-shaped field refused: {name}")
    if "_template" in roles:
        errors.append("template masquerading as artifact (_template present)")
    # --- readback four items (判定前四核第 3 条) ---
    if roles.get("set_id") != "junshi-blind-v2":
        errors.append("set_id mismatch (readback)")
    registered = roles.get("status") == "REGISTERED"
    if "_draft" in roles and registered:
        errors.append("promoted artifact still carries _draft")
    if not registered:
        missing.append("status not REGISTERED (not promoted, item 6)")
    if roles.get("price") is not None:
        errors.append("price must be null")
    if roles.get("true_number") not in (None, "0/31"):
        errors.append("true_number must be 0/31")
    if (roles.get("void") or {}).get("voided"):
        errors.append("voided set: READY void with set, reopen as v3")
    if registered and roles.get("promoted_from") != "ROLES.draft.json":
        errors.append("promoted_from must be ROLES.draft.json (readback)")

    # --- items 1-3 signing + seats verbatim (readback) ---
    role_cells = roles.get("roles") or {}
    seats, signed_at = {}, []
    for role, seat in EXPECTED.items():
        cell = role_cells.get(role) or {}
        got = cell.get("seat_id")
        seats[role] = got
        if got is None:
            missing.append(f"roles.{role}.seat_id unregistered")
        elif got != seat:
            errors.append(f"roles.{role}.seat_id must be {seat} "
                          f"(verbatim readback, renamed seat voids set)")
        if not cell.get("display_name"):
            missing.append(f"roles.{role}.display_name missing")
        reg_raw = cell.get("registered_at")
        reg = _time(reg_raw)
        if reg_raw is None:
            missing.append(f"roles.{role}.registered_at unsigned")
        elif reg is None:
            errors.append(f"roles.{role}.registered_at must be ISO8601 "
                          f"with timezone")
        else:
            signed_at.append(reg)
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

    # --- item 4 overlap result ---
    oc = roles.get("overlap_check") or {}
    if oc.get("pairwise_distinct") is not True:
        if oc.get("pairwise_distinct") is None:
            missing.append("overlap_check.pairwise_distinct unsigned")
        else:
            errors.append("overlap_check.pairwise_distinct must be true")
    checked_by, checked_raw = oc.get("checked_by"), oc.get("checked_at")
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
        signed_at.append(checked_at)

    # --- item 5 chair approval (readback approved_by) ---
    ca = roles.get("chair_approval") or {}
    approved_by, approved_raw = ca.get("approved_by"), ca.get("approved_at")
    approved_at = _time(approved_raw)
    if approved_by is None or approved_raw is None:
        missing.append("chair_approval unsigned")
    if approved_by is not None and approved_by != JUDGE:
        errors.append(f"approved_by must be {JUDGE} itself (readback, "
                      f"no proxy approval)")
    if approved_raw is not None and approved_at is None:
        errors.append("approved_at must be ISO8601 with timezone")
    if approved_at is not None and signed_at and approved_at < max(signed_at):
        errors.append("chair_approval signed before other gates "
                      "(approval must be last)")

    # --- item 7 judgement record ---
    verdict = (judgement or {}).get("verdict")
    claimed_ready = verdict == VERDICT
    if judgement is None:
        missing.append("ready judgement not recorded (item 7)")
    elif judgement.get("judged") is False or verdict is None:
        missing.append("ready judgement not recorded (item 7)")
        if judgement.get("judged_at") is not None:
            errors.append("judged_at filled but verdict null "
                          "(half-judged, register honestly)")
    elif verdict in ("NOT_REGISTERED", "INVALID"):
        pass  # honest not-ready, handled as HOLD_NOT_READY below
    elif not claimed_ready:
        errors.append(f"verdict must be {VERDICT} verbatim, got other")

    if judgement is not None and verdict is not None:
        judged_by = judgement.get("judged_by")
        judged_raw = judgement.get("judged_at")
        judged_at = _time(judged_raw)
        if judged_by != JUDGE:
            errors.append(f"judged_by must be {JUDGE} itself "
                          f"(no proxy judgement)")
        if judged_raw is None:
            errors.append("judged_at missing (judgement must be traced)")
        elif judged_at is None:
            errors.append("judged_at must be ISO8601 with timezone")
        if judgement.get("price") is not None:
            errors.append("judgement price must be null")
        if judgement.get("true_number") not in (None, "0/31"):
            errors.append("judgement true_number must be 0/31")
        for flag in ("authoring_started", "sealed", "dispatched", "lights"):
            if judgement.get(flag):
                errors.append(f"READY does not entail {flag} "
                              f"(item 7 opens authoring gate only)")
        if claimed_ready:
            if missing:
                errors.append("READY judged before items 1-6 complete "
                              "(6-7 must not swap or merge)")
            if judgement.get("exit_code") != 0:
                errors.append("gate exit_code must be 0 for READY")
            gate_out = judgement.get("gate_output")
            if not (isinstance(gate_out, str)
                    and gate_out.startswith(VERDICT)):
                errors.append("gate_output must start with READY_TO_AUTHOR "
                              "(verbatim gate output, not a paraphrase)")
            sha = judgement.get("roles_sha256")
            if not (isinstance(sha, str) and SHA_RE.match(sha)):
                errors.append("roles_sha256 must be 64 lowercase hex")
            elif roles_sha256 is not None and sha != roles_sha256:
                errors.append("roles_sha256 drifted from ROLES.json "
                              "(stop, never edit artifact to fit READY)")
            nbytes = judgement.get("roles_bytes")
            if (not isinstance(nbytes, int) or isinstance(nbytes, bool)
                    or nbytes <= 0):
                errors.append("roles_bytes must be a positive integer")
            elif roles_bytes is not None and nbytes != roles_bytes:
                errors.append("roles_bytes drifted from ROLES.json")
            if judged_at is not None and approved_at is not None:
                if judged_at < approved_at:
                    errors.append("judged_at before chair approval "
                                  "(judgement precedes what it judges)")
                elif judged_at == approved_at:
                    errors.append("judged_at identical to approved_at "
                                  "(items 5-7 merged, not sequential)")

    if errors:
        status = "INVALID"
    elif verdict in ("NOT_REGISTERED", "INVALID"):
        status = "HOLD_NOT_READY"
    elif missing:
        status = ("HOLD_NOT_REGISTERED" if not registered
                  else "HOLD_MISSING_GATES" if len(missing) > 1
                  else "HOLD_NOT_JUDGED")
    else:
        status = "VALID_READY"
    return {"status": status, "errors": errors, "missing_gates": missing,
            "missing_count": len(missing), "seats": seats,
            **{**base, "ready_to_author": status == "VALID_READY"}}


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("--roles", default=str(ROOT / "ROLES.json"),
                   help="promoted ROLES.json artifact")
    p.add_argument("--judgement", help="ready judgement record JSON")
    p.add_argument("--json", action="store_true")
    a = p.parse_args(argv)
    try:
        roles_path = Path(a.roles)
        roles = (json.loads(roles_path.read_text())
                 if roles_path.exists() else None)
        sha = (hashlib.sha256(roles_path.read_bytes()).hexdigest()
               if roles_path.exists() else None)
        nbytes = roles_path.stat().st_size if roles_path.exists() else None
        judgement = (json.loads(Path(a.judgement).read_text())
                     if a.judgement else None)
    except Exception as e:
        print(f"READ_ERROR {e}")
        return 2
    report = validate(roles, judgement, roles_sha256=sha,
                      roles_bytes=nbytes)
    if a.json:
        print(json.dumps(report, ensure_ascii=False, indent=1))
    else:
        print(f"{report['status']} missing={report['missing_count']} "
              f"true={report['true_number']} "
              f"(not judged by this tool)")
        for e in report["errors"]:
            print(" -", e)
        for m in report["missing_gates"]:
            print(" ~", m)
    return 0 if report["status"] == "VALID_READY" else 1


if __name__ == "__main__":
    sys.exit(main())
