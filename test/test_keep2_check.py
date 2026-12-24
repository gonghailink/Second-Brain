import json, subprocess, sys, unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from keep2_check import check

def pack(d, b=100, sha=None):
    p = {"name": f"brain-2026-12-{d}.json.gpg", "bytes": b}
    if sha: p["sha256"] = sha
    return p

FIVE = [pack("17", 518508), pack("18", 519410), pack("19", 528677), pack("21", 528793), pack("22", 528794)]

class Keep2(unittest.TestCase):
    def test_five_keep_latest_two(self):
        r = check(FIVE)
        self.assertTrue(r["ok"]); self.assertEqual(r["keep"], ["brain-2026-12-21.json.gpg", "brain-2026-12-22.json.gpg"])
        self.assertEqual(len(r["delete"]), 3); self.assertEqual(r["delete_bytes"], 1566595)
    def test_two_or_fewer_no_delete(self):
        self.assertEqual(check(FIVE[-2:])["delete"], [])
        self.assertEqual(check(FIVE[-1:])["keep"], ["brain-2026-12-22.json.gpg"])
    def test_unsorted_input_sorted_by_date(self):
        r = check(list(reversed(FIVE))); self.assertEqual(r["keep"][-1], "brain-2026-12-22.json.gpg")
    def test_approved_match_and_drift(self):
        ok = {"keep": ["brain-2026-12-21.json.gpg", "brain-2026-12-22.json.gpg"],
              "delete": ["brain-2026-12-17.json.gpg", "brain-2026-12-18.json.gpg", "brain-2026-12-19.json.gpg"]}
        self.assertTrue(check(FIVE, ok)["ok"])
        six = FIVE + [pack("23", 528796)]  # 12-23 已上远端：超出批复，须 DRIFT 停手
        r = check(six, ok); self.assertFalse(r["ok"]); self.assertTrue(r["drift"])
    def test_bad_name_date_dup_bytes_sha(self):
        for bad in [[{"name": "x.gpg", "bytes": 1}], [pack("32")], [pack("17"), pack("17")],
                    [{"name": "brain-2026-12-17.json.gpg", "bytes": 0}],
                    [{"name": "brain-2026-12-17.json.gpg", "bytes": True}],
                    [pack("17", sha="ZZZ")], [], "nope"]:
            self.assertFalse(check(bad)["ok"], bad)
    def test_cli_exit_codes(self):
        here = Path(__file__).parent
        p = subprocess.run([sys.executable, str(here / "keep2_check.py"), "-"],
                           input=json.dumps({"packs": FIVE}), capture_output=True, text=True)
        self.assertEqual(p.returncode, 0); self.assertIn('"delete_bytes": 1566595', p.stdout)
        p = subprocess.run([sys.executable, str(here / "keep2_check.py"), "/nonexistent.json"],
                           capture_output=True, text=True)
        self.assertEqual(p.returncode, 2)

if __name__ == "__main__":
    unittest.main()
