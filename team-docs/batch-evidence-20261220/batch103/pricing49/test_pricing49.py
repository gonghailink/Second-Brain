import copy
import unittest

from pricing49 import SurvivalOversightReview49


class TestPricing49(unittest.TestCase):
    def setUp(self):
        self.q = SurvivalOversightReview49()
        self.p48 = self.q.p
        self.p47 = self.q.p47
        self.p46 = self.q.p46
        self.p45 = self.q.p45
        self.p44 = self.q.p44
        self.p43 = self.q.p43
        self.p42 = self.q.p42
        self.p41 = self.q.p41
        self.p40 = self.q.p40
        self.p39 = self.q.p39
        self.p38 = self.q.p38
        self.p37 = self.q.p37
        self.p36 = self.q.p36
        self.p35 = self.q.p35
        self.p34 = self.q.p34
        self.p33 = self.q.p33
        self.p32 = self.q.p32
        self.p31 = self.q.p31
        self.p = self.q.p30
        self.p29 = self.q.p29
        self.p28 = self.q.p28
        self.p27 = self.q.p27
        self.p26 = self.q.p26
        self.p25 = self.q.p25
        self.p24 = self.q.p24
        self.p23 = self.q.p23
        self.p22 = self.q.p22
        self.p21 = self.q.p21
        self.p20 = self.q.p20
        self.p19 = self.q.p19
        self.p18 = self.q.p18
        self.z, self.y, self.x, self.w = (self.q.z, self.q.y,
                                          self.q.x, self.q.w)
        self.o, self.v, self.a = self.q.o, self.q.v, self.q.a
        self.pack = self.q.ops.gov.close_and_archive(
            "2026-12", {"member": 11}, "2026-12-20")
        self.q.ops.gov.raise_alerts(self.pack)
        for p in ("alice", "bob", "carol", "dave", "erin", "frank",
                  "grace", "heidi", "ivan", "judy", "karl", "liam",
                  "mia", "noah", "olivia", "peter", "quinn", "ruth", "sara",
                  "tina", "uma", "vera", "walt", "xena", "yuri", "zack", "amy", "ben", "cora", "dana", "ella", "finn", "gwen", "hana", "iris", "jack", "kate", "leo", "nina", "pia", "pia"):
            self.q.ops.register_duty(p)

    def _bad_channel(self):
        self.q.c.sync_chase_sla("2026-12-20")
        nids = self.q.c.sync_chase_sla("2026-12-23")
        for nid in nids[:3]:
            for _ in range(3):
                self.q.c.fail_notice(nid)
        for nid in nids[3:5]:
            self.q.c.ack_notice(nid, "alice")
        return nids

    def _escalation_oversighted(self, overseen=True):
        self._bad_channel()
        p = self.a.propose_channel_switch("sms", "rh", "alice")
        self.a.approve_channel_switch(p["pid"], "bob")
        self.a.register_switch_execution(p["pid"], "carol", "rcpt")
        self.v.register_switch_retest(p["pid"], "dave", "ev")
        self.o.open_retest_tracking(p["pid"], "dave")
        self.w.escalate_retest_tracking(
            p["pid"], "2027-01-10", "erin",
            opened_on="2026-12-23", max_age_days=14)
        self.w.confirm_retest_escalation(p["pid"], "frank", "ev")
        self.x.oversee_retest_escalation(p["pid"], "grace", "ev")
        self.y.oversee_escalation_oversight(p["pid"], "heidi", "ev")
        self.z.review_escalation_oversight(p["pid"], "ivan", "ev")
        self.p18.oversee_escalation_oversight(p["pid"], "judy", "ev")
        self.p19.review_escalation_oversight(p["pid"], "karl", "ev")
        self.p20.oversee_escalation_oversight(p["pid"], "liam", "ev")
        self.p21.review_escalation_oversight(p["pid"], "mia", "ev")
        self.p22.oversee_escalation_oversight(p["pid"], "noah", "ev")
        self.p23.review_escalation_oversight(p["pid"], "olivia", "ev")
        self.p24.oversee_escalation_oversight(p["pid"], "peter", "ev")
        self.p25.review_escalation_oversight(p["pid"], "quinn", "ev")
        self.p26.oversee_escalation_oversight(p["pid"], "ruth", "ev")
        self.p27.review_escalation_oversight(p["pid"], "sara", "ev")
        if overseen:
            self.p28.oversee_escalation_oversight(p["pid"], "tina", "ev")
            self.p29.review_escalation_oversight(p["pid"], "uma", "ev")
            self.p.oversee_escalation_oversight(p["pid"], "vera", "ev")
            self.p31.review_escalation_oversight(p["pid"], "walt", "ev")
            self.p32.oversee_escalation_oversight(p["pid"], "xena", "ev")
            self.p33.review_escalation_oversight(p["pid"], "yuri", "ev")
            self.p34.oversee_escalation_oversight(p["pid"], "zack", "ev")
            self.p35.review_escalation_oversight(p["pid"], "amy", "ev")
            self.p36.oversee_escalation_oversight(p["pid"], "ben", "ev")
            self.p37.review_escalation_oversight(p["pid"], "cora", "ev")
            self.p38.oversee_escalation_oversight(p["pid"], "dana", "ev")
            self.p39.review_escalation_oversight(p["pid"], "ella", "ev")
            self.p40.oversee_escalation_oversight(p["pid"], "finn", "ev")
            self.p41.review_escalation_oversight(p["pid"], "gwen", "ev")
            self.p42.oversee_escalation_oversight(p["pid"], "hana", "ev")
            self.p43.review_escalation_oversight(p["pid"], "iris", "ev")
            self.p44.oversee_escalation_oversight(p["pid"], "jack", "ev")
            self.p45.review_escalation_oversight(p["pid"], "kate", "ev")
            self.p46.oversee_escalation_oversight(p["pid"], "leo", "ev")
            self.p47.review_escalation_oversight(p["pid"], "nina", "ev")
            self.p48.oversee_escalation_review(p["pid"], "omar", "ev")
        return p["pid"]

    def _completion_reviewed(self):
        self.a.register_completion("2026-12", "dual_sign",
                                   "2027-01-08", "ev", "alice")
        self.v.review_completion("2026-12", "dual_sign", "bob", "e2")
        self.o.oversee_completion("2026-12", "dual_sign", "carol", "e3")
        self.w.oversee_completion_review(
            "2026-12", "dual_sign", "dave", "e4")
        self.x.review_completion_closure(
            "2026-12", "dual_sign", "erin", "e5")
        self.y.oversee_completion_closure(
            "2026-12", "dual_sign", "frank", "e6")
        self.z.oversee_completion_review(
            "2026-12", "dual_sign", "grace", "e7")
        self.p18.review_completion_reviews(
            "2026-12", "dual_sign", "heidi", "e8")
        self.p19.oversee_completion_review(
            "2026-12", "dual_sign", "ivan", "e9")
        self.p20.review_completion_reviews(
            "2026-12", "dual_sign", "judy", "e10")
        self.p21.oversee_completion_review(
            "2026-12", "dual_sign", "karl", "e11")
        self.p22.review_completion_reviews(
            "2026-12", "dual_sign", "liam", "e12")
        self.p23.oversee_completion_review(
            "2026-12", "dual_sign", "mia", "e13")
        self.p24.review_completion_reviews(
            "2026-12", "dual_sign", "noah", "e14")
        self.p25.oversee_completion_review(
            "2026-12", "dual_sign", "olivia", "e15")
        self.p26.review_completion_reviews(
            "2026-12", "dual_sign", "peter", "e16")
        self.p27.oversee_completion_review(
            "2026-12", "dual_sign", "quinn", "e17")
        self.p28.review_completion_reviews(
            "2026-12", "dual_sign", "ruth", "e18")
        self.p29.oversee_completion_review(
            "2026-12", "dual_sign", "sara", "e19")
        self.p.review_completion_reviews(
            "2026-12", "dual_sign", "tina", "e20")
        self.p31.oversee_completion_review(
            "2026-12", "dual_sign", "uma", "e21")
        self.p32.review_completion_reviews(
            "2026-12", "dual_sign", "vera", "e22")
        self.p33.oversee_completion_review(
            "2026-12", "dual_sign", "walt", "e23")
        self.p34.review_completion_reviews(
            "2026-12", "dual_sign", "xena", "e24")
        self.p35.oversee_completion_review(
            "2026-12", "dual_sign", "yuri", "e25")
        self.p36.review_completion_reviews(
            "2026-12", "dual_sign", "ben", "e26")
        self.p37.oversee_completion_review(
            "2026-12", "dual_sign", "cora", "e27")
        self.p38.review_completion_reviews(
            "2026-12", "dual_sign", "dana", "e28")
        self.p39.oversee_completion_review(
            "2026-12", "dual_sign", "ella", "e29")
        self.p40.review_completion_reviews(
            "2026-12", "dual_sign", "finn", "e30")
        self.p41.oversee_completion_review(
            "2026-12", "dual_sign", "gwen", "e31")
        self.p42.review_completion_reviews(
            "2026-12", "dual_sign", "hana", "e32")
        self.p43.oversee_completion_review(
            "2026-12", "dual_sign", "iris", "e33")
        self.p44.review_completion_reviews(
            "2026-12", "dual_sign", "jack", "e34")
        self.p45.oversee_completion_review(
            "2026-12", "dual_sign", "kate", "e35")
        self.p46.review_completion_reviews(
            "2026-12", "dual_sign", "leo", "e36")
        self.p47.oversee_completion_review(
            "2026-12", "dual_sign", "nina", "e37")
        self.p48.review_completion_oversight(
            "2026-12", "dual_sign", "omar", "e38")

    def test_completion_reviews_thirtyninth_person(self):
        self.a.register_completion("2026-12", "dual_sign",
                                   "2027-01-08", "ev", "alice")
        self.v.review_completion("2026-12", "dual_sign", "bob", "e2")
        self.o.oversee_completion("2026-12", "dual_sign", "carol", "e3")
        self.w.oversee_completion_review(
            "2026-12", "dual_sign", "dave", "e4")
        self.x.review_completion_closure(
            "2026-12", "dual_sign", "erin", "e5")
        self.y.oversee_completion_closure(
            "2026-12", "dual_sign", "frank", "e6")
        self.z.oversee_completion_review(
            "2026-12", "dual_sign", "grace", "e7")
        self.p18.review_completion_reviews(
            "2026-12", "dual_sign", "heidi", "e8")
        self.p19.oversee_completion_review(
            "2026-12", "dual_sign", "ivan", "e9")
        self.p20.review_completion_reviews(
            "2026-12", "dual_sign", "judy", "e10")
        self.p21.oversee_completion_review(
            "2026-12", "dual_sign", "karl", "e11")
        with self.assertRaises(ValueError):  # 未复核不可复核
            self.q.review_completion_reviews(
                "2026-12", "dual_sign", "pia", "e39")
        self.p22.review_completion_reviews(
            "2026-12", "dual_sign", "liam", "e12")
        self.p23.oversee_completion_review(
            "2026-12", "dual_sign", "mia", "e13")
        self.p24.review_completion_reviews(
            "2026-12", "dual_sign", "noah", "e14")
        self.p25.oversee_completion_review(
            "2026-12", "dual_sign", "olivia", "e15")
        self.p26.review_completion_reviews(
            "2026-12", "dual_sign", "peter", "e16")
        self.p27.oversee_completion_review(
            "2026-12", "dual_sign", "quinn", "e17")
        self.p28.review_completion_reviews(
            "2026-12", "dual_sign", "ruth", "e18")
        self.p29.oversee_completion_review(
            "2026-12", "dual_sign", "sara", "e19")
        self.p.review_completion_reviews(
            "2026-12", "dual_sign", "tina", "e20")
        self.p31.oversee_completion_review(
            "2026-12", "dual_sign", "uma", "e21")
        self.p32.review_completion_reviews(
            "2026-12", "dual_sign", "vera", "e22")
        self.p33.oversee_completion_review(
            "2026-12", "dual_sign", "walt", "e23")
        self.p34.review_completion_reviews(
            "2026-12", "dual_sign", "xena", "e24")
        self.p35.oversee_completion_review(
            "2026-12", "dual_sign", "yuri", "e25")
        self.p36.review_completion_reviews(
            "2026-12", "dual_sign", "ben", "e26")
        self.p37.oversee_completion_review(
            "2026-12", "dual_sign", "cora", "e27")
        self.p38.review_completion_reviews(
            "2026-12", "dual_sign", "dana", "e28")
        self.p39.oversee_completion_review(
            "2026-12", "dual_sign", "ella", "e29")
        self.p40.review_completion_reviews(
            "2026-12", "dual_sign", "finn", "e30")
        self.p41.oversee_completion_review(
            "2026-12", "dual_sign", "gwen", "e31")
        self.p42.review_completion_reviews(
            "2026-12", "dual_sign", "hana", "e32")
        self.p43.oversee_completion_review(
            "2026-12", "dual_sign", "iris", "e33")
        self.p44.review_completion_reviews(
            "2026-12", "dual_sign", "jack", "e34")
        self.p45.oversee_completion_review(
            "2026-12", "dual_sign", "kate", "e35")
        self.p46.review_completion_reviews(
            "2026-12", "dual_sign", "leo", "e36")
        self.p47.oversee_completion_review(
            "2026-12", "dual_sign", "nina", "e37")
        self.p48.review_completion_oversight(
            "2026-12", "dual_sign", "omar", "e38")
        self.assertEqual(self.q.completion_reviews_status(
            "2026-12")["verdict"], "不过")
        for actor in ("alice", "bob", "carol", "dave", "erin",
                      "frank", "grace", "heidi", "ivan", "judy",
                      "karl", "liam", "mia", "noah", "olivia", "peter",
                      "quinn", "ruth", "sara", "tina", "uma", "vera", "walt", "xena", "yuri", "ben", "cora", "dana", "ella", "finn", "gwen", "hana", "iris", "jack", "kate", "leo", "nina", "pia"):
            with self.assertRaises(ValueError):
                self.q.review_completion_reviews(
                    "2026-12", "dual_sign", actor, "e26")
        out = self.q.review_completion_reviews(
            "2026-12", "dual_sign", "pia", "e39")
        self.assertTrue(out["late"])
        self.assertFalse(out["record_changed"])
        self.assertEqual(self.q.completion_reviews_status(
            "2026-12")["verdict"], "过")

    def test_dispute_review_not_confirmed(self):
        with self.assertRaises(ValueError):
            self.q.review_dispute_reviews("2026-12", "pia", "ev")
        self.q.r.publications["2026-12"] = {"month": "2026-12",
                                            "status": "published"}
        self.a.register_publish_receipt("2026-12", "web", "rh", "alice")
        self.a.review_publish_receipt("2026-12", "bob", "disputed", "ev")
        self.v.open_dispute_case("2026-12", "carol")
        self.v.resolve_dispute_case("2026-12", "dave", "upheld", "ev")
        self.o.oversee_dispute("2026-12", "erin", "ev")
        self.w.oversee_dispute_review("2026-12", "frank", "ev")
        self.x.review_dispute_closure("2026-12", "grace", "ev")
        self.y.oversee_dispute_closure("2026-12", "heidi", "ev")
        self.z.oversee_dispute_review("2026-12", "ivan", "ev")
        self.p18.review_dispute_reviews("2026-12", "judy", "ev")
        self.p19.oversee_dispute_review("2026-12", "karl", "ev")
        self.p20.review_dispute_reviews("2026-12", "liam", "ev")
        self.p21.oversee_dispute_review("2026-12", "mia", "ev")
        self.p22.review_dispute_reviews("2026-12", "noah", "ev")
        self.p23.oversee_dispute_review("2026-12", "olivia", "ev")
        self.p24.review_dispute_reviews("2026-12", "peter", "ev")
        self.p25.oversee_dispute_review("2026-12", "quinn", "ev")
        self.p26.review_dispute_reviews("2026-12", "ruth", "ev")
        self.p27.oversee_dispute_review("2026-12", "sara", "ev")
        self.p28.review_dispute_reviews("2026-12", "tina", "ev")
        self.p29.oversee_dispute_review("2026-12", "uma", "ev")
        self.p.review_dispute_reviews("2026-12", "vera", "ev")
        self.p31.oversee_dispute_review("2026-12", "walt", "ev")
        self.p32.review_dispute_reviews("2026-12", "xena", "ev")
        self.p33.oversee_dispute_review("2026-12", "yuri", "ev")
        self.p34.review_dispute_reviews("2026-12", "zack", "ev")
        self.p35.oversee_dispute_review("2026-12", "amy", "ev")
        self.p36.review_dispute_reviews("2026-12", "ben", "ev")
        self.p37.oversee_dispute_review("2026-12", "cora", "ev")
        self.p38.review_dispute_reviews("2026-12", "dana", "ev")
        self.p39.oversee_dispute_review("2026-12", "ella", "ev")
        self.p40.review_dispute_reviews("2026-12", "finn", "ev")
        self.p41.oversee_dispute_review("2026-12", "gwen", "ev")
        self.p42.review_dispute_reviews("2026-12", "hana", "ev")
        self.p43.oversee_dispute_review("2026-12", "iris", "ev")
        self.p44.review_dispute_reviews("2026-12", "jack", "ev")
        self.p45.oversee_dispute_review("2026-12", "kate", "ev")
        self.p46.review_dispute_reviews("2026-12", "leo", "ev")
        self.p47.oversee_dispute_review("2026-12", "nina", "ev")
        self.p48.review_dispute_oversight("2026-12", "omar", "ev")
        for actor in ("alice", "bob", "carol", "dave", "erin",
                      "frank", "grace", "heidi", "ivan", "judy",
                      "karl", "liam", "mia", "noah", "olivia", "peter", "quinn",
                      "ruth", "sara", "tina", "uma", "vera", "walt", "xena", "yuri", "zack", "amy", "ben", "cora", "dana", "ella", "finn", "gwen", "hana", "iris", "jack", "kate", "leo", "nina", "pia"):
            with self.assertRaises(ValueError):
                self.q.review_dispute_reviews("2026-12", actor, "ev")
        out = self.q.review_dispute_reviews("2026-12", "pia", "ev")
        self.assertFalse(out["receipt_confirmed"])
        self.assertEqual(self.a.publish_receipts["2026-12"]["status"],
                         "disputed")

    def test_escalation_oversee_needs_review(self):
        pid = self._escalation_oversighted(overseen=False)
        with self.assertRaises(ValueError):  # 未复核不可复核冒充
            self.q.oversee_escalation_oversight(pid, "pia", "ev")
        self.p28.oversee_escalation_oversight(pid, "tina", "ev")
        self.p29.review_escalation_oversight(pid, "uma", "ev")
        self.p.oversee_escalation_oversight(pid, "vera", "ev")
        self.p31.review_escalation_oversight(pid, "walt", "ev")
        self.p32.oversee_escalation_oversight(pid, "xena", "ev")
        self.p33.review_escalation_oversight(pid, "yuri", "ev")
        self.p34.oversee_escalation_oversight(pid, "zack", "ev")
        self.p35.review_escalation_oversight(pid, "amy", "ev")
        self.p36.oversee_escalation_oversight(pid, "ben", "ev")
        self.p37.review_escalation_oversight(pid, "cora", "ev")
        self.p38.oversee_escalation_oversight(pid, "dana", "ev")
        self.p39.review_escalation_oversight(pid, "ella", "ev")
        self.p40.oversee_escalation_oversight(pid, "finn", "ev")
        self.p41.review_escalation_oversight(pid, "gwen", "ev")
        self.p42.oversee_escalation_oversight(pid, "hana", "ev")
        self.p43.review_escalation_oversight(pid, "iris", "ev")
        self.p44.oversee_escalation_oversight(pid, "jack", "ev")
        self.p45.review_escalation_oversight(pid, "kate", "ev")
        self.p46.oversee_escalation_oversight(pid, "leo", "ev")
        self.p47.review_escalation_oversight(pid, "nina", "ev")
        self.p48.oversee_escalation_review(pid, "omar", "ev")
        self.assertEqual(
            self.q.escalation_oversight_status()["verdict"], "不过")
        for actor in ("erin", "frank", "dave", "grace", "heidi",
                      "ivan", "judy", "karl", "liam", "mia", "noah", "olivia",
                      "peter", "quinn", "ruth", "sara", "tina", "uma", "vera", "walt", "xena", "yuri", "zack", "amy", "ben", "cora", "dana", "ella", "finn", "gwen", "hana", "iris", "jack", "kate", "leo", "nina", "pia"):
            with self.assertRaises(ValueError):
                self.q.oversee_escalation_oversight(pid, actor, "ev")
        out = self.q.oversee_escalation_oversight(pid, "pia", "ev")
        self.assertFalse(out["tracking_closed"])
        self.assertFalse(out["fixed_claimed"])
        self.assertFalse(out["auto_switched"])
        self.assertEqual(
            self.q.escalation_oversight_status()["verdict"], "过")
        self.assertEqual(self.o.retest_tracking[pid]["status"], "open")

    def test_sla_review(self):
        with self.assertRaises(ValueError):
            self.q.review_sla_reviews("pia", "ev")
        self.a.register_sla_review_cycle(30, "2026-12-20", "alice")
        self.v.register_sla_review_done("2027-01-25", "bob", "ev")
        self.o.oversee_sla_done("carol", "ev")
        self.w.oversee_sla_review("dave", "ev")
        self.x.review_sla_closure("erin", "ev")
        self.y.oversee_sla_closure("frank", "ev")
        self.z.oversee_sla_review("grace", "ev")
        self.p18.review_sla_reviews("heidi", "ev")
        self.p19.oversee_sla_review("ivan", "ev")
        self.p20.review_sla_reviews("judy", "ev")
        self.p21.oversee_sla_review("karl", "ev")
        self.p22.review_sla_reviews("liam", "ev")
        self.p23.oversee_sla_review("mia", "ev")
        self.p24.review_sla_reviews("noah", "ev")
        self.p25.oversee_sla_review("olivia", "ev")
        self.p26.review_sla_reviews("peter", "ev")
        self.p27.oversee_sla_review("quinn", "ev")
        self.p28.review_sla_reviews("ruth", "ev")
        self.p29.oversee_sla_review("sara", "ev")
        self.p.review_sla_reviews("tina", "ev")
        self.p31.oversee_sla_review("uma", "ev")
        self.p32.review_sla_reviews("vera", "ev")
        self.p33.oversee_sla_review("walt", "ev")
        self.p34.review_sla_reviews("xena", "ev")
        self.p35.oversee_sla_review("yuri", "ev")
        self.p36.review_sla_reviews("ben", "ev")
        self.p37.oversee_sla_review("cora", "ev")
        self.p38.review_sla_reviews("dana", "ev")
        self.p39.oversee_sla_review("ella", "ev")
        self.p40.review_sla_reviews("finn", "ev")
        self.p41.oversee_sla_review("gwen", "ev")
        self.p42.review_sla_reviews("hana", "ev")
        self.p43.oversee_sla_review("iris", "ev")
        self.p44.review_sla_reviews("jack", "ev")
        self.p45.oversee_sla_review("kate", "ev")
        self.p46.review_sla_reviews("leo", "ev")
        self.p47.oversee_sla_review("nina", "ev")
        self.p48.review_sla_oversight("omar", "ev")
        for actor in ("alice", "bob", "carol", "dave", "erin",
                      "frank", "grace", "heidi", "ivan", "judy",
                      "karl", "liam", "mia", "noah", "olivia", "peter",
                      "quinn", "ruth", "sara", "tina", "uma", "vera", "walt", "xena", "yuri", "ben", "cora", "dana", "ella", "finn", "gwen", "hana", "iris", "jack", "kate", "leo", "nina", "pia"):
            with self.assertRaises(ValueError):
                self.q.review_sla_reviews(actor, "ev")
        out = self.q.review_sla_reviews("pia", "ev")
        self.assertFalse(out["auto_reviewed"])
        with self.assertRaises(ValueError):
            self.q.review_sla_reviews("pia", "ev")

    def test_extension_review_was_overdue(self):
        item = self.a.add_action_item("alice", "2026-12-25", "th", "bob")
        ext = self.v.propose_extension(item["aid"], "2027-01-05", "rh",
                                       "bob", "2026-12-27")
        self.v.approve_extension(ext["eid"], "carol")
        self.o.oversee_extension(ext["eid"], "dave", "ev")
        self.w.oversee_extension_review(ext["eid"], "erin", "ev")
        self.x.review_extension_closure(ext["eid"], "frank", "ev")
        self.y.oversee_extension_closure(ext["eid"], "grace", "ev")
        self.z.oversee_extension_review(ext["eid"], "heidi", "ev")
        self.p18.review_extension_reviews(ext["eid"], "ivan", "ev")
        self.p19.oversee_extension_review(ext["eid"], "judy", "ev")
        self.p20.review_extension_reviews(ext["eid"], "karl", "ev")
        self.p21.oversee_extension_review(ext["eid"], "liam", "ev")
        with self.assertRaises(ValueError):  # 未复核不可复核
            self.q.review_extension_reviews(ext["eid"], "pia", "ev")
        self.p22.review_extension_reviews(ext["eid"], "mia", "ev")
        self.p23.oversee_extension_review(ext["eid"], "noah", "ev")
        self.p24.review_extension_reviews(ext["eid"], "olivia", "ev")
        self.p25.oversee_extension_review(ext["eid"], "peter", "ev")
        self.p26.review_extension_reviews(ext["eid"], "quinn", "ev")
        self.p27.oversee_extension_review(ext["eid"], "ruth", "ev")
        self.p28.review_extension_reviews(ext["eid"], "sara", "ev")
        self.p29.oversee_extension_review(ext["eid"], "tina", "ev")
        self.p.review_extension_reviews(ext["eid"], "uma", "ev")
        self.p31.oversee_extension_review(ext["eid"], "vera", "ev")
        self.p32.review_extension_reviews(ext["eid"], "walt", "ev")
        self.p33.oversee_extension_review(ext["eid"], "xena", "ev")
        self.p34.review_extension_reviews(ext["eid"], "yuri", "ev")
        self.p35.oversee_extension_review(ext["eid"], "zack", "ev")
        self.p36.review_extension_reviews(ext["eid"], "ben", "ev")
        self.p37.oversee_extension_review(ext["eid"], "cora", "ev")
        self.p38.review_extension_reviews(ext["eid"], "dana", "ev")
        self.p39.oversee_extension_review(ext["eid"], "ella", "ev")
        self.p40.review_extension_reviews(ext["eid"], "finn", "ev")
        self.p41.oversee_extension_review(ext["eid"], "gwen", "ev")
        self.p42.review_extension_reviews(ext["eid"], "hana", "ev")
        self.p43.oversee_extension_review(ext["eid"], "iris", "ev")
        self.p44.review_extension_reviews(ext["eid"], "jack", "ev")
        self.p45.oversee_extension_review(ext["eid"], "kate", "ev")
        self.p46.review_extension_reviews(ext["eid"], "leo", "ev")
        self.p47.oversee_extension_review(ext["eid"], "nina", "ev")
        self.p48.review_extension_oversight(ext["eid"], "omar", "ev")
        for actor in ("alice", "bob", "carol", "dave", "erin",
                      "frank", "grace", "heidi", "ivan", "judy",
                      "karl", "liam", "mia", "noah", "olivia", "peter", "quinn",
                      "ruth", "sara", "tina", "uma", "vera", "walt", "xena", "yuri", "zack", "ben", "cora", "dana", "ella", "finn", "gwen", "hana", "iris", "jack", "kate", "leo", "nina", "pia"):
            with self.assertRaises(ValueError):
                self.q.review_extension_reviews(ext["eid"], actor, "ev")
        out = self.q.review_extension_reviews(ext["eid"], "pia", "ev")
        self.assertTrue(out["was_overdue"])
        self.assertFalse(out["due_changed"])

    def test_annual_review(self):
        with self.assertRaises(ValueError):
            self.q.review_annual_reviews("pia", "ev")
        self.q.r.annual_publications["2026"] = {"year": "2026",
                                                "status": "registered"}
        self.a.sign_annual_publication("2026", "alice")
        self.a.sign_annual_publication("2026", "bob")
        self.v.register_annual_review_cycle("2026", 365, "2026-12-20",
                                            "alice")
        self.o.register_annual_review_done("2027-12-25", "bob", "ev")
        self.w.oversee_annual_done("carol", "ev")
        self.x.oversee_annual_review("dave", "ev")
        self.y.oversee_annual_closure("erin", "ev")
        self.z.oversee_annual_review("frank", "ev")
        self.p18.review_annual_reviews("grace", "ev")
        self.p19.oversee_annual_review("heidi", "ev")
        self.p20.review_annual_reviews("ivan", "ev")
        self.p21.oversee_annual_review("judy", "ev")
        self.p22.review_annual_reviews("karl", "ev")
        self.p23.oversee_annual_review("liam", "ev")
        self.p24.review_annual_reviews("mia", "ev")
        self.p25.oversee_annual_review("noah", "ev")
        self.p26.review_annual_reviews("olivia", "ev")
        self.p27.oversee_annual_review("peter", "ev")
        self.p28.review_annual_reviews("quinn", "ev")
        self.p29.oversee_annual_review("ruth", "ev")
        self.p.review_annual_reviews("sara", "ev")
        self.p31.oversee_annual_review("tina", "ev")
        self.p32.review_annual_reviews("uma", "ev")
        self.p33.oversee_annual_review("vera", "ev")
        self.p34.review_annual_reviews("walt", "ev")
        self.p35.oversee_annual_review("xena", "ev")
        self.p36.review_annual_reviews("yuri", "ev")
        self.p37.oversee_annual_review("cora", "ev")
        self.p38.review_annual_reviews("dana", "ev")
        self.p39.oversee_annual_review("ella", "ev")
        self.p40.review_annual_reviews("finn", "ev")
        self.p41.oversee_annual_review("gwen", "ev")
        self.p42.review_annual_reviews("hana", "ev")
        self.p43.oversee_annual_review("iris", "ev")
        self.p44.review_annual_reviews("jack", "ev")
        self.p45.oversee_annual_review("kate", "ev")
        self.p46.review_annual_reviews("leo", "ev")
        self.p47.oversee_annual_review("nina", "ev")
        self.p48.review_annual_oversight("omar", "ev")
        for actor in ("alice", "bob", "carol", "dave", "erin",
                      "frank", "grace", "heidi", "ivan", "judy",
                      "karl", "liam", "mia", "noah", "olivia", "peter",
                      "quinn", "ruth", "sara", "tina", "uma", "vera", "walt", "xena", "yuri", "cora", "dana", "ella", "finn", "gwen", "hana", "iris", "jack", "kate", "leo", "nina", "pia"):
            with self.assertRaises(ValueError):
                self.q.review_annual_reviews(actor, "ev")
        out = self.q.review_annual_reviews("pia", "ev")
        self.assertFalse(out["last_reviewed_changed"])
        self.assertFalse(out["cron_mounted"])
        with self.assertRaises(ValueError):
            self.q.review_annual_reviews("pia", "ev")

    def test_pack_honest_pending(self):
        pack = self.q.oversight_review_pack49("2026-12-20", "2026-12")
        self.assertEqual(pack["verdict"], "待补")
        self.assertIn("oversight_review", pack["pending"])
        self.assertFalse(pack["ai_final_money"])
        self.assertTrue(pack["pack_hash"])

    def test_pack_bad_on_unreviewed_completion(self):
        self._completion_reviewed()
        pack = self.q.oversight_review_pack49("2027-01-08", "2026-12")
        self.assertEqual(pack["verdict"], "不过")

    def test_pack_bad_on_unreviewed_escalation(self):
        pid = self._escalation_oversighted()
        pack = self.q.oversight_review_pack49("2027-01-10", "2026-12")
        self.assertEqual(pack["verdict"], "不过")
        self.assertIn(pid, pack["escalation_oversight"]["unreviewed"])

    def test_checkpoint_deepcopy_and_drain(self):
        self._completion_reviewed()
        self.q.review_completion_reviews(
            "2026-12", "dual_sign", "pia", "e39")
        snap = self.q.checkpoint()
        self.q.completion_reviews.clear()
        q2 = SurvivalOversightReview49()
        self.assertTrue(q2.restore(copy.deepcopy(snap)))
        self.assertIn("2026-12:dual_sign", q2.completion_reviews)
        bad = copy.deepcopy(snap)
        bad["body"]["completion_reviews"]["2026-12:dual_sign"]["late"] = False
        with self.assertRaises(ValueError):
            SurvivalOversightReview49().restore(bad)
        drain = q2.audit_drain()
        self.assertTrue(all(r["event_id"].startswith("pricing49:")
                            for r in drain["rows"]))
        self.assertEqual(q2.audit_drain(drain["cursor"])["rows"], [])
        self.assertTrue(q2.verify_audit())

    def test_guards_no_evidence_dup(self):
        self._completion_reviewed()
        with self.assertRaises(ValueError):
            self.q.review_completion_reviews(
                "2026-12", "dual_sign", "yuri", "")
        self.q.review_completion_reviews(
            "2026-12", "dual_sign", "pia", "e39")
        with self.assertRaises(ValueError):
            self.q.review_completion_reviews(
                "2026-12", "dual_sign", "yuri", "e25")

    def test_ai_rejected_everywhere(self):
        for fn in (lambda: self.q.review_dispute_reviews(
                       "2026-12", "bot", "ev", actor_kind="ai"),
                   lambda: self.q.oversee_escalation_oversight(
                       "p1", "bot", "ev", actor_kind="ai"),
                   lambda: self.q.review_annual_reviews(
                       "bot", "ev", actor_kind="ai")):
            with self.assertRaises(ValueError):
                fn()


if __name__ == "__main__":
    unittest.main()
