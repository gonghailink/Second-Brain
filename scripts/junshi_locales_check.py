#!/usr/bin/env python3
"""Junshi gate locale register check.
军师盲测 v2 各闸语言/时区/编码册: 与 environments(运行时)/
cadences(节律)分工, 专管每闸语言标签、时区、UTC 偏移、编码、
日期/数字格式登记, 防 locale 漂移冒充同条件复跑。
locale 齐 != 已点灯, lights_lit 恒 0, 真数恒 0/31,
price null, flips false。只校验, 无联网。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime
from pathlib import Path
REG_RE = re.compile(r"^junshi-blind-v2-locales-([1-9][0-9]*)$")
L_RE = re.compile(r"^junshi-locale-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
LANG_RE = re.compile(r"^[a-z]{2,3}(-[A-Z][a-z]{3})?(-([A-Z]{2}|[0-9]{3}))?$")
TZ_RE = re.compile(r"^(UTC|[A-Za-z_]+(/[A-Za-z_+-]+)+)$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "user-helmsman"}
GATES = {"roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"}
DATE_FORMATS = {"iso8601"}
DECIMALS = {".", ","}
STATUSES = {"active", "retired", "proposed"}
CRED = ("token_value", "secret", "password", "api_key", "credential", "private_key", "passwd")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by", "locales",
            "declared_counts", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number", "lights_lit"}
L_KEYS = {"locale_id", "gate", "language_tag", "timezone", "utc_offset_minutes",
          "encoding", "date_format", "number_decimal", "first_day_of_week",
          "status", "recorded_by", "verified_by", "recorded_at",
          "locale_hash", "retired_reason",
          "contains_answer_key", "contains_sealed_content"}
COUNT_KEYS = {"total", "active", "retired", "proposed", "uncovered"}


def _dt(x):
    if not isinstance(x, str):
        return None
    try:
        d = datetime.fromisoformat(x.replace("Z", "+00:00"))
    except ValueError:
        return None
    return d if d.tzinfo else None


def _real(x, n=6):
    return isinstance(x, str) and len(x.strip()) >= n and x.strip().lower() not in PLACE


def _cred(o):
    f = []
    if isinstance(o, dict):
        for k, v in o.items():
            if any(c in str(k).lower() for c in CRED):
                f.append(str(k))
            f += _cred(v)
    elif isinstance(o, list):
        for v in o:
            f += _cred(v)
    return f


def registry_digest(reg):
    body = {k: v for k, v in reg.items() if k != "registry_hash"}
    return hashlib.sha256(json.dumps(body, sort_keys=True, ensure_ascii=False,
                                     separators=(",", ":")).encode()).hexdigest()


def check_registry(reg):
    errors, uncovered = [], []

    def out(st, counts=None):
        return {"status": st, "errors": errors, "uncovered_gates": uncovered,
                "counts": counts or {}, "true_number": "0/31",
                "lights_lit": 0, "price": None, "flips_true_number": False}

    if not isinstance(reg, dict):
        errors.append("registry not object")
        return out("invalid")
    ck = _cred(reg)
    if ck:
        errors.append("credential fields rejected: " + ",".join(sorted(set(ck))))
    if set(reg) != REG_KEYS:
        errors.append(f"registry keys mismatch {sorted(set(reg) ^ REG_KEYS)}")
    if reg.get("set_id") != "junshi-blind-v2":
        errors.append("set_id mismatch")
    if not isinstance(reg.get("registry_id"), str) or not REG_RE.match(reg["registry_id"]):
        errors.append("registry_id pattern")
    declared_at = _dt(reg.get("declared_at"))
    if declared_at is None:
        errors.append("declared_at must be tz-aware iso")
    if reg.get("declared_by") not in SEATS:
        errors.append("declared_by must be a human/sentinel seat")
    if reg.get("true_number") != "0/31":
        errors.append("true_number must stay 0/31")
    if reg.get("price") is not None:
        errors.append("price must be null")
    if reg.get("synthetic") is not False:
        errors.append("synthetic must be false")
    if reg.get("flips_true_number") is not False:
        errors.append("flips_true_number must be false")
    if reg.get("lights_lit") != 0 or isinstance(reg.get("lights_lit"), bool):
        errors.append("lights_lit must be 0")
    if reg.get("registry_hash") != registry_digest(reg):
        errors.append("registry_hash mismatch")
    items = reg.get("locales")
    if not isinstance(items, list):
        errors.append("locales must be list")
        return out("invalid")
    if not items:
        errors.append("no_locale_record")
        return out("pending", {"total": 0, "active": 0, "retired": 0,
                                "proposed": 0, "uncovered": len(GATES)})
    seen_ids, seen_hashes, covered = set(), set(), set()
    counts = {"total": len(items), "active": 0, "retired": 0,
              "proposed": 0, "uncovered": 0}
    active_gates = set()
    prev_at = None
    for e in items:
        if not isinstance(e, dict) or set(e) != L_KEYS:
            errors.append("locale keys mismatch")
            continue
        lid = e["locale_id"]
        if not isinstance(lid, str) or not L_RE.match(lid):
            errors.append(f"locale_id pattern {lid}")
        if lid in seen_ids:
            errors.append(f"duplicate locale_id {lid}")
        seen_ids.add(lid)
        if e["gate"] not in GATES:
            errors.append(f"{lid} gate invalid")
        if not isinstance(e["language_tag"], str) or not LANG_RE.match(e["language_tag"]):
            errors.append(f"{lid} language_tag must be BCP47-like")
        if not isinstance(e["timezone"], str) or not TZ_RE.match(e["timezone"]):
            errors.append(f"{lid} timezone must be IANA-like or UTC")
        off = e["utc_offset_minutes"]
        if isinstance(off, bool) or not isinstance(off, int) or not -720 <= off <= 840:
            errors.append(f"{lid} utc_offset_minutes must be int in [-720,840]")
        elif off % 15 != 0:
            errors.append(f"{lid} utc_offset_minutes must be multiple of 15")
        if e["timezone"] == "UTC" and off != 0:
            errors.append(f"{lid} UTC timezone must have zero offset")
        if e["encoding"] != "utf-8":
            errors.append(f"{lid} encoding must be utf-8")
        if e["date_format"] not in DATE_FORMATS:
            errors.append(f"{lid} date_format must be iso8601")
        if e["number_decimal"] not in DECIMALS:
            errors.append(f"{lid} number_decimal invalid")
        fd = e["first_day_of_week"]
        if isinstance(fd, bool) or not isinstance(fd, int) or not 1 <= fd <= 7:
            errors.append(f"{lid} first_day_of_week must be int 1-7")
        if not isinstance(e["locale_hash"], str) or not HASH_RE.match(e["locale_hash"]):
            errors.append(f"{lid} locale_hash must be 64hex")
        elif e["locale_hash"] in seen_hashes:
            errors.append(f"{lid} duplicate locale_hash")
        seen_hashes.add(e["locale_hash"])
        if e["recorded_by"] not in SEATS:
            errors.append(f"{lid} recorder must be a human/sentinel seat")
        rec_at = _dt(e["recorded_at"])
        if rec_at is None:
            errors.append(f"{lid} recorded_at must be tz-aware iso")
        else:
            if prev_at and rec_at < prev_at:
                errors.append(f"{lid} recorded_at out of order")
            prev_at = rec_at
            if declared_at and rec_at > declared_at:
                errors.append(f"{lid} recorded after declared_at")
        if e["contains_answer_key"] is not False or e["contains_sealed_content"] is not False:
            errors.append(f"{lid} sealed/answer content forbidden")
        st = e["status"]
        if st not in STATUSES:
            errors.append(f"{lid} status invalid")
            continue
        counts[st] += 1
        if st == "active":
            if e["verified_by"] not in SEATS:
                errors.append(f"{lid} active needs human/sentinel verifier")
            elif e["verified_by"] == e["recorded_by"]:
                errors.append(f"{lid} self-verified forbidden")
            if e["retired_reason"] is not None:
                errors.append(f"{lid} active must not carry retired_reason")
            if e["gate"] in active_gates:
                errors.append(f"{lid} duplicate active locale for gate {e['gate']}")
            active_gates.add(e["gate"])
            if e["gate"] in GATES:
                covered.add(e["gate"])
        elif st == "proposed":
            if e["verified_by"] is not None:
                errors.append(f"{lid} proposed must not carry verifier")
            if e["retired_reason"] is not None:
                errors.append(f"{lid} proposed must not carry retired_reason")
        else:
            if not _real(e["retired_reason"]):
                errors.append(f"{lid} retired needs real retired_reason")
    uncovered.extend(sorted(GATES - covered))
    counts["uncovered"] = len(uncovered)
    dc = reg.get("declared_counts")
    if not isinstance(dc, dict) or set(dc) != COUNT_KEYS:
        errors.append("declared_counts keys mismatch")
    else:
        for k in COUNT_KEYS:
            if isinstance(dc[k], bool) or not isinstance(dc[k], int) or dc[k] != counts[k]:
                errors.append(f"declared_counts.{k} mismatch derived {counts[k]}")
    if errors:
        return out("invalid", counts)
    if uncovered or counts["proposed"]:
        return out("pending", counts)
    return out("valid", counts)


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("registry", nargs="?")
    a = p.parse_args(argv)
    if not a.registry:
        print(json.dumps({"status": "HOLD_NOT_RECORDED", "true_number": "0/31",
                          "lights_lit": 0, "price": None,
                          "flips_true_number": False}, ensure_ascii=False))
        return 1
    try:
        reg = json.loads(Path(a.registry).read_text())
    except Exception:
        print(json.dumps({"status": "unreadable", "true_number": "0/31",
                          "price": None, "flips_true_number": False}))
        return 2
    r = check_registry(reg)
    print(json.dumps(r, ensure_ascii=False))
    return 0 if r["status"] == "valid" else 1


if __name__ == "__main__":
    sys.exit(main())
