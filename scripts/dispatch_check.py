#!/usr/bin/env python3
"""Junshi dispatch check: validate dispatch (issue) record. Local only.

承 DISPATCH-PREP + SEAL-EXECUTION-TABLE 步8 的只读机器闸:
只校验发题登记本身, 不发题、不代发、不出题、不封存、不答题、
不评分、不写文件、不联网、不点灯. 真数恒 0/31, price 恒 null.
现况 DISPATCH.json/SEAL.json 均不存在 -> HOLD_NOT_DISPATCHED,
一格不预填 (发题时刻/题数/哈希全 null 待实填).

与既有件分工 (不重复):
- seal_roles.py 管封存六格与 roles 对版, 本件只引用其结论
  (双哈希/sealed_at/sealed_by) 核发题是否在封存之后、引用对版;
- order_check.py 管出题开工令, blind_runner.py 管答题收集与题面
  泄漏键, 本件专管发题登记面: issued 存档名/哈希、发题人/收题人、
  题数题号、rubric 不可见声明、单次发题唯一、收题确认若登记须对版;
- VALID_DISPATCH 只证发题登记过闸, 不等于已答题/交卷/评分/
  判定 PASS/点灯, 也不等于管线已收到题 (确认另核).

口径 (DISPATCH-PREP 写死):
- 顺序: 签名齐 -> REGISTERED -> READY -> 开工令 -> 出题 ->
  封存 (主席验哈希) -> 发题 -> 管线答题 (不见评分表) ->
  交卷验哈希 -> 主席开封评分. 未封存先发题判错; issued_at
  不早于 sealed_at, 且不与 sealed_at 逐秒相同 (封存与发题
  两步不可合并冒充).
- 发题人只许主席 deeprhys-chair (出题 liudi-seat 自发自答、
  答题 junshi-pipeline 自取、Sentinel 代发判错), 收题人只许
  junshi-pipeline (出题/评分方收题判错, 同人两角作废开 v3).
- issued 存档: issued_file 逐字 issued-<YYYY-MM-DD>.txt 且日期
  与 issued_at 同日 (存档证明答题方只拿到题面), issued_sha256
  64 位小写 hex; 给了存档实件哈希须逐字对平, 漂移停手不改登记.
  issued 哈希不得等于 rubric 哈希 (存档含评分表即泄漏判错).
- 题面范围: question_count 逐字 10, question_ids 逐字 Q1..Q10
  顺序; rubric_visible_to_candidate 须逐字 false, 缺登记判待补
  不默认不可见; 发题登记内出现 rubric/细则内容字段判错.
- 引用对版: seal.questions_sha256/rubric_sha256/sealed_at/
  sealed_by 与 SEAL.json 实件逐字对平 (给了实件时), 双哈希
  不得相同, sealed_by 只许主席; 漂移停手重验不凑发题.
- 单次唯一: dispatch_id 形态 junshi-blind-v2-dispatch-<序号>,
  supersedes 须 null (首发) 或指向已作废旧发; 同集两张现行
  发题登记判错 (重发须作废旧发开新号, 不许静默重发换题).
- 收题确认 (可选登记): 若有 recipient_ack, 须 junshi-pipeline
  本人、时刻不早于 issued_at; 无确认不判错, 只明标
  ack_registered=false, 不冒充管线已收到.
- 发题不连带: 登记声称已交卷/已评分/判定 PASS/点灯判错.
- 模板冒充实件、作废集、price 非 null、true_number 非 0/31 判错;
  凭证形态字段整单拒绝且只报字段名不回显值.

发题实件形态 (主席发题时登记, 本件只校验):
  {set_id, status: "DISPATCHED", dispatch_id, supersedes,
   seal: {questions_sha256, rubric_sha256, sealed_at, sealed_by},
   issue: {issued_file, issued_sha256, issued_at,
           dispatched_by, recipient,
           question_count: 10, question_ids: ["Q1", ..., "Q10"]},
   rubric_visible_to_candidate: false,
   recipient_ack: {acked_by, acked_at} | null}

判定: VALID_DISPATCH / HOLD_NOT_DISPATCHED / HOLD_MISSING_GATES / INVALID.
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
DISPATCHER = "deeprhys-chair"
RECIPIENT = "junshi-pipeline"
FORBIDDEN_RECIPIENTS = {"liudi-seat", "deeprhys-chair"}
QUESTION_IDS = [f"Q{i}" for i in range(1, 11)]
SHA256_RE = re.compile(r"^[0-9a-f]{64}$")
DISPATCH_ID_RE = re.compile(r"^junshi-blind-v2-dispatch-[1-9][0-9]*$")
ISSUED_FILE_RE = re.compile(r"^issued-(\d{4}-\d{2}-\d{2})\.txt$")
SECRET_KEYS = {"api_key", "apikey", "token", "access_token", "secret",
               "password", "passphrase", "private_key", "credential",
               "credentials", "authorization"}
LEAK_KEYS = {"rubric", "criteria", "dimension_weights", "pass_per_question",
             "scoring_rubric", "answer_key"}
ENTAIL_FLAGS = ("submitted", "answered", "scored", "judged_pass", "lights")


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


def _leak_fields(obj, prefix=""):
    """Collect rubric-content field names inside the dispatch record."""
    found = []
    if isinstance(obj, dict):
        for k, v in obj.items():
            path = f"{prefix}{k}"
            if str(k).lower() in LEAK_KEYS:
                found.append(path)
            found += _leak_fields(v, path + ".")
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            found += _leak_fields(v, f"{prefix}{i}.")
    return found


def file_sha256(path):
    """Streaming sha256 of a real artifact (hash only, never interprets)."""
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def validate(dispatch, seal=None, issued_sha256=None,
             other_dispatch_ids=None):
    """Return report dict. Pure check: writes nothing, dispatches nothing."""
    base = {"true_number": "0/31", "price": None, "lights": False,
            "dispatched_by_this_tool": False, "ack_registered": False,
            "dispatch_valid": False}
    if not dispatch:
        missing = ["dispatch record absent (not dispatched)",
                   "SEAL hash reference not registered",
                   "issued archive not registered"]
        return {"status": "HOLD_NOT_DISPATCHED", "errors": [],
                "missing_gates": missing, "missing_count": len(missing),
                **base}
    errors, missing = [], []

    for name in _secret_fields(dispatch) + _secret_fields(seal or {}):
        errors.append(f"credential-shaped field refused: {name}")
    for name in _leak_fields(dispatch):
        errors.append(f"rubric content field in dispatch record: {name} "
                      "(candidate must never see scoring material)")
    if "_template" in dispatch:
        errors.append("template masquerading as artifact (_template present)")
    if dispatch.get("set_id") != "junshi-blind-v2":
        errors.append("set_id mismatch")
    if dispatch.get("status") != "DISPATCHED":
        errors.append("status must be DISPATCHED")
    if dispatch.get("price") is not None:
        errors.append("price must be null")
    if dispatch.get("true_number") not in (None, "0/31"):
        errors.append("true_number must be 0/31")
    if (dispatch.get("void") or {}).get("voided"):
        errors.append("voided set: dispatch void with set, reopen as v3")

    # --- single live dispatch ---
    dispatch_id = dispatch.get("dispatch_id")
    if dispatch_id is None:
        missing.append("dispatch_id unregistered")
    elif not (isinstance(dispatch_id, str)
              and DISPATCH_ID_RE.match(dispatch_id)):
        errors.append("dispatch_id must match junshi-blind-v2-dispatch-<n>")
    elif other_dispatch_ids and dispatch_id in other_dispatch_ids:
        errors.append("duplicate live dispatch_id "
                      "(re-dispatch voids the old record first)")
    supersedes = dispatch.get("supersedes")
    if supersedes is not None and supersedes == dispatch_id:
        errors.append("supersedes must not point at itself")

    # --- dispatch does not entail later steps ---
    for flag in ENTAIL_FLAGS:
        if dispatch.get(flag):
            errors.append(f"dispatch does not entail {flag} "
                          "(later steps run their own gates)")

    # --- rubric invisibility must be declared, never assumed ---
    visible = dispatch.get("rubric_visible_to_candidate")
    if visible is None:
        missing.append("rubric_visible_to_candidate undeclared "
                       "(never assume invisible)")
    elif visible is not False:
        errors.append("rubric_visible_to_candidate must be false "
                      "(candidate answers without the scoring rubric)")

    # --- seal reference: hashes, sealed_by, chronology anchor ---
    s = dispatch.get("seal") or {}
    q_hash, r_hash = s.get("questions_sha256"), s.get("rubric_sha256")
    for name, val in (("questions_sha256", q_hash),
                      ("rubric_sha256", r_hash)):
        if val is None:
            missing.append(f"seal.{name} unregistered "
                           "(no dispatch before sealing)")
        elif not (isinstance(val, str) and SHA256_RE.match(val)):
            errors.append(f"seal.{name} must be 64 lowercase hex")
    if q_hash and r_hash and q_hash == r_hash:
        errors.append("seal questions/rubric hashes identical "
                      "(wrong file hashed)")
    sealed_raw = s.get("sealed_at")
    sealed_at = _time(sealed_raw)
    if sealed_raw is None:
        missing.append("seal.sealed_at unregistered")
    elif sealed_at is None:
        errors.append("seal.sealed_at must be ISO8601 with timezone")
    sealed_by = s.get("sealed_by")
    if sealed_by is None:
        missing.append("seal.sealed_by unregistered")
    elif sealed_by != DISPATCHER:
        errors.append("seal.sealed_by must be deeprhys-chair (chair ruling)")
    if seal is not None:
        if seal.get("status") != "SEALED":
            errors.append("referenced SEAL is not SEALED "
                          "(dispatch before sealing)")
        real = seal.get("seal") or {}
        for key in ("questions_sha256", "rubric_sha256",
                    "sealed_at", "sealed_by"):
            if (real.get(key) is not None and s.get(key) is not None
                    and real.get(key) != s.get(key)):
                errors.append(f"seal.{key} drifted from SEAL.json "
                              "(stop, re-verify hashes before dispatch)")

    # --- issue archive: name/date, hash, parties, question scope ---
    issue = dispatch.get("issue") or {}
    issued_raw = issue.get("issued_at")
    issued_at = _time(issued_raw)
    if issued_raw is None:
        missing.append("issue.issued_at unregistered")
    elif issued_at is None:
        errors.append("issue.issued_at must be ISO8601 with timezone")
    elif sealed_at is not None:
        if issued_at < sealed_at:
            errors.append("issued_at before sealed_at "
                          "(dispatch before sealing)")
        elif issued_at == sealed_at:
            errors.append("issued_at identical to sealed_at "
                          "(sealing and dispatch merged, not sequential)")

    issued_file = issue.get("issued_file")
    if issued_file is None:
        missing.append("issue.issued_file unregistered "
                       "(archive proves candidate saw questions only)")
    elif not (isinstance(issued_file, str)
              and ISSUED_FILE_RE.match(issued_file)):
        errors.append("issue.issued_file must match issued-<YYYY-MM-DD>.txt")
    elif issued_at is not None:
        file_date = ISSUED_FILE_RE.match(issued_file).group(1)
        if file_date != issued_at.date().isoformat():
            errors.append("issued_file date drifted from issued_at date")

    i_hash = issue.get("issued_sha256")
    if i_hash is None:
        missing.append("issue.issued_sha256 unregistered")
    elif not (isinstance(i_hash, str) and SHA256_RE.match(i_hash)):
        errors.append("issue.issued_sha256 must be 64 lowercase hex")
    else:
        if r_hash is not None and i_hash == r_hash:
            errors.append("issued archive hash equals rubric hash "
                          "(archive contains scoring material, leak)")
        if issued_sha256 is not None and i_hash != issued_sha256:
            errors.append("issued archive hash drifted from artifact "
                          "(stop, never edit record to fit archive)")

    dispatched_by = issue.get("dispatched_by")
    if dispatched_by is None:
        missing.append("issue.dispatched_by unregistered")
    elif dispatched_by != DISPATCHER:
        errors.append("issue.dispatched_by must be deeprhys-chair "
                      "(chair dispatches personally, no proxy)")
    recipient = issue.get("recipient")
    if recipient is None:
        missing.append("issue.recipient unregistered")
    elif recipient in FORBIDDEN_RECIPIENTS:
        errors.append("recipient is author/scorer "
                      "(one person two roles: void set, reopen v3)")
    elif recipient != RECIPIENT:
        errors.append("issue.recipient must be junshi-pipeline")

    count = issue.get("question_count")
    if count is None:
        missing.append("issue.question_count unregistered")
    elif count != 10 or isinstance(count, bool):
        errors.append("issue.question_count must be 10 (frozen spec)")
    ids = issue.get("question_ids")
    if ids is None:
        missing.append("issue.question_ids unregistered")
    elif ids != QUESTION_IDS:
        errors.append("issue.question_ids must be Q1..Q10 in order")

    # --- optional recipient ack: validate if registered, never assume ---
    ack = dispatch.get("recipient_ack")
    ack_registered = False
    if ack is not None:
        ack_registered = True
        if not isinstance(ack, dict):
            errors.append("recipient_ack must be an object or null")
        else:
            if ack.get("acked_by") != RECIPIENT:
                errors.append("recipient_ack.acked_by must be "
                              "junshi-pipeline itself (no proxy ack)")
            ack_raw = ack.get("acked_at")
            ack_at = _time(ack_raw)
            if ack_raw is None:
                errors.append("recipient_ack.acked_at missing")
            elif ack_at is None:
                errors.append("recipient_ack.acked_at must be ISO8601 "
                              "with timezone")
            elif issued_at is not None and ack_at < issued_at:
                errors.append("recipient ack before questions were issued")

    if errors:
        status = "INVALID"
    elif missing:
        status = "HOLD_MISSING_GATES"
    else:
        status = "VALID_DISPATCH"
    return {"status": status, "errors": errors, "missing_gates": missing,
            "missing_count": len(missing), "dispatch_id": dispatch_id,
            **{**base, "ack_registered": ack_registered,
               "dispatch_valid": status == "VALID_DISPATCH"}}


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("--dispatch", default=str(ROOT / "DISPATCH.json"))
    p.add_argument("--seal", default=str(ROOT / "SEAL.json"))
    p.add_argument("--issued", help="issued-<date>.txt archive to re-hash")
    p.add_argument("--json", action="store_true")
    a = p.parse_args(argv)
    try:
        dispatch = (json.loads(Path(a.dispatch).read_text())
                    if Path(a.dispatch).exists() else None)
        seal = (json.loads(Path(a.seal).read_text())
                if Path(a.seal).exists() else None)
        i_hash = file_sha256(a.issued) if a.issued else None
    except Exception as e:
        print(f"READ_ERROR {e}")
        return 2
    report = validate(dispatch, seal, issued_sha256=i_hash)
    if a.json:
        print(json.dumps(report, ensure_ascii=False, indent=1))
    else:
        print(f"{report['status']} missing={report['missing_count']} "
              f"true={report['true_number']} "
              f"(not dispatched by this tool)")
        for e in report["errors"]:
            print(" -", e)
        for m in report["missing_gates"]:
            print(" ~", m)
    return 0 if report["status"] == "VALID_DISPATCH" else 1


if __name__ == "__main__":
    sys.exit(main())
