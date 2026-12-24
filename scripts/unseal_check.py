#!/usr/bin/env python3
"""Junshi unseal check: validate unseal (开封) record. Local only.

承 SCORING-PREP 评分六步第2步「验封存」-> 第3步「开封评分」与
SEAL-EXECUTION-TABLE 步9「交卷后评分方先验 rubric_sha256 一致再
开封」的只读机器闸: 只校验开封登记与哈希互证, 不开封、不评分、
不改 rubric/阈值、不写文件、不联网、不点灯. 真数恒 0/31,
price 恒 null. 现况 UNSEAL.json/SEAL.json/SUBMIT.json 实件均不
存在 -> HOLD_NOT_UNSEALED, 一格不预填 (开封时刻/哈希全 null
待实填).

与既有件分工 (不重复):
- seal_roles.py 管封存登记, submit_check.py 管交卷登记,
  score_check.py 管评分记录, 本件专管开封登记面: 谁开封、
  开封前 rubric/answers 双哈希验没验、验哈希与开封时序、
  单次开封唯一;
- VALID_UNSEAL 只证开封登记过闸、哈希对平, 不等于已评分/
  判定 PASS/点灯 (评分另走 score_check 闸).

口径 (SCORING-PREP + SEAL-PREP 步9 写死):
- 顺序: 封存 -> 发题 -> 交卷 -> 验哈希 -> 开封评分. 未交卷
  先开封判错; 验哈希 verified_at 须晚于 submitted_at、早于
  unsealed_at, 任一逐秒相同判合并冒充 (验与开是两步, 不许
  一笔带过).
- 开封人只许 deeprhys-chair 本人 (评分方; 出题 liudi-seat/
  答题 junshi-pipeline 开封判错, 同人两角作废开 v3).
- rubric 哈希三方对平: SEAL 登记 rubric_sha256 == 开封登记
  复算值 rubric_sha256_verified == rubric.sealed.json 实件
  哈希 (给了才核). 任一不符判错: 拒评报主席, 不开封、不改
  SEAL 哈希凑绿. rubric_hash_verified 须逐字 true 且须声明,
  缺声明判待补不默认已验; 声明 false 还开封判错.
- answers 哈希同法对平: 交卷登记 answers_sha256 == 复算值
  answers_sha256_verified == answers 实件哈希 (给了才核),
  answers_hash_verified 须逐字 true 且须声明. 开封验的是
  交卷那一卷, 换卷开封判错.
- rubric_file 逐字 rubric.sealed.json; questions/rubric/
  answers 三哈希两两不同 (抄错件冒充判错).
- 引用对版: submission.submission_id/answers_sha256/
  submitted_at/submitted_by 与 SUBMIT.json 实件逐字对平,
  seal.questions_sha256/rubric_sha256/sealed_at/sealed_by 与
  SEAL.json 实件逐字对平 (给了实件时), 漂移停手重验不凑
  开封. SEAL scoring.unsealed_at 已填时须与本登记一致.
- 单次唯一: unseal_id 形态 junshi-blind-v2-unseal-<序号>,
  supersedes 须 null (首开) 或指向已作废旧开; 同集两张现行
  开封登记判错 (重开须作废旧开开新号, 不许静默二次开封).
- 开封不连带: 登记声称已评分/判定 PASS/点灯判错,
  scores_file 已填判错 (分数登记是评分步的事).
- 登记内出现 rubric/细则内容字段判错 (登记只留哈希, 不抄
  评分表); 模板冒充实件、作废集、price 非 null、
  true_number 非 0/31 判错; 凭证形态字段整单拒绝且只报
  字段名不回显值.

开封实件形态 (评分方开封时登记, 本件只校验):
  {set_id, status: "UNSEALED", unseal_id, supersedes,
   submission: {submission_id, answers_sha256, submitted_at,
                submitted_by},
   seal: {questions_sha256, rubric_sha256, sealed_at, sealed_by},
   unseal: {unsealed_at, unsealed_by, rubric_file,
            rubric_sha256_verified, rubric_hash_verified: true,
            answers_sha256_verified, answers_hash_verified: true,
            verified_at}}

判定: VALID_UNSEAL / HOLD_NOT_UNSEALED / HOLD_MISSING_GATES /
INVALID.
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
UNSEALER = "deeprhys-chair"
FORBIDDEN_UNSEALERS = {"liudi-seat", "junshi-pipeline"}
SHA256_RE = re.compile(r"^[0-9a-f]{64}$")
UNSEAL_ID_RE = re.compile(r"^junshi-blind-v2-unseal-[1-9][0-9]*$")
SECRET_KEYS = {"api_key", "apikey", "token", "access_token", "secret",
               "password", "passphrase", "private_key", "credential",
               "credentials", "authorization"}
LEAK_KEYS = {"rubric", "criteria", "dimension_weights", "pass_per_question",
             "scoring_rubric", "answer_key"}
ENTAIL_FLAGS = ("scored", "judged_pass", "lights")


def _time(v):
    """Parse ISO time; require explicit timezone. Return datetime or None."""
    if not isinstance(v, str) or not v.strip():
        return None
    try:
        t = datetime.fromisoformat(v.replace("Z", "+00:00"))
    except ValueError:
        return None
    return t if t.tzinfo is not None else None


def _fields(obj, keys, prefix=""):
    """Collect field names in keys (names only, never values)."""
    found = []
    if isinstance(obj, dict):
        for k, v in obj.items():
            path = f"{prefix}{k}"
            if str(k).lower() in keys:
                found.append(path)
            found += _fields(v, keys, path + ".")
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            found += _fields(v, keys, f"{prefix}{i}.")
    return found


def file_sha256(path):
    """Streaming sha256 of a real artifact (hash only, never interprets)."""
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def _hash_cell(errors, missing, section, key, label):
    """Read a required sha256 cell; register missing/shape errors."""
    v = section.get(key)
    if v is None:
        missing.append(f"{label} unregistered")
        return None
    if not (isinstance(v, str) and SHA256_RE.match(v)):
        errors.append(f"{label} must be 64 lowercase hex")
        return None
    return v


def _time_cell(errors, missing, section, key, label):
    """Read a required ISO time cell; return (raw, parsed-or-None)."""
    raw = section.get(key)
    if raw is None:
        missing.append(f"{label} unregistered")
        return raw, None
    t = _time(raw)
    if t is None:
        errors.append(f"{label} must be ISO8601 with timezone")
    return raw, t


def validate(unseal, seal=None, submit=None, rubric_sha256=None,
             answers_sha256=None, other_unseal_ids=None):
    """Return report dict. Pure check: writes nothing, unseals nothing."""
    base = {"true_number": "0/31", "price": None, "lights": False,
            "unsealed_by_this_tool": False, "unseal_valid": False}
    if not unseal:
        missing = ["unseal record absent (not unsealed)",
                   "submission reference not registered",
                   "seal reference not registered"]
        return {"status": "HOLD_NOT_UNSEALED", "errors": [],
                "missing_gates": missing, "missing_count": len(missing),
                **base}
    errors, missing = [], []

    for name in (_fields(unseal, SECRET_KEYS)
                 + _fields(seal or {}, SECRET_KEYS)
                 + _fields(submit or {}, SECRET_KEYS)):
        errors.append(f"credential-shaped field refused: {name}")
    for name in _fields(unseal, LEAK_KEYS):
        errors.append(f"rubric content field in unseal record: {name} "
                      "(record keeps hashes only, never the rubric)")
    if "_template" in unseal:
        errors.append("template masquerading as artifact (_template present)")
    if unseal.get("set_id") != "junshi-blind-v2":
        errors.append("set_id mismatch")
    if unseal.get("status") != "UNSEALED":
        errors.append("status must be UNSEALED")
    if unseal.get("price") is not None:
        errors.append("price must be null")
    if unseal.get("true_number") not in (None, "0/31"):
        errors.append("true_number must be 0/31")
    if (unseal.get("void") or {}).get("voided"):
        errors.append("voided set: unseal void with set, reopen as v3")

    # --- single live unseal ---
    unseal_id = unseal.get("unseal_id")
    if unseal_id is None:
        missing.append("unseal_id unregistered")
    elif not (isinstance(unseal_id, str)
              and UNSEAL_ID_RE.match(unseal_id)):
        errors.append("unseal_id must match junshi-blind-v2-unseal-<n>")
    elif other_unseal_ids and unseal_id in other_unseal_ids:
        errors.append("duplicate live unseal_id "
                      "(re-unseal voids the old record first)")
    supersedes = unseal.get("supersedes")
    if supersedes is not None and supersedes == unseal_id:
        errors.append("supersedes must not point at itself")

    # --- unseal does not entail later steps ---
    for flag in ENTAIL_FLAGS:
        if unseal.get(flag):
            errors.append(f"unseal does not entail {flag} "
                          "(later steps run their own gates)")
    if unseal.get("scores_file") is not None:
        errors.append("scores_file already filled "
                      "(score registration belongs to the scoring step)")

    # --- submission reference: which卷 is being opened ---
    sub = unseal.get("submission") or {}
    submission_id = sub.get("submission_id")
    if submission_id is None:
        missing.append("submission.submission_id unregistered "
                       "(no unseal before submission)")
    a_hash = _hash_cell(errors, missing, sub, "answers_sha256",
                        "submission.answers_sha256")
    submitted_raw, submitted_at = _time_cell(
        errors, missing, sub, "submitted_at", "submission.submitted_at")
    submitted_by = sub.get("submitted_by")
    if submitted_by is None:
        missing.append("submission.submitted_by unregistered")
    elif submitted_by != "junshi-pipeline":
        errors.append("submission.submitted_by must be junshi-pipeline "
                      "(only the candidate's submission may be unsealed)")
    if submit is not None:
        if submit.get("status") != "SUBMITTED":
            errors.append("referenced SUBMIT is not SUBMITTED "
                          "(unseal before submission)")
        if (submit.get("submission_id") is not None
                and submission_id is not None
                and submit.get("submission_id") != submission_id):
            errors.append("submission.submission_id drifted from "
                          "SUBMIT.json (stop, re-verify before unseal)")
        answers = submit.get("answers") or {}
        for key, ref in (("answers_sha256", a_hash),
                         ("submitted_at", submitted_raw),
                         ("submitted_by", submitted_by)):
            if (answers.get(key) is not None and ref is not None
                    and answers.get(key) != ref):
                errors.append(f"submission.{key} drifted from SUBMIT.json "
                              "(stop, re-verify before unseal)")

    # --- seal reference: which封 is being opened ---
    s = unseal.get("seal") or {}
    q_hash = _hash_cell(errors, missing, s, "questions_sha256",
                        "seal.questions_sha256")
    r_hash = _hash_cell(errors, missing, s, "rubric_sha256",
                        "seal.rubric_sha256")
    sealed_raw, sealed_at = _time_cell(
        errors, missing, s, "sealed_at", "seal.sealed_at")
    sealed_by = s.get("sealed_by")
    if sealed_by is None:
        missing.append("seal.sealed_by unregistered")
    elif sealed_by != UNSEALER:
        errors.append("seal.sealed_by must be deeprhys-chair "
                      "(chair ruling: chair seals, candidate never seals)")
    if seal is not None:
        if seal.get("status") != "SEALED":
            errors.append("referenced SEAL is not SEALED "
                          "(unseal before seal)")
        seal_cells = seal.get("seal") or {}
        for key, ref in (("questions_sha256", q_hash),
                         ("rubric_sha256", r_hash),
                         ("sealed_at", sealed_raw),
                         ("sealed_by", sealed_by)):
            if (seal_cells.get(key) is not None and ref is not None
                    and seal_cells.get(key) != ref):
                errors.append(f"seal.{key} drifted from SEAL.json "
                              "(stop, never edit seal hash to fit)")
        scoring = seal.get("scoring") or {}
        if (scoring.get("unsealed_at") is not None
                and (unseal.get("unseal") or {}).get("unsealed_at")
                is not None
                and scoring.get("unsealed_at")
                != (unseal.get("unseal") or {}).get("unsealed_at")):
            errors.append("seal scoring.unsealed_at drifted from "
                          "unseal record (one unseal, one timestamp)")

    # --- unseal act: who, when, verify-then-open chronology ---
    u = unseal.get("unseal") or {}
    unsealed_raw, unsealed_at = _time_cell(
        errors, missing, u, "unsealed_at", "unseal.unsealed_at")
    verified_raw, verified_at = _time_cell(
        errors, missing, u, "verified_at", "unseal.verified_at")
    unsealed_by = u.get("unsealed_by")
    if unsealed_by is None:
        missing.append("unseal.unsealed_by unregistered")
    elif unsealed_by in FORBIDDEN_UNSEALERS:
        errors.append("unsealed_by is author/candidate "
                      "(one person two roles: void set, reopen v3)")
    elif unsealed_by != UNSEALER:
        errors.append("unseal.unsealed_by must be deeprhys-chair "
                      "(scorer unseals, nobody else)")
    rubric_file = u.get("rubric_file")
    if rubric_file is None:
        missing.append("unseal.rubric_file unregistered")
    elif rubric_file != "rubric.sealed.json":
        errors.append("unseal.rubric_file must be rubric.sealed.json")

    if verified_at is not None and submitted_at is not None:
        if verified_at < submitted_at:
            errors.append("verified_at before submitted_at "
                          "(hash check before submission)")
        elif verified_at == submitted_at:
            errors.append("verified_at identical to submitted_at "
                          "(submission and verification merged)")
    if unsealed_at is not None and verified_at is not None:
        if unsealed_at < verified_at:
            errors.append("unsealed_at before verified_at "
                          "(opened before hash verification: refuse)")
        elif unsealed_at == verified_at:
            errors.append("unsealed_at identical to verified_at "
                          "(verify and unseal merged, not sequential)")
    if unsealed_at is not None and sealed_at is not None:
        if unsealed_at <= sealed_at:
            errors.append("unsealed_at not after sealed_at "
                          "(unseal before seal)")

    # --- hash verification declarations: never assume verified ---
    for key, label in (("rubric_hash_verified", "rubric"),
                       ("answers_hash_verified", "answers")):
        v = u.get(key)
        if v is None:
            missing.append(f"unseal.{key} undeclared "
                           f"(never assume {label} hash verified)")
        elif v is not True:
            errors.append(f"unseal.{key} must be true "
                          f"({label} hash mismatch: refuse, report chair, "
                          "do not unseal)")

    # --- recomputed hashes must match the sealed/submitted hashes ---
    r_verified = _hash_cell(errors, missing, u, "rubric_sha256_verified",
                            "unseal.rubric_sha256_verified")
    if r_verified is not None and r_hash is not None \
            and r_verified != r_hash:
        errors.append("rubric hash mismatch vs SEAL "
                      "(refuse scoring, report chair, never edit "
                      "seal hash to fit)")
    if rubric_sha256 is not None and r_verified is not None \
            and rubric_sha256 != r_verified:
        errors.append("rubric hash drifted from artifact "
                      "(stop, never edit record to fit rubric)")
    a_verified = _hash_cell(errors, missing, u, "answers_sha256_verified",
                            "unseal.answers_sha256_verified")
    if a_verified is not None and a_hash is not None \
            and a_verified != a_hash:
        errors.append("answers hash mismatch vs submission "
                      "(different卷 than submitted: refuse unseal)")
    if answers_sha256 is not None and a_verified is not None \
            and answers_sha256 != a_verified:
        errors.append("answers hash drifted from artifact "
                      "(stop, never edit record to fit answers)")

    # --- three hashes pairwise distinct: no copied material ---
    named = (("questions", q_hash), ("rubric", r_hash),
             ("answers", a_hash))
    for i in range(len(named)):
        for j in range(i + 1, len(named)):
            if named[i][1] is not None and named[i][1] == named[j][1]:
                errors.append(f"{named[i][0]} hash equals {named[j][0]} "
                              "hash (copied material masquerading)")

    if errors:
        status = "INVALID"
    elif missing:
        status = "HOLD_MISSING_GATES"
    else:
        status = "VALID_UNSEAL"
    return {"status": status, "errors": errors, "missing_gates": missing,
            "missing_count": len(missing), "unseal_id": unseal_id,
            **{**base, "unseal_valid": status == "VALID_UNSEAL"}}


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("--unseal", default=str(ROOT / "UNSEAL.json"))
    p.add_argument("--seal", default=str(ROOT / "SEAL.json"))
    p.add_argument("--submit", default=str(ROOT / "SUBMIT.json"))
    p.add_argument("--rubric",
                   help="rubric.sealed.json to re-hash vs record")
    p.add_argument("--answers",
                   help="answers artifact to re-hash vs record")
    p.add_argument("--json", action="store_true")
    a = p.parse_args(argv)
    try:
        unseal = (json.loads(Path(a.unseal).read_text())
                  if Path(a.unseal).exists() else None)
        seal = (json.loads(Path(a.seal).read_text())
                if Path(a.seal).exists() else None)
        submit = (json.loads(Path(a.submit).read_text())
                  if Path(a.submit).exists() else None)
        r_hash = file_sha256(a.rubric) if a.rubric else None
        a_hash = file_sha256(a.answers) if a.answers else None
    except Exception as e:
        print(f"READ_ERROR {e}")
        return 2
    report = validate(unseal, seal=seal, submit=submit,
                      rubric_sha256=r_hash, answers_sha256=a_hash)
    if a.json:
        print(json.dumps(report, ensure_ascii=False, indent=1))
    else:
        print(f"{report['status']} missing={report['missing_count']} "
              f"true={report['true_number']} "
              f"(not unsealed by this tool)")
        for e in report["errors"]:
            print(" -", e)
        for m in report["missing_gates"]:
            print(" ~", m)
    return 0 if report["status"] == "VALID_UNSEAL" else 1


if __name__ == "__main__":
    sys.exit(main())
