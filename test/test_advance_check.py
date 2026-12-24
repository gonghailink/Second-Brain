import copy, hashlib, json, subprocess, sys, unittest
from pathlib import Path

import advance_check as ac
import registry_check as rc
import stage_check as sc

HERE = Path(__file__).resolve().parent


def h(seed):
    return hashlib.sha256(seed.encode()).hexdigest()


def entry(i, prev_hash, claimed):
    to = ac.STAGE_NAMES[i]
    e = {"seq": i + 1,
         "from_stage": ac.STAGE_NAMES[i - 1] if i else None,
         "to_stage": to, "actor": ac.ACTORS[to], "claimed_at": claimed,
         "artifact_file": ac.STAGE_FILE[to], "artifact_hash": h(to),
         "prev_entry_hash": prev_hash}
    e["entry_hash"] = ac.entry_digest(e)
    return e


def ledger(n=3, **over):
    entries, prev = [], ac.GENESIS
    for i in range(n):
        e = entry(i, prev, f"2026-12-24T10:{i:02d}:00+08:00")
        entries.append(e)
        prev = e["entry_hash"]
    current, nxt, actor = ac.derive(entries)
    led = {"set_id": "junshi-blind-v2",
           "ledger_id": "junshi-blind-v2-advance-1",
           "recorded_by": "deeprhys-chair",
           "recorded_at": "2026-12-24T20:00:00+08:00",
           "entries": entries, "declared_current_stage": current,
           "declared_next_stage": nxt, "declared_next_actor": actor,
           "pending_blockers": [],
           "entries_hash": ac._digest(entries),
           "true_number": "0/31", "price": None, "supersedes": None}
    led.update(over)
    return led


class AdvanceCheckTest(unittest.TestCase):
    def test_stages_actors_match_stage_and_registry(self):
        self.assertEqual(ac.STAGES, sc.STAGES)
        self.assertEqual(ac.ACTORS, sc.ACTORS)
        self.assertEqual(ac.STAGE_NAMES, rc.STAGE_NAMES)

    def test_no_ledger_hold(self):
        r = ac.validate(None)
        self.assertEqual(r["status"], "HOLD_NOT_ADVANCED")
        self.assertEqual(r["missing"], 3)
        self.assertEqual(r["next_stage"], "roles")
        self.assertEqual(r["true_number"], "0/31")

    def test_valid_prefix_derives_next(self):
        r = ac.validate(ledger(4))
        self.assertEqual(r["status"], "VALID_ADVANCE", r)
        self.assertEqual(r["current_stage"], "questions")
        self.assertEqual(r["next_stage"], "seal")
        self.assertEqual(r["next_actor"], "deeprhys-chair")
        self.assertFalse(r["flips_true_number"])

    def test_full_chain_next_null(self):
        r = ac.validate(ledger(11))
        self.assertEqual(r["status"], "VALID_ADVANCE", r)
        self.assertEqual(r["current_stage"], "lights")
        self.assertIsNone(r["next_stage"])
        self.assertIsNone(r["next_actor"])

    def test_empty_ledger_hold(self):
        r = ac.validate(ledger(0))
        self.assertEqual(r["status"], "HOLD_EMPTY_LEDGER")

    def test_skip_and_repeat_invalid(self):
        led = ledger(3)
        led["entries"][1]["to_stage"] = "authoring_order"
        led["entries"][1]["entry_hash"] = ac.entry_digest(led["entries"][1])
        self.assertEqual(ac.validate(led)["status"], "INVALID")
        led = ledger(3)
        led["entries"][2]["seq"] = 2
        self.assertEqual(ac.validate(led)["status"], "INVALID")

    def test_wrong_actor_invalid(self):
        led = ledger(4)
        led["entries"][3]["actor"] = "deeprhys-chair"  # questions=liudi
        led["entries"][3]["entry_hash"] = ac.entry_digest(led["entries"][3])
        r = ac.validate(led)
        self.assertEqual(r["status"], "INVALID")
        self.assertTrue(any("actor" in i for i in r["issues"]))

    def test_chain_break_and_tamper_invalid(self):
        led = ledger(3)
        led["entries"][1]["prev_entry_hash"] = h("bogus")
        led["entries"][1]["entry_hash"] = ac.entry_digest(led["entries"][1])
        self.assertEqual(ac.validate(led)["status"], "INVALID")
        led = ledger(3)
        led["entries"][0]["artifact_hash"] = h("tampered")  # no rehash
        r = ac.validate(led)
        self.assertEqual(r["status"], "INVALID")
        self.assertTrue(any("recompute" in i for i in r["issues"]))

    def test_time_must_increase_and_carry_tz(self):
        led = ledger(3)
        led["entries"][1]["claimed_at"] = led["entries"][0]["claimed_at"]
        led["entries"][1]["entry_hash"] = ac.entry_digest(led["entries"][1])
        led["entries"][2]["prev_entry_hash"] = led["entries"][1]["entry_hash"]
        led["entries"][2]["entry_hash"] = ac.entry_digest(led["entries"][2])
        led["entries_hash"] = ac._digest(led["entries"])
        self.assertEqual(ac.validate(led)["status"], "INVALID")
        led = ledger(1)
        led["entries"][0]["claimed_at"] = "2026-12-24T10:00:00"
        led["entries"][0]["entry_hash"] = ac.entry_digest(led["entries"][0])
        led["entries_hash"] = ac._digest(led["entries"])
        self.assertEqual(ac.validate(led)["status"], "INVALID")

    def test_declared_drift_invalid(self):
        for key, bad in [("declared_current_stage", "lights"),
                         ("declared_next_stage", "dispatch"),
                         ("declared_next_actor", "junshi-pipeline"),
                         ("entries_hash", h("x"))]:
            self.assertEqual(ac.validate(ledger(3, **{key: bad}))["status"],
                             "INVALID", key)

    def test_blocked_next_stage(self):
        r = ac.validate(ledger(1, pending_blockers=["签名缺5闸"]))
        self.assertEqual(r["status"], "HOLD_BLOCKED")
        self.assertEqual(r["next_stage"], "capability")
        r = ac.validate(ledger(1, pending_blockers=["TODO"]))
        self.assertEqual(r["status"], "INVALID")

    def test_registry_cross_check(self):
        led = ledger(3)
        ok = ac.validate(led, registry_present=ac.STAGE_NAMES[:3])
        self.assertEqual(ok["status"], "VALID_ADVANCE", ok)
        bad = ac.validate(led, registry_present=ac.STAGE_NAMES[:2])
        self.assertEqual(bad["status"], "INVALID")

    def test_claims_and_credentials_rejected(self):
        for over in [{"true_number": "3/31"}, {"price": 1},
                     {"synthetic": True}, {"lit": True},
                     {"recorded_by": "liudi-seat"},
                     {"note": {"api_key": "x"}}]:
            r = ac.validate(ledger(2, **over))
            self.assertEqual(r["status"], "INVALID", over)
            self.assertNotIn('"x"', json.dumps(r))

    def test_cli_exit_codes(self):
        missing = subprocess.run(
            [sys.executable, str(HERE / "advance_check.py"),
             "--ledger", str(HERE / "no-such-advance.json")],
            capture_output=True, text=True)
        self.assertEqual(missing.returncode, 1)
        self.assertIn("HOLD_NOT_ADVANCED", missing.stdout)
        bad = subprocess.run(
            [sys.executable, str(HERE / "advance_check.py"),
             "--registry", str(HERE / "no-such-registry.json")],
            capture_output=True, text=True)
        self.assertEqual(bad.returncode, 2)


if __name__ == "__main__":
    unittest.main()
