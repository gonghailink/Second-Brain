#!/usr/bin/env python3
"""Junshi blind-test sampling register check.
军师盲测 v2 抽样册: 与 questions(题册)/scoring(评分)/
thresholds(门槛)分工, 专管盲测抽样登记: 抽样框哈希、
种子哈希、分层配额派生对版, 禁事后换种子挑样本,
禁抽样册带答案/密封内容。抽样对版 != 已点灯,
lights_lit 恒 0, 真数恒 0/31, price null, flips false。
只校验, 无联网。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime
from pathlib import Path

REG_RE = re.compile(r"^junshi-blind-v2-sampling-([1-9][0-9]*)$")
S_RE = re.compile(r"^junshi-sample-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "user-helmsman"}
GATES = {"roles", "seal", "questions", "rubric", "scoring",
         "judgement", "light", "registry"}
STATUSES = {"sealed", "draft", "void"}
CRED = ("token_value", "secret", "password", "api_key", "credential",
        "private_key", "passwd", "seed_value")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by",
            "samples", "declared_counts", "registry_hash",
            "true_number", "price", "synthetic",
            "flips_true_number", "lights_lit"}
S_KEYS = {"sample_id", "gate", "status", "frame_hash", "seed_hash",
          "frame_size", "sample_size", "strata", "drawn_by",
          "drawn_at", "note", "contains_answer_key",
          "contains_sealed_content"}
STRATUM_KEYS = {"stratum", "quota"}
COUNT_KEYS = {"total", "sealed", "draft", "void", "uncovered"}


def _dt(x):
    if not isinstance(x, str):
        return None
    try:
        d = datetime.fromisoformat(x.replace("Z", "+00:00"))
    except ValueError:
        return None
    return d if d.tzinfo else None


def _real(x, n=6):
    return isinstance(x, str) and len(x.strip()) >= n \
        and x.strip().lower() not in PLACE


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
    return hashlib.sha256(json.dumps(
        body, sort_keys=True, ensure_ascii=False,
        separators=(",", ":")).encode()).hexdigest()


def check_registry(reg):
    errors = []
    counts = {"total": 0, "sealed": 0, "draft": 0, "void": 0,
              "uncovered": 0}
    uncovered = []

    def out(status):
        return {"status": status, "errors": errors, "counts": counts,
                "uncovered_gates": uncovered, "true_number": "0/31",
                "lights_lit": 0, "price": None,
                "flips_true_number": False}

    if not isinstance(reg, dict):
        errors.append("registry not object")
        return out("invalid")
    if set(reg) != REG_KEYS:
        errors.append("registry keys mismatch")
    if _cred(reg):
        errors.append("credential fields present: "
                      + ",".join(sorted(set(_cred(reg)))))
    if not (isinstance(reg.get("set_id"), str)
            and REG_RE.match(reg["set_id"])):
        errors.append("set_id shape invalid")
    if not _real(reg.get("registry_id"), 4):
        errors.append("registry_id not real")
    declared_at = _dt(reg.get("declared_at"))
    if declared_at is None:
        errors.append("declared_at must be tz-aware datetime")
    if reg.get("declared_by") not in SEATS:
        errors.append("declared_by not a seat")
    if reg.get("true_number") != "0/31":
        errors.append("true_number must stay 0/31")
    if reg.get("price") is not None:
        errors.append("price must be null")
    if reg.get("synthetic") is not False:
        errors.append("synthetic must be false")
    if reg.get("flips_true_number") is not False:
        errors.append("flips_true_number must be false")
    if reg.get("lights_lit") != 0 or isinstance(
            reg.get("lights_lit"), bool):
        errors.append("lights_lit must be 0")
    if reg.get("registry_hash") != registry_digest(reg):
        errors.append("registry_hash mismatch")

    samples = reg.get("samples")
    if not isinstance(samples, list) or not samples:
        errors.append("no_sampling_record")
        uncovered.extend(sorted(GATES))
        counts["uncovered"] = len(uncovered)
        return out("invalid")

    seen_ids, seen_seed, covered = set(), set(), set()
    prev_drawn = None
    for s in samples:
        if not isinstance(s, dict) or set(s) != S_KEYS:
            errors.append("sample keys mismatch")
            continue
        sid = s.get("sample_id")
        if not (isinstance(sid, str) and S_RE.match(sid)):
            errors.append(f"{sid} sample_id shape invalid")
            continue
        if sid in seen_ids:
            errors.append(f"{sid} duplicate sample_id")
        seen_ids.add(sid)
        counts["total"] += 1
        gate, status = s.get("gate"), s.get("status")
        if gate not in GATES:
            errors.append(f"{sid} gate invalid")
        if status not in STATUSES:
            errors.append(f"{sid} status invalid")
        else:
            counts[status] += 1
        for h in ("frame_hash", "seed_hash"):
            if not (isinstance(s.get(h), str)
                    and HASH_RE.match(s[h])):
                errors.append(f"{sid} {h} not 64hex")
        if isinstance(s.get("seed_hash"), str):
            if s["seed_hash"] in seen_seed:
                errors.append(f"{sid} seed_hash reused "
                              "(reseeding to pick samples)")
            seen_seed.add(s["seed_hash"])
        fs, ss = s.get("frame_size"), s.get("sample_size")
        for name, v in (("frame_size", fs), ("sample_size", ss)):
            if isinstance(v, bool) or not isinstance(v, int) or v < 1:
                errors.append(f"{sid} {name} must be int >= 1")
        if isinstance(fs, int) and isinstance(ss, int) \
                and not isinstance(fs, bool) \
                and not isinstance(ss, bool) and ss > fs:
            errors.append(f"{sid} sample_size exceeds frame_size")
        strata = s.get("strata")
        if not isinstance(strata, list) or not strata:
            errors.append(f"{sid} strata empty")
        else:
            names, quota_sum = set(), 0
            for st in strata:
                if not isinstance(st, dict) or set(st) != STRATUM_KEYS:
                    errors.append(f"{sid} stratum keys mismatch")
                    continue
                if not _real(st.get("stratum"), 2):
                    errors.append(f"{sid} stratum name not real")
                elif st["stratum"] in names:
                    errors.append(f"{sid} duplicate stratum")
                names.add(st.get("stratum"))
                q = st.get("quota")
                if isinstance(q, bool) or not isinstance(q, int) \
                        or q < 1:
                    errors.append(f"{sid} quota must be int >= 1")
                else:
                    quota_sum += q
            if isinstance(ss, int) and not isinstance(ss, bool) \
                    and quota_sum != ss:
                errors.append(f"{sid} strata quota sum {quota_sum} "
                              f"!= sample_size {ss}")
        if s.get("drawn_by") not in SEATS:
            errors.append(f"{sid} drawn_by not a seat")
        drawn = _dt(s.get("drawn_at"))
        if drawn is None:
            errors.append(f"{sid} drawn_at must be tz-aware")
        else:
            if prev_drawn and drawn < prev_drawn:
                errors.append(f"{sid} drawn_at out of order")
            prev_drawn = drawn
            if declared_at and drawn > declared_at:
                errors.append(f"{sid} drawn_at after declared_at")
        if status == "sealed":
            if s.get("note") is not None:
                errors.append(f"{sid} sealed must not carry note")
            if gate in GATES:
                covered.add(gate)
        elif status in ("draft", "void"):
            if not _real(s.get("note")):
                errors.append(f"{sid} {status} needs real note")
        if s.get("contains_answer_key") is not False:
            errors.append(f"{sid} contains_answer_key must be false")
        if s.get("contains_sealed_content") is not False:
            errors.append(
                f"{sid} contains_sealed_content must be false")

    uncovered.extend(sorted(GATES - covered))
    counts["uncovered"] = len(uncovered)
    dc = reg.get("declared_counts")
    if not isinstance(dc, dict) or set(dc) != COUNT_KEYS:
        errors.append("declared_counts keys mismatch")
    else:
        for k in COUNT_KEYS:
            if isinstance(dc[k], bool) or not isinstance(dc[k], int) \
                    or dc[k] != counts[k]:
                errors.append(f"declared_counts.{k} mismatch "
                              f"derived {counts[k]}")
    if errors:
        return out("invalid")
    if uncovered or counts["draft"]:
        return out("pending")
    return out("valid")


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("registry", nargs="?")
    a = p.parse_args(argv)
    if not a.registry:
        print(json.dumps({"status": "HOLD_NOT_RECORDED",
                          "true_number": "0/31", "lights_lit": 0,
                          "price": None, "flips_true_number": False},
                         ensure_ascii=False))
        return 1
    try:
        reg = json.loads(Path(a.registry).read_text())
    except Exception:
        print(json.dumps({"status": "unreadable",
                          "true_number": "0/31", "price": None,
                          "flips_true_number": False}))
        return 2
    r = check_registry(reg)
    print(json.dumps(r, ensure_ascii=False))
    return 0 if r["status"] == "valid" else 1


if __name__ == "__main__":
    sys.exit(main())
