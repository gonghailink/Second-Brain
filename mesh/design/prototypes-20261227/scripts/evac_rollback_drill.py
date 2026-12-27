#!/usr/bin/env python3
"""Evacuation cutover/rollback local drill (no production, no real faces).

Model:
  judge_source: single switch, "current" | "membership", flipped atomically
                (temp file in same dir + fsync + os.replace).
  faces:        current / membership, exactly one writable at any time;
                the writable face must equal judge_source, the other is
                read-only frozen. Both writable = dual-write = failure.
  cutover:      current -> membership, refused when shadow-diff
                unattributed > 0 (evac_shadow_attr caliber) or when the
                invariant is already broken.
  rollback:     one step back to current, same atomic flip + freeze swap.
  crash:        a half-written temp file never replaces the main file;
                recover() drops leftover temps and re-checks invariant.

Local drill only: state lives in a caller-supplied directory (selftest
uses a temp dir). Nothing here touches production or a real judge.
"""
import argparse
import json
import os
import sys
import tempfile

FACES = ("current", "membership")


class DrillError(Exception):
    pass


def _atomic_write_json(path, obj):
    d = os.path.dirname(os.path.abspath(path))
    fd, tmp = tempfile.mkstemp(dir=d, prefix=".tmp-", suffix=".json")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(obj, f, ensure_ascii=False, sort_keys=True)
            f.write("\n")
            f.flush()
            os.fsync(f.fileno())
        os.replace(tmp, path)
    except BaseException:
        try:
            os.unlink(tmp)
        except OSError:
            pass
        raise


