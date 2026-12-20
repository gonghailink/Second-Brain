import copy
import unittest

from security99 import SecuritySealedReReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReview, SecurityError


class Security99Test(unittest.TestCase):
    def setUp(self):
        self.now = [1_000_000.0]
        self.sec = SecuritySealedReReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReview(
            clock=lambda: self.now[0])
        self.sealed98 = self.sec.sealed98
        self.sealed97 = self.sec.sealed97
        self.sealed96 = self.sec.sealed96
        self.sealed95 = self.sec.sealed95
        self.sealed94 = self.sec.sealed94
        self.sealed93 = self.sec.sealed93
        self.sealed92 = self.sec.sealed92
        self.sealed91 = self.sec.sealed91
        self.sealed90 = self.sec.sealed90
        self.sealed89 = self.sec.sealed89
        self.sealed88 = self.sec.sealed88
        self.sealed87 = self.sec.sealed87
        self.sealed86 = self.sec.sealed86
        self.sealed85 = self.sec.sealed85
        self.sealed84 = self.sec.sealed84
        self.sealed83 = self.sec.sealed83
        self.sealed82 = self.sec.sealed82
        self.sealed81 = self.sec.sealed81
        self.sealed80 = self.sec.sealed80
        self.sealed79 = self.sec.sealed79
        self.sealed78 = self.sec.sealed78
        self.sealed77 = self.sec.sealed77
        self.sealed76 = self.sec.sealed76
        self.sealed75 = self.sec.sealed75
        self.sealed74 = self.sec.sealed74
        self.sealed73 = self.sec.sealed73
        self.sealed72 = self.sec.sealed72
        self.sealed71 = self.sec.sealed71
        self.sealed70 = self.sec.sealed70
        self.sealed69 = self.sec.sealed69
        self.sealed68 = self.sec.sealed68
        self.sealed67 = self.sec.sealed67
        self.sealed66 = self.sec.sealed66
        self.sealed65 = self.sec.sealed65
        self.sealed64 = self.sec.sealed64
        self.sealed63 = self.sec.sealed63
        self.sealed62 = self.sec.sealed62
        self.sealed61 = self.sec.sealed61
        self.sealed60 = self.sec.sealed60
        self.sealed59 = self.sec.sealed59
        self.sealed58 = self.sec.sealed58
        self.sealed57 = self.sec.sealed57
        self.sealed56 = self.sec.sealed56
        self.sealed55 = self.sec.sealed55
        self.sealed54 = self.sec.sealed54
        self.sealed53 = self.sec.sealed53
        self.sealed52 = self.sec.sealed52
        self.sealed51 = self.sec.sealed51
        self.sealed50 = self.sec.sealed50
        self.sealed49 = self.sec.sealed49
        self.sealed48 = self.sec.sealed48
        self.sealed47 = self.sec.sealed47
        self.sealed46 = self.sec.sealed46
        self.sealed45 = self.sec.sealed45
        self.sealed44 = self.sec.sealed44
        self.sealed43 = self.sec.sealed43
        self.sealed42 = self.sec.sealed42
        self.sealed41 = self.sec.sealed41
        self.sealed40 = self.sec.sealed40
        self.sealed39 = self.sec.sealed39
        self.sealed38 = self.sec.sealed38
        self.sealed37 = self.sec.sealed37
        self.sealed36 = self.sec.sealed36
        self.sealed35 = self.sec.sealed35
        self.sealed34 = self.sec.sealed34
        self.sealed33 = self.sec.sealed33
        self.sealed32 = self.sec.sealed32
        self.sealed31 = self.sec.sealed31
        self.sealed30 = self.sec.sealed30
        self.sealed29 = self.sec.sealed29
        self.sealed28 = self.sec.sealed28
        self.sealed27 = self.sec.sealed27
        self.sealed26 = self.sec.sealed26
        self.sealed25 = self.sec.sealed25
        self.sealed24 = self.sec.sealed24
        self.sealed23 = self.sec.sealed23
        self.sealed22 = self.sec.sealed22
        self.sealed21 = self.sec.sealed21
        self.sealed20 = self.sec.sealed20
        self.sealed19 = self.sec.sealed19
        self.sealed18b = self.sec.sealed18b
        self.sealed18 = self.sec.sealed18
        self.sealed17 = self.sec.sealed17
        self.sealed16 = self.sec.sealed16
        self.sealed15 = self.sec.sealed15
        self.sealed14 = self.sec.sealed14
        self.sealed = self.sec.sealed
        self.review = self.sec.review.review
        self.final = self.sec.final
        self.closure = self.sec.closure
        self.sup = self.sec.supervision
        p = self.sec.core.propose_policy(
            "collect", "run", ["platform"], [], "alice",
            reason_hash="h1")
        self.sec.core.approve_policy(p["proposal_id"], "bob")

    def _enforce_on(self):
        gov = self.sec.gov
        t = gov.propose_threshold(900, 3600, "alice", "rh")
        gov.approve_threshold(t["proposal_id"], "bob")
        gov.apply_threshold(1, "alice")
        d = gov.register_drill("global", "alice", "plan-h")
        gov.review_drill(d["drill_id"], "bob", "过", "ev-h")
        self.sec.close.request_enforce("alice", "ev",
                                       ["collect:run"])
        self.sec.close.approve_enforce("bob")

    def _reverify_sealed_reviewed_review(self):
        self._enforce_on()
        self.sec.core.set_freeze("alice", "human", True)
        self.sec.assurance.enforce_watchdog(["collect:run"])
        key = next(iter(self.sec.assurance.deviations))
        self.sec.guard.claim_deviation(key, "alice")
        self.sec.core.set_freeze("alice", "human", False)
        self.sec.guard.resolve_deviation(key, "bob", "ev",
                                         ["collect:run"])
        self.sec.core.set_freeze("alice", "human", True)
        r = self.sec.oversight.review_deviation(
            key, "carol", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "不过")
        self.sec.core.set_freeze("alice", "human", False)
        self.sec.guard.resolve_deviation(key, "bob", "ev2",
                                         ["collect:run"])
        r = self.sup.reverify_deviation(key, "dave", "ev",
                                        ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        r = self.closure.review_reverification(
            key, "erin", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        r = self.review.review_reverify_review(
            key, "frank", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        r = self.sec.review.review_reverify_closure(
            key, "grace", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        r = self.final.review_reverify_final(
            key, "heidi", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        r = self.sealed.review_reverify_sealed(
            key, "ivan", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        r = self.sealed14.review_reverify_sealed_again(
            key, "judy", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        r = self.sealed15.review_reverify_sealed_re_review(
            key, "karl", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        r = self.sealed16.review_reverify_sealed_re_review_review(
            key, "laura", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        r = self.sealed17.review_reverify_sealed_re_review_review_review(
            key, "mallory", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        r = self.sealed18.review_reverify_sealed_re_review_review_review_review(
            key, "nancy", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        r = self.sealed18b.review_reverify_sealed_re_review_review_review_review_review(
            key, "olivia", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        r = self.sealed19.review_reverify_sealed_re_review_review_review_review_review_review(
            key, "peggy", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        r = self.sealed20.review_reverify_sealed_re_review_review_review_review_review_review_review(
            key, "quentin", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        r = self.sealed21.review_reverify_sealed_re_review_review_review_review_review_review_review_review(
            key, "ruth", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        r = self.sealed22.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review(
            key, "victor", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        r = self.sealed23.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review(
            key, "wendy", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        r = self.sealed24.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review(
            key, "xavier", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        r = self.sealed25.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "yvonne", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        r = self.sealed26.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "zelda", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        r = self.sealed27.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "aaron", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        r = self.sealed28.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "bella", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        r = self.sealed29.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "sybil", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        r = self.sealed30.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "trent", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        r = self.sealed31.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "uma", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        r = self.sealed32.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "vera", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        r = self.sealed33.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "walt", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        r = self.sealed34.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "xena", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        r = self.sealed35.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "yuri", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        r = self.sealed36.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "zack", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        r = self.sealed37.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "adam", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        r = self.sealed38.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "aisha", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        r = self.sealed39.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "bree", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        r = self.sealed40.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "cora", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        r = self.sealed41.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "dora", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        r = self.sealed42.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "elin", "ev", ["collect:run"])
        r = self.sealed43.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "farah", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        r = self.sealed44.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "gwen", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        r = self.sealed45.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "hana", "ev", ["collect:run"])
        r = self.sealed46.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "iris", "ev", ["collect:run"])
        r = self.sealed47.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "june", "ev", ["collect:run"])
        r = self.sealed48.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "kira", "ev", ["collect:run"])
        r = self.sealed49.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "lena", "ev", ["collect:run"])
        r = self.sealed50.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "mona", "ev", ["collect:run"])
        r = self.sealed51.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "nina", "ev", ["collect:run"])
        r = self.sealed52.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "omar", "ev", ["collect:run"])
        r = self.sealed53.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "petra", "ev", ["collect:run"])
        r = self.sealed54.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "quinn", "ev", ["collect:run"])
        r = self.sealed55.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "rosa", "ev", ["collect:run"])
        r = self.sealed56.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "sara", "ev", ["collect:run"])
        r = self.sealed57.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "tara", "ev", ["collect:run"])
        r = self.sealed58.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "ula", "ev", ["collect:run"])
        r = self.sealed59.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "veda", "ev", ["collect:run"])
        r = self.sealed60.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "wren", "ev", ["collect:run"])
        r = self.sealed61.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "xenia", "ev", ["collect:run"])
        r = self.sealed62.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "yara", "ev", ["collect:run"])
        r = self.sealed63.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "zora", "ev", ["collect:run"])
        r = self.sealed64.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "alba", "ev", ["collect:run"])
        r = self.sealed65.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "beda", "ev", ["collect:run"])
        r = self.sealed66.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "celia", "ev", ["collect:run"])
        r = self.sealed67.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "dalia", "ev", ["collect:run"])
        r = self.sealed68.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "elba", "ev", ["collect:run"])
        r = self.sealed69.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "fiona", "ev", ["collect:run"])
        r = self.sealed70.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "gala", "ev", ["collect:run"])
        r = self.sealed71.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "hilda", "ev", ["collect:run"])
        r = self.sealed72.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "iona", "ev", ["collect:run"])
        r = self.sealed73.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "jana", "ev", ["collect:run"])
        r = self.sealed74.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "kora", "ev", ["collect:run"])
        r = self.sealed75.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "lara", "ev", ["collect:run"])
        r = self.sealed76.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "mara", "ev", ["collect:run"])
        r = self.sealed77.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "nora", "ev", ["collect:run"])
        r = self.sealed78.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "olga", "ev", ["collect:run"])
        r = self.sealed79.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "pia", "ev", ["collect:run"])
        r = self.sealed80.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "quincy", "ev", ["collect:run"])
        r = self.sealed81.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "rhea", "ev", ["collect:run"])
        r = self.sealed82.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "sven", "ev", ["collect:run"])
        r = self.sealed83.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "theo", "ev", ["collect:run"])
        r = self.sealed84.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "ulrich", "ev", ["collect:run"])
        r = self.sealed85.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "wanda", "ev", ["collect:run"])
        r = self.sealed86.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "xander", "ev", ["collect:run"])
        r = self.sealed87.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "yusuf", "ev", ["collect:run"])
        r = self.sealed88.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "zain", "ev", ["collect:run"])
        r = self.sealed89.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "amadou", "ev", ["collect:run"])
        r = self.sealed90.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "basma", "ev", ["collect:run"])
        r = self.sealed91.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "cyrus", "ev", ["collect:run"])
        r = self.sealed92.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "dario", "ev", ["collect:run"])
        r = self.sealed93.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "elena", "ev", ["collect:run"])
        r = self.sealed94.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "felix", "ev", ["collect:run"])
        r = self.sealed95.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "gita", "ev", ["collect:run"])
        r = self.sealed96.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "hiro", "ev", ["collect:run"])
        r = self.sealed97.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "ines", "ev", ["collect:run"])
        r = self.sealed98.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "jorge", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        return key

    def _failed_followup_sealed_reviewed_review(self):
        for i in range(5):
            self.sec.core.evaluate(f"actor{i}", "user", "pricing",
                                   "refund")
        self.sec.ops.watchdog()
        self.now[0] += 7201
        breach = [n for n in self.sec.ops.watchdog()
                  if n["kind"] == "sla_breach"]
        for n in breach[:3]:
            for _ in range(3):
                self.sec.ops.retry_notice(n["key"])
        for n in breach[3:]:
            self.sec.ops.ack_notice(n["key"], "alice")
        r = self.sec.assurance.propose_switch("alice", "rh")
        sid = r["switch"]["switch_id"]
        self.sec.assurance.approve_switch(sid, "bob")
        self.sec.assurance.record_switch_receipt(sid, "carol",
                                                 "ev")
        r = self.sec.guard.record_postcheck(sid, "dave", "ev")
        self.assertEqual(r["verdict"], "不过")
        fu = self.sec.oversight.open_followup(sid, "alice")
        fid = fu["followup_id"]
        self.now[0] += 8 * 86400
        self.sup.escalate_followup(fid, "bob", "ev", 7)
        self.sup.acknowledge_escalation(fid, "carol", "ev")
        r = self.closure.supervise_escalation(fid, "dave", "ev")
        self.assertEqual(r["verdict"], "不过")
        r = self.review.review_escalation_supervision(
            fid, "erin", "ev")
        self.assertEqual(r["verdict"], "不过")
        r = self.sec.review.review_escalation_closure(
            fid, "frank", "ev")
        self.assertEqual(r["verdict"], "不过")
        r = self.final.review_escalation_final(fid, "grace", "ev")
        self.assertEqual(r["verdict"], "不过")
        r = self.sealed.review_escalation_sealed(fid, "heidi",
                                                 "ev")
        self.assertEqual(r["verdict"], "不过")
        r = self.sealed14.review_escalation_sealed_again(
            fid, "ivan", "ev")
        self.assertEqual(r["verdict"], "不过")
        r = self.sealed15.review_escalation_sealed_re_review(
            fid, "judy", "ev")
        self.assertEqual(r["verdict"], "不过")
        r = self.sealed16.review_escalation_sealed_re_review_review(
            fid, "karl", "ev")
        self.assertEqual(r["verdict"], "不过")
        r = self.sealed17.review_escalation_sealed_re_review_review_review(
            fid, "laura", "ev")
        self.assertEqual(r["verdict"], "不过")
        r = self.sealed18.review_escalation_sealed_re_review_review_review_review(
            fid, "mallory", "ev")
        self.assertEqual(r["verdict"], "不过")
        r = self.sealed18b.review_escalation_sealed_re_review_review_review_review_review(
            fid, "nancy", "ev")
        self.assertEqual(r["verdict"], "不过")
        r = self.sealed19.review_escalation_sealed_re_review_review_review_review_review_review(
            fid, "olivia", "ev")
        self.assertEqual(r["verdict"], "不过")
        r = self.sealed20.review_escalation_sealed_re_review_review_review_review_review_review_review(
            fid, "peggy", "ev")
        self.assertEqual(r["verdict"], "不过")
        r = self.sealed21.review_escalation_sealed_re_review_review_review_review_review_review_review_review(
            fid, "quentin", "ev")
        self.assertEqual(r["verdict"], "不过")
        r = self.sealed22.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review(
            fid, "victor", "ev")
        self.assertEqual(r["verdict"], "不过")
        r = self.sealed23.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review(
            fid, "wendy", "ev")
        self.assertEqual(r["verdict"], "不过")
        r = self.sealed24.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review(
            fid, "xavier", "ev")
        self.assertEqual(r["verdict"], "不过")
        r = self.sealed25.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "yvonne", "ev")
        self.assertEqual(r["verdict"], "不过")
        r = self.sealed26.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "zelda", "ev")
        self.assertEqual(r["verdict"], "不过")
        r = self.sealed27.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "aaron", "ev")
        self.assertEqual(r["verdict"], "不过")
        r = self.sealed28.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "bella", "ev")
        self.assertEqual(r["verdict"], "不过")
        r = self.sealed29.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "ruth", "ev")
        self.assertEqual(r["verdict"], "不过")
        r = self.sealed30.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "sybil", "ev")
        self.assertEqual(r["verdict"], "不过")
        r = self.sealed31.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "trent", "ev")
        self.assertEqual(r["verdict"], "不过")
        r = self.sealed32.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "uma", "ev")
        self.assertEqual(r["verdict"], "不过")
        r = self.sealed33.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "vera", "ev")
        self.assertEqual(r["verdict"], "不过")
        r = self.sealed34.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "walt", "ev")
        self.assertEqual(r["verdict"], "不过")
        r = self.sealed35.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "xena", "ev")
        self.assertEqual(r["verdict"], "不过")
        r = self.sealed36.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "yuri", "ev")
        self.assertEqual(r["verdict"], "不过")
        r = self.sealed37.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "zack", "ev")
        self.assertEqual(r["verdict"], "不过")
        r = self.sealed38.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "adam", "ev")
        self.assertEqual(r["verdict"], "不过")
        r = self.sealed39.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "aisha", "ev")
        self.assertEqual(r["verdict"], "不过")
        r = self.sealed40.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "cora", "ev")
        self.assertEqual(r["verdict"], "不过")
        r = self.sealed41.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "dora", "ev")
        self.assertEqual(r["verdict"], "不过")
        r = self.sealed42.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "elin", "ev")
        r = self.sealed43.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "farah", "ev")
        self.assertEqual(r["verdict"], "不过")
        r = self.sealed44.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "gwen", "ev")
        self.assertEqual(r["verdict"], "不过")
        r = self.sealed45.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "hana", "ev")
        r = self.sealed46.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "iris", "ev")
        r = self.sealed47.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "june", "ev")
        r = self.sealed48.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "kira", "ev")
        r = self.sealed49.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "lena", "ev")
        r = self.sealed50.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "mona", "ev")
        r = self.sealed51.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "nina", "ev")
        r = self.sealed52.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "omar", "ev")
        r = self.sealed53.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "petra", "ev")
        r = self.sealed54.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "quinn", "ev")
        r = self.sealed55.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "rosa", "ev")
        r = self.sealed56.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "sara", "ev")
        r = self.sealed57.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "tara", "ev")
        r = self.sealed58.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "ula", "ev")
        r = self.sealed59.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "veda", "ev")
        r = self.sealed60.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "wren", "ev")
        r = self.sealed61.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "xenia", "ev")
        r = self.sealed62.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "yara", "ev")
        r = self.sealed63.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "zora", "ev")
        r = self.sealed64.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "alba", "ev")
        r = self.sealed65.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "beda", "ev")
        r = self.sealed66.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "celia", "ev")
        r = self.sealed67.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "dalia", "ev")
        r = self.sealed68.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "elba", "ev")
        r = self.sealed69.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "fiona", "ev")
        r = self.sealed70.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "gala", "ev")
        r = self.sealed71.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "hilda", "ev")
        r = self.sealed72.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "iona", "ev")
        r = self.sealed73.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "jana", "ev")
        r = self.sealed74.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "kora", "ev")
        r = self.sealed75.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "lara", "ev")
        r = self.sealed76.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "mara", "ev")
        r = self.sealed77.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "nora", "ev")
        r = self.sealed78.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "olga", "ev")
        r = self.sealed79.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "pia", "ev")
        r = self.sealed80.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "quincy", "ev")
        r = self.sealed81.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "rhea", "ev")
        r = self.sealed82.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "sven", "ev")
        r = self.sealed83.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "theo", "ev")
        r = self.sealed84.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "ulrich", "ev")
        r = self.sealed85.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "wanda", "ev")
        r = self.sealed86.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "xander", "ev")
        r = self.sealed87.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "yusuf", "ev")
        r = self.sealed88.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "zain", "ev")
        r = self.sealed89.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "amadou", "ev")
        r = self.sealed90.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "basma", "ev")
        r = self.sealed91.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "cyrus", "ev")
        r = self.sealed92.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "dario", "ev")
        r = self.sealed93.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "elena", "ev")
        r = self.sealed94.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "felix", "ev")
        r = self.sealed95.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "gita", "ev")
        r = self.sealed96.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "hiro", "ev")
        r = self.sealed97.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "ines", "ev")
        r = self.sealed98.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "jorge", "ev")
        self.assertEqual(r["verdict"], "不过")
        return fid

    def _handover_sealed_reviewed_review(self):
        self.sec.guard.record_patrol("alice", ["collect:run"])
        pack = self.sec.oversight.patrol_handover_pack()
        self.sec.oversight.sign_patrol_handover(
            pack["hash"], "alice", "bob")
        self.sup.acknowledge_handover(pack["hash"], "bob", "ev")
        self.closure.supervise_handover_ack(pack["hash"], "carol",
                                            "ev")
        self.review.review_handover_supervision(
            pack["hash"], "dave", "ev")
        self.sec.review.review_handover_closure(
            pack["hash"], "erin", "ev")
        self.final.review_handover_final(pack["hash"], "frank",
                                         "ev")
        self.sealed.review_handover_sealed(pack["hash"], "grace",
                                           "ev")
        self.sealed14.review_handover_sealed_again(
            pack["hash"], "heidi", "ev")
        self.sealed15.review_handover_sealed_re_review(
            pack["hash"], "ivan", "ev")
        self.sealed16.review_handover_sealed_re_review_review(
            pack["hash"], "judy", "ev")
        self.sealed17.review_handover_sealed_re_review_review_review(
            pack["hash"], "karl", "ev")
        self.sealed18.review_handover_sealed_re_review_review_review_review(
            pack["hash"], "laura", "ev")
        self.sealed18b.review_handover_sealed_re_review_review_review_review_review(
            pack["hash"], "mallory", "ev")
        self.sealed19.review_handover_sealed_re_review_review_review_review_review_review(
            pack["hash"], "nancy", "ev")
        self.sealed20.review_handover_sealed_re_review_review_review_review_review_review_review(
            pack["hash"], "olivia", "ev")
        self.sealed21.review_handover_sealed_re_review_review_review_review_review_review_review_review(
            pack["hash"], "peggy", "ev")
        self.sealed22.review_handover_sealed_re_review_review_review_review_review_review_review_review_review(
            pack["hash"], "victor", "ev")
        self.sealed23.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "wendy", "ev")
        self.sealed24.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "xavier", "ev")
        self.sealed25.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "yvonne", "ev")
        self.sealed26.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "zelda", "ev")
        self.sealed27.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "aaron", "ev")
        self.sealed28.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "bella", "ev")
        self.sealed29.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "quentin", "ev")
        self.sealed30.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "ruth", "ev")
        self.sealed31.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "sybil", "ev")
        self.sealed32.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "trent", "ev")
        self.sealed33.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "uma", "ev")
        self.sealed34.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(pack["hash"], "vera",
                                           "ev")
        self.sealed35.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(pack["hash"], "walt",
                                           "ev")
        self.sealed36.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(pack["hash"], "xena",
                                           "ev")
        self.sealed37.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(pack["hash"], "yuri",
                                           "ev")
        self.sealed38.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(pack["hash"], "zack",
                                              "ev")
        self.sealed39.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(pack["hash"], "adam",
                                              "ev")
        self.sealed40.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(pack["hash"], "cora",
                                              "ev")
        self.sealed41.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "dora", "ev")
        self.sealed42.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "elin", "ev")
        self.sealed43.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "farah", "ev")
        self.sealed44.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "gwen", "ev")
        self.sealed45.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "hana", "ev")
        self.sealed46.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "iris", "ev")
        self.sealed47.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "june", "ev")
        self.sealed48.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "kira", "ev")
        self.sealed49.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "lena", "ev")
        self.sealed50.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "mona", "ev")
        self.sealed51.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "nina", "ev")
        self.sealed52.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "omar", "ev")
        self.sealed53.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "petra", "ev")
        self.sealed54.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "quinn", "ev")
        self.sealed55.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "rosa", "ev")
        self.sealed56.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "sara", "ev")
        self.sealed57.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "tara", "ev")
        self.sealed58.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "ula", "ev")
        self.sealed59.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "veda", "ev")
        self.sealed60.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "wren", "ev")
        self.sealed61.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "xenia", "ev")
        self.sealed62.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "yara", "ev")
        self.sealed63.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "zora", "ev")
        self.sealed64.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "alba", "ev")
        self.sealed65.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "beda", "ev")
        self.sealed66.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "celia", "ev")
        self.sealed67.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "dalia", "ev")
        self.sealed68.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "elba", "ev")
        self.sealed69.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "fiona", "ev")
        self.sealed70.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "gala", "ev")
        self.sealed71.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "hilda", "ev")
        self.sealed72.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "iona", "ev")
        self.sealed73.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "jana", "ev")
        self.sealed74.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "kora", "ev")
        self.sealed75.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "lara", "ev")
        self.sealed76.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "mara", "ev")
        self.sealed77.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "nora", "ev")
        self.sealed78.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "olga", "ev")
        self.sealed79.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "pia", "ev")
        self.sealed80.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "quincy", "ev")
        self.sealed81.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "rhea", "ev")
        self.sealed82.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "sven", "ev")
        self.sealed83.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "theo", "ev")
        self.sealed84.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "ulrich", "ev")
        self.sealed85.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "wanda", "ev")
        self.sealed86.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "xander", "ev")
        self.sealed87.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "yusuf", "ev")
        self.sealed88.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "zain", "ev")
        self.sealed89.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "amadou", "ev")
        self.sealed90.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "basma", "ev")
        self.sealed91.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "cyrus", "ev")
        self.sealed92.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "dario", "ev")
        self.sealed93.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "elena", "ev")
        self.sealed94.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "felix", "ev")
        self.sealed95.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "gita", "ev")
        self.sealed96.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "hiro", "ev")
        self.sealed97.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "ines", "ev")
        self.sealed98.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack["hash"], "jorge", "ev")
        return pack["hash"]

    def test_reverify_sealed_guards_and_pass(self):
        with self.assertRaises(SecurityError):
            self.sec.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
                "nope", "karl", "ev", ["collect:run"])
        key = self._reverify_sealed_reviewed_review()
        for who in ("alice", "bob", "carol", "dave", "erin",
                    "frank", "grace", "heidi", "ivan", "judy", "karl", "laura", "mallory", "nancy", "olivia", "peggy", "quentin", "ruth", "victor", "wendy", "xavier", "yvonne", "zelda", "aaron", "bella", "sybil", "trent", "uma", "vera", "walt", "xena", "yuri", "zack", "adam", "aisha", "bree", "cora", "dora", "elin", "farah", "gwen", "hana", "iris", "june", "kira", "lena", "mona", "nina", "omar", "petra", "quinn", "rosa", "sara", "tara", "ula", "veda", "wren", "xenia", "yara", "zora", "alba", "beda", "celia", "dalia", "elba", "fiona", "gala", "hilda", "iona", "jana", "kora", "lara", "mara", "nora", "olga", "pia", "quincy", "rhea", "sven", "theo", "ulrich", "wanda", "xander", "yusuf", "zain", "amadou", "basma", "cyrus", "dario", "elena", "felix", "gita", "hiro", "ines", "jorge"):
            with self.assertRaises(SecurityError):
                self.sec.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
                    key, who, "ev", ["collect:run"])
        with self.assertRaises(SecurityError):
            self.sec.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
                key, "bot", "ev", ["collect:run"],
                reviewer_type="ai")
        with self.assertRaises(SecurityError):
            self.sec.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
                key, "kasper", "", ["collect:run"])
        r = self.sec.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "kasper", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        self.assertEqual(r["case_status"], "resolved")
        with self.assertRaises(SecurityError):
            self.sec.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
                key, "ben", "ev", ["collect:run"])

    def test_reverify_sealed_drift_reopens(self):
        key = self._reverify_sealed_reviewed_review()
        self.sec.core.set_freeze("alice", "human", True)
        r = self.sec.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            key, "kasper", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "不过")
        self.assertEqual(r["case_status"], "claimed")

    def test_disposition_sealed_review_review_review_review_review(self):
        with self.assertRaises(SecurityError):
            self.sec.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
                "od-9", "ivan", "ev")
        self._enforce_on()
        self.sec.assurance.register_wiring(["collect:run"],
                                           "carol", "ev", "on")
        self.now[0] += 31 * 86400
        r = self.sup.record_overdue_disposition("alice", "ev", 30)
        did = r["record"]["disposition_id"]
        self.sup.review_overdue_disposition(did, "bob", "ev")
        self.closure.supervise_disposition_review(did, "carol",
                                                  "ev")
        self.review.review_disposition_supervision(did, "dave",
                                                   "ev")
        self.sec.review.review_disposition_closure(did, "erin",
                                                   "ev")
        self.final.review_disposition_final(did, "frank", "ev")
        self.sealed.review_disposition_sealed(did, "grace", "ev")
        self.sealed14.review_disposition_sealed_again(did, "heidi", "ev")
        self.sealed15.review_disposition_sealed_re_review(did, "ivan", "ev")
        self.sealed16.review_disposition_sealed_re_review_review(did, "judy", "ev")
        self.sealed17.review_disposition_sealed_re_review_review_review(did, "karl", "ev")
        self.sealed18.review_disposition_sealed_re_review_review_review_review(did, "laura", "ev")
        self.sealed18b.review_disposition_sealed_re_review_review_review_review_review(did, "mallory", "ev")
        self.sealed19.review_disposition_sealed_re_review_review_review_review_review_review(did, "nancy", "ev")
        self.sealed20.review_disposition_sealed_re_review_review_review_review_review_review_review(did, "olivia", "ev")
        self.sealed21.review_disposition_sealed_re_review_review_review_review_review_review_review_review(did, "peggy", "ev")
        self.sealed22.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review(did, "victor", "ev")
        self.sealed23.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review(did, "wendy", "ev")
        self.sealed24.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review(did, "xavier", "ev")
        self.sealed25.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review(did, "yvonne", "ev")
        self.sealed26.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "zelda", "ev")
        self.sealed27.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "aaron", "ev")
        self.sealed28.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "bella", "ev")
        self.sealed29.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "quentin", "ev")
        self.sealed30.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "ruth", "ev")
        self.sealed31.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "sybil", "ev")
        self.sealed32.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "trent", "ev")
        self.sealed33.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "uma", "ev")
        self.sealed34.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "vera", "ev")
        self.sealed35.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "walt", "ev")
        self.sealed36.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "xena", "ev")
        self.sealed37.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "yuri", "ev")
        self.sealed38.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "zack", "ev")
        self.sealed39.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "adam", "ev")
        self.sealed40.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "cora", "ev")
        self.sealed41.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "dora", "ev")
        self.sealed42.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "elin", "ev")
        self.sealed43.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "farah", "ev")
        self.sealed44.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "gwen", "ev")
        self.sealed45.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "hana", "ev")
        self.sealed46.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "iris", "ev")
        self.sealed47.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "june", "ev")
        self.sealed48.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "kira", "ev")
        self.sealed49.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "lena", "ev")
        self.sealed50.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "mona", "ev")
        self.sealed51.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "nina", "ev")
        self.sealed52.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "omar", "ev")
        self.sealed53.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "petra", "ev")
        self.sealed54.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "quinn", "ev")
        self.sealed55.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "rosa", "ev")
        self.sealed56.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "sara", "ev")
        self.sealed57.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "tara", "ev")
        self.sealed58.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "ula", "ev")
        self.sealed59.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "veda", "ev")
        self.sealed60.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "wren", "ev")
        self.sealed61.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "xenia", "ev")
        self.sealed62.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "yara", "ev")
        self.sealed63.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "zora", "ev")
        self.sealed64.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "alba", "ev")
        self.sealed65.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "beda", "ev")
        self.sealed66.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "celia", "ev")
        self.sealed67.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "dalia", "ev")
        self.sealed68.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "elba", "ev")
        self.sealed69.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "fiona", "ev")
        self.sealed70.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "gala", "ev")
        self.sealed71.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "hilda", "ev")
        self.sealed72.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "iona", "ev")
        self.sealed73.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "jana", "ev")
        self.sealed74.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "kora", "ev")
        self.sealed75.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "lara", "ev")
        self.sealed76.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "mara", "ev")
        self.sealed77.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "nora", "ev")
        self.sealed78.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "olga", "ev")
        self.sealed79.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "pia", "ev")
        self.sealed80.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "quincy", "ev")
        self.sealed81.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "rhea", "ev")
        self.sealed82.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "sven", "ev")
        self.sealed83.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "theo", "ev")
        self.sealed84.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "ulrich", "ev")
        self.sealed85.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "wanda", "ev")
        self.sealed86.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "xander", "ev")
        self.sealed87.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "yusuf", "ev")
        self.sealed88.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "zain", "ev")
        self.sealed89.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "amadou", "ev")
        self.sealed90.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "basma", "ev")
        self.sealed91.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "cyrus", "ev")
        self.sealed92.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "dario", "ev")
        self.sealed93.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "elena", "ev")
        self.sealed94.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "felix", "ev")
        self.sealed95.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "gita", "ev")
        self.sealed96.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "hiro", "ev")
        self.sealed97.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "ines", "ev")
        self.sealed98.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(did, "jorge", "ev")
        for who in ("alice", "bob", "carol", "dave", "erin",
                    "frank", "grace", "heidi", "ivan", "judy", "karl", "laura", "mallory", "nancy", "olivia", "peggy", "victor", "wendy", "xavier", "yvonne", "zelda", "aaron", "bella", "quentin", "ruth", "sybil", "trent", "uma", "vera", "walt", "xena", "yuri", "zack", "adam", "cora", "dora", "elin", "farah", "gwen", "hana", "iris", "june", "kira", "lena", "mona", "nina", "omar", "petra", "quinn", "rosa", "sara", "tara", "ula", "veda", "wren", "xenia", "yara", "zora", "alba", "beda", "celia", "dalia", "elba", "fiona", "gala", "hilda", "iona", "jana", "kora", "lara", "mara", "nora", "olga", "pia", "quincy", "rhea", "sven", "theo", "ulrich", "wanda", "xander", "yusuf", "zain", "amadou", "basma", "cyrus", "dario", "elena", "felix", "gita", "hiro", "ines", "jorge"):
            with self.assertRaises(SecurityError):
                self.sec.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
                    did, who, "ev")
        with self.assertRaises(SecurityError):
            self.sec.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
                did, "bot", "ev", actor_type="ai")
        with self.assertRaises(SecurityError):
            self.sec.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
                did, "kasper", "")
        r = self.sec.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            did, "kasper", "ev")
        self.assertEqual(r["verdict"], "不过")
        with self.assertRaises(SecurityError):
            self.sec.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
                did, "kasper", "ev")

    def test_escalation_sealed_open_fails(self):
        with self.assertRaises(SecurityError):
            self.sec.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
                "fu-9", "judy", "ev")
        fid = self._failed_followup_sealed_reviewed_review()
        for who in ("alice", "bob", "carol", "dave", "erin",
                    "frank", "grace", "heidi", "ivan", "judy", "karl", "laura", "mallory", "nancy", "olivia", "peggy", "quentin", "victor", "wendy", "xavier", "yvonne", "zelda", "aaron", "bella", "ruth", "sybil", "trent", "uma", "vera", "walt", "xena", "yuri", "zack", "adam", "aisha", "cora", "dora", "elin", "farah", "gwen", "hana", "iris", "june", "kira", "lena", "mona", "nina", "omar", "petra", "quinn", "rosa", "sara", "tara", "ula", "veda", "wren", "xenia", "yara", "zora", "alba", "beda", "celia", "dalia", "elba", "fiona", "gala", "hilda", "iona", "jana", "kora", "lara", "mara", "nora", "olga", "pia", "quincy", "rhea", "sven", "theo", "ulrich", "wanda", "xander", "yusuf", "zain", "amadou", "basma", "cyrus", "dario", "elena", "felix", "gita", "hiro", "ines", "jorge"):
            with self.assertRaises(SecurityError):
                self.sec.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
                    fid, who, "ev")
        with self.assertRaises(SecurityError):
            self.sec.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
                fid, "bot", "ev", actor_type="ai")
        with self.assertRaises(SecurityError):
            self.sec.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
                fid, "kasper", "")
        r = self.sec.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            fid, "kasper", "ev")
        self.assertEqual(r["verdict"], "不过")
        self.assertEqual(r["record"]["followup_status"], "open")
        with self.assertRaises(SecurityError):
            self.sec.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
                fid, "ben", "ev")

    def test_handover_sealed_review_review_review_review_review(self):
        with self.assertRaises(SecurityError):
            self.sec.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
                "0" * 64, "ivan", "ev")
        pack_hash = self._handover_sealed_reviewed_review()
        for who in ("alice", "bob", "carol", "dave", "erin",
                    "frank", "grace", "heidi", "ivan", "judy", "karl", "laura", "mallory", "nancy", "olivia", "peggy", "victor", "wendy", "xavier", "yvonne", "zelda", "aaron", "bella", "quentin", "ruth", "sybil", "trent", "uma", "vera", "walt", "xena", "yuri", "zack", "adam", "cora", "dora", "elin", "farah", "gwen", "hana", "iris", "june", "kira", "lena", "mona", "nina", "omar", "petra", "quinn", "rosa", "sara", "tara", "ula", "veda", "wren", "xenia", "yara", "zora", "alba", "beda", "celia", "dalia", "elba", "fiona", "gala", "hilda", "iona", "jana", "kora", "lara", "mara", "nora", "olga", "pia", "quincy", "rhea", "sven", "theo", "ulrich", "wanda", "xander", "yusuf", "zain", "amadou", "basma", "cyrus", "dario", "elena", "felix", "gita", "hiro", "ines", "jorge"):
            with self.assertRaises(SecurityError):
                self.sec.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
                    pack_hash, who, "ev")
        with self.assertRaises(SecurityError):
            self.sec.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
                pack_hash, "bot", "ev", actor_type="ai")
        with self.assertRaises(SecurityError):
            self.sec.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
                pack_hash, "kasper", "")
        r = self.sec.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
            pack_hash, "kasper", "ev")
        self.assertEqual(r["verdict"], "过")
        self.assertFalse(r["record"]["auto_claim"])
        with self.assertRaises(SecurityError):
            self.sec.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
                pack_hash, "kasper", "ev")

    def test_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_report_review_review_priority_no_payload_review_review(self):
        r = self.sec.sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_report()
        self.assertEqual(r["verdict"], "待补")
        self.assertNotIn("payload", str(r["body"]))
        self.assertEqual(len(r["hash"]), 64)
        pack_hash = self._handover_sealed_reviewed_review()
        self.sec.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(pack_hash, "kasper",
                                              "ev")
        r = self.sec.sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_report(7)
        self.assertEqual(r["verdict"], "过")
        self.now[0] += 8 * 86400
        r = self.sec.sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_report(7)
        self.assertEqual(r["verdict"], "不过")

    def test_checkpoint_restore_and_tamper(self):
        pack_hash = self._handover_sealed_reviewed_review()
        self.sec.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(pack_hash, "kasper",
                                              "ev")
        cp = self.sec.checkpoint()
        self.sec.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.clear()
        self.sealed.handover_sealed_reviews.clear()
        self.sec.restore(cp)
        self.assertIn(pack_hash,
                      self.sec.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews)
        self.assertIn(pack_hash,
                      self.sealed.handover_sealed_reviews)
        bad = copy.deepcopy(cp)
        bad["body"]["handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews"] = {}
        with self.assertRaises(SecurityError):
            self.sec.restore(bad)

    def test_checkpoint_deep_copy_no_live_pollution(self):
        pack_hash = self._handover_sealed_reviewed_review()
        self.sec.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(pack_hash, "kasper",
                                              "ev")
        cp = self.sec.checkpoint()
        self.sec.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews[pack_hash][
            "actor"] = "uma"
        self.sec.restore(cp)
        self.assertEqual(
            self.sec.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews[pack_hash]
            ["actor"], "kasper")

    def test_missing_records_guards(self):
        with self.assertRaises(SecurityError):
            self.sec.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
                "nope", "karl", "ev")
        with self.assertRaises(SecurityError):
            self.sec.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
                "od-9", "ivan", "ev")
        with self.assertRaises(SecurityError):
            self.sec.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
                "fu-9", "judy", "ev")
        with self.assertRaises(SecurityError):
            self.sec.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
                "0" * 64, "ivan", "ev")

    def test_same_ledger_shared(self):
        self.assertIs(self.sec.core, self.sealed16.core)
        self.assertIs(self.sec.closure, self.sealed16.closure)
        self.assertIs(self.sec.oversight, self.sealed16.oversight)
        self.assertIs(self.sec.guard, self.sealed16.guard)
        self.assertIs(self.sec.supervision,
                      self.sealed16.supervision)

    def test_audit_drain_cursor_idempotent(self):
        pack_hash = self._handover_sealed_reviewed_review()
        self.sec.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(pack_hash, "kasper",
                                              "ev")
        first = self.sec.audit_drain(0)
        self.assertTrue(first["rows"])
        self.assertTrue(all(
            r["event_id"].startswith("security99:")
            for r in first["rows"]))
        second = self.sec.audit_drain(first["cursor"])
        self.assertEqual(second["rows"], [])

    def test_report_counts_reviews(self):
        pack_hash = self._handover_sealed_reviewed_review()
        self.sec.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(pack_hash, "kasper",
                                              "ev")
        r = self.sec.sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_report(7)
        self.assertEqual(
            len(r["body"]["handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews"]), 1)
        self.assertEqual(
            r["body"]["reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews"], [])


if __name__ == "__main__":
    unittest.main()
