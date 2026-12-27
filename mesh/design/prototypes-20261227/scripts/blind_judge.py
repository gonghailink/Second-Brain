#!/usr/bin/env python3
"""Blind40 judging gate: freeze answer sheet -> verify sealed sha -> unseal -> score.

Order is enforced, never reversed:
  1. freeze_answersheet(sheet) records sha256+bytes of the returned answer sheet.
  2. judge_files(...) re-hashes the sheet (must equal frozen sha) and the sealed
     answers file (must equal the commander-named sha) BEFORE reading sealed content.
     Either mismatch voids the round: refuse, do not unseal, do not score.
  3. Only then score R@1/R@5/MRR with denominator frozen at 40.
     Missing/empty prediction = miss, never dropped from denominator.
     Duplicate prediction id or id outside 1..40 = refuse whole sheet.
     Duplicate entries inside one ranked list are de-duplicated (first wins).

Predictions: [{"id":1,"ranked":["cellA",...]}, ...]
Sealed answers: {"1":"cellA"} or [{"id":1,"expected":"cellA"}]  (exactly ids 1..40)

CLI:
  blind_judge.py --selftest
  blind_judge.py --freeze SHEET.json
  blind_judge.py --judge --sheet SHEET.json --freeze-sha HEX \
                 --sealed SEALED.json --sealed-sha HEX
"""
import hashlib, json, os, sys, tempfile

TOTAL = 40
SEALED_SHA_NAMED = "77ab740abb2eba3aaa196c9a3ce5781e1f41767f459b2eec8c49ab5f5a02babe"


class VoidRound(Exception):
    """Sha mismatch or malformed sheet: round void, sealed content untouched."""


def sha256_bytes(b):
    return hashlib.sha256(b).hexdigest()


def sha256_file(path):
    with open(path, "rb") as f:
        return sha256_bytes(f.read())


def freeze_answersheet(path):
    """Step 1: freeze returned answer sheet. Returns record to quote in letter."""
    raw = open(path, "rb").read()
    preds = json.loads(raw)
    _validate_preds(preds)
    return {"sheet": os.path.basename(path), "bytes": len(raw),
            "sha256": sha256_bytes(raw),
            "answered": sum(1 for p in preds if p.get("ranked")),
            "total": TOTAL}


def _validate_preds(preds):
    if not isinstance(preds, list):
        raise VoidRound("answer sheet is not a list")
    seen = set()
    for p in preds:
        if not isinstance(p, dict) or "id" not in p:
            raise VoidRound(f"bad prediction row: {p!r}")
        qid = str(p["id"])
        if not qid.isdigit() or not (1 <= int(qid) <= TOTAL):
            raise VoidRound(f"prediction id outside 1..{TOTAL}: {qid}")
        if qid in seen:
            raise VoidRound(f"duplicate prediction id: {qid}")
        seen.add(qid)
        ranked = p.get("ranked") or []
        if not isinstance(ranked, list) or not all(isinstance(x, str) for x in ranked):
            raise VoidRound(f"ranked not list[str] for id {qid}")


def normalize_answers(raw):
    if isinstance(raw, dict):
        ans = {str(k): v for k, v in raw.items()}
    else:
        ans = {str(r["id"]): r.get("expected", r.get("answer")) for r in raw}
    if set(ans) != {str(i) for i in range(1, TOTAL + 1)}:
        raise VoidRound(f"sealed answers must be exactly ids 1..{TOTAL}, got {len(ans)}")
    if any(not isinstance(v, str) or not v for v in ans.values()):
        raise VoidRound("sealed answer empty/non-string")
    return ans


def judge(preds, answers, total=TOTAL):
    if total != TOTAL:
        raise VoidRound(f"denominator frozen at {TOTAL}, got {total}")
    _validate_preds(preds)
    ans = normalize_answers(answers)
    by_id = {}
    for p in preds:
        ranked, seen = [], set()
        for x in (p.get("ranked") or []):
            if x not in seen:
                seen.add(x); ranked.append(x)
        by_id[str(p["id"])] = ranked
    r1 = r5 = 0; rr_sum = 0.0; rows = []
    for i in range(1, TOTAL + 1):
        qid = str(i); ranked = by_id.get(qid, []); exp = ans[qid]
        rank = ranked.index(exp) + 1 if exp in ranked else 0
        r1 += rank == 1; r5 += 1 <= rank <= 5
        rr_sum += 1.0 / rank if rank else 0.0
        rows.append({"id": qid, "rank": rank, "hit5": 1 <= rank <= 5})
    return {"total": TOTAL,
            "answered": sum(1 for v in by_id.values() if v),
            "missing": TOTAL - sum(1 for v in by_id.values() if v),
            "recall_at_1": r1 / TOTAL, "recall_at_5": r5 / TOTAL,
            "mrr": rr_sum / TOTAL, "hits1": r1, "hits5": r5, "rows": rows}


