#!/usr/bin/env python3
"""Junshi author check: validate authoring order + questions artifact. Local only.

承 AUTHORING-GATE-PREP 开门前四核与执行步骤的只读机器闸:
只校验、不下开工令、不出题、不改题面、不写文件、不联网、不封存、不点灯.
真数恒 0/31, price 恒 null. 现况开工令/questions.json/ROLES.json
均不存在 -> HOLD_NOT_AUTHORED, 一格不预填.

口径 (AUTHORING-GATE-PREP 写死):
- 顺序: 签名齐 -> chair_approval -> 晋升 -> READY 判定 -> 开工令 ->
  六弟隔离出题 -> 封存. 未下令前 questions.json 不得出现, 出现即 INVALID.
- 开工令: issued_by=deeprhys-chair 亲下, recipient=liudi-seat,
  ready_verdict 逐字 READY_TO_AUTHOR, ready_checked_at 不晚于 issued_at,
  roles_sha256/roles_bytes 与 ROLES.json 实件对版 (漂移停手重判).
- 出题: authored_by 只许 liudi-seat (答题 junshi-pipeline / 评分
  deeprhys-chair 代出题判错), authored_at 不早于开工令,
  isolation_attested=true (出题期不接触答题方/评分方).
- 题面: 恰 10 题 Q1-Q10 顺序不乱, 四层 personal3/private_company3/
  listed_company2/nation2 逐题对版, prompt 非空, synthetic=true 明标,
  题面互不重复, 不含评分维度名/细则泄露词, 题对象只许
  id/layer/prompt/synthetic 四字段 (答案/预期字段混入判错).
- 模板冒充实件 (_template 在场 / EMPTY 状态却填题面) 判错;
  作废集不许当出题有效. 凭证形态字段整单拒绝且只报字段名不回显值.

开工令实件形态 (主席下令时登记, 本件只校验):
  {set_id, status: "ORDER_ISSUED", ready_verdict, ready_checked_at,
   roles_sha256, roles_bytes,
   order: {issued_by, recipient, issued_at}}
题面实件形态 (六弟隔离出题后登记, 本件只校验):
  {set_id, status: "AUTHORED", authored_by, authored_at,
   isolation_attested, questions: [{id, layer, prompt, synthetic}]}

判定: VALID_AUTHORED / HOLD_NOT_AUTHORED / HOLD_MISSING_GATES / INVALID.
VALID_AUTHORED 只证开工令与题面形态/顺序过闸, 不等于已封存/发题/
答题/评分/判定/点灯. 退出码 0 有效 / 1 HOLD 或 INVALID / 2 读不了.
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
LAYERS = (["personal"] * 3 + ["private_company"] * 3
          + ["listed_company"] * 2 + ["nation"] * 2)
QUESTION_FIELDS = {"id", "layer", "prompt", "synthetic"}
LEAK_TERMS = ("rubric", "criteria", "评分维度", "评分细则", "维度权重",
              "per_question", "pass_per_question")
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


def _common(doc, label, errors):
    for name in _secret_fields(doc):
        errors.append(f"{label} credential-shaped field refused: {name}")
    if "_template" in doc:
        errors.append(f"{label} template masquerading as artifact "
                      "(_template present)")
    if doc.get("set_id") != "junshi-blind-v2":
        errors.append(f"{label} set_id mismatch")
    if doc.get("price") is not None:
        errors.append(f"{label} price must be null")
    if doc.get("true_number") not in (None, "0/31"):
        errors.append(f"{label} true_number must be 0/31")
    if (doc.get("void") or {}).get("voided"):
        errors.append(f"{label} voided set: reopen as v3, never valid")


def validate(order, questions, roles=None, roles_sha256=None,
             roles_bytes=None):
    """Return report dict. Pure check: writes nothing, authors nothing."""
    base = {"true_number": "0/31", "price": None, "lights": False,
            "authored_by_this_tool": False}
    if not order and not questions:
        return {"status": "HOLD_NOT_AUTHORED", "errors": [],
                "missing_gates": ["authoring order absent",
                                  "questions.json absent"],
                "missing_count": 2, **base}
    errors, missing = [], []
    issued_at = None

    # --- authoring order (chair-issued, after READY) ---
    if not order:
        errors.append("questions present before authoring order "
                      "(stop, register deviation)")
    else:
        _common(order, "order", errors)
        if order.get("status") != "ORDER_ISSUED":
            errors.append("order status must be ORDER_ISSUED")
        verdict = order.get("ready_verdict")
        if verdict is None:
            missing.append("order.ready_verdict unregistered")
        elif verdict != "READY_TO_AUTHOR":
            errors.append("order.ready_verdict must be READY_TO_AUTHOR "
                          "(not READY, gate stays shut)")
        ready_at = _time(order.get("ready_checked_at"))
        if order.get("ready_checked_at") is None:
            missing.append("order.ready_checked_at unregistered")
        elif ready_at is None:
            errors.append("order.ready_checked_at must be ISO8601 "
                          "with timezone")
        o = order.get("order") or {}
        if o.get("issued_by") is None:
            missing.append("order.issued_by unregistered")
        elif o.get("issued_by") != EXPECTED["scorer"]:
            errors.append("order.issued_by must be deeprhys-chair "
                          "(chair issues the order personally)")
        if o.get("recipient") is None:
            missing.append("order.recipient unregistered")
        elif o.get("recipient") != EXPECTED["question_author"]:
            errors.append("order.recipient must be liudi-seat "
                          "(only the question author receives it)")
        issued_at = _time(o.get("issued_at"))
        if o.get("issued_at") is None:
            missing.append("order.issued_at unregistered")
        elif issued_at is None:
            errors.append("order.issued_at must be ISO8601 with timezone")
        elif ready_at is not None and issued_at < ready_at:
            errors.append("order issued before READY verdict trace")
        r_hash, r_bytes = order.get("roles_sha256"), order.get("roles_bytes")
        if r_hash is None:
            missing.append("order.roles_sha256 unregistered")
        elif not (isinstance(r_hash, str) and SHA256_RE.match(r_hash)):
            errors.append("order.roles_sha256 must be 64-char "
                          "lowercase sha256")
        elif roles_sha256 is not None and r_hash != roles_sha256:
            errors.append("ROLES.json hash drifted from READY trace "
                          "(stop, re-judge)")
        if r_bytes is None:
            missing.append("order.roles_bytes unregistered")
        elif not (isinstance(r_bytes, int)
                  and not isinstance(r_bytes, bool) and r_bytes > 0):
            errors.append("order.roles_bytes must be a positive integer")
        elif roles_bytes is not None and r_bytes != roles_bytes:
            errors.append("ROLES.json bytes drifted from READY trace "
                          "(stop, re-judge)")

    # --- ROLES read-back (gate precondition, never assumed) ---
    if roles is None:
        if order:
            missing.append("ROLES.json absent: READY read-back "
                           "cannot run")
    else:
        if roles.get("set_id") != "junshi-blind-v2":
            errors.append("ROLES set_id mismatch")
        if roles.get("status") != "REGISTERED":
            errors.append("ROLES status must be REGISTERED before "
                          "authoring")
        if (roles.get("void") or {}).get("voided"):
            errors.append("ROLES voided: never author against a "
                          "voided set")
        rroles = roles.get("roles") or {}
        for role, seat in EXPECTED.items():
            if (rroles.get(role) or {}).get("seat_id") != seat:
                errors.append(f"ROLES roles.{role}.seat_id drifted "
                              f"from verbatim {seat}")

    # --- questions artifact (liudi-seat, isolated, after the order) ---
    if not questions:
        missing.append("questions.json absent (gate open is not "
                       "authored)")
    else:
        _common(questions, "questions", errors)
        authored_by = questions.get("authored_by")
        if authored_by is None:
            missing.append("questions.authored_by unregistered")
        elif authored_by in (EXPECTED["candidate"], EXPECTED["scorer"]):
            errors.append("authored_by is candidate/scorer "
                          "(never author your own blind set)")
        elif authored_by != EXPECTED["question_author"]:
            errors.append("questions.authored_by must be liudi-seat")
        authored_at = _time(questions.get("authored_at"))
        if questions.get("authored_at") is None:
            missing.append("questions.authored_at unregistered")
        elif authored_at is None:
            errors.append("questions.authored_at must be ISO8601 "
                          "with timezone")
        elif issued_at is not None and authored_at < issued_at:
            errors.append("authored_at before authoring order")
        iso = questions.get("isolation_attested")
        if iso is None:
            missing.append("questions.isolation_attested unregistered")
        elif iso is not True:
            errors.append("questions.isolation_attested must be true")
        items = questions.get("questions")
        filled = isinstance(items, list) and any(
            isinstance(q, dict) and q.get("prompt") for q in items)
        status_field = questions.get("status")
        if status_field == "EMPTY_NO_QUESTIONS":
            if filled:
                errors.append("status EMPTY_NO_QUESTIONS but prompts "
                              "filled (half-authored, register honestly)")
            else:
                missing.append("status EMPTY_NO_QUESTIONS")
        elif status_field != "AUTHORED":
            errors.append("questions status must be AUTHORED for an "
                          "authored artifact")
        if not isinstance(items, list):
            errors.append("questions.questions must be a list")
            items = []
        if len(items) != 10:
            errors.append(f"questions must be exactly 10, "
                          f"got {len(items)}")
        prompts = []
        for i, q in enumerate(items):
            want_id, want_layer = f"Q{i + 1}", LAYERS[i] if i < 10 else None
            if not isinstance(q, dict):
                errors.append(f"{want_id} must be an object")
                continue
            extra = sorted(set(q) - QUESTION_FIELDS)
            if extra:
                errors.append(f"{want_id} extra fields refused: "
                              + ",".join(extra))
            if q.get("id") != want_id:
                errors.append(f"question {i + 1} id must be {want_id} "
                              "(order frozen)")
            if want_layer and q.get("layer") != want_layer:
                errors.append(f"{want_id} layer must be {want_layer} "
                              "(3/3/2/2 frozen)")
            prompt = q.get("prompt")
            if prompt is None:
                missing.append(f"{want_id}.prompt unfilled")
            elif not isinstance(prompt, str) or len(prompt.strip()) < 10:
                errors.append(f"{want_id}.prompt must be non-trivial text")
            else:
                low = prompt.lower()
                for term in LEAK_TERMS:
                    if term in low:
                        errors.append(f"{want_id}.prompt leaks scoring "
                                      f"term: {term}")
                prompts.append(" ".join(prompt.split()).lower())
            if q.get("synthetic") is None:
                missing.append(f"{want_id}.synthetic unmarked")
            elif q.get("synthetic") is not True:
                errors.append(f"{want_id}.synthetic must be true "
                              "(synthetic scenarios, marked)")
        if len(prompts) != len(set(prompts)):
            errors.append("duplicate prompts (10 distinct scenarios)")

    if errors:
        status = "INVALID"
    elif missing:
        status = ("HOLD_NOT_AUTHORED" if not questions
                  else "HOLD_MISSING_GATES")
    else:
        status = "VALID_AUTHORED"
    return {"status": status, "errors": errors, "missing_gates": missing,
            "missing_count": len(missing), **base}


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("--order", default=str(ROOT / "AUTHORING-ORDER.json"))
    p.add_argument("--questions", default=str(ROOT / "questions.json"))
    p.add_argument("--roles", default=str(ROOT / "ROLES.json"))
    p.add_argument("--json", action="store_true")
    a = p.parse_args(argv)
    try:
        order = (json.loads(Path(a.order).read_text())
                 if Path(a.order).exists() else None)
        questions = (json.loads(Path(a.questions).read_text())
                     if Path(a.questions).exists() else None)
        roles = (json.loads(Path(a.roles).read_text())
                 if Path(a.roles).exists() else None)
        r_hash = file_sha256(a.roles) if Path(a.roles).exists() else None
        r_bytes = (Path(a.roles).stat().st_size
                   if Path(a.roles).exists() else None)
    except Exception as e:
        print(f"READ_ERROR {e}")
        return 2
    report = validate(order, questions, roles=roles,
                      roles_sha256=r_hash, roles_bytes=r_bytes)
    if a.json:
        print(json.dumps(report, ensure_ascii=False, indent=1))
    else:
        print(f"{report['status']} missing={report.get('missing_count', 0)} "
              f"true={report['true_number']} (not authored by this tool)")
        for e in report["errors"]:
            print(" -", e)
        for m in report["missing_gates"]:
            print(" ~", m)
    return 0 if report["status"] == "VALID_AUTHORED" else 1


if __name__ == "__main__":
    sys.exit(main())