def _read_json(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


class Drill:
    def __init__(self, state_dir):
        self.dir = state_dir
        os.makedirs(state_dir, exist_ok=True)
        self.switch_path = os.path.join(state_dir, "judge_source.json")
        self.face_path = {n: os.path.join(state_dir, f"face-{n}.json") for n in FACES}

    # -- setup / inspection -------------------------------------------------
    def init(self):
        _atomic_write_json(self.switch_path, {"judge_source": "current", "version": 1})
        _atomic_write_json(self.face_path["current"], {"writable": True, "data": {}})
        _atomic_write_json(self.face_path["membership"], {"writable": False, "data": {}})
        return self.state()

    def state(self):
        sw = _read_json(self.switch_path)
        faces = {n: _read_json(p) for n, p in self.face_path.items()}
        return {"judge_source": sw["judge_source"], "version": sw.get("version"),
                "writable": {n: bool(faces[n].get("writable")) for n in FACES}}

    def check_invariant(self):
        st = self.state()
        if st["judge_source"] not in FACES:
            raise DrillError(f"judge_source illegal: {st['judge_source']!r}")
        writable = [n for n in FACES if st["writable"][n]]
        if len(writable) > 1:
            raise DrillError(f"dual-write detected: writable={writable}")
        if len(writable) == 0:
            raise DrillError("no writable face: judge would have no writer")
        if writable[0] != st["judge_source"]:
            raise DrillError(
                f"writable face {writable[0]} != judge_source {st['judge_source']}")
        return st

    # -- face writes ---------------------------------------------------------
    def write_face(self, face, key, value):
        if face not in FACES:
            raise DrillError(f"unknown face {face!r}")
        self.check_invariant()
        doc = _read_json(self.face_path[face])
        if not doc.get("writable"):
            raise DrillError(f"face {face} is read-only frozen, write refused")
        doc.setdefault("data", {})[key] = value
        _atomic_write_json(self.face_path[face], doc)
        return doc["data"]

    # -- flip / cutover / rollback ------------------------------------------
    def _flip(self, target):
        st = self.check_invariant()
        if st["judge_source"] == target:
            raise DrillError(f"already on {target}, flip refused")
        other = [n for n in FACES if n != target][0]
        # Freeze old face first, then flip switch, then unfreeze new face:
        # at no instant are both writable (brief zero-writable is safe,
        # dual-write is not). Invariant is re-checked after completion.
        old = _read_json(self.face_path[other])
        old["writable"] = False
        _atomic_write_json(self.face_path[other], old)
        _atomic_write_json(self.switch_path,
                           {"judge_source": target, "version": (st["version"] or 0) + 1})
        new = _read_json(self.face_path[target])
        new["writable"] = True
        _atomic_write_json(self.face_path[target], new)
        return self.check_invariant()

    def cutover(self, unattributed=None, shadow_rows=None):
        if shadow_rows is not None:
            unattributed = count_unattributed(shadow_rows)
        if unattributed is None:
            raise DrillError("cutover needs unattributed count or shadow rows (fail-closed)")
        if unattributed > 0:
            raise DrillError(
                f"pre-gate: unattributed={unattributed} > 0, cutover refused")
        return self._flip("membership")

    def rollback(self):
        return self._flip("current")

    # -- crash recovery -------------------------------------------------------
    def recover(self):
        removed = []
        for name in os.listdir(self.dir):
            if name.startswith(".tmp-"):
                os.unlink(os.path.join(self.dir, name))
                removed.append(name)
        st = self.check_invariant()  # main files must still satisfy invariant
        return {"removed_temps": removed, "state": st}


def count_unattributed(rows):
    """evac_shadow_attr caliber: diff rows without attribution_code."""
    try:
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        import evac_shadow_attr
        result = evac_shadow_attr.evaluate(rows)
        u = result["unattributed"]
        return len(u) if isinstance(u, (list, tuple)) else int(u)
    except ImportError:
        n = 0
        for r in rows:
            if r.get("current_verdict") != r.get("shadow_verdict") \
                    and not r.get("attribution_code"):
                n += 1
        return n


def _expect_error(fn):
    try:
        fn()
    except DrillError:
        return True
    return False


def selftest():
    checks = []

    def check(name, cond):
        checks.append((name, bool(cond)))

    with tempfile.TemporaryDirectory() as td:
        d = Drill(os.path.join(td, "state"))
        st = d.init()
        check("init current writable, membership frozen",
              st["judge_source"] == "current" and st["writable"] == {"current": True, "membership": False})
        check("write current ok", d.write_face("current", "k", 1) == {"k": 1})
        check("write frozen membership refused",
              _expect_error(lambda: d.write_face("membership", "k", 2)))

        # pre-gate: unattributed > 0 refuses, state unchanged
        check("unattributed>0 cutover refused",
              _expect_error(lambda: d.cutover(unattributed=1)))
        check("state unchanged after refused cutover",
              d.state()["judge_source"] == "current")
        rows_bad = [{"user": "u", "tool": "t", "current_verdict": True,
                     "shadow_verdict": False, "reason": "x"}]
        check("shadow rows unattributed counted", count_unattributed(rows_bad) == 1)
        check("shadow rows cutover refused",
              _expect_error(lambda: d.cutover(shadow_rows=rows_bad)))
        check("cutover without gate input refused (fail-closed)",
              _expect_error(lambda: d.cutover()))

        # cutover with gate clear
        rows_ok = [dict(rows_bad[0], attribution_code="TIER-CATALOG")]
        check("shadow rows attributed counted 0", count_unattributed(rows_ok) == 0)
        st = d.cutover(shadow_rows=rows_ok)
        check("cutover to membership, single writable",
              st["judge_source"] == "membership"
              and st["writable"] == {"current": False, "membership": True})
        check("old face frozen after cutover",
              _expect_error(lambda: d.write_face("current", "k", 3)))
        check("write membership ok", d.write_face("membership", "k", 3) == {"k": 3})
        check("re-cutover refused", _expect_error(lambda: d.cutover(unattributed=0)))

        # rollback one step
        st = d.rollback()
        check("rollback to current, single writable",
              st["judge_source"] == "current"
              and st["writable"] == {"current": True, "membership": False})
        check("membership frozen after rollback",
              _expect_error(lambda: d.write_face("membership", "k", 4)))
        check("current data survived round trip",
              _read_json(d.face_path["current"])["data"] == {"k": 1})

        # dual-write detection: hand-corrupt both writable
        doc = _read_json(d.face_path["membership"])
        doc["writable"] = True
        _atomic_write_json(d.face_path["membership"], doc)
        check("dual-write detected", _expect_error(d.check_invariant))
        check("cutover refused while dual-write",
              _expect_error(lambda: d.cutover(unattributed=0)))
        doc["writable"] = False
        _atomic_write_json(d.face_path["membership"], doc)
        check("invariant restored after fix", d.check_invariant()["judge_source"] == "current")

        # crash half-write: leftover temp, main intact, recover drops temp
        tmp = os.path.join(d.dir, ".tmp-crash.json")
        with open(tmp, "w", encoding="utf-8") as f:
            f.write('{"judge_source": "memb')  # truncated half-write
        rec = d.recover()
        check("crash temp removed, state intact",
              rec["removed_temps"] == [".tmp-crash.json"]
              and rec["state"]["judge_source"] == "current")
        # version monotonic across flips
        v0 = d.state()["version"]
        d.cutover(unattributed=0)
        d.rollback()
        check("version increments per flip", d.state()["version"] == v0 + 2)

    passed = sum(1 for _, ok in checks if ok)
    for name, ok in checks:
        print(f"{'PASS' if ok else 'FAIL'} {name}")
    print(f"selftest {passed}/{len(checks)}")
    return 0 if passed == len(checks) else 1


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--selftest", action="store_true")
    ap.add_argument("--state-dir", help="drill state dir (local only)")
    ap.add_argument("cmd", nargs="?", choices=["init", "state", "cutover", "rollback", "recover"])
    ap.add_argument("--unattributed", type=int)
    a = ap.parse_args(argv)
    if a.selftest:
        return selftest()
    if not a.state_dir or not a.cmd:
        ap.error("--state-dir and cmd required (or --selftest)")
    d = Drill(a.state_dir)
    try:
        if a.cmd == "init":
            out = d.init()
        elif a.cmd == "state":
            out = d.check_invariant()
        elif a.cmd == "cutover":
            out = d.cutover(unattributed=a.unattributed)
        elif a.cmd == "rollback":
            out = d.rollback()
        else:
            out = d.recover()
    except DrillError as e:
        print(f"REFUSED: {e}", file=sys.stderr)
        return 3
    print(json.dumps(out, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
