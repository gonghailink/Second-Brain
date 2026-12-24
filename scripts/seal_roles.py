#!/usr/bin/env python3
"""Junshi seal-roles check: validate a SEAL artifact against ROLES. Local only.

承 SEAL-PREP 九步 + SEAL-EXECUTION-TABLE 的只读机器闸, 主攻步5
「SEAL roles 三行与 ROLES.json 逐字对版」及封存六格完整性:
只校验、不封存、不发题、不改哈希、不写文件、不联网、不点灯.
真数恒 0/31, price 恒 null. 现况 SEAL.json/ROLES.json 均不存在
-> HOLD_NOT_SEALED, 一格不预填.

口径 (主席裁定写死):
- 三 seat_id 逐字 question_author=liudi-seat / candidate=junshi-pipeline /
  scorer=deeprhys-chair, 两两不同 (同人两角整集作废); 给了 ROLES 实件时
  与 roles.*.seat_id 逐字对版, 且 ROLES 须 REGISTERED 未作废.
- sealed_by=deeprhys-chair (主席 2026-12-24 17:27 裁, 非答题方);
  sealed_by 为答题方 junshi-pipeline 判错.
- 封存六格缺一不发题: questions_sha256 / rubric_sha256 (64 位小写 hex,
  双哈希不得相同) / sealed_at (带时区 ISO) / sealed_by /
  rubric_readonly=true / author_drafts_disposed 已登记.
- spec 写死: 10 题, 权重 25/25/20/20/10, 单题过线 70, 整集 >=7,
  四层 personal3/private_company3/listed_company2/nation2,
  synthetic=true, incomplete=HOLD. 改 spec 判错.
- 模板冒充实件 (_template 在场 / status=NOT_SEALED 却填哈希) 判错或 HOLD;
  作废集不许当封存有效.
- 给了 --questions/--rubric 实件时流式复算 sha256 对版, 漂移判错停手,
  永不静默改哈希凑绿. 给了 ROLES 时 sealed_at 不得早于三方登记与
  chair_approval (先登记批准, 后出题封存).
- 凭证形态字段整单拒绝且只报字段名不回显值.

判定: VALID_SEALED / HOLD_NOT_SEALED / HOLD_MISSING_GATES / INVALID.
VALID_SEALED 只证封存登记形态与对版过闸, 不等于已发题/已答/已评分/点灯.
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
SEALED_BY = "deeprhys-chair"
SPEC = {"total_questions": 10, "dimension_weights": [25, 25, 20, 20, 10],
        "pass_per_question": 70, "pass_questions_min": 7,
        "layers": {"personal": 3, "private_company": 3,
                   "listed_company": 2, "nation": 2},
        "synthetic": True, "incomplete": "HOLD"}
SHA256_RE = re.compile(r"^[0-9a-f]{64}$")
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


def file_sha256(path):
    """Streaming sha256 of a real artifact (hash only, never interprets)."""
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def validate(seal, roles=None, questions_sha256=None, rubric_sha256=None):
    """Return report dict. Pure check: writes nothing, seals nothing."""
    base = {"true_number": "0/31", "price": None, "lights": False,
            "sealed_by_this_tool": False}
    if not seal:
        return {"status": "HOLD_NOT_SEALED",
                "errors": [], "missing_gates": ["SEAL.json absent"],
                "missing_count": 1, **base}
    errors, missing = [], []

    for name in _secret_fields(seal):
        errors.append(f"credential-shaped field refused: {name}")
    if "_template" in seal:
        errors.append("template masquerading as artifact (_template present)")
    if seal.get("set_id") != "junshi-blind-v2":
        errors.append("set_id mismatch")
    if seal.get("price") is not None:
        errors.append("price must be null")
    if seal.get("true_number") not in (None, "0/31"):
        errors.append("true_number must be 0/31")
    if (seal.get("void") or {}).get("voided"):
        errors.append("voided set: reopen as v3, never valid-sealed")

    spec = seal.get("spec") or {}
    for key, want in SPEC.items():
        if spec.get(key) != want:
            errors.append(f"spec.{key} drifted from frozen spec")

    # --- roles: verbatim seats, pairwise distinct, verbatim vs ROLES ---
    seal_roles = seal.get("roles") or {}
    seats = []
    for role, seat in EXPECTED.items():
        got = seal_roles.get(role)
        # SEAL template stores bare seat_id strings; tolerate {seat_id: ...}
        if isinstance(got, dict):
            got = got.get("seat_id")
        if got is None:
            missing.append(f"roles.{role} unregistered")
        elif got != seat:
            errors.append(f"roles.{role} must be {seat} (verbatim)")
        seats.append(got)
    if len([s for s in seats if s]) == 3 and len(set(seats)) != 3:
        errors.append("seat_id not pairwise distinct (one person, two roles)")

    roles_times = []
    if roles is None:
        missing.append("ROLES.json absent: step5 verbatim check cannot run")
    else:
        if roles.get("set_id") != "junshi-blind-v2":
            errors.append("ROLES set_id mismatch")
        if roles.get("status") != "REGISTERED":
            errors.append("ROLES status must be REGISTERED before sealing")
        if (roles.get("void") or {}).get("voided"):
            errors.append("ROLES voided: never seal against a voided set")
        rroles = roles.get("roles") or {}
        for role, seat in EXPECTED.items():
            r = rroles.get(role) or {}
            if r.get("seat_id") != seat:
                errors.append(f"ROLES roles.{role}.seat_id drifted "
                              f"from SEAL verbatim {seat}")
            t = _time(r.get("registered_at"))
            if t is not None:
                roles_times.append(t)
        ca_t = _time((roles.get("chair_approval") or {}).get("approved_at"))
        if ca_t is not None:
            roles_times.append(ca_t)

    # --- seal six cells ---
    s = seal.get("seal") or {}
    q_hash, r_hash = s.get("questions_sha256"), s.get("rubric_sha256")
    for name, val in (("questions_sha256", q_hash),
                      ("rubric_sha256", r_hash)):
        if val is None:
            missing.append(f"seal.{name} unfilled")
        elif not (isinstance(val, str) and SHA256_RE.match(val)):
            errors.append(f"seal.{name} must be 64-char lowercase sha256")
    if q_hash and r_hash and q_hash == r_hash:
        errors.append("questions/rubric hashes identical (wrong file hashed)")
    if questions_sha256 is not None and q_hash != questions_sha256:
        errors.append("questions file hash drifted from SEAL (stop, report)")
    if rubric_sha256 is not None and r_hash != rubric_sha256:
        errors.append("rubric file hash drifted from SEAL (stop, report)")

    sealed_at = _time(s.get("sealed_at"))
    if s.get("sealed_at") is None:
        missing.append("seal.sealed_at unfilled")
    elif sealed_at is None:
        errors.append("seal.sealed_at must be ISO8601 with timezone")
    elif roles_times and sealed_at < max(roles_times):
        errors.append("sealed_at before ROLES registration/approval")

    sealed_by = s.get("sealed_by")
    if sealed_by is None:
        missing.append("seal.sealed_by unfilled")
    elif sealed_by == EXPECTED["candidate"]:
        errors.append("sealed_by is the candidate (answerer never seals)")
    elif sealed_by != SEALED_BY:
        errors.append(f"sealed_by must be {SEALED_BY} (chair ruling)")

    if s.get("rubric_readonly") is None:
        missing.append("seal.rubric_readonly unregistered")
    elif s.get("rubric_readonly") is not True:
        errors.append("seal.rubric_readonly must be true")
    disposed = s.get("author_drafts_disposed")
    if disposed is None or disposed is False or disposed == "":
        missing.append("seal.author_drafts_disposed unregistered")

    status_field = seal.get("status")
    filled = any(v is not None for v in
                 (q_hash, r_hash, s.get("sealed_at"), sealed_by))
    if status_field == "NOT_SEALED":
        if filled:
            errors.append("status NOT_SEALED but seal cells filled "
                          "(half-sealed, register honestly)")
        elif not errors:
            missing.append("status NOT_SEALED")
    elif status_field != "SEALED":
        errors.append("status must be SEALED for a sealed artifact")

    # --- downstream chronology, only when present (never required here) ---
    for section, key in (("issue", "issued_at"),
                         ("submission", "submitted_at"),
                         ("scoring", "unsealed_at")):
        raw = (seal.get(section) or {}).get(key)
        if raw is not None:
            t = _time(raw)
            if t is None:
                errors.append(f"{section}.{key} must be ISO8601 with timezone")
            elif sealed_at is not None and t < sealed_at:
                errors.append(f"{section}.{key} before sealed_at")

    if errors:
        status = "INVALID"
    elif missing:
        status = ("HOLD_NOT_SEALED" if status_field == "NOT_SEALED"
                  else "HOLD_MISSING_GATES")
    else:
        status = "VALID_SEALED"
    return {"status": status, "errors": errors, "missing_gates": missing,
            "missing_count": len(missing), **base}


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("--seal", default=str(ROOT / "SEAL.json"))
    p.add_argument("--roles", default=str(ROOT / "ROLES.json"))
    p.add_argument("--questions", help="questions.json to re-hash vs SEAL")
    p.add_argument("--rubric", help="rubric.sealed.json to re-hash vs SEAL")
    p.add_argument("--json", action="store_true")
    a = p.parse_args(argv)
    try:
        seal = (json.loads(Path(a.seal).read_text())
                if Path(a.seal).exists() else None)
        roles = (json.loads(Path(a.roles).read_text())
                 if Path(a.roles).exists() else None)
        q = file_sha256(a.questions) if a.questions else None
        r = file_sha256(a.rubric) if a.rubric else None
    except Exception as e:
        print(f"READ_ERROR {e}")
        return 2
    report = validate(seal, roles=roles, questions_sha256=q,
                      rubric_sha256=r)
    if a.json:
        print(json.dumps(report, ensure_ascii=False, indent=1))
    else:
        print(f"{report['status']} missing={report.get('missing_count', 0)} "
              f"true={report['true_number']} (not sealed by this tool)")
        for e in report["errors"]:
            print(" -", e)
        for m in report["missing_gates"]:
            print(" ~", m)
    return 0 if report["status"] == "VALID_SEALED" else 1


if __name__ == "__main__":
    sys.exit(main())
