import unittest
from industry_aggregate import ConsentRegistry, aggregate, dual_route, MIN_COHORT

def make(n, consent_n=None, cycle=1, value=100.0):
    c = ConsentRegistry(); recs = []
    for i in range(n):
        u = f"u{i}"
        if consent_n is None or i < consent_n:
            c.grant(u, "cat01")
        recs.append({"user": u, "category": "cat01", "value": value + i, "cycle": cycle})
    return recs, c

class T(unittest.TestCase):
    def test_below_50_suppressed(self):
        recs, c = make(49)
        r = aggregate(recs, c, "cat01", cycle=2)
        self.assertEqual(r["status"], "suppressed")
    def test_at_50_published_no_raw(self):
        recs, c = make(50)
        r = aggregate(recs, c, "cat01", cycle=2)
        self.assertEqual(r["status"], "published"); self.assertEqual(r["n"], 50)
        self.assertNotIn("u0", str(r))
    def test_consent_default_off(self):
        recs, c = make(60, consent_n=0)
        self.assertEqual(aggregate(recs, c, "cat01", 2)["status"], "suppressed")
    def test_revoke_drops_below(self):
        recs, c = make(50); c.revoke("u0", "cat01")
        self.assertEqual(aggregate(recs, c, "cat01", 2)["n"], 49)
    def test_one_cycle_delay(self):
        recs, c = make(60, cycle=2)  # current cycle not yet publishable
        self.assertEqual(aggregate(recs, c, "cat01", 2)["status"], "suppressed")
        self.assertEqual(aggregate(recs, c, "cat01", 3)["status"], "published")
    def test_dual_route(self):
        self.assertEqual(dual_route(100, 105)["verdict"], "consistent")
        self.assertEqual(dual_route(100, 200)["verdict"], "divergence-flag")
        self.assertEqual(dual_route(None, 100)["verdict"], "待补")
    def test_dedupe_per_user(self):
        recs, c = make(50)
        recs += [{"user": "u0", "category": "cat01", "value": 9999, "cycle": 1}] * 10
        self.assertEqual(aggregate(recs, c, "cat01", 2)["n"], 50)

if __name__ == "__main__":
    unittest.main(verbosity=2)
