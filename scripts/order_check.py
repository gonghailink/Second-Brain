#!/usr/bin/env python3
"""Junshi order check: validate authoring order record. Local only.

承 AUTHORING-GATE-PREP 开门前四核第 4 条与执行步骤 1-2 的只读机器闸:
只校验开工令登记本身, 不下令、不代下令、不出题、不写文件、不联网、
不封存、不发题、不点灯. 真数恒 0/31, price 恒 null.
现况 AUTHORING-ORDER.json/ROLES.json/READY 判定均不存在 ->
HOLD_NOT_ORDERED, 一格不预填.

与既有件分工 (不重复):
- ready_check.py 管 READY 判定记录与 ROLES 回读, 本件只引用其结论
  (verdict/judged_at/哈希) 核开工令是否在判定之后、引用是否对版;
- author_check.py 管开工令+题面合验, 本件专管开工令登记面:
  令文原文登记与哈希复算、令的范围限定 (只许出题)、单令唯一、
  下令与判定不可合并同一时刻、收令人确认若登记须对版;
- VALID_ORDER 只证开工令登记过闸, 不等于已出题/封存/发题/
  答题/评分/判定 PASS/点灯, 也不等于六弟已收到令 (确认另核).

口径 (AUTHORING-GATE-PREP 写死):
- 顺序: 签名齐 -> chair_approval -> 晋升 -> READY 判定 -> 开工令 ->
  六弟隔离出题. 未 READY 先下令判错; 下令时刻不早于判定时刻,
  且不与判定时刻逐秒相同 (判定与下令两步不可合并冒充).
- 下令人只许主席 deeprhys-chair 亲下 (子席/六弟/管线/Sentinel
  代下判错), 收令人只许 liudi-seat (答题 junshi-pipeline /
  评分 deeprhys-chair 收令判错, 同人两角作废开 v3).
- 令文原文当场登记: order_text 非空非套话, order_text_sha256
  与原文 UTF-8 复算逐字对平, 改令文不改哈希判错停手.
- 范围限定: scope 逐字 authoring_only; 令内声称已出题/封存/
  发题/评分/点灯判错 (开工令只开出题门, 不连带后步).
- 引用对版: ready_verdict 逐字 READY_TO_AUTHOR, roles_sha256/
  roles_bytes 与 ROLES.json 实件及判定留痕三方对平, 漂移停手重判.
- 单令唯一: order_id 形态 junshi-blind-v2-order-<序号>, supersedes
  须 null (首令) 或指向已作废旧令; 同集两张现行令判错.
- 收令确认 (可选登记): 若有 recipient_ack, 须 liudi-seat 本人、
  时刻不早于下令; 无确认不判错, 只明标 ack_registered=false,
  不冒充六弟已收到.
- 模板冒充实件、作废集、price 非 null、true_number 非 0/31 判错;
  凭证形态字段整单拒绝且只报字段名不回显值.

开工令实件形态 (主席下令时登记, 本件只校验):
  {set_id, status: "ORDER_ISSUED", order_id, supersedes,
   ready_verdict, ready_judged_at, roles_sha256, roles_bytes,
   scope: "authoring_only", order_text, order_text_sha256,
   order: {issued_by, recipient, issued_at},
   recipient_ack: {acked_by, acked_at} | null}

判定: VALID_ORDER / HOLD_NOT_ORDERED / HOLD_MISSING_GATES / INVALID.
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
ISSUER = "deeprhys-chair"
RECIPIENT = "liudi-seat"
FORBIDDEN_RECIPIENTS = {"junshi-pipeline", "deeprhys-chair"}
VERDICT = "READY_TO_AUTHOR"
SCOPE = "authoring_only"
SHA256_RE = re.compile(r"^[0-9a-f]{64}$")
ORDER_ID_RE = re.compile(r"^junshi-blind-v2-order-[1-9][0-9]*$")
SECRET_KEYS = {"api_key", "apikey", "token", "access_token", "secret",
               "password", "passphrase", "private_key", "credential",
               "credentials", "authorization"}
ENTAIL_FLAGS = ("authoring_started", "authored", "sealed", "dispatched",
                "scored", "judged_pass", "lights")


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


def validate(order, judgement=None, roles_sha256=None, roles_bytes=None,
             other_order_ids=None):
    """Return report dict. Pure check: writes nothing, issues nothing."""
    base = {"true_number": "0/31", "price": None, "lights": False,
            "issued_by_this_tool": False, "ack_registered": False,
            "order_valid": False}
    if not order:
        missing = ["authoring order absent (chair has not issued)",
                   "READY judgement trace not referenced",
                   "ROLES.json hash not referenced"]
        return {"status": "HOLD_NOT_ORDERED", "errors": [],
                "missing_gates": missing, "missing_count": len(missing),
                **base}
    errors, missing = [], []

    for name in _secret_fields(order) + _secret_fields(judgement or {}):
        errors.append(f"credential-shaped field refused: {name}")
    if "_template" in order:
        errors.append("template masquerading as artifact (_template present)")
    if order.get("set_id") != "junshi-blind-v2":
        errors.append("set_id mismatch")
    if order.get("status") != "ORDER_ISSUED":
        errors.append("status must be ORDER_ISSUED")
    if order.get("price") is not None:
        errors.append("price must be null")
    if order.get("true_number") not in (None, "0/31"):
        errors.append("true_number must be 0/31")
    if (order.get("void") or {}).get("voided"):
        errors.append("voided set: order void with set, reopen as v3")

    # --- single active order ---
    order_id = order.get("order_id")
    if order_id is None:
        missing.append("order_id unregistered")
    elif not (isinstance(order_id, str) and ORDER_ID_RE.match(order_id)):
        errors.append("order_id must match junshi-blind-v2-order-<n>")
    elif other_order_ids and order_id in other_order_ids:
        errors.append("duplicate active order_id (one set, one live order)")
    supersedes = order.get("supersedes")
    if supersedes is not None and supersedes == order_id:
        errors.append("supersedes must not point at itself")

    # --- scope: authoring only, no entailment ---
    scope = order.get("scope")
    if scope is None:
        missing.append("scope unregistered")
    elif scope != SCOPE:
        errors.append("scope must be authoring_only "
                      "(order opens authoring gate only)")
    for flag in ENTAIL_FLAGS:
        if order.get(flag):
            errors.append(f"order does not entail {flag} "
                          "(later steps run their own gates)")

    # --- verbatim order text + hash recompute ---
    text = order.get("order_text")
    text_hash = order.get("order_text_sha256")
    if text is None:
        missing.append("order_text unregistered (verbatim text required)")
    elif not isinstance(text, str) or len(text.strip()) < 10:
        errors.append("order_text must be non-trivial verbatim text")
    if text_hash is None:
        missing.append("order_text_sha256 unregistered")
    elif not (isinstance(text_hash, str) and SHA256_RE.match(text_hash)):
        errors.append("order_text_sha256 must be 64 lowercase hex")
    elif isinstance(text, str) and text.strip():
        actual = hashlib.sha256(text.encode("utf-8")).hexdigest()
        if actual != text_hash:
            errors.append("order_text_sha256 drifted from order_text "
                          "(stop, never edit text to fit hash)")

    # --- READY reference must match judgement trace ---
    verdict = order.get("ready_verdict")
    if verdict is None:
        missing.append("ready_verdict unregistered")
    elif verdict != VERDICT:
        errors.append("ready_verdict must be READY_TO_AUTHOR "
                      "(not READY, gate stays shut)")
    judged_raw = order.get("ready_judged_at")
    judged_at = _time(judged_raw)
    if judged_raw is None:
        missing.append("ready_judged_at unregistered")
    elif judged_at is None:
        errors.append("ready_judged_at must be ISO8601 with timezone")
    if judgement is not None:
        if judgement.get("verdict") != VERDICT:
            errors.append("referenced judgement is not READY_TO_AUTHOR "
                          "(order before READY)")
        j_at = _time(judgement.get("judged_at"))
        if j_at is not None and judged_at is not None and j_at != judged_at:
            errors.append("ready_judged_at drifted from judgement trace")
        for key in ("roles_sha256", "roles_bytes"):
            if (judgement.get(key) is not None
                    and order.get(key) is not None
                    and judgement.get(key) != order.get(key)):
                errors.append(f"{key} drifted from judgement trace")

    # --- ROLES hash reference vs artifact ---
    r_hash, r_bytes = order.get("roles_sha256"), order.get("roles_bytes")
    if r_hash is None:
        missing.append("roles_sha256 unregistered")
    elif not (isinstance(r_hash, str) and SHA256_RE.match(r_hash)):
        errors.append("roles_sha256 must be 64 lowercase hex")
    elif roles_sha256 is not None and r_hash != roles_sha256:
        errors.append("roles_sha256 drifted from ROLES.json "
                      "(stop, re-judge before ordering)")
    if r_bytes is None:
        missing.append("roles_bytes unregistered")
    elif (not isinstance(r_bytes, int) or isinstance(r_bytes, bool)
            or r_bytes <= 0):
        errors.append("roles_bytes must be a positive integer")
    elif roles_bytes is not None and r_bytes != roles_bytes:
        errors.append("roles_bytes drifted from ROLES.json")

    # --- issuer / recipient / timing ---
    o = order.get("order") or {}
    issued_by, recipient = o.get("issued_by"), o.get("recipient")
    if issued_by is None:
        missing.append("order.issued_by unregistered")
    elif issued_by != ISSUER:
        errors.append("order.issued_by must be deeprhys-chair "
                      "(chair issues personally, no proxy order)")
    if recipient is None:
        missing.append("order.recipient unregistered")
    elif recipient in FORBIDDEN_RECIPIENTS:
        errors.append("recipient is candidate/scorer "
                      "(one person two roles: void set, reopen v3)")
    elif recipient != RECIPIENT:
        errors.append("order.recipient must be liudi-seat")
    issued_raw = o.get("issued_at")
    issued_at = _time(issued_raw)
    if issued_raw is None:
        missing.append("order.issued_at unregistered")
    elif issued_at is None:
        errors.append("order.issued_at must be ISO8601 with timezone")
    elif judged_at is not None:
        if issued_at < judged_at:
            errors.append("order issued before READY judgement")
        elif issued_at == judged_at:
            errors.append("issued_at identical to judged_at "
                          "(judgement and order merged, not sequential)")

    # --- optional recipient ack: validate if registered, never assume ---
    ack = order.get("recipient_ack")
    ack_registered = False
    if ack is not None:
        ack_registered = True
        if not isinstance(ack, dict):
            errors.append("recipient_ack must be an object or null")
        else:
            if ack.get("acked_by") != RECIPIENT:
                errors.append("recipient_ack.acked_by must be liudi-seat "
                              "itself (no proxy ack)")
            ack_raw = ack.get("acked_at")
            ack_at = _time(ack_raw)
            if ack_raw is None:
                errors.append("recipient_ack.acked_at missing")
            elif ack_at is None:
                errors.append("recipient_ack.acked_at must be ISO8601 "
                              "with timezone")
            elif issued_at is not None and ack_at < issued_at:
                errors.append("recipient ack before order was issued")

    if errors:
        status = "INVALID"
    elif missing:
        status = "HOLD_MISSING_GATES"
    else:
        status = "VALID_ORDER"
    return {"status": status, "errors": errors, "missing_gates": missing,
            "missing_count": len(missing), "order_id": order_id,
            **{**base, "ack_registered": ack_registered,
               "order_valid": status == "VALID_ORDER"}}


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("--order", default=str(ROOT / "AUTHORING-ORDER.json"))
    p.add_argument("--judgement", help="ready judgement record JSON")
    p.add_argument("--roles", default=str(ROOT / "ROLES.json"))
    p.add_argument("--json", action="store_true")
    a = p.parse_args(argv)
    try:
        order = (json.loads(Path(a.order).read_text())
                 if Path(a.order).exists() else None)
        judgement = (json.loads(Path(a.judgement).read_text())
                     if a.judgement else None)
        r_hash = file_sha256(a.roles) if Path(a.roles).exists() else None
        r_bytes = (Path(a.roles).stat().st_size
                   if Path(a.roles).exists() else None)
    except Exception as e:
        print(f"READ_ERROR {e}")
        return 2
    report = validate(order, judgement, roles_sha256=r_hash,
                      roles_bytes=r_bytes)
    if a.json:
        print(json.dumps(report, ensure_ascii=False, indent=1))
    else:
        print(f"{report['status']} missing={report['missing_count']} "
              f"true={report['true_number']} "
              f"(not issued by this tool)")
        for e in report["errors"]:
            print(" -", e)
        for m in report["missing_gates"]:
            print(" ~", m)
    return 0 if report["status"] == "VALID_ORDER" else 1


if __name__ == "__main__":
    sys.exit(main())
