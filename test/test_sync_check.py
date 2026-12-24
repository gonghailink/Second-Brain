import json, os, subprocess, sys, tempfile, unittest
sys.path.insert(0, os.path.dirname(__file__))
from sync_check import check

S = lambda c: c * 64
P = lambda d, b=100, s="a": {"name": f"brain-2026-12-{d}.json.gpg", "bytes": b, "sha256": S(s)}

class T(unittest.TestCase):
    def test_diff_upload_skip(self):
        r = check([P("21"), P("22", s="b"), P("23", s="c")], [P("21"), P("22", s="b")])
        self.assertTrue(r["ok"]); self.assertEqual(r["upload"], ["brain-2026-12-23.json.gpg"])
        self.assertEqual(r["skip"], ["brain-2026-12-21.json.gpg", "brain-2026-12-22.json.gpg"])
        self.assertFalse(r["latest_synced"]); self.assertEqual(r["upload_bytes"], 100)
    def test_idempotent_all_skip(self):
        r = check([P("22")], [P("22")])
        self.assertTrue(r["ok"]); self.assertEqual(r["upload"], []); self.assertTrue(r["latest_synced"])
    def test_conflict_sha_stops(self):
        r = check([P("22", s="a")], [P("22", s="b")])
        self.assertFalse(r["ok"]); self.assertEqual(len(r["conflict"]), 1); self.assertEqual(r["upload"], [])
    def test_conflict_bytes_stops(self):
        r = check([P("22", b=100)], [P("22", b=99)])
        self.assertFalse(r["ok"]); self.assertEqual(r["conflict"][0]["remote_bytes"], 99)
    def test_remote_only_never_delete(self):
        r = check([P("23")], [P("20"), P("23")])
        self.assertTrue(r["ok"]); self.assertEqual(r["remote_only"], ["brain-2026-12-20.json.gpg"])
        self.assertNotIn("delete", r)
    def test_bad_inputs(self):
        for loc, rem in [([], []), ([{"name": "x", "bytes": 1, "sha256": S("a")}], []),
                         ([P("22"), P("22")], []), ([{"name": "brain-2026-12-22.json.gpg", "bytes": 1}], []),
                         ([P("22", b=True)], []), ([P("22")], [{"name": "brain-2026-02-30.json.gpg", "bytes": 1, "sha256": S("a")}])]:
            self.assertFalse(check(loc, rem)["ok"], (loc, rem))
    def test_cli_exit_codes(self):
        with tempfile.TemporaryDirectory() as td:
            lp, rp = os.path.join(td, "l.json"), os.path.join(td, "r.json")
            json.dump({"packs": [P("23")]}, open(lp, "w")); json.dump([P("23", s="b")], open(rp, "w"))
            here = os.path.dirname(__file__)
            self.assertEqual(subprocess.run([sys.executable, os.path.join(here, "sync_check.py"), lp, rp]).returncode, 1)
            json.dump([P("23")], open(rp, "w"))
            self.assertEqual(subprocess.run([sys.executable, os.path.join(here, "sync_check.py"), lp, rp]).returncode, 0)
            self.assertEqual(subprocess.run([sys.executable, os.path.join(here, "sync_check.py"), lp, rp + "x"]).returncode, 2)

if __name__ == "__main__":
    unittest.main()