def judge_files(sheet_path, freeze_sha, sealed_path, sealed_sha):
    """Steps 2-3: verify both shas before touching sealed content, then score."""
    actual_sheet = sha256_file(sheet_path)
    if actual_sheet != freeze_sha:
        raise VoidRound(f"answer sheet sha mismatch frozen={freeze_sha} actual={actual_sheet}; round void, sealed untouched")
    actual_sealed = sha256_file(sealed_path)
    if actual_sealed != sealed_sha:
        raise VoidRound(f"sealed sha mismatch named={sealed_sha} actual={actual_sealed}; round void, sealed untouched")
    preds = json.loads(open(sheet_path, "rb").read())
    answers = json.loads(open(sealed_path, "rb").read())  # unseal only after both verifies
    result = judge(preds, answers)
    result["sheet_sha256"] = actual_sheet
    result["sealed_sha256"] = actual_sealed
    return result


def selftest():
    checks = []
    def ok(name, cond):
        checks.append(name); assert cond, name
    def refuses(name, fn):
        try:
            fn()
        except VoidRound:
            checks.append(name); return
        raise AssertionError(f"{name}: should have refused")

    ans = {str(i): f"cell{i}" for i in range(1, 41)}
    preds = [{"id": i, "ranked": [f"cell{i}"]} for i in range(1, 21)]       # 20 rank1
    preds += [{"id": i, "ranked": ["x", f"cell{i}"]} for i in range(21, 31)]  # 10 rank2
    preds += [{"id": 31, "ranked": []}]                                       # empty = miss
    # 32-40 missing = miss, denominator stays 40
    r = judge(preds, ans)
    ok("hits1=20", r["hits1"] == 20)
    ok("hits5=30", r["hits5"] == 30)
    ok("R@1=0.5", abs(r["recall_at_1"] - 0.5) < 1e-9)
    ok("R@5=0.75", abs(r["recall_at_5"] - 0.75) < 1e-9)
    ok("MRR=0.625", abs(r["mrr"] - 0.625) < 1e-9)
    ok("answered=30 missing=10", r["answered"] == 30 and r["missing"] == 10)
    ok("rank>5 no R@5 but MRR counts",
       judge([{"id": 1, "ranked": ["a"] * 0 + [f"z{i}" for i in range(5)] + ["cell1"]}], ans)["rows"][0]["rank"] == 6)
    ok("dup in ranked dedup first-wins",
       judge([{"id": 1, "ranked": ["cell1", "cell1"]}], ans)["hits1"] == 1)
    refuses("duplicate pred id refused", lambda: judge(preds + [{"id": 1, "ranked": ["cell1"]}], ans))
    refuses("id outside 1..40 refused", lambda: judge([{"id": 41, "ranked": ["x"]}], ans))
    refuses("sealed not exactly 40 refused", lambda: judge(preds, {str(i): "c" for i in range(1, 40)}))
    refuses("denominator change refused", lambda: judge(preds, ans, total=39))

    with tempfile.TemporaryDirectory() as d:
        sheet = os.path.join(d, "sheet.json"); sealed = os.path.join(d, "sealed.json")
        open(sheet, "w").write(json.dumps(preds))
        open(sealed, "w").write(json.dumps(ans))  # synthetic sealed, never the real one
        rec = freeze_answersheet(sheet)
        ok("freeze record", rec["answered"] == 30 and rec["total"] == 40 and len(rec["sha256"]) == 64)
        out = judge_files(sheet, rec["sha256"], sealed, sha256_file(sealed))
        ok("freeze->verify->unseal->score", out["hits5"] == 30 and out["sealed_sha256"] == sha256_file(sealed))
        refuses("sheet tampered after freeze refused",
                lambda: judge_files(sheet, "0" * 64, sealed, sha256_file(sealed)))
        refuses("sealed sha mismatch refused before unseal",
                lambda: judge_files(sheet, rec["sha256"], sealed, "f" * 64))
    print(f"selftest ok pass={len(checks)} fail=0 R@1={r['recall_at_1']:.4f} "
          f"R@5={r['recall_at_5']:.4f} MRR={r['mrr']:.4f} total={TOTAL} synthetic_only=true")
    return len(checks)


if __name__ == "__main__":
    args = sys.argv[1:]
    try:
        if args == ["--selftest"]:
            selftest()
        elif len(args) == 2 and args[0] == "--freeze":
            print(json.dumps(freeze_answersheet(args[1]), ensure_ascii=False, indent=1))
        elif args[:1] == ["--judge"]:
            kv = dict(zip(args[1::2], args[2::2]))
            out = judge_files(kv["--sheet"], kv["--freeze-sha"], kv["--sealed"], kv["--sealed-sha"])
            print(json.dumps(out, ensure_ascii=False, indent=1))
        else:
            print(__doc__); sys.exit(2)
    except VoidRound as e:
        print(f"VOID: {e}"); sys.exit(3)
