#!/usr/bin/env python3
"""Junshi submit check: validate submission (交卷) record. Local only.

承 SCORING-PREP 前置3 + 评分六步第1步「验交卷」的只读机器闸:
只校验交卷登记与答案件本身, 不答题、不代答、不交卷、不开封、
不评分、不写文件、不联网、不点灯. 真数恒 0/31, price 恒 null.
现况 SUBMIT.json/DISPATCH.json/answers 实件均不存在 ->
HOLD_NOT_SUBMITTED, 一格不预填 (交卷时刻/哈希/题数全 null 待实填).

与既有件分工 (不重复):
- dispatch_check.py 管发题登记, 本件只引用其结论 (dispatch_id/
  issued 哈希/issued_at/recipient) 核交卷是否在发题之后、引用对版;
- blind_runner.py 管答题收集过程与题面泄漏键, score_check.py 管
  评分记录, 本件专管交卷登记面: answers 存档名/哈希、交卷人、
  Q1..Q10 齐缺明标、答题期未读 rubric 声明、非席位代答声明、
  单次交卷唯一;
- VALID_SUBMIT 只证交卷登记过闸、答案件齐, 不等于已开封/已评分/
  判定 PASS/点灯 (评分须交卷后先验 rubric 哈希再开封, 另走闸).

口径 (SCORING-PREP + README 写死):
- 顺序: 封存 -> 发题 (管线不见评分表) -> 管线答题 -> 交卷验
  哈希 -> 主席开封评分. 未发题先交卷判错; submitted_at 须晚于
  issued_at (逐秒相同判合并冒充), 有收题确认时不早于 acked_at.
- 交卷人只许 junshi-pipeline 本人 (出题 liudi-seat/评分
  deeprhys-chair 代交判错, 同人两角作废开 v3); 席位代答
  seat_proxy 须逐字 false 且须声明, 缺声明判待补不默认本人答,
  代答判错不冒充管线交卷 (明标也不点灯, 更不过交卷闸).
- 答题期未读 rubric: rubric_read_by_candidate 须逐字 false 且
  须声明, 缺声明判待补不默认未读; 登记内出现 rubric/细则内容
  字段判错.
- answers 存档: answers_file 逐字
  answers-junshi-pipeline-<YYYY-MM-DD>.json 且日期与
  submitted_at 同日, answers_sha256 64 位小写 hex; 给了答案
  实件哈希须逐字对平, 漂移停手不改登记凑哈希. answers 哈希
  不得等于 issued/questions/rubric 哈希 (抄题面/评分表冒充
  答案判错).
- 题数齐缺: question_count 逐字 10, question_ids 逐字 Q1..Q10;
  answered_ids/missing_ids 须恰好划分 Q1..Q10 (不重不漏、顺序
  对版). 缺题明标: missing 非空判 HOLD_INCOMPLETE (缺题该题
  0 分/判定 HOLD 是后续口径, 本闸不判齐、不凑齐); 未明标的
  缺题/空答判错. 给了答案实件时逐题核: id 恰为 answered 集、
  每答非空字符串、重复/多余 id 判错; 报告只报 id 与计数,
  永不回显答案原文.
- 引用对版: dispatch.dispatch_id/issued_sha256/issued_at/
  recipient 与 DISPATCH.json 实件逐字对平 (给了实件时), 漂移
  停手重验不凑交卷.
- 单次唯一: submission_id 形态 junshi-blind-v2-submit-<序号>,
  supersedes 须 null (首交) 或指向已作废旧交; 同集两张现行
  交卷登记判错 (重交须作废旧交开新号, 不许静默换卷).
- 交卷不连带: 登记声称已开封/已评分/判定 PASS/点灯判错.
- 模板冒充实件、作废集、price 非 null、true_number 非 0/31 判错;
  凭证形态字段整单拒绝且只报字段名不回显值.

交卷实件形态 (管线交卷时登记, 本件只校验):
  {set_id, status: "SUBMITTED", submission_id, supersedes,
   dispatch: {dispatch_id, issued_sha256, issued_at, recipient},
   answers: {answers_file, answers_sha256, submitted_at,
             submitted_by, question_count: 10,
             question_ids: ["Q1", ..., "Q10"],
             answered_ids: [...], missing_ids: [...]},
   rubric_read_by_candidate: false, seat_proxy: false}
答案实件形态 (给了才核): {answers: [{id, answer}, ...]}
  或 {Q1: text, ..., Q10: text}.

判定: VALID_SUBMIT / HOLD_NOT_SUBMITTED / HOLD_MISSING_GATES /
HOLD_INCOMPLETE / INVALID.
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
SUBMITTER = "junshi-pipeline"
FORBIDDEN_SUBMITTERS = {"liudi-seat", "deeprhys-chair"}
QUESTION_IDS = [f"Q{i}" for i in range(1, 11)]
SHA256_RE = re.compile(r"^[0-9a-f]{64}$")
SUBMISSION_ID_RE = re.compile(r"^junshi-blind-v2-submit-[1-9][0-9]*$")
ANSWERS_FILE_RE = re.compile(
    r"^answers-junshi-pipeline-(\d{4}-\d{2}-\d{2})\.json$")
SECRET_KEYS = {"api_key", "apikey", "token", "access_token", "secret",
               "password", "passphrase", "private_key", "credential",
               "credentials", "authorization"}
LEAK_KEYS = {"rubric", "criteria", "dimension_weights", "pass_per_question",
             "scoring_rubric", "answer_key"}
ENTAIL_FLAGS = ("unsealed", "scored", "judged_pass", "lights")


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


def _payload_answers(payload):
    """Normalize answers payload to {qid: text}; None if shape unknown."""
    if not isinstance(payload, dict):
        return None
    rows = payload.get("answers")
    if isinstance(rows, list):
        out = {}
        for row in rows:
            if not isinstance(row, dict) or "id" not in row:
                return None
            if row["id"] in out:
                return {"__duplicate__": row["id"]}
            out[row["id"]] = row.get("answer")
        return out
    if any(k in payload for k in QUESTION_IDS):
        return {k: payload[k] for k in QUESTION_IDS if k in payload}
    return None


def validate(submit, dispatch=None, answers_sha256=None,
             answers_payload=None, other_submission_ids=None):
    """Return report dict. Pure check: writes nothing, submits nothing."""
    base = {"true_number": "0/31", "price": None, "lights": False,
            "submitted_by_this_tool": False, "submit_valid": False,
            "answered_count": 0, "missing_ids": []}
    if not submit:
        missing = ["submission record absent (not submitted)",
                   "dispatch reference not registered",
                   "answers archive not registered"]
        return {"status": "HOLD_NOT_SUBMITTED", "errors": [],
                "missing_gates": missing, "missing_count": len(missing),
                **base}
    errors, missing = [], []

    for name in _fields(submit, SECRET_KEYS) + _fields(dispatch or {},
                                                       SECRET_KEYS):
        errors.append(f"credential-shaped field refused: {name}")
    for name in _fields(submit, LEAK_KEYS):
        errors.append(f"rubric content field in submission record: {name} "
                      "(candidate must never see scoring material)")
    if "_template" in submit:
        errors.append("template masquerading as artifact (_template present)")
    if submit.get("set_id") != "junshi-blind-v2":
        errors.append("set_id mismatch")
    if submit.get("status") != "SUBMITTED":
        errors.append("status must be SUBMITTED")
    if submit.get("price") is not None:
        errors.append("price must be null")
    if submit.get("true_number") not in (None, "0/31"):
        errors.append("true_number must be 0/31")
    if (submit.get("void") or {}).get("voided"):
        errors.append("voided set: submission void with set, reopen as v3")

    # --- single live submission ---
    submission_id = submit.get("submission_id")
    if submission_id is None:
        missing.append("submission_id unregistered")
    elif not (isinstance(submission_id, str)
              and SUBMISSION_ID_RE.match(submission_id)):
        errors.append("submission_id must match junshi-blind-v2-submit-<n>")
    elif other_submission_ids and submission_id in other_submission_ids:
        errors.append("duplicate live submission_id "
                      "(re-submit voids the old record first)")
    supersedes = submit.get("supersedes")
    if supersedes is not None and supersedes == submission_id:
        errors.append("supersedes must not point at itself")

    # --- submission does not entail later steps ---
    for flag in ENTAIL_FLAGS:
        if submit.get(flag):
            errors.append(f"submission does not entail {flag} "
                          "(later steps run their own gates)")

    # --- declarations: never assume unread / non-proxy ---
    read_rubric = submit.get("rubric_read_by_candidate")
    if read_rubric is None:
        missing.append("rubric_read_by_candidate undeclared "
                       "(never assume unread)")
    elif read_rubric is not False:
        errors.append("rubric_read_by_candidate must be false "
                      "(candidate answers without the scoring rubric)")
    seat_proxy = submit.get("seat_proxy")
    if seat_proxy is None:
        missing.append("seat_proxy undeclared (never assume pipeline "
                       "answered itself)")
    elif seat_proxy is not False:
        errors.append("seat_proxy must be false "
                      "(seat proxy answers never pass as pipeline submit)")

    # --- dispatch reference: id, issued hash/time, recipient ---
    d = submit.get("dispatch") or {}
    dispatch_id = d.get("dispatch_id")
    if dispatch_id is None:
        missing.append("dispatch.dispatch_id unregistered "
                       "(no submission before dispatch)")
    issued_hash = d.get("issued_sha256")
    if issued_hash is None:
        missing.append("dispatch.issued_sha256 unregistered")
    elif not (isinstance(issued_hash, str) and SHA256_RE.match(issued_hash)):
        errors.append("dispatch.issued_sha256 must be 64 lowercase hex")
    issued_raw = d.get("issued_at")
    issued_at = _time(issued_raw)
    if issued_raw is None:
        missing.append("dispatch.issued_at unregistered")
    elif issued_at is None:
        errors.append("dispatch.issued_at must be ISO8601 with timezone")
    recipient = d.get("recipient")
    if recipient is None:
        missing.append("dispatch.recipient unregistered")
    elif recipient != SUBMITTER:
        errors.append("dispatch.recipient must be junshi-pipeline "
                      "(only the dispatched candidate may submit)")
    ack_at = None
    if dispatch is not None:
        if dispatch.get("status") != "DISPATCHED":
            errors.append("referenced DISPATCH is not DISPATCHED "
                          "(submission before dispatch)")
        if (dispatch.get("dispatch_id") is not None
                and dispatch_id is not None
                and dispatch.get("dispatch_id") != dispatch_id):
            errors.append("dispatch.dispatch_id drifted from DISPATCH.json "
                          "(stop, re-verify before scoring)")
        issue = dispatch.get("issue") or {}
        for key, ref in (("issued_sha256", issued_hash),
                         ("issued_at", issued_raw),
                         ("recipient", recipient)):
            if (issue.get(key) is not None and ref is not None
                    and issue.get(key) != ref):
                errors.append(f"dispatch.{key} drifted from DISPATCH.json "
                              "(stop, re-verify before scoring)")
        ack = dispatch.get("recipient_ack") or {}
        ack_at = _time(ack.get("acked_at")) if ack else None

    # --- answers archive: name/date, hash, submitter, chronology ---
    a = submit.get("answers") or {}
    submitted_raw = a.get("submitted_at")
    submitted_at = _time(submitted_raw)
    if submitted_raw is None:
        missing.append("answers.submitted_at unregistered")
    elif submitted_at is None:
        errors.append("answers.submitted_at must be ISO8601 with timezone")
    elif issued_at is not None:
        if submitted_at < issued_at:
            errors.append("submitted_at before issued_at "
                          "(submission before dispatch)")
        elif submitted_at == issued_at:
            errors.append("submitted_at identical to issued_at "
                          "(dispatch and submission merged, not sequential)")
        elif ack_at is not None and submitted_at < ack_at:
            errors.append("submitted_at before recipient ack "
                          "(answers before questions received)")

    answers_file = a.get("answers_file")
    if answers_file is None:
        missing.append("answers.answers_file unregistered")
    elif not (isinstance(answers_file, str)
              and ANSWERS_FILE_RE.match(answers_file)):
        errors.append("answers.answers_file must match "
                      "answers-junshi-pipeline-<YYYY-MM-DD>.json")
    elif submitted_at is not None:
        file_date = ANSWERS_FILE_RE.match(answers_file).group(1)
        if file_date != submitted_at.date().isoformat():
            errors.append("answers_file date drifted from submitted_at date")

    a_hash = a.get("answers_sha256")
    if a_hash is None:
        missing.append("answers.answers_sha256 unregistered")
    elif not (isinstance(a_hash, str) and SHA256_RE.match(a_hash)):
        errors.append("answers.answers_sha256 must be 64 lowercase hex")
    else:
        seal = (dispatch or {}).get("seal") or {}
        for name, other in (("issued", issued_hash),
                            ("questions", seal.get("questions_sha256")),
                            ("rubric", seal.get("rubric_sha256"))):
            if other is not None and a_hash == other:
                errors.append(f"answers hash equals {name} hash "
                              "(copied material masquerading as answers)")
        if answers_sha256 is not None and a_hash != answers_sha256:
            errors.append("answers hash drifted from artifact "
                          "(stop, never edit record to fit answers)")

    submitted_by = a.get("submitted_by")
    if submitted_by is None:
        missing.append("answers.submitted_by unregistered")
    elif submitted_by in FORBIDDEN_SUBMITTERS:
        errors.append("submitted_by is author/scorer "
                      "(one person two roles: void set, reopen v3)")
    elif submitted_by != SUBMITTER:
        errors.append("answers.submitted_by must be junshi-pipeline")

    # --- question scope: answered/missing partition Q1..Q10 ---
    count = a.get("question_count")
    if count is None:
        missing.append("answers.question_count unregistered")
    elif count != 10 or isinstance(count, bool):
        errors.append("answers.question_count must be 10 (frozen spec)")
    ids = a.get("question_ids")
    if ids is None:
        missing.append("answers.question_ids unregistered")
    elif ids != QUESTION_IDS:
        errors.append("answers.question_ids must be Q1..Q10 in order")
    answered_ids = a.get("answered_ids")
    missing_ids = a.get("missing_ids")
    if answered_ids is None:
        missing.append("answers.answered_ids unregistered "
                       "(completeness never assumed)")
        answered_ids = []
    if missing_ids is None:
        missing.append("answers.missing_ids unregistered "
                       "(missing questions must be declared, never hidden)")
        missing_ids = []
    partition_ok = (
        isinstance(answered_ids, list) and isinstance(missing_ids, list)
        and answered_ids == [q for q in QUESTION_IDS if q in answered_ids]
        and missing_ids == [q for q in QUESTION_IDS if q in missing_ids]
        and sorted(set(answered_ids) | set(missing_ids),
                   key=QUESTION_IDS.index) == QUESTION_IDS
        and not (set(answered_ids) & set(missing_ids))
        and len(answered_ids) + len(missing_ids) == 10)
    if (a.get("answered_ids") is not None
            and a.get("missing_ids") is not None and not partition_ok):
        errors.append("answered_ids/missing_ids must partition Q1..Q10 "
                      "in order without overlap")

    # --- answers payload, when given: ids and non-empty only, no echo ---
    if answers_payload is not None:
        payload = _payload_answers(answers_payload)
        if payload is None:
            errors.append("answers payload shape unknown "
                          "(want {answers:[{id,answer}]} or {Q1:text,...})")
        elif "__duplicate__" in payload:
            errors.append(f"answers payload duplicate id "
                          f"{payload['__duplicate__']}")
        else:
            extra = [q for q in payload if q not in QUESTION_IDS]
            if extra:
                errors.append(f"answers payload extra ids {extra}")
            empty = [q for q, v in payload.items()
                     if q in QUESTION_IDS
                     and not (isinstance(v, str) and v.strip())]
            if empty:
                errors.append(f"answers payload empty answers {empty} "
                              "(empty counts missing, declare it)")
            present = [q for q in QUESTION_IDS
                       if isinstance(payload.get(q), str)
                       and payload[q].strip()]
            if partition_ok and present != list(answered_ids):
                errors.append("answers payload ids drifted from "
                              "answered_ids declaration (undeclared "
                              "missing or phantom answered)")

    if errors:
        status = "INVALID"
    elif missing:
        status = "HOLD_MISSING_GATES"
    elif missing_ids:
        status = "HOLD_INCOMPLETE"
    else:
        status = "VALID_SUBMIT"
    return {"status": status, "errors": errors, "missing_gates": missing,
            "missing_count": len(missing), "submission_id": submission_id,
            **{**base, "submit_valid": status == "VALID_SUBMIT",
               "answered_count": len(answered_ids)
               if isinstance(answered_ids, list) else 0,
               "missing_ids": list(missing_ids)
               if isinstance(missing_ids, list) else []}}


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("--submit", default=str(ROOT / "SUBMIT.json"))
    p.add_argument("--dispatch", default=str(ROOT / "DISPATCH.json"))
    p.add_argument("--answers",
                   help="answers-<candidate>-<date>.json to re-hash/parse")
    p.add_argument("--json", action="store_true")
    a = p.parse_args(argv)
    try:
        submit = (json.loads(Path(a.submit).read_text())
                  if Path(a.submit).exists() else None)
        dispatch = (json.loads(Path(a.dispatch).read_text())
                    if Path(a.dispatch).exists() else None)
        a_hash = file_sha256(a.answers) if a.answers else None
        payload = (json.loads(Path(a.answers).read_text())
                   if a.answers else None)
    except Exception as e:
        print(f"READ_ERROR {e}")
        return 2
    report = validate(submit, dispatch, answers_sha256=a_hash,
                      answers_payload=payload)
    if a.json:
        print(json.dumps(report, ensure_ascii=False, indent=1))
    else:
        print(f"{report['status']} missing={report['missing_count']} "
              f"answered={report['answered_count']}/10 "
              f"true={report['true_number']} "
              f"(not submitted by this tool)")
        for e in report["errors"]:
            print(" -", e)
        for m in report["missing_gates"]:
            print(" ~", m)
    return 0 if report["status"] == "VALID_SUBMIT" else 1


if __name__ == "__main__":
    sys.exit(main())
