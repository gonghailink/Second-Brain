import json
import os
import sys
import unittest

_HERE = os.path.dirname(os.path.abspath(__file__))
for _p in ("../../batch154/eco-service92",
           "../../batch153/eco-service91",
           "../../batch152/eco-service90",
           "../../batch151/eco-service89",
           "../../batch150/eco-service88",
           "../../batch149/eco-service87",
           "../../batch148/eco-service86",
           "../../batch147/eco-service85",
           "../../batch146/eco-service84",
           "../../batch145/eco-service83",
           "../../batch144/eco-service82",
           "../../batch143/eco-service81",
           "../../batch142/eco-service80",
           "../../batch141/eco-service79",
           "../../batch140/eco-service78",
           "../../batch139/eco-service77",
           "../../batch138/eco-service76",
           "../../batch137/eco-service75",
           "../../batch136/eco-service74",
           "../../batch135/eco-service73",
           "../../batch134/eco-service72",
           "../../batch133/eco-service71",
           "../../batch132/eco-service70",
           "../../batch131/eco-service69",
           "../../batch130/eco-service68",
           "../../batch129/eco-service67",
           "../../batch128/eco-service66",
           "../../batch127/eco-service65",
           "../../batch126/eco-service64",
           "../../batch125/eco-service63",
           "../../batch124/eco-service62",
           "../../batch123/eco-service61",
           "../../batch122/eco-service60",
           "../../batch121/eco-service59",
           "../../batch120/eco-service58",
           "../../batch119/eco-service57",
           "../../batch118/eco-service56",
           "../../batch117/eco-service55",
           "../../batch116/eco-service54",
           "../../batch115/eco-service53",
           "../../batch114/eco-service52",
           "../../batch113/eco-service51",
           "../../batch112/eco-service50",
           "../../batch111/eco-service49",
           "../../batch110/eco-service48",
           "../../batch109/eco-service47",
           "../../batch108/eco-service46",
           "../../batch107/eco-service45",
           "../../batch106/eco-service44",
           "../../batch105/eco-service43",
           "../../batch104/eco-service42",
           "../../batch103/eco-service41",
           "../../batch102/eco-service40",
           "../../batch101/eco-service39",
           "../../batch100/eco-service38",
           "../../batch99/eco-service37",
           "../../batch98/eco-service36",
           "../../batch97/eco-service35",
           "../../batch96/eco-service34",
           "../../batch95/eco-service33",
           "../../batch94/eco-service32",
           "../../batch93/eco-service31",
           "../../batch92/eco-service30",
           "../../batch91/eco-service29",
           "../../batch90/eco-service28",
           "../../batch89/eco-service27",
           "../../batch88/eco-service26",
           "../../batch87/eco-service25",
           "../../batch86/eco-service24",
           "../../batch85/eco-service23",
           "../../batch84/eco-service22",
           "../../batch83/eco-service21",
           "../../batch82/eco-service20",
           "../../batch80/eco-service19",
           "../../batch78/eco-service18",
           "../../batch77/eco-service17",
           "../../batch75/eco-service16",
           "../../batch74/eco-service15",
           "../../batch73/eco-service14",
           "../../batch72/eco-service13",
           "../../batch71/eco-service12",
           "../../batch70/eco-service11",
           "../../batch68/eco-service10"):
    sys.path.insert(0, os.path.normpath(os.path.join(_HERE, _p)))
sys.path.insert(0, _HERE)

from eco_service93 import EcoServiceClosureSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReview as Cls  # noqa: E402
from test_eco_service10 import published, reviewed, switched, ticket  # noqa: E402
from test_eco_service92 import make92 as make92_base, late_scan_supervised91
from test_eco_service49 import late_scan_reviewed48  # noqa: E402  # noqa: E402

PACK = "closure_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_review_review_review_review_review_review_review_review_review_review_review_review_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_pack"


def make93():
    base92, clk = make92_base()
    return Cls(base=base92, clock=clk), clk


def late_scan_reviewed92(out, clk):
    late_scan_supervised91(out.base, clk)
    out.base.review_scan_supervision(
        0, reviewer="op88", evidence_hash="ev")


class TestEcoService93(unittest.TestCase):
    def test_scan_review_supervision_eighty_ninth_person(self):
        out, clk = make93()
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                0, reviewer="op46", evidence_hash="ev")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                0, supervisor="op45", evidence_hash="ev")
        late_scan_reviewed48(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base, clk)
        self.assertEqual(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unreviewed_scan_supervisions(), [])
        self.assertEqual(len(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unsupervised_scan_reviews()), 1)
        for bad in [f"op{i}" for i in range(1, 45)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                    0, supervisor=bad, evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
            0, supervisor="op45", evidence_hash="ev")
        self.assertTrue(row["late"])
        self.assertEqual(row["late_seconds"], 1100)
        self.assertEqual(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unsupervised_scan_reviews(), [])
        self.assertTrue(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.assurance.scan_completions[0]["late"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                0, supervisor="op46", evidence_hash="ev")

        self.assertEqual(len(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unreviewed_scan_supervisions()), 1)
        for bad in [f"op{i}" for i in range(1, 46)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                    0, reviewer=bad, evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row50 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
            0, reviewer="op46", evidence_hash="ev")
        self.assertTrue(row50["late"])
        self.assertEqual(row50["late_seconds"], 1100)
        self.assertEqual(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unreviewed_scan_supervisions(), [])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                0, reviewer="op47", evidence_hash="ev")

        self.assertEqual(len(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unsupervised_scan_reviews()), 1)
        for bad in [f"op{i}" for i in range(1, 47)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                    0, supervisor=bad, evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row51 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
            0, supervisor="op47", evidence_hash="ev")
        self.assertTrue(row51["late"])
        self.assertEqual(row51["late_seconds"], 1100)
        self.assertEqual(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unsupervised_scan_reviews(), [])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                0, supervisor="op48", evidence_hash="ev")


        self.assertEqual(len(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unreviewed_scan_supervisions()), 1)
        for bad in [f"op{i}" for i in range(1, 48)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                    0, reviewer=bad, evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row52 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
            0, reviewer="op48", evidence_hash="ev")
        self.assertTrue(row52["late"])
        self.assertEqual(row52["late_seconds"], 1100)
        self.assertEqual(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unreviewed_scan_supervisions(), [])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                0, reviewer="op49", evidence_hash="ev")


        self.assertEqual(len(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unsupervised_scan_reviews()), 1)
        for bad in [f"op{i}" for i in range(1, 49)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                    0, supervisor=bad, evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row53 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
            0, supervisor="op49", evidence_hash="ev")
        self.assertTrue(row53["late"])
        self.assertEqual(row53["late_seconds"], 1100)
        self.assertEqual(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unsupervised_scan_reviews(), [])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                0, supervisor="op50", evidence_hash="ev")


        self.assertEqual(len(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unreviewed_scan_supervisions()), 1)
        for bad in [f"op{i}" for i in range(1, 50)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                    0, reviewer=bad, evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row54 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
            0, reviewer="op50", evidence_hash="ev")
        self.assertTrue(row54["late"])
        self.assertEqual(row54["late_seconds"], 1100)
        self.assertEqual(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unreviewed_scan_supervisions(), [])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                0, reviewer="op51", evidence_hash="ev")


        self.assertEqual(len(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unsupervised_scan_reviews()), 1)
        for bad in [f"op{i}" for i in range(1, 51)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                    0, supervisor=bad, evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row55 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
            0, supervisor="op51", evidence_hash="ev")
        self.assertTrue(row55["late"])
        self.assertEqual(row55["late_seconds"], 1100)
        self.assertEqual(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unsupervised_scan_reviews(), [])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                0, supervisor="op52", evidence_hash="ev")


        self.assertEqual(len(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unreviewed_scan_supervisions()), 1)
        for bad in [f"op{i}" for i in range(1, 52)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                    0, reviewer=bad, evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row56 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
            0, reviewer="op52", evidence_hash="ev")
        self.assertTrue(row56["late"])
        self.assertEqual(row56["late_seconds"], 1100)
        self.assertEqual(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unreviewed_scan_supervisions(), [])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                0, reviewer="op53", evidence_hash="ev")


        self.assertEqual(len(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unsupervised_scan_reviews()), 1)
        for bad in [f"op{i}" for i in range(1, 53)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                    0, supervisor=bad, evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row57 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
            0, supervisor="op53", evidence_hash="ev")
        self.assertTrue(row57["late"])
        self.assertEqual(row57["late_seconds"], 1100)
        self.assertEqual(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unsupervised_scan_reviews(), [])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                0, supervisor="op54", evidence_hash="ev")


        self.assertEqual(len(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unreviewed_scan_supervisions()), 1)
        for bad in [f"op{i}" for i in range(1, 54)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                    0, reviewer=bad, evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row58 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
            0, reviewer="op54", evidence_hash="ev")
        self.assertTrue(row58["late"])
        self.assertEqual(row58["late_seconds"], 1100)
        self.assertEqual(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unreviewed_scan_supervisions(), [])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                0, reviewer="op55", evidence_hash="ev")

        self.assertEqual(len(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unsupervised_scan_reviews()), 1)
        for bad in [f"op{i}" for i in range(1, 55)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                    0, supervisor=bad, evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row59 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
            0, supervisor="op55", evidence_hash="ev")
        self.assertTrue(row59["late"])
        self.assertEqual(row59["late_seconds"], 1100)
        self.assertEqual(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unsupervised_scan_reviews(), [])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                0, supervisor="op56", evidence_hash="ev")


        self.assertEqual(len(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unreviewed_scan_supervisions()), 1)
        for bad in [f"op{i}" for i in range(1, 56)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                    0, reviewer=bad, evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row60 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
            0, reviewer="op56", evidence_hash="ev")
        self.assertTrue(row60["late"])
        self.assertEqual(row60["late_seconds"], 1100)
        self.assertEqual(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unreviewed_scan_supervisions(), [])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                0, reviewer="op57", evidence_hash="ev")


        self.assertEqual(len(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unsupervised_scan_reviews()), 1)
        for bad in [f"op{i}" for i in range(1, 57)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                    0, supervisor=bad, evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row61 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
            0, supervisor="op57", evidence_hash="ev")
        self.assertTrue(row61["late"])
        self.assertEqual(row61["late_seconds"], 1100)
        self.assertEqual(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unsupervised_scan_reviews(), [])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                0, supervisor="op58", evidence_hash="ev")

        self.assertEqual(len(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unreviewed_scan_supervisions()), 1)
        for bad in [f"op{i}" for i in range(1, 58)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                    0, reviewer=bad, evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row62 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
            0, reviewer="op58", evidence_hash="ev")
        self.assertTrue(row62["late"])
        self.assertEqual(row62["late_seconds"], 1100)
        self.assertEqual(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unreviewed_scan_supervisions(), [])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                0, reviewer="op59", evidence_hash="ev")

        self.assertEqual(len(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unsupervised_scan_reviews()), 1)
        for bad in [f"op{i}" for i in range(1, 59)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                    0, supervisor=bad, evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row63 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
            0, supervisor="op59", evidence_hash="ev")
        self.assertTrue(row63["late"])
        self.assertEqual(row63["late_seconds"], 1100)
        self.assertEqual(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unsupervised_scan_reviews(), [])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                0, supervisor="op60", evidence_hash="ev")
        self.assertEqual(len(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unreviewed_scan_supervisions()), 1)
        for bad in [f"op{i}" for i in range(1, 60)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                    0, reviewer=bad, evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row64 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
            0, reviewer="op60", evidence_hash="ev")
        self.assertTrue(row64["late"])
        self.assertEqual(row64["late_seconds"], 1100)
        self.assertEqual(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unreviewed_scan_supervisions(), [])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                0, reviewer="op61", evidence_hash="ev")

        self.assertEqual(len(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unsupervised_scan_reviews()), 1)
        for bad in [f"op{i}" for i in range(1, 61)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                    0, supervisor=bad, evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row65 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
            0, supervisor="op61", evidence_hash="ev")
        self.assertTrue(row65["late"])
        self.assertEqual(row65["late_seconds"], 1100)
        self.assertEqual(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unsupervised_scan_reviews(), [])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                0, supervisor="op62", evidence_hash="ev")

        self.assertEqual(len(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unreviewed_scan_supervisions()), 1)
        for bad in [f"op{i}" for i in range(1, 62)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                    0, reviewer=bad, evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row66 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
            0, reviewer="op62", evidence_hash="ev")
        self.assertTrue(row66["late"])
        self.assertEqual(row66["late_seconds"], 1100)
        self.assertEqual(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unreviewed_scan_supervisions(), [])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                0, reviewer="op63", evidence_hash="ev")

        self.assertEqual(len(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unsupervised_scan_reviews()), 1)
        for bad in [f"op{i}" for i in range(1, 63)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                    0, supervisor=bad, evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row67 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
            0, supervisor="op63", evidence_hash="ev")
        self.assertTrue(row67["late"])
        self.assertEqual(row67["late_seconds"], 1100)
        self.assertEqual(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unsupervised_scan_reviews(), [])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                0, supervisor="op64", evidence_hash="ev")

        self.assertEqual(len(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unreviewed_scan_supervisions()), 1)
        for bad in [f"op{i}" for i in range(1, 64)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                    0, reviewer=bad, evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row68 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
            0, reviewer="op64", evidence_hash="ev")
        self.assertTrue(row68["late"])
        self.assertEqual(row68["late_seconds"], 1100)
        self.assertEqual(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unreviewed_scan_supervisions(), [])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                0, reviewer="op65", evidence_hash="ev")

        self.assertEqual(len(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unsupervised_scan_reviews()), 1)
        for bad in [f"op{i}" for i in range(1, 65)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                    0, supervisor=bad, evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row69 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
            0, supervisor="op65", evidence_hash="ev")
        self.assertTrue(row69["late"])
        self.assertEqual(row69["late_seconds"], 1100)
        self.assertEqual(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unsupervised_scan_reviews(), [])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                0, supervisor="op66", evidence_hash="ev")

        self.assertEqual(len(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unreviewed_scan_supervisions()), 1)
        for bad in [f"op{i}" for i in range(1, 66)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                    0, reviewer=bad, evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row70 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
            0, reviewer="op66", evidence_hash="ev")
        self.assertTrue(row70["late"])
        self.assertEqual(row70["late_seconds"], 1100)
        self.assertEqual(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unreviewed_scan_supervisions(), [])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                0, reviewer="op67", evidence_hash="ev")

        self.assertEqual(len(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unsupervised_scan_reviews()), 1)
        for bad in [f"op{i}" for i in range(1, 67)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                    0, supervisor=bad, evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row71 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
            0, supervisor="op67", evidence_hash="ev")
        self.assertTrue(row71["late"])
        self.assertEqual(row71["late_seconds"], 1100)
        self.assertEqual(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unsupervised_scan_reviews(), [])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                0, supervisor="op68", evidence_hash="ev")


        self.assertEqual(len(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unreviewed_scan_supervisions()), 1)
        for bad in [f"op{i}" for i in range(1, 68)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                    0, reviewer=bad, evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row72 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
            0, reviewer="op68", evidence_hash="ev")
        self.assertTrue(row72["late"])
        self.assertEqual(row72["late_seconds"], 1100)
        self.assertEqual(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unreviewed_scan_supervisions(), [])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                0, reviewer="op69", evidence_hash="ev")

        self.assertEqual(len(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unsupervised_scan_reviews()), 1)
        for bad in [f"op{i}" for i in range(1, 69)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                    0, supervisor=bad, evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row73 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
            0, supervisor="op69", evidence_hash="ev")
        self.assertTrue(row73["late"])
        self.assertEqual(row73["late_seconds"], 1100)
        self.assertEqual(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unsupervised_scan_reviews(), [])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                0, supervisor="op70", evidence_hash="ev")


        self.assertEqual(len(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unreviewed_scan_supervisions()), 1)
        for bad in [f"op{i}" for i in range(1, 70)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                    0, reviewer=bad, evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row74 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
            0, reviewer="op70", evidence_hash="ev")
        self.assertTrue(row74["late"])
        self.assertEqual(row74["late_seconds"], 1100)
        self.assertEqual(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unreviewed_scan_supervisions(), [])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                0, reviewer="op71", evidence_hash="ev")

        self.assertEqual(len(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unsupervised_scan_reviews()), 1)
        for bad in [f"op{i}" for i in range(1, 71)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                    0, supervisor=bad, evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row75 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
            0, supervisor="op71", evidence_hash="ev")
        self.assertTrue(row75["late"])
        self.assertEqual(row75["late_seconds"], 1100)
        self.assertEqual(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unsupervised_scan_reviews(), [])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                0, supervisor="op72", evidence_hash="ev")

        self.assertEqual(len(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unreviewed_scan_supervisions()), 1)
        for bad in [f"op{i}" for i in range(1, 72)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                    0, reviewer=bad, evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row76 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
            0, reviewer="op72", evidence_hash="ev")
        self.assertTrue(row76["late"])
        self.assertEqual(row76["late_seconds"], 1100)
        self.assertEqual(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unreviewed_scan_supervisions(), [])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                0, reviewer="op73", evidence_hash="ev")

        self.assertEqual(len(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unsupervised_scan_reviews()), 1)
        for bad in [f"op{i}" for i in range(1, 73)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                    0, supervisor=bad, evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row77 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
            0, supervisor="op73", evidence_hash="ev")
        self.assertTrue(row77["late"])
        self.assertEqual(row77["late_seconds"], 1100)
        self.assertEqual(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unsupervised_scan_reviews(), [])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                0, supervisor="op74", evidence_hash="ev")


        self.assertEqual(len(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unreviewed_scan_supervisions()), 1)
        for bad in [f"op{i}" for i in range(1, 74)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                    0, reviewer=bad, evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row78 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
            0, reviewer="op74", evidence_hash="ev")
        self.assertTrue(row78["late"])
        self.assertEqual(row78["late_seconds"], 1100)
        self.assertEqual(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unreviewed_scan_supervisions(), [])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                0, reviewer="op75", evidence_hash="ev")


        self.assertEqual(len(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unsupervised_scan_reviews()), 1)
        for bad in [f"op{i}" for i in range(1, 75)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                    0, supervisor=bad, evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row79 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
            0, supervisor="op75", evidence_hash="ev")
        self.assertTrue(row79["late"])
        self.assertEqual(row79["late_seconds"], 1100)
        self.assertEqual(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.unsupervised_scan_reviews(), [])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                0, supervisor="op76", evidence_hash="ev")


        self.assertEqual(len(out.base.base.base.base.base.base.base.base.base.base.base.base.base.unreviewed_scan_supervisions()), 1)
        for bad in [f"op{i}" for i in range(1, 76)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                    0, reviewer=bad, evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row80 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
            0, reviewer="op76", evidence_hash="ev")
        self.assertTrue(row80["late"])
        self.assertEqual(row80["late_seconds"], 1100)
        self.assertEqual(out.base.base.base.base.base.base.base.base.base.base.base.base.base.unreviewed_scan_supervisions(), [])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                0, reviewer="op77", evidence_hash="ev")


        self.assertEqual(len(out.base.base.base.base.base.base.base.base.base.base.base.base.unsupervised_scan_reviews()), 1)
        for bad in [f"op{i}" for i in range(1, 77)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                    0, supervisor=bad, evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row81 = out.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
            0, supervisor="op77", evidence_hash="ev")
        self.assertTrue(row81["late"])
        self.assertEqual(row81["late_seconds"], 1100)
        self.assertEqual(out.base.base.base.base.base.base.base.base.base.base.base.base.unsupervised_scan_reviews(), [])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                0, supervisor="op78", evidence_hash="ev")


        self.assertEqual(len(out.base.base.base.base.base.base.base.base.base.base.base.unreviewed_scan_supervisions()), 1)
        for bad in [f"op{i}" for i in range(1, 78)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                    0, reviewer=bad, evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row82 = out.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
            0, reviewer="op78", evidence_hash="ev")
        self.assertTrue(row82["late"])
        self.assertEqual(row82["late_seconds"], 1100)
        self.assertEqual(out.base.base.base.base.base.base.base.base.base.base.base.unreviewed_scan_supervisions(), [])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                0, reviewer="op79", evidence_hash="ev")


        self.assertEqual(len(out.base.base.base.base.base.base.base.base.base.base.unsupervised_scan_reviews()), 1)
        for bad in [f"op{i}" for i in range(1, 79)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                    0, supervisor=bad, evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row83 = out.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
            0, supervisor="op79", evidence_hash="ev")
        self.assertTrue(row83["late"])
        self.assertEqual(row83["late_seconds"], 1100)
        self.assertEqual(out.base.base.base.base.base.base.base.base.base.base.unsupervised_scan_reviews(), [])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.supervise_scan_review(
                0, supervisor="op80", evidence_hash="ev")


        self.assertEqual(len(out.base.base.base.base.base.base.base.base.base.unreviewed_scan_supervisions()), 1)
        for bad in [f"op{i}" for i in range(1, 80)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                    0, reviewer=bad, evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row84 = out.base.base.base.base.base.base.base.base.base.review_scan_supervision(
            0, reviewer="op80", evidence_hash="ev")
        self.assertTrue(row84["late"])
        self.assertEqual(row84["late_seconds"], 1100)
        self.assertEqual(out.base.base.base.base.base.base.base.base.base.unreviewed_scan_supervisions(), [])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.review_scan_supervision(
                0, reviewer="op81", evidence_hash="ev")


        self.assertEqual(len(out.base.base.base.base.base.base.base.base.unsupervised_scan_reviews()), 1)
        for bad in [f"op{i}" for i in range(1, 81)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.supervise_scan_review(
                    0, supervisor=bad, evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.supervise_scan_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row85 = out.base.base.base.base.base.base.base.base.supervise_scan_review(
            0, supervisor="op81", evidence_hash="ev")
        self.assertTrue(row85["late"])
        self.assertEqual(row85["late_seconds"], 1100)
        self.assertEqual(out.base.base.base.base.base.base.base.base.unsupervised_scan_reviews(), [])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.supervise_scan_review(
                0, supervisor="op82", evidence_hash="ev")


        self.assertEqual(len(out.base.base.base.base.base.base.base.unreviewed_scan_supervisions()), 1)
        for bad in [f"op{i}" for i in range(1, 82)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.review_scan_supervision(
                    0, reviewer=bad, evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.review_scan_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row86 = out.base.base.base.base.base.base.base.review_scan_supervision(
            0, reviewer="op82", evidence_hash="ev")
        self.assertTrue(row86["late"])
        self.assertEqual(row86["late_seconds"], 1100)
        self.assertEqual(out.base.base.base.base.base.base.base.unreviewed_scan_supervisions(), [])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.review_scan_supervision(
                0, reviewer="op83", evidence_hash="ev")


        self.assertEqual(len(out.base.base.base.base.base.base.unsupervised_scan_reviews()), 1)
        for bad in [f"op{i}" for i in range(1, 83)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.supervise_scan_review(
                    0, supervisor=bad, evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.supervise_scan_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row87 = out.base.base.base.base.base.base.supervise_scan_review(
            0, supervisor="op83", evidence_hash="ev")
        self.assertTrue(row87["late"])
        self.assertEqual(row87["late_seconds"], 1100)
        self.assertEqual(out.base.base.base.base.base.base.unsupervised_scan_reviews(), [])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.supervise_scan_review(
                0, supervisor="op84", evidence_hash="ev")


        self.assertEqual(len(out.base.base.base.base.base.unreviewed_scan_supervisions()), 1)
        for bad in [f"op{i}" for i in range(1, 84)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.review_scan_supervision(
                    0, reviewer=bad, evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.review_scan_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row88 = out.base.base.base.base.base.review_scan_supervision(
            0, reviewer="op84", evidence_hash="ev")
        self.assertTrue(row88["late"])
        self.assertEqual(row88["late_seconds"], 1100)
        self.assertEqual(out.base.base.base.base.base.unreviewed_scan_supervisions(), [])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.review_scan_supervision(
                0, reviewer="op85", evidence_hash="ev")



        self.assertEqual(len(out.base.base.base.base.unsupervised_scan_reviews()), 1)
        for bad in [f"op{i}" for i in range(1, 85)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.supervise_scan_review(
                    0, supervisor=bad, evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.supervise_scan_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row89 = out.base.base.base.base.supervise_scan_review(
            0, supervisor="op85", evidence_hash="ev")
        self.assertTrue(row89["late"])
        self.assertEqual(row89["late_seconds"], 1100)
        self.assertEqual(out.base.base.base.base.unsupervised_scan_reviews(), [])
        with self.assertRaises(ValueError):
            out.base.base.base.base.supervise_scan_review(
                0, supervisor="op86", evidence_hash="ev")


        self.assertEqual(len(out.base.base.base.unreviewed_scan_supervisions()), 1)
        for bad in [f"op{i}" for i in range(1, 86)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.review_scan_supervision(
                    0, reviewer=bad, evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.review_scan_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row90 = out.base.base.base.review_scan_supervision(
            0, reviewer="op86", evidence_hash="ev")
        self.assertTrue(row90["late"])
        self.assertEqual(row90["late_seconds"], 1100)
        self.assertEqual(out.base.base.base.unreviewed_scan_supervisions(), [])
        with self.assertRaises(ValueError):
            out.base.base.base.review_scan_supervision(
                0, reviewer="op87", evidence_hash="ev")


        self.assertEqual(len(out.base.base.unsupervised_scan_reviews()), 1)
        for bad in [f"op{i}" for i in range(1, 87)]:
            with self.assertRaises(PermissionError):
                out.base.base.supervise_scan_review(
                    0, supervisor=bad, evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.supervise_scan_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row91 = out.base.base.supervise_scan_review(
            0, supervisor="op87", evidence_hash="ev")
        self.assertTrue(row91["late"])
        self.assertEqual(row91["late_seconds"], 1100)
        self.assertEqual(out.base.base.unsupervised_scan_reviews(), [])
        with self.assertRaises(ValueError):
            out.base.base.supervise_scan_review(
                0, supervisor="op88", evidence_hash="ev")


        self.assertEqual(len(out.base.unreviewed_scan_supervisions()), 1)
        for bad in [f"op{i}" for i in range(1, 88)]:
            with self.assertRaises(PermissionError):
                out.base.review_scan_supervision(
                    0, reviewer=bad, evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.review_scan_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row92 = out.base.review_scan_supervision(
            0, reviewer="op88", evidence_hash="ev")
        self.assertTrue(row92["late"])
        self.assertEqual(row92["late_seconds"], 1100)
        self.assertEqual(out.base.unreviewed_scan_supervisions(), [])
        with self.assertRaises(ValueError):
            out.base.review_scan_supervision(
                0, reviewer="op89", evidence_hash="ev")


        self.assertEqual(len(out.unsupervised_scan_reviews()), 1)
        for bad in [f"op{i}" for i in range(1, 89)]:
            with self.assertRaises(PermissionError):
                out.supervise_scan_review(
                    0, supervisor=bad, evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.supervise_scan_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row93 = out.supervise_scan_review(
            0, supervisor="op89", evidence_hash="ev")
        self.assertTrue(row93["late"])
        self.assertEqual(row93["late_seconds"], 1100)
        self.assertEqual(out.unsupervised_scan_reviews(), [])
        with self.assertRaises(ValueError):
            out.supervise_scan_review(
                0, supervisor="op90", evidence_hash="ev")

    def test_dispute_supervision_review(self):
        out, clk = make93()
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op48", evidence_hash="ev")
        b = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base
        published(b, clk)
        b.assurance.record_publish_receipt(
            "2026-12", actor="op1", receipt_hash="rh")
        b.assurance.review_publish_receipt(
            "2026-12", reviewer="op2", evidence_hash="ev")
        b.supervision.dispute_publish_receipt(
            "2026-12", actor="op3", reason_hash="rh")
        b.supervision.resolve_receipt_dispute(
            "2026-12", actor="op4", evidence_hash="ev")
        b.oversight.review_dispute_resolution(
            "2026-12", reviewer="op5", evidence_hash="ev")
        b.oversight_review.supervise_dispute_review(
            "2026-12", supervisor="op6", evidence_hash="ev")
        b.closure_review.review_dispute_supervision(
            "2026-12", reviewer="op7", evidence_hash="ev")
        b.closure_supervision.supervise_dispute_review(
            "2026-12", supervisor="op8", evidence_hash="ev")
        b.closure_supervision_review.review_dispute_supervision(
            "2026-12", reviewer="op9", evidence_hash="ev")
        b.closure_supervision_review_supervision. \
            supervise_dispute_review(
                "2026-12", supervisor="op10", evidence_hash="ev")
        b.closure_supervision_review_supervision_review. \
            review_dispute_supervision(
                "2026-12", reviewer="op11", evidence_hash="ev")
        b.closure_supervision_review_supervision_review_supervision.supervise_dispute_review(
            "2026-12", supervisor="op12", evidence_hash="ev")
        b.closure_supervision_review_supervision_review_supervision_review.review_dispute_supervision(
            "2026-12", reviewer="op13", evidence_hash="ev")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op30", evidence_hash="ev")
        b.base.base.base.base.base.base.base.supervise_dispute_review(
            "2026-12", supervisor="op14", evidence_hash="ev")
        b.base.base.base.base.base.base.review_dispute_supervision(
            "2026-12", reviewer="op15", evidence_hash="ev")
        b.base.base.base.base.base.supervise_dispute_review(
            "2026-12", supervisor="op16", evidence_hash="ev")
        b.base.base.base.base.review_dispute_supervision(
            "2026-12", reviewer="op17", evidence_hash="ev")
        b.base.base.base.supervise_dispute_review(
            "2026-12", supervisor="op18", evidence_hash="ev")
        b.base.base.review_dispute_supervision(
            "2026-12", reviewer="op19", evidence_hash="ev")
        b.base.supervise_dispute_review(
            "2026-12", supervisor="op20", evidence_hash="ev")
        b.review_dispute_supervision(
            "2026-12", reviewer="op21", evidence_hash="ev")
        out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
            "2026-12", supervisor="op22", evidence_hash="ev")
        out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
            "2026-12", reviewer="op23", evidence_hash="ev")
        out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
            "2026-12", supervisor="op24", evidence_hash="ev")
        out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
            "2026-12", reviewer="op25", evidence_hash="ev")
        out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
            "2026-12", supervisor="op26", evidence_hash="ev")
        out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
            "2026-12", reviewer="op27", evidence_hash="ev")
        out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
            "2026-12", supervisor="op28", evidence_hash="ev")
        out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
            "2026-12", reviewer="op29", evidence_hash="ev")
        for bad in [f"op{i}" for i in range(1, 30)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                    "2026-12", supervisor=bad, evidence_hash="ev")
        row = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
            "2026-12", supervisor="op30", evidence_hash="ev")
        self.assertFalse(row["channel_verified_by_prototype"])
        self.assertIsNone(row["amount"])
        for bad in [f"op{i}" for i in range(1, 31)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                    "2026-12", reviewer=bad, evidence_hash="ev")
        row33 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
            "2026-12", reviewer="op31", evidence_hash="ev")
        self.assertFalse(row33["channel_verified_by_prototype"])
        self.assertIsNone(row33["amount"])
        for bad in [f"op{i}" for i in range(1, 32)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                    "2026-12", supervisor=bad, evidence_hash="ev")
        row34 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
            "2026-12", supervisor="op32", evidence_hash="ev")
        self.assertFalse(row34["channel_verified_by_prototype"])
        self.assertIsNone(row34["amount"])

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op32", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row35 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
            "2026-12", reviewer="op33", evidence_hash="ev")
        self.assertFalse(row35["channel_verified_by_prototype"])
        self.assertIsNone(row35["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op34", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op33", evidence_hash="ev")
        row36 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
            "2026-12", supervisor="op34", evidence_hash="ev")
        self.assertFalse(row36["channel_verified_by_prototype"])
        self.assertIsNone(row36["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op35", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op34", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row37 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
            "2026-12", reviewer="op35", evidence_hash="ev")
        self.assertFalse(row37["channel_verified_by_prototype"])
        self.assertIsNone(row37["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op36", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op35", evidence_hash="ev")
        row38 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
            "2026-12", supervisor="op36", evidence_hash="ev")
        self.assertFalse(row38["channel_verified_by_prototype"])
        self.assertIsNone(row38["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op37", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op36", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row39 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
            "2026-12", reviewer="op37", evidence_hash="ev")
        self.assertFalse(row39["channel_verified_by_prototype"])
        self.assertIsNone(row39["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op38", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op37", evidence_hash="ev")
        row40 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
            "2026-12", supervisor="op38", evidence_hash="ev")
        self.assertFalse(row40["channel_verified_by_prototype"])
        self.assertIsNone(row40["amount"])
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op38", evidence_hash="ev")
        row41 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
            "2026-12", reviewer="op39", evidence_hash="ev")
        self.assertFalse(row41["channel_verified_by_prototype"])
        self.assertIsNone(row41["amount"])

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op39", evidence_hash="ev")
        row42 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
            "2026-12", supervisor="op40", evidence_hash="ev")
        self.assertFalse(row42["channel_verified_by_prototype"])
        self.assertIsNone(row42["amount"])
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op40", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row43 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
            "2026-12", reviewer="op41", evidence_hash="ev")
        self.assertFalse(row43["channel_verified_by_prototype"])
        self.assertIsNone(row43["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op42", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op41", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row44 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
            "2026-12", supervisor="op42", evidence_hash="ev")
        self.assertFalse(row44["channel_verified_by_prototype"])
        self.assertIsNone(row44["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op43", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op42", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row45 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
            "2026-12", reviewer="op43", evidence_hash="ev")
        self.assertFalse(row45["channel_verified_by_prototype"])
        self.assertIsNone(row45["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op44", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op43", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row46 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
            "2026-12", supervisor="op44", evidence_hash="ev")
        self.assertFalse(row46["channel_verified_by_prototype"])
        self.assertIsNone(row46["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op45", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op44", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row47 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
            "2026-12", reviewer="op45", evidence_hash="ev")
        self.assertFalse(row47["channel_verified_by_prototype"])
        self.assertIsNone(row47["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op46", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op45", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row48 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
            "2026-12", supervisor="op46", evidence_hash="ev")
        self.assertFalse(row48["channel_verified_by_prototype"])
        self.assertIsNone(row48["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op47", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op46", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row49 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
            "2026-12", reviewer="op47", evidence_hash="ev")
        self.assertFalse(row49["channel_verified_by_prototype"])
        self.assertIsNone(row49["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op48", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op47", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row50 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
            "2026-12", supervisor="op48", evidence_hash="ev")
        self.assertFalse(row50["channel_verified_by_prototype"])
        self.assertIsNone(row50["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op49", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op48", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row51 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
            "2026-12", reviewer="op49", evidence_hash="ev")
        self.assertFalse(row51["channel_verified_by_prototype"])
        self.assertIsNone(row51["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op50", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op49", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row52 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
            "2026-12", supervisor="op50", evidence_hash="ev")
        self.assertFalse(row52["channel_verified_by_prototype"])
        self.assertIsNone(row52["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op51", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op50", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row53 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
            "2026-12", reviewer="op51", evidence_hash="ev")
        self.assertFalse(row53["channel_verified_by_prototype"])
        self.assertIsNone(row53["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op52", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op51", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row54 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
            "2026-12", supervisor="op52", evidence_hash="ev")
        self.assertFalse(row54["channel_verified_by_prototype"])
        self.assertIsNone(row54["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op53", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op52", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row55 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
            "2026-12", reviewer="op53", evidence_hash="ev")
        self.assertFalse(row55["channel_verified_by_prototype"])
        self.assertIsNone(row55["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op54", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op53", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row56 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
            "2026-12", supervisor="op54", evidence_hash="ev")
        self.assertFalse(row56["channel_verified_by_prototype"])
        self.assertIsNone(row56["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op55", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op54", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row57 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
            "2026-12", reviewer="op55", evidence_hash="ev")
        self.assertFalse(row57["channel_verified_by_prototype"])
        self.assertIsNone(row57["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op56", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op55", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row58 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
            "2026-12", supervisor="op56", evidence_hash="ev")
        self.assertFalse(row58["channel_verified_by_prototype"])
        self.assertIsNone(row58["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op57", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op56", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row59 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
            "2026-12", reviewer="op57", evidence_hash="ev")
        self.assertFalse(row59["channel_verified_by_prototype"])
        self.assertIsNone(row59["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op58", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op57", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row60 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
            "2026-12", supervisor="op58", evidence_hash="ev")
        self.assertFalse(row60["channel_verified_by_prototype"])
        self.assertIsNone(row60["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op59", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op58", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row61 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
            "2026-12", reviewer="op59", evidence_hash="ev")
        self.assertFalse(row61["channel_verified_by_prototype"])
        self.assertIsNone(row61["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op60", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op59", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row62 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
            "2026-12", supervisor="op60", evidence_hash="ev")
        self.assertFalse(row62["channel_verified_by_prototype"])
        self.assertIsNone(row62["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op61", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op60", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row63 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
            "2026-12", reviewer="op61", evidence_hash="ev")
        self.assertFalse(row63["channel_verified_by_prototype"])
        self.assertIsNone(row63["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op62", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op61", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row64 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
            "2026-12", supervisor="op62", evidence_hash="ev")
        self.assertFalse(row64["channel_verified_by_prototype"])
        self.assertIsNone(row64["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op63", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op62", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row65 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
            "2026-12", reviewer="op63", evidence_hash="ev")
        self.assertFalse(row65["channel_verified_by_prototype"])
        self.assertIsNone(row65["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op64", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op63", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row66 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
            "2026-12", supervisor="op64", evidence_hash="ev")
        self.assertFalse(row66["channel_verified_by_prototype"])
        self.assertIsNone(row66["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op65", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op64", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row67 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
            "2026-12", reviewer="op65", evidence_hash="ev")
        self.assertFalse(row67["channel_verified_by_prototype"])
        self.assertIsNone(row67["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op66", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op65", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row68 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
            "2026-12", supervisor="op66", evidence_hash="ev")
        self.assertFalse(row68["channel_verified_by_prototype"])
        self.assertIsNone(row68["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op67", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op66", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row69 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
            "2026-12", reviewer="op67", evidence_hash="ev")
        self.assertFalse(row69["channel_verified_by_prototype"])
        self.assertIsNone(row69["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op68", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op67", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row70 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
            "2026-12", supervisor="op68", evidence_hash="ev")
        self.assertFalse(row70["channel_verified_by_prototype"])
        self.assertIsNone(row70["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op69", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op68", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row71 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
            "2026-12", reviewer="op69", evidence_hash="ev")
        self.assertFalse(row71["channel_verified_by_prototype"])
        self.assertIsNone(row71["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op70", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op69", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row72 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
            "2026-12", supervisor="op70", evidence_hash="ev")
        self.assertFalse(row72["channel_verified_by_prototype"])
        self.assertIsNone(row72["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op71", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row73 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
            "2026-12", reviewer="op71", evidence_hash="ev")
        self.assertFalse(row73["channel_verified_by_prototype"])
        self.assertIsNone(row73["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op72", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op71", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row74 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
            "2026-12", supervisor="op72", evidence_hash="ev")
        self.assertFalse(row74["channel_verified_by_prototype"])
        self.assertIsNone(row74["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op73", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op72", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row75 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
            "2026-12", reviewer="op73", evidence_hash="ev")
        self.assertFalse(row75["channel_verified_by_prototype"])
        self.assertIsNone(row75["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op74", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op73", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row76 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
            "2026-12", supervisor="op74", evidence_hash="ev")
        self.assertFalse(row76["channel_verified_by_prototype"])
        self.assertIsNone(row76["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op75", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op74", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row77 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
            "2026-12", reviewer="op75", evidence_hash="ev")
        self.assertFalse(row77["channel_verified_by_prototype"])
        self.assertIsNone(row77["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op76", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op75", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row78 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
            "2026-12", supervisor="op76", evidence_hash="ev")
        self.assertFalse(row78["channel_verified_by_prototype"])
        self.assertIsNone(row78["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op77", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op76", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row79 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
            "2026-12", reviewer="op77", evidence_hash="ev")
        self.assertFalse(row79["channel_verified_by_prototype"])
        self.assertIsNone(row79["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op78", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op77", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row80 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
            "2026-12", supervisor="op78", evidence_hash="ev")
        self.assertFalse(row80["channel_verified_by_prototype"])
        self.assertIsNone(row80["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op79", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op78", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row81 = out.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
            "2026-12", reviewer="op79", evidence_hash="ev")
        self.assertFalse(row81["channel_verified_by_prototype"])
        self.assertIsNone(row81["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op80", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op79", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row82 = out.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
            "2026-12", supervisor="op80", evidence_hash="ev")
        self.assertFalse(row82["channel_verified_by_prototype"])
        self.assertIsNone(row82["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op81", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op80", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row83 = out.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
            "2026-12", reviewer="op81", evidence_hash="ev")
        self.assertFalse(row83["channel_verified_by_prototype"])
        self.assertIsNone(row83["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op82", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op81", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row84 = out.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
            "2026-12", supervisor="op82", evidence_hash="ev")
        self.assertFalse(row84["channel_verified_by_prototype"])
        self.assertIsNone(row84["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op83", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op82", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row85 = out.base.base.base.base.base.base.base.base.review_dispute_supervision(
            "2026-12", reviewer="op83", evidence_hash="ev")
        self.assertFalse(row85["channel_verified_by_prototype"])
        self.assertIsNone(row85["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op84", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op83", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row86 = out.base.base.base.base.base.base.base.supervise_dispute_review(
            "2026-12", supervisor="op84", evidence_hash="ev")
        self.assertFalse(row86["channel_verified_by_prototype"])
        self.assertIsNone(row86["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op85", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op84", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row87 = out.base.base.base.base.base.base.review_dispute_supervision(
            "2026-12", reviewer="op85", evidence_hash="ev")
        self.assertFalse(row87["channel_verified_by_prototype"])
        self.assertIsNone(row87["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op86", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op85", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row88 = out.base.base.base.base.base.supervise_dispute_review(
            "2026-12", supervisor="op86", evidence_hash="ev")
        self.assertFalse(row88["channel_verified_by_prototype"])
        self.assertIsNone(row88["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op87", evidence_hash="ev")



        with self.assertRaises(PermissionError):
            out.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op86", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row89 = out.base.base.base.base.review_dispute_supervision(
            "2026-12", reviewer="op87", evidence_hash="ev")
        self.assertFalse(row89["channel_verified_by_prototype"])
        self.assertIsNone(row89["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.review_dispute_supervision(
                "2026-12", reviewer="op88", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op87", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row90 = out.base.base.base.supervise_dispute_review(
            "2026-12", supervisor="op88", evidence_hash="ev")
        self.assertFalse(row90["channel_verified_by_prototype"])
        self.assertIsNone(row90["amount"])
        with self.assertRaises(ValueError):
            out.base.base.base.supervise_dispute_review(
                "2026-12", supervisor="op89", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.review_dispute_supervision(
                "2026-12", reviewer="op88", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.review_dispute_supervision(
                "2026-12", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row91 = out.base.base.review_dispute_supervision(
            "2026-12", reviewer="op89", evidence_hash="ev")
        self.assertFalse(row91["channel_verified_by_prototype"])
        self.assertIsNone(row91["amount"])
        with self.assertRaises(ValueError):
            out.base.base.review_dispute_supervision(
                "2026-12", reviewer="op90", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.supervise_dispute_review(
                "2026-12", supervisor="op89", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.supervise_dispute_review(
                "2026-12", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row92 = out.base.supervise_dispute_review(
            "2026-12", supervisor="op90", evidence_hash="ev")
        self.assertFalse(row92["channel_verified_by_prototype"])
        self.assertIsNone(row92["amount"])
        with self.assertRaises(ValueError):
            out.base.supervise_dispute_review(
                "2026-12", supervisor="op91", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.review_dispute_supervision(
                "2026-12", reviewer="op90", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.review_dispute_supervision(
                "2026-12", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row93 = out.review_dispute_supervision(
            "2026-12", reviewer="op91", evidence_hash="ev")
        self.assertFalse(row93["channel_verified_by_prototype"])
        self.assertIsNone(row93["amount"])
        with self.assertRaises(ValueError):
            out.review_dispute_supervision(
                "2026-12", reviewer="op92", evidence_hash="ev")

    def test_escalation_supervision_review_unclosed(self):
        out, clk = make93()
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op47", evidence_hash="ev")
        b = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base
        switched(b, clk)
        b.supervision.open_retest_tracking("s1", actor="op1")
        b.supervision.claim_retest_tracking("s1", actor="op2")
        b.oversight.escalate_retest_tracking(
            "s1", actor="op3", opened_ts=clk.t,
            threshold_seconds=3600, now=clk.t + 7200)
        b.oversight.confirm_tracking_escalation(
            "s1", actor="op4", evidence_hash="ev")
        b.oversight_review.supervise_escalation_confirmation(
            "s1", supervisor="op5", evidence_hash="ev")
        b.closure_review.review_escalation_supervision(
            "s1", reviewer="op6", evidence_hash="ev")
        b.closure_supervision.supervise_escalation_review(
            "s1", supervisor="op7", evidence_hash="ev")
        b.closure_supervision_review.review_escalation_supervision(
            "s1", reviewer="op8", evidence_hash="ev")
        b.closure_supervision_review_supervision. \
            supervise_escalation_review(
                "s1", supervisor="op9", evidence_hash="ev")
        b.closure_supervision_review_supervision_review. \
            review_escalation_supervision(
                "s1", reviewer="op10", evidence_hash="ev")
        b.closure_supervision_review_supervision_review_supervision.supervise_escalation_review(
            "s1", supervisor="op11", evidence_hash="ev")
        b.closure_supervision_review_supervision_review_supervision_review.review_escalation_supervision(
            "s1", reviewer="op12", evidence_hash="ev")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op29", evidence_hash="ev")
        b.base.base.base.base.base.base.base.supervise_escalation_review(
            "s1", supervisor="op13", evidence_hash="ev")
        b.base.base.base.base.base.base.review_escalation_supervision(
            "s1", reviewer="op14", evidence_hash="ev")
        b.base.base.base.base.base.supervise_escalation_review(
            "s1", supervisor="op15", evidence_hash="ev")
        b.base.base.base.base.review_escalation_supervision(
            "s1", reviewer="op16", evidence_hash="ev")
        b.base.base.base.supervise_escalation_review(
            "s1", supervisor="op17", evidence_hash="ev")
        b.base.base.review_escalation_supervision(
            "s1", reviewer="op18", evidence_hash="ev")
        b.base.supervise_escalation_review(
            "s1", supervisor="op19", evidence_hash="ev")
        b.review_escalation_supervision(
            "s1", reviewer="op20", evidence_hash="ev")
        out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
            "s1", supervisor="op21", evidence_hash="ev")
        out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
            "s1", reviewer="op22", evidence_hash="ev")
        out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
            "s1", supervisor="op23", evidence_hash="ev")
        out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
            "s1", reviewer="op24", evidence_hash="ev")
        out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
            "s1", supervisor="op25", evidence_hash="ev")
        out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
            "s1", reviewer="op26", evidence_hash="ev")
        out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
            "s1", supervisor="op27", evidence_hash="ev")
        out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
            "s1", reviewer="op28", evidence_hash="ev")
        for bad in [f"op{i}" for i in range(1, 29)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                    "s1", supervisor=bad, evidence_hash="ev")
        row = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
            "s1", supervisor="op29", evidence_hash="ev")
        self.assertTrue(row["tracking_unclosed"])
        self.assertEqual(row["verdict"], "不过")
        self.assertFalse(row["fixed_claimed"])
        self.assertFalse(row["auto_switch"])
        self.assertEqual(
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervision.retest_trackings["s1"]["status"],
            "claimed")
        for bad in [f"op{i}" for i in range(1, 30)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                    "s1", reviewer=bad, evidence_hash="ev")
        row33 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
            "s1", reviewer="op30", evidence_hash="ev")
        self.assertTrue(row33["tracking_unclosed"])
        self.assertEqual(row33["verdict"], "不过")
        self.assertFalse(row33["fixed_claimed"])
        self.assertFalse(row33["auto_switch"])
        for bad in [f"op{i}" for i in range(1, 31)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                    "s1", supervisor=bad, evidence_hash="ev")
        row34 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
            "s1", supervisor="op31", evidence_hash="ev")
        self.assertTrue(row34["tracking_unclosed"])
        self.assertEqual(row34["verdict"], "不过")
        self.assertFalse(row34["fixed_claimed"])
        self.assertFalse(row34["auto_switch"])

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op31", evidence_hash="ev")
        row35 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
            "s1", reviewer="op32", evidence_hash="ev")
        self.assertTrue(row35["tracking_unclosed"])
        self.assertEqual(row35["verdict"], "不过")
        self.assertFalse(row35["fixed_claimed"])
        self.assertFalse(row35["auto_switch"])

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op32", evidence_hash="ev")
        row36 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
            "s1", supervisor="op33", evidence_hash="ev")
        self.assertTrue(row36["tracking_unclosed"])
        self.assertEqual(row36["verdict"], "不过")
        self.assertFalse(row36["fixed_claimed"])
        self.assertFalse(row36["auto_switch"])

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op33", evidence_hash="ev")
        row37 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
            "s1", reviewer="op34", evidence_hash="ev")
        self.assertTrue(row37["tracking_unclosed"])
        self.assertEqual(row37["verdict"], "不过")
        self.assertFalse(row37["fixed_claimed"])
        self.assertFalse(row37["auto_switch"])

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op34", evidence_hash="ev")
        row38 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
            "s1", supervisor="op35", evidence_hash="ev")
        self.assertTrue(row38["tracking_unclosed"])
        self.assertEqual(row38["verdict"], "不过")
        self.assertFalse(row38["fixed_claimed"])
        self.assertFalse(row38["auto_switch"])

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op35", evidence_hash="ev")
        row39 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
            "s1", reviewer="op36", evidence_hash="ev")
        self.assertTrue(row39["tracking_unclosed"])
        self.assertEqual(row39["verdict"], "不过")
        self.assertFalse(row39["fixed_claimed"])
        self.assertFalse(row39["auto_switch"])
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op36", evidence_hash="ev")
        row40 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
            "s1", supervisor="op37", evidence_hash="ev")
        self.assertTrue(row40["tracking_unclosed"])
        self.assertEqual(row40["verdict"], "不过")
        self.assertFalse(row40["fixed_claimed"])
        self.assertFalse(row40["auto_switch"])
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op37", evidence_hash="ev")
        row41 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
            "s1", reviewer="op38", evidence_hash="ev")
        self.assertTrue(row41["tracking_unclosed"])
        self.assertEqual(row41["verdict"], "不过")
        self.assertFalse(row41["fixed_claimed"])
        self.assertFalse(row41["auto_switch"])

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op38", evidence_hash="ev")
        row42 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
            "s1", supervisor="op39", evidence_hash="ev")
        self.assertTrue(row42["tracking_unclosed"])
        self.assertEqual(row42["verdict"], "不过")
        self.assertFalse(row42["fixed_claimed"])
        self.assertFalse(row42["auto_switch"])
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op39", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row43 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
            "s1", reviewer="op40", evidence_hash="ev")
        self.assertTrue(row43["tracking_unclosed"])
        self.assertEqual(row43["verdict"], "不过")
        self.assertFalse(row43["fixed_claimed"])
        self.assertFalse(row43["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op41", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op40", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row44 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
            "s1", supervisor="op41", evidence_hash="ev")
        self.assertTrue(row44["tracking_unclosed"])
        self.assertEqual(row44["verdict"], "不过")
        self.assertFalse(row44["fixed_claimed"])
        self.assertFalse(row44["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op42", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op41", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row45 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
            "s1", reviewer="op42", evidence_hash="ev")
        self.assertTrue(row45["tracking_unclosed"])
        self.assertEqual(row45["verdict"], "不过")
        self.assertFalse(row45["fixed_claimed"])
        self.assertFalse(row45["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op43", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op42", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row46 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
            "s1", supervisor="op43", evidence_hash="ev")
        self.assertTrue(row46["tracking_unclosed"])
        self.assertEqual(row46["verdict"], "不过")
        self.assertFalse(row46["fixed_claimed"])
        self.assertFalse(row46["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op44", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op43", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row47 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
            "s1", reviewer="op44", evidence_hash="ev")
        self.assertTrue(row47["tracking_unclosed"])
        self.assertEqual(row47["verdict"], "不过")
        self.assertFalse(row47["fixed_claimed"])
        self.assertFalse(row47["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op45", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op44", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row48 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
            "s1", supervisor="op45", evidence_hash="ev")
        self.assertTrue(row48["tracking_unclosed"])
        self.assertEqual(row48["verdict"], "不过")
        self.assertFalse(row48["fixed_claimed"])
        self.assertFalse(row48["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op46", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op45", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row49 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
            "s1", reviewer="op46", evidence_hash="ev")
        self.assertTrue(row49["tracking_unclosed"])
        self.assertEqual(row49["verdict"], "不过")
        self.assertFalse(row49["fixed_claimed"])
        self.assertFalse(row49["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op47", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op46", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row50 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
            "s1", supervisor="op47", evidence_hash="ev")
        self.assertTrue(row50["tracking_unclosed"])
        self.assertEqual(row50["verdict"], "不过")
        self.assertFalse(row50["fixed_claimed"])
        self.assertFalse(row50["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op48", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op47", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row51 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
            "s1", reviewer="op48", evidence_hash="ev")
        self.assertTrue(row51["tracking_unclosed"])
        self.assertEqual(row51["verdict"], "不过")
        self.assertFalse(row51["fixed_claimed"])
        self.assertFalse(row51["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op49", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op48", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row52 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
            "s1", supervisor="op49", evidence_hash="ev")
        self.assertTrue(row52["tracking_unclosed"])
        self.assertEqual(row52["verdict"], "不过")
        self.assertFalse(row52["fixed_claimed"])
        self.assertFalse(row52["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op50", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op49", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row53 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
            "s1", reviewer="op50", evidence_hash="ev")
        self.assertTrue(row53["tracking_unclosed"])
        self.assertEqual(row53["verdict"], "不过")
        self.assertFalse(row53["fixed_claimed"])
        self.assertFalse(row53["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op51", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op50", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row54 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
            "s1", supervisor="op51", evidence_hash="ev")
        self.assertTrue(row54["tracking_unclosed"])
        self.assertEqual(row54["verdict"], "不过")
        self.assertFalse(row54["fixed_claimed"])
        self.assertFalse(row54["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op52", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op51", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row55 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
            "s1", reviewer="op52", evidence_hash="ev")
        self.assertTrue(row55["tracking_unclosed"])
        self.assertEqual(row55["verdict"], "不过")
        self.assertFalse(row55["fixed_claimed"])
        self.assertFalse(row55["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op53", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op52", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row56 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
            "s1", supervisor="op53", evidence_hash="ev")
        self.assertTrue(row56["tracking_unclosed"])
        self.assertEqual(row56["verdict"], "不过")
        self.assertFalse(row56["fixed_claimed"])
        self.assertFalse(row56["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op54", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op53", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row57 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
            "s1", reviewer="op54", evidence_hash="ev")
        self.assertTrue(row57["tracking_unclosed"])
        self.assertEqual(row57["verdict"], "不过")
        self.assertFalse(row57["fixed_claimed"])
        self.assertFalse(row57["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op55", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op54", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row58 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
            "s1", supervisor="op55", evidence_hash="ev")
        self.assertTrue(row58["tracking_unclosed"])
        self.assertEqual(row58["verdict"], "不过")
        self.assertFalse(row58["fixed_claimed"])
        self.assertFalse(row58["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op56", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op55", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row59 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
            "s1", reviewer="op56", evidence_hash="ev")
        self.assertTrue(row59["tracking_unclosed"])
        self.assertEqual(row59["verdict"], "不过")
        self.assertFalse(row59["fixed_claimed"])
        self.assertFalse(row59["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op57", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op56", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row60 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
            "s1", supervisor="op57", evidence_hash="ev")
        self.assertTrue(row60["tracking_unclosed"])
        self.assertEqual(row60["verdict"], "不过")
        self.assertFalse(row60["fixed_claimed"])
        self.assertFalse(row60["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op58", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op57", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row61 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
            "s1", reviewer="op58", evidence_hash="ev")
        self.assertTrue(row61["tracking_unclosed"])
        self.assertEqual(row61["verdict"], "不过")
        self.assertFalse(row61["fixed_claimed"])
        self.assertFalse(row61["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op59", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op58", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row62 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
            "s1", supervisor="op59", evidence_hash="ev")
        self.assertTrue(row62["tracking_unclosed"])
        self.assertEqual(row62["verdict"], "不过")
        self.assertFalse(row62["fixed_claimed"])
        self.assertFalse(row62["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op60", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op59", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row63 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
            "s1", reviewer="op60", evidence_hash="ev")
        self.assertTrue(row63["tracking_unclosed"])
        self.assertEqual(row63["verdict"], "不过")
        self.assertFalse(row63["fixed_claimed"])
        self.assertFalse(row63["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op61", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op60", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row64 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
            "s1", supervisor="op61", evidence_hash="ev")
        self.assertTrue(row64["tracking_unclosed"])
        self.assertEqual(row64["verdict"], "不过")
        self.assertFalse(row64["fixed_claimed"])
        self.assertFalse(row64["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op62", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op61", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row65 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
            "s1", reviewer="op62", evidence_hash="ev")
        self.assertTrue(row65["tracking_unclosed"])
        self.assertEqual(row65["verdict"], "不过")
        self.assertFalse(row65["fixed_claimed"])
        self.assertFalse(row65["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op63", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op62", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row66 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
            "s1", supervisor="op63", evidence_hash="ev")
        self.assertTrue(row66["tracking_unclosed"])
        self.assertEqual(row66["verdict"], "不过")
        self.assertFalse(row66["fixed_claimed"])
        self.assertFalse(row66["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op64", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op63", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row67 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
            "s1", reviewer="op64", evidence_hash="ev")
        self.assertTrue(row67["tracking_unclosed"])
        self.assertEqual(row67["verdict"], "不过")
        self.assertFalse(row67["fixed_claimed"])
        self.assertFalse(row67["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op65", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op64", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row68 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
            "s1", supervisor="op65", evidence_hash="ev")
        self.assertTrue(row68["tracking_unclosed"])
        self.assertEqual(row68["verdict"], "不过")
        self.assertFalse(row68["fixed_claimed"])
        self.assertFalse(row68["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op66", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op65", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row69 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
            "s1", reviewer="op66", evidence_hash="ev")
        self.assertTrue(row69["tracking_unclosed"])
        self.assertEqual(row69["verdict"], "不过")
        self.assertFalse(row69["fixed_claimed"])
        self.assertFalse(row69["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op67", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op66", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row70 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
            "s1", supervisor="op67", evidence_hash="ev")
        self.assertTrue(row70["tracking_unclosed"])
        self.assertEqual(row70["verdict"], "不过")
        self.assertFalse(row70["fixed_claimed"])
        self.assertFalse(row70["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op68", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op67", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row71 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
            "s1", reviewer="op68", evidence_hash="ev")
        self.assertTrue(row71["tracking_unclosed"])
        self.assertEqual(row71["verdict"], "不过")
        self.assertFalse(row71["fixed_claimed"])
        self.assertFalse(row71["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op69", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op68", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row72 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
            "s1", supervisor="op69", evidence_hash="ev")
        self.assertTrue(row72["tracking_unclosed"])
        self.assertEqual(row72["verdict"], "不过")
        self.assertFalse(row72["fixed_claimed"])
        self.assertFalse(row72["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op70", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row73 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
            "s1", reviewer="op70", evidence_hash="ev")
        self.assertTrue(row73["tracking_unclosed"])
        self.assertEqual(row73["verdict"], "不过")
        self.assertFalse(row73["fixed_claimed"])
        self.assertFalse(row73["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op71", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op70", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row74 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
            "s1", supervisor="op71", evidence_hash="ev")
        self.assertTrue(row74["tracking_unclosed"])
        self.assertEqual(row74["verdict"], "不过")
        self.assertFalse(row74["fixed_claimed"])
        self.assertFalse(row74["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op72", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op71", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row75 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
            "s1", reviewer="op72", evidence_hash="ev")
        self.assertTrue(row75["tracking_unclosed"])
        self.assertEqual(row75["verdict"], "不过")
        self.assertFalse(row75["fixed_claimed"])
        self.assertFalse(row75["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op73", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op72", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row76 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
            "s1", supervisor="op73", evidence_hash="ev")
        self.assertTrue(row76["tracking_unclosed"])
        self.assertEqual(row76["verdict"], "不过")
        self.assertFalse(row76["fixed_claimed"])
        self.assertFalse(row76["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op74", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op73", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row77 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
            "s1", reviewer="op74", evidence_hash="ev")
        self.assertTrue(row77["tracking_unclosed"])
        self.assertEqual(row77["verdict"], "不过")
        self.assertFalse(row77["fixed_claimed"])
        self.assertFalse(row77["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op75", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op74", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row78 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
            "s1", supervisor="op75", evidence_hash="ev")
        self.assertTrue(row78["tracking_unclosed"])
        self.assertEqual(row78["verdict"], "不过")
        self.assertFalse(row78["fixed_claimed"])
        self.assertFalse(row78["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op76", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op75", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row79 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
            "s1", reviewer="op76", evidence_hash="ev")
        self.assertTrue(row79["tracking_unclosed"])
        self.assertEqual(row79["verdict"], "不过")
        self.assertFalse(row79["fixed_claimed"])
        self.assertFalse(row79["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op77", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op76", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row80 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
            "s1", supervisor="op77", evidence_hash="ev")
        self.assertTrue(row80["tracking_unclosed"])
        self.assertEqual(row80["verdict"], "不过")
        self.assertFalse(row80["fixed_claimed"])
        self.assertFalse(row80["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op78", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op77", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row81 = out.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
            "s1", reviewer="op78", evidence_hash="ev")
        self.assertTrue(row81["tracking_unclosed"])
        self.assertEqual(row81["verdict"], "不过")
        self.assertFalse(row81["fixed_claimed"])
        self.assertFalse(row81["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op79", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op78", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row82 = out.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
            "s1", supervisor="op79", evidence_hash="ev")
        self.assertTrue(row82["tracking_unclosed"])
        self.assertEqual(row82["verdict"], "不过")
        self.assertFalse(row82["fixed_claimed"])
        self.assertFalse(row82["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op80", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op79", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row83 = out.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
            "s1", reviewer="op80", evidence_hash="ev")
        self.assertTrue(row83["tracking_unclosed"])
        self.assertEqual(row83["verdict"], "不过")
        self.assertFalse(row83["fixed_claimed"])
        self.assertFalse(row83["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op81", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op80", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row84 = out.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
            "s1", supervisor="op81", evidence_hash="ev")
        self.assertTrue(row84["tracking_unclosed"])
        self.assertEqual(row84["verdict"], "不过")
        self.assertFalse(row84["fixed_claimed"])
        self.assertFalse(row84["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op82", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op81", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row85 = out.base.base.base.base.base.base.base.base.review_escalation_supervision(
            "s1", reviewer="op82", evidence_hash="ev")
        self.assertTrue(row85["tracking_unclosed"])
        self.assertEqual(row85["verdict"], "不过")
        self.assertFalse(row85["fixed_claimed"])
        self.assertFalse(row85["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op83", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op82", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row86 = out.base.base.base.base.base.base.base.supervise_escalation_review(
            "s1", supervisor="op83", evidence_hash="ev")
        self.assertTrue(row86["tracking_unclosed"])
        self.assertEqual(row86["verdict"], "不过")
        self.assertFalse(row86["fixed_claimed"])
        self.assertFalse(row86["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op84", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op83", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row87 = out.base.base.base.base.base.base.review_escalation_supervision(
            "s1", reviewer="op84", evidence_hash="ev")
        self.assertTrue(row87["tracking_unclosed"])
        self.assertEqual(row87["verdict"], "不过")
        self.assertFalse(row87["fixed_claimed"])
        self.assertFalse(row87["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op85", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op84", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row88 = out.base.base.base.base.base.supervise_escalation_review(
            "s1", supervisor="op85", evidence_hash="ev")
        self.assertTrue(row88["tracking_unclosed"])
        self.assertEqual(row88["verdict"], "不过")
        self.assertFalse(row88["fixed_claimed"])
        self.assertFalse(row88["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.supervise_escalation_review(
                "s1", supervisor="op86", evidence_hash="ev")



        with self.assertRaises(PermissionError):
            out.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op85", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row89 = out.base.base.base.base.review_escalation_supervision(
            "s1", reviewer="op86", evidence_hash="ev")
        self.assertTrue(row89["tracking_unclosed"])
        self.assertEqual(row89["verdict"], "不过")
        self.assertFalse(row89["fixed_claimed"])
        self.assertFalse(row89["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.review_escalation_supervision(
                "s1", reviewer="op87", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.supervise_escalation_review(
                "s1", supervisor="op86", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.supervise_escalation_review(
                "s1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row90 = out.base.base.base.supervise_escalation_review(
            "s1", supervisor="op87", evidence_hash="ev")
        self.assertTrue(row90["tracking_unclosed"])
        self.assertEqual(row90["verdict"], "不过")
        self.assertFalse(row90["fixed_claimed"])
        self.assertFalse(row90["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.base.supervise_escalation_review(
                "s1", supervisor="op88", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.review_escalation_supervision(
                "s1", reviewer="op87", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.review_escalation_supervision(
                "s1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row91 = out.base.base.review_escalation_supervision(
            "s1", reviewer="op88", evidence_hash="ev")
        self.assertTrue(row91["tracking_unclosed"])
        self.assertEqual(row91["verdict"], "不过")
        self.assertFalse(row91["fixed_claimed"])
        self.assertFalse(row91["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.base.review_escalation_supervision(
                "s1", reviewer="op89", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.supervise_escalation_review(
                "s1", supervisor="op88", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.supervise_escalation_review(
                "s1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row92 = out.base.supervise_escalation_review(
            "s1", supervisor="op89", evidence_hash="ev")
        self.assertTrue(row92["tracking_unclosed"])
        self.assertEqual(row92["verdict"], "不过")
        self.assertFalse(row92["fixed_claimed"])
        self.assertFalse(row92["auto_switch"])
        with self.assertRaises(ValueError):
            out.base.supervise_escalation_review(
                "s1", supervisor="op90", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.review_escalation_supervision(
                "s1", reviewer="op89", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.review_escalation_supervision(
                "s1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row93 = out.review_escalation_supervision(
            "s1", reviewer="op90", evidence_hash="ev")
        self.assertTrue(row93["tracking_unclosed"])
        self.assertEqual(row93["verdict"], "不过")
        self.assertFalse(row93["fixed_claimed"])
        self.assertFalse(row93["auto_switch"])
        with self.assertRaises(ValueError):
            out.review_escalation_supervision(
                "s1", reviewer="op91", evidence_hash="ev")

    def test_extension_supervision_review_still_overdue(self):
        out, clk = make93()
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op47", evidence_hash="ev",
                now=clk.t + 7200)
        b = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base
        reviewed(b, clk)
        b.closeout.record_review_followup(0, actor="op2",
                                         evidence_hash="ev")
        b.assurance.add_review_action(
            "a1", 0, owner="op1", due_ts=clk.t + 3600,
            title_hash="th")
        clk.t += 7200
        b.supervision.propose_action_extension(
            "x1", "a1", proposer="op2", new_due_ts=clk.t + 3600,
            reason_hash="rh")
        b.supervision.approve_action_extension("x1",
                                               approver="op3")
        b.oversight.review_action_extension(
            "x1", reviewer="op4", evidence_hash="ev", now=clk.t)
        b.oversight_review.supervise_extension_review(
            "x1", supervisor="op5", evidence_hash="ev", now=clk.t)
        b.closure_review.review_extension_supervision(
            "x1", reviewer="op6", evidence_hash="ev", now=clk.t)
        b.closure_supervision.supervise_extension_review(
            "x1", supervisor="op7", evidence_hash="ev", now=clk.t)
        b.closure_supervision_review.review_extension_supervision(
            "x1", reviewer="op8", evidence_hash="ev", now=clk.t)
        b.closure_supervision_review_supervision. \
            supervise_extension_review(
                "x1", supervisor="op9", evidence_hash="ev",
                now=clk.t)
        b.closure_supervision_review_supervision_review. \
            review_extension_supervision(
                "x1", reviewer="op10", evidence_hash="ev",
                now=clk.t)
        b.closure_supervision_review_supervision_review_supervision.supervise_extension_review(
            "x1", supervisor="op11", evidence_hash="ev",
            now=clk.t)
        b.closure_supervision_review_supervision_review_supervision_review.review_extension_supervision(
            "x1", reviewer="op12", evidence_hash="ev",
            now=clk.t)
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op29", evidence_hash="ev")
        b.base.base.base.base.base.base.base.supervise_extension_review(
            "x1", supervisor="op13", evidence_hash="ev",
            now=clk.t)
        b.base.base.base.base.base.base.review_extension_supervision(
            "x1", reviewer="op14", evidence_hash="ev",
            now=clk.t)
        b.base.base.base.base.base.supervise_extension_review(
            "x1", supervisor="op15", evidence_hash="ev",
            now=clk.t)
        b.base.base.base.base.review_extension_supervision(
            "x1", reviewer="op16", evidence_hash="ev",
            now=clk.t)
        b.base.base.base.supervise_extension_review(
            "x1", supervisor="op17", evidence_hash="ev",
            now=clk.t)
        b.base.base.review_extension_supervision(
            "x1", reviewer="op18", evidence_hash="ev",
            now=clk.t)
        b.base.supervise_extension_review(
            "x1", supervisor="op19", evidence_hash="ev",
            now=clk.t)
        b.review_extension_supervision(
            "x1", reviewer="op20", evidence_hash="ev",
            now=clk.t)
        out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
            "x1", supervisor="op21", evidence_hash="ev",
            now=clk.t)
        out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
            "x1", reviewer="op22", evidence_hash="ev",
            now=clk.t)
        out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
            "x1", supervisor="op23", evidence_hash="ev",
            now=clk.t)
        out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
            "x1", reviewer="op24", evidence_hash="ev",
            now=clk.t)
        out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
            "x1", supervisor="op25", evidence_hash="ev",
            now=clk.t)
        out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
            "x1", reviewer="op26", evidence_hash="ev",
            now=clk.t)
        out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
            "x1", supervisor="op27", evidence_hash="ev",
            now=clk.t)
        out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
            "x1", reviewer="op28", evidence_hash="ev",
            now=clk.t)
        for bad in [f"op{i}" for i in range(1, 29)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                    "x1", supervisor=bad, evidence_hash="ev")
        row = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
            "x1", supervisor="op29", evidence_hash="ev",
            now=clk.t + 7200)
        self.assertTrue(row["was_overdue"])
        self.assertTrue(row["still_overdue"])
        self.assertEqual(row["verdict"], "不过")
        for bad in [f"op{i}" for i in range(1, 30)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                    "x1", reviewer=bad, evidence_hash="ev",
                    now=clk.t)
        row33 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
            "x1", reviewer="op30", evidence_hash="ev",
            now=clk.t + 7200)
        self.assertTrue(row33["was_overdue"])
        self.assertTrue(row33["still_overdue"])
        self.assertEqual(row33["verdict"], "不过")
        for bad in [f"op{i}" for i in range(1, 31)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                    "x1", supervisor=bad, evidence_hash="ev")
        row34 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
            "x1", supervisor="op31", evidence_hash="ev",
            now=clk.t + 7200)
        self.assertTrue(row34["was_overdue"])
        self.assertTrue(row34["still_overdue"])
        self.assertEqual(row34["verdict"], "不过")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op31", evidence_hash="ev",
                now=clk.t + 7200)
        row35 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
            "x1", reviewer="op32", evidence_hash="ev",
            now=clk.t + 7200)
        self.assertTrue(row35["was_overdue"])
        self.assertTrue(row35["still_overdue"])
        self.assertEqual(row35["verdict"], "不过")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op32", evidence_hash="ev",
                now=clk.t + 7200)
        row36 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
            "x1", supervisor="op33", evidence_hash="ev",
            now=clk.t + 7200)
        self.assertTrue(row36["was_overdue"])
        self.assertTrue(row36["still_overdue"])
        self.assertEqual(row36["verdict"], "不过")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op33", evidence_hash="ev",
                now=clk.t + 7200)
        row37 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
            "x1", reviewer="op34", evidence_hash="ev",
            now=clk.t + 7200)
        self.assertTrue(row37["was_overdue"])
        self.assertTrue(row37["still_overdue"])
        self.assertEqual(row37["verdict"], "不过")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op34", evidence_hash="ev",
                now=clk.t + 7200)
        row38 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
            "x1", supervisor="op35", evidence_hash="ev",
            now=clk.t + 7200)
        self.assertTrue(row38["was_overdue"])
        self.assertTrue(row38["still_overdue"])
        self.assertEqual(row38["verdict"], "不过")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op35", evidence_hash="ev",
                now=clk.t + 7200)
        row39 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
            "x1", reviewer="op36", evidence_hash="ev",
            now=clk.t + 7200)
        self.assertTrue(row39["was_overdue"])
        self.assertTrue(row39["still_overdue"])
        self.assertEqual(row39["verdict"], "不过")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op36", evidence_hash="ev",
                now=clk.t + 7200)
        row40 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
            "x1", supervisor="op37", evidence_hash="ev",
            now=clk.t + 7200)
        self.assertTrue(row40["was_overdue"])
        self.assertTrue(row40["still_overdue"])
        self.assertEqual(row40["verdict"], "不过")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op37", evidence_hash="ev",
                now=clk.t + 7200)
        row41 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
            "x1", reviewer="op38", evidence_hash="ev",
            now=clk.t + 7200)
        self.assertTrue(row41["was_overdue"])
        self.assertTrue(row41["still_overdue"])
        self.assertEqual(row41["verdict"], "不过")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op38", evidence_hash="ev",
                now=clk.t + 7200)
        row42 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
            "x1", supervisor="op39", evidence_hash="ev",
            now=clk.t + 7200)
        self.assertTrue(row42["was_overdue"])
        self.assertTrue(row42["still_overdue"])
        self.assertEqual(row42["verdict"], "不过")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op39", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row43 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
            "x1", reviewer="op40", evidence_hash="ev",
            now=clk.t + 7200)
        self.assertTrue(row43["was_overdue"])
        self.assertTrue(row43["still_overdue"])
        self.assertEqual(row43["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op41", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op40", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row44 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
            "x1", supervisor="op41", evidence_hash="ev",
                now=clk.t + 7200)
        self.assertTrue(row44["was_overdue"])
        self.assertTrue(row44["still_overdue"])
        self.assertEqual(row44["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op42", evidence_hash="ev",
                now=clk.t + 7200)


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op41", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row45 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
            "x1", reviewer="op42", evidence_hash="ev",
                now=clk.t + 7200)
        self.assertTrue(row45["was_overdue"])
        self.assertTrue(row45["still_overdue"])
        self.assertEqual(row45["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op43", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op42", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row46 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
            "x1", supervisor="op43", evidence_hash="ev",
                now=clk.t + 7200)
        self.assertTrue(row46["was_overdue"])
        self.assertTrue(row46["still_overdue"])
        self.assertEqual(row46["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op44", evidence_hash="ev",
                now=clk.t + 7200)

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op43", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row47 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
            "x1", reviewer="op44", evidence_hash="ev",
                now=clk.t + 7200)
        self.assertTrue(row47["was_overdue"])
        self.assertTrue(row47["still_overdue"])
        self.assertEqual(row47["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op45", evidence_hash="ev",
                now=clk.t + 7200)

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op44", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row48 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
            "x1", supervisor="op45", evidence_hash="ev",
                now=clk.t + 7200)
        self.assertTrue(row48["was_overdue"])
        self.assertTrue(row48["still_overdue"])
        self.assertEqual(row48["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op46", evidence_hash="ev",
                now=clk.t + 7200)

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op45", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row49 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
            "x1", reviewer="op46", evidence_hash="ev",
                now=clk.t + 7200)
        self.assertTrue(row49["was_overdue"])
        self.assertTrue(row49["still_overdue"])
        self.assertEqual(row49["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op47", evidence_hash="ev",
                now=clk.t + 7200)

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op46", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row50 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
            "x1", supervisor="op47", evidence_hash="ev",
                now=clk.t + 7200)
        self.assertTrue(row50["was_overdue"])
        self.assertTrue(row50["still_overdue"])
        self.assertEqual(row50["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op48", evidence_hash="ev",
                now=clk.t + 7200)

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op47", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row51 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
            "x1", reviewer="op48", evidence_hash="ev",
                now=clk.t + 7200)
        self.assertTrue(row51["was_overdue"])
        self.assertTrue(row51["still_overdue"])
        self.assertEqual(row51["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op49", evidence_hash="ev",
                now=clk.t + 7200)


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op48", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row52 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
            "x1", supervisor="op49", evidence_hash="ev",
                now=clk.t + 7200)
        self.assertTrue(row52["was_overdue"])
        self.assertTrue(row52["still_overdue"])
        self.assertEqual(row52["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op50", evidence_hash="ev",
                now=clk.t + 7200)


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op49", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row53 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
            "x1", reviewer="op50", evidence_hash="ev",
                now=clk.t + 7200)
        self.assertTrue(row53["was_overdue"])
        self.assertTrue(row53["still_overdue"])
        self.assertEqual(row53["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op51", evidence_hash="ev",
                now=clk.t + 7200)


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op50", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row54 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
            "x1", supervisor="op51", evidence_hash="ev",
                now=clk.t + 7200)
        self.assertTrue(row54["was_overdue"])
        self.assertTrue(row54["still_overdue"])
        self.assertEqual(row54["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op52", evidence_hash="ev",
                now=clk.t + 7200)


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op51", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row55 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
            "x1", reviewer="op52", evidence_hash="ev",
                now=clk.t + 7200)
        self.assertTrue(row55["was_overdue"])
        self.assertTrue(row55["still_overdue"])
        self.assertEqual(row55["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op53", evidence_hash="ev",
                now=clk.t + 7200)


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op52", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row56 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
            "x1", supervisor="op53", evidence_hash="ev",
                now=clk.t + 7200)
        self.assertTrue(row56["was_overdue"])
        self.assertTrue(row56["still_overdue"])
        self.assertEqual(row56["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op54", evidence_hash="ev",
                now=clk.t + 7200)


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op53", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row57 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
            "x1", reviewer="op54", evidence_hash="ev",
                now=clk.t + 7200)
        self.assertTrue(row57["was_overdue"])
        self.assertTrue(row57["still_overdue"])
        self.assertEqual(row57["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op55", evidence_hash="ev",
                now=clk.t + 7200)


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op54", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row58 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
            "x1", supervisor="op55", evidence_hash="ev",
                now=clk.t + 7200)
        self.assertTrue(row58["was_overdue"])
        self.assertTrue(row58["still_overdue"])
        self.assertEqual(row58["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op56", evidence_hash="ev",
                now=clk.t + 7200)

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op55", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row59 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
            "x1", reviewer="op56", evidence_hash="ev",
                now=clk.t + 7200)
        self.assertTrue(row59["was_overdue"])
        self.assertTrue(row59["still_overdue"])
        self.assertEqual(row59["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op57", evidence_hash="ev",
                now=clk.t + 7200)


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op56", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row60 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
            "x1", supervisor="op57", evidence_hash="ev",
                now=clk.t + 7200)
        self.assertTrue(row60["was_overdue"])
        self.assertTrue(row60["still_overdue"])
        self.assertEqual(row60["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op58", evidence_hash="ev",
                now=clk.t + 7200)


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op57", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row61 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
            "x1", reviewer="op58", evidence_hash="ev",
                now=clk.t + 7200)
        self.assertTrue(row61["was_overdue"])
        self.assertTrue(row61["still_overdue"])
        self.assertEqual(row61["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op59", evidence_hash="ev",
                now=clk.t + 7200)

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op58", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row62 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
            "x1", supervisor="op59", evidence_hash="ev",
            now=clk.t + 7200)
        self.assertTrue(row62["was_overdue"])
        self.assertTrue(row62["still_overdue"])
        self.assertEqual(row62["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op60", evidence_hash="ev",
                now=clk.t + 7200)

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op59", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row63 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
            "x1", reviewer="op60", evidence_hash="ev",
                now=clk.t + 7200)
        self.assertTrue(row63["was_overdue"])
        self.assertTrue(row63["still_overdue"])
        self.assertEqual(row63["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op61", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op60", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row64 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
            "x1", supervisor="op61", evidence_hash="ev",
            now=clk.t + 7200)
        self.assertTrue(row64["was_overdue"])
        self.assertTrue(row64["still_overdue"])
        self.assertEqual(row64["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op62", evidence_hash="ev",
                now=clk.t + 7200)

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op61", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row65 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
            "x1", reviewer="op62", evidence_hash="ev",
                now=clk.t + 7200)
        self.assertTrue(row65["was_overdue"])
        self.assertTrue(row65["still_overdue"])
        self.assertEqual(row65["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op63", evidence_hash="ev",
                now=clk.t + 7200)

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op62", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row66 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
            "x1", supervisor="op63", evidence_hash="ev",
            now=clk.t + 7200)
        self.assertTrue(row66["was_overdue"])
        self.assertTrue(row66["still_overdue"])
        self.assertEqual(row66["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op64", evidence_hash="ev",
                now=clk.t + 7200)

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op63", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row67 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
            "x1", reviewer="op64", evidence_hash="ev",
                now=clk.t + 7200)
        self.assertTrue(row67["was_overdue"])
        self.assertTrue(row67["still_overdue"])
        self.assertEqual(row67["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op65", evidence_hash="ev",
                now=clk.t + 7200)

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op64", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row68 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
            "x1", supervisor="op65", evidence_hash="ev",
            now=clk.t + 7200)
        self.assertTrue(row68["was_overdue"])
        self.assertTrue(row68["still_overdue"])
        self.assertEqual(row68["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op66", evidence_hash="ev",
                now=clk.t + 7200)

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op65", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row69 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
            "x1", reviewer="op66", evidence_hash="ev",
                now=clk.t + 7200)
        self.assertTrue(row69["was_overdue"])
        self.assertTrue(row69["still_overdue"])
        self.assertEqual(row69["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op67", evidence_hash="ev",
                now=clk.t + 7200)

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op66", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row70 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
            "x1", supervisor="op67", evidence_hash="ev",
            now=clk.t + 7200)
        self.assertTrue(row70["was_overdue"])
        self.assertTrue(row70["still_overdue"])
        self.assertEqual(row70["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op68", evidence_hash="ev",
                now=clk.t + 7200)

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op67", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row71 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
            "x1", reviewer="op68", evidence_hash="ev",
                now=clk.t + 7200)
        self.assertTrue(row71["was_overdue"])
        self.assertTrue(row71["still_overdue"])
        self.assertEqual(row71["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op69", evidence_hash="ev",
                now=clk.t + 7200)


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op68", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row72 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
            "x1", supervisor="op69", evidence_hash="ev",
            now=clk.t + 7200)
        self.assertTrue(row72["was_overdue"])
        self.assertTrue(row72["still_overdue"])
        self.assertEqual(row72["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op70", evidence_hash="ev",
                now=clk.t + 7200)

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row73 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
            "x1", reviewer="op70", evidence_hash="ev",
                now=clk.t + 7200)
        self.assertTrue(row73["was_overdue"])
        self.assertTrue(row73["still_overdue"])
        self.assertEqual(row73["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op71", evidence_hash="ev",
                now=clk.t + 7200)


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op70", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row74 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
            "x1", supervisor="op71", evidence_hash="ev",
            now=clk.t + 7200)
        self.assertTrue(row74["was_overdue"])
        self.assertTrue(row74["still_overdue"])
        self.assertEqual(row74["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op72", evidence_hash="ev",
                now=clk.t + 7200)

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op71", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row75 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
            "x1", reviewer="op72", evidence_hash="ev",
                now=clk.t + 7200)
        self.assertTrue(row75["was_overdue"])
        self.assertTrue(row75["still_overdue"])
        self.assertEqual(row75["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op73", evidence_hash="ev",
                now=clk.t + 7200)

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op72", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row76 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
            "x1", supervisor="op73", evidence_hash="ev",
            now=clk.t + 7200)
        self.assertTrue(row76["was_overdue"])
        self.assertTrue(row76["still_overdue"])
        self.assertEqual(row76["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op74", evidence_hash="ev",
                now=clk.t + 7200)

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op73", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row77 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
            "x1", reviewer="op74", evidence_hash="ev",
                now=clk.t + 7200)
        self.assertTrue(row77["was_overdue"])
        self.assertTrue(row77["still_overdue"])
        self.assertEqual(row77["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op75", evidence_hash="ev",
                now=clk.t + 7200)


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op74", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row78 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
            "x1", supervisor="op75", evidence_hash="ev",
            now=clk.t + 7200)
        self.assertTrue(row78["was_overdue"])
        self.assertTrue(row78["still_overdue"])
        self.assertEqual(row78["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op76", evidence_hash="ev",
                now=clk.t + 7200)


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op75", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row79 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
            "x1", reviewer="op76", evidence_hash="ev",
                now=clk.t + 7200)
        self.assertTrue(row79["was_overdue"])
        self.assertTrue(row79["still_overdue"])
        self.assertEqual(row79["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op77", evidence_hash="ev",
                now=clk.t + 7200)


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op76", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row80 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
            "x1", supervisor="op77", evidence_hash="ev",
            now=clk.t + 7200)
        self.assertTrue(row80["was_overdue"])
        self.assertTrue(row80["still_overdue"])
        self.assertEqual(row80["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op78", evidence_hash="ev",
                now=clk.t + 7200)


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op77", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row81 = out.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
            "x1", reviewer="op78", evidence_hash="ev",
                now=clk.t + 7200)
        self.assertTrue(row81["was_overdue"])
        self.assertTrue(row81["still_overdue"])
        self.assertEqual(row81["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op79", evidence_hash="ev",
                now=clk.t + 7200)


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op78", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row82 = out.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
            "x1", supervisor="op79", evidence_hash="ev",
            now=clk.t + 7200)
        self.assertTrue(row82["was_overdue"])
        self.assertTrue(row82["still_overdue"])
        self.assertEqual(row82["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op80", evidence_hash="ev",
                now=clk.t + 7200)


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op79", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row83 = out.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
            "x1", reviewer="op80", evidence_hash="ev",
                now=clk.t + 7200)
        self.assertTrue(row83["was_overdue"])
        self.assertTrue(row83["still_overdue"])
        self.assertEqual(row83["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op81", evidence_hash="ev",
                now=clk.t + 7200)


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op80", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row84 = out.base.base.base.base.base.base.base.base.base.supervise_extension_review(
            "x1", supervisor="op81", evidence_hash="ev",
            now=clk.t + 7200)
        self.assertTrue(row84["was_overdue"])
        self.assertTrue(row84["still_overdue"])
        self.assertEqual(row84["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op82", evidence_hash="ev",
                now=clk.t + 7200)


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op81", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row85 = out.base.base.base.base.base.base.base.base.review_extension_supervision(
            "x1", reviewer="op82", evidence_hash="ev",
                now=clk.t + 7200)
        self.assertTrue(row85["was_overdue"])
        self.assertTrue(row85["still_overdue"])
        self.assertEqual(row85["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op83", evidence_hash="ev",
                now=clk.t + 7200)


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op82", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row86 = out.base.base.base.base.base.base.base.supervise_extension_review(
            "x1", supervisor="op83", evidence_hash="ev",
            now=clk.t + 7200)
        self.assertTrue(row86["was_overdue"])
        self.assertTrue(row86["still_overdue"])
        self.assertEqual(row86["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op84", evidence_hash="ev",
                now=clk.t + 7200)


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op83", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row87 = out.base.base.base.base.base.base.review_extension_supervision(
            "x1", reviewer="op84", evidence_hash="ev",
                now=clk.t + 7200)
        self.assertTrue(row87["was_overdue"])
        self.assertTrue(row87["still_overdue"])
        self.assertEqual(row87["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op85", evidence_hash="ev",
                now=clk.t + 7200)


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op84", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row88 = out.base.base.base.base.base.supervise_extension_review(
            "x1", supervisor="op85", evidence_hash="ev",
            now=clk.t + 7200)
        self.assertTrue(row88["was_overdue"])
        self.assertTrue(row88["still_overdue"])
        self.assertEqual(row88["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.supervise_extension_review(
                "x1", supervisor="op86", evidence_hash="ev",
                now=clk.t + 7200)



        with self.assertRaises(PermissionError):
            out.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op85", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.base.review_extension_supervision(
                "x1", reviewer="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row89 = out.base.base.base.base.review_extension_supervision(
            "x1", reviewer="op86", evidence_hash="ev",
                now=clk.t + 7200)
        self.assertTrue(row89["was_overdue"])
        self.assertTrue(row89["still_overdue"])
        self.assertEqual(row89["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.base.review_extension_supervision(
                "x1", reviewer="op87", evidence_hash="ev",
                now=clk.t + 7200)


        with self.assertRaises(PermissionError):
            out.base.base.base.supervise_extension_review(
                "x1", supervisor="op86", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.base.supervise_extension_review(
                "x1", supervisor="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row90 = out.base.base.base.supervise_extension_review(
            "x1", supervisor="op87", evidence_hash="ev",
            now=clk.t + 7200)
        self.assertTrue(row90["was_overdue"])
        self.assertTrue(row90["still_overdue"])
        self.assertEqual(row90["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.base.supervise_extension_review(
                "x1", supervisor="op88", evidence_hash="ev",
                now=clk.t + 7200)


        with self.assertRaises(PermissionError):
            out.base.base.review_extension_supervision(
                "x1", reviewer="op87", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.base.review_extension_supervision(
                "x1", reviewer="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row91 = out.base.base.review_extension_supervision(
            "x1", reviewer="op88", evidence_hash="ev",
                now=clk.t + 7200)
        self.assertTrue(row91["was_overdue"])
        self.assertTrue(row91["still_overdue"])
        self.assertEqual(row91["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.base.review_extension_supervision(
                "x1", reviewer="op89", evidence_hash="ev",
                now=clk.t + 7200)


        with self.assertRaises(PermissionError):
            out.base.supervise_extension_review(
                "x1", supervisor="op88", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.base.supervise_extension_review(
                "x1", supervisor="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row92 = out.base.supervise_extension_review(
            "x1", supervisor="op89", evidence_hash="ev",
            now=clk.t + 7200)
        self.assertTrue(row92["was_overdue"])
        self.assertTrue(row92["still_overdue"])
        self.assertEqual(row92["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.base.supervise_extension_review(
                "x1", supervisor="op90", evidence_hash="ev",
                now=clk.t + 7200)


        with self.assertRaises(PermissionError):
            out.review_extension_supervision(
                "x1", reviewer="op89", evidence_hash="ev",
                now=clk.t + 7200)
        with self.assertRaises(PermissionError):
            out.review_extension_supervision(
                "x1", reviewer="bot", evidence_hash="ev",
                now=clk.t + 7200, actor_kind="ai")
        row93 = out.review_extension_supervision(
            "x1", reviewer="op90", evidence_hash="ev",
                now=clk.t + 7200)
        self.assertTrue(row93["was_overdue"])
        self.assertTrue(row93["still_overdue"])
        self.assertEqual(row93["verdict"], "不过")
        with self.assertRaises(ValueError):
            out.review_extension_supervision(
                "x1", reviewer="op91", evidence_hash="ev",
                now=clk.t + 7200)

    def test_amount_review_supervision_no_activation(self):
        out, _ = make93()
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op48", evidence_hash="ev")
        b = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op30", evidence_hash="ev")
        b.gov.register_amount_decision(
            "d1", proposer="op1", approver="op2", evidence_hash="ev")
        b.closeout.review_amount_decision(
            "d1", reviewer="op3", evidence_hash="ev")
        b.assurance.add_amount_followup("d1", actor="op1",
                                        title_hash="th")
        b.assurance.close_amount_followup("d1", actor="op2",
                                          evidence_hash="ev")
        b.supervision.review_amount_followup(
            "d1", reviewer="op4", evidence_hash="ev")
        b.oversight.supervise_amount_review(
            "d1", supervisor="op5", evidence_hash="ev")
        b.oversight_review.review_amount_supervision(
            "d1", reviewer="op6", evidence_hash="ev")
        b.closure_review.supervise_amount_closure(
            "d1", supervisor="op7", evidence_hash="ev")
        b.closure_supervision.review_amount_closure_supervision(
            "d1", reviewer="op8", evidence_hash="ev")
        b.closure_supervision_review. \
            supervise_amount_closure_review(
                "d1", supervisor="op9", evidence_hash="ev")
        b.closure_supervision_review_supervision. \
            review_amount_supervision(
                "d1", reviewer="op10", evidence_hash="ev")
        b.closure_supervision_review_supervision_review. \
            supervise_amount_review(
                "d1", supervisor="op11", evidence_hash="ev")
        b.closure_supervision_review_supervision_review_supervision.review_amount_supervision(
            "d1", reviewer="op12", evidence_hash="ev")
        b.closure_supervision_review_supervision_review_supervision_review.supervise_amount_review(
            "d1", supervisor="op13", evidence_hash="ev")
        b.base.base.base.base.base.base.base.review_amount_supervision(
            "d1", reviewer="op14", evidence_hash="ev")
        b.base.base.base.base.base.base.supervise_amount_review(
            "d1", supervisor="op15", evidence_hash="ev")
        b.base.base.base.base.base.review_amount_supervision(
            "d1", reviewer="op16", evidence_hash="ev")
        b.base.base.base.base.supervise_amount_review(
            "d1", supervisor="op17", evidence_hash="ev")
        b.base.base.base.review_amount_supervision(
            "d1", reviewer="op18", evidence_hash="ev")
        b.base.base.supervise_amount_review(
            "d1", supervisor="op19", evidence_hash="ev")
        b.base.review_amount_supervision(
            "d1", reviewer="op20", evidence_hash="ev")
        b.supervise_amount_review(
            "d1", supervisor="op21", evidence_hash="ev")
        out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
            "d1", reviewer="op22", evidence_hash="ev")
        out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
            "d1", supervisor="op23", evidence_hash="ev")
        out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
            "d1", reviewer="op24", evidence_hash="ev")
        out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
            "d1", supervisor="op25", evidence_hash="ev")
        out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
            "d1", reviewer="op26", evidence_hash="ev")
        out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
            "d1", supervisor="op27", evidence_hash="ev")
        out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
            "d1", reviewer="op28", evidence_hash="ev")
        out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
            "d1", supervisor="op29", evidence_hash="ev")
        for bad in ("op1", "op2", "op4", "op5", "op6", "op7",
                    "op8", "op9", "op10", "op11", "op12", "op13",
                    "op14", "op15", "op16", "op17", "op18",
                    "op19", "op20", "op21", "op22", "op23", "op24", "op25", "op26", "op27", "op28", "op29"):
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                    "d1", reviewer=bad, evidence_hash="ev")
        row = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
            "d1", reviewer="op30", evidence_hash="ev")
        self.assertIsNone(row["amount"])
        self.assertFalse(row["applied"])
        for bad in ("op1", "op2", "op4", "op5", "op6", "op7",
                    "op8", "op9", "op10", "op11", "op12", "op13",
                    "op14", "op15", "op16", "op17", "op18",
                    "op19", "op20", "op21", "op22", "op23", "op24", "op25", "op26",
                    "op27", "op28", "op29", "op30"):
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                    "d1", supervisor=bad, evidence_hash="ev")
        row33 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
            "d1", supervisor="op31", evidence_hash="ev")
        self.assertIsNone(row33["amount"])
        self.assertFalse(row33["applied"])
        for bad in ("op1", "op2", "op4", "op5", "op6", "op7",
                    "op8", "op9", "op10", "op11", "op12", "op13",
                    "op14", "op15", "op16", "op17", "op18",
                    "op19", "op20", "op21", "op22", "op23", "op24", "op25", "op26",
                    "op27", "op28", "op29", "op30", "op31"):
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                    "d1", reviewer=bad, evidence_hash="ev")
        row34 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
            "d1", reviewer="op32", evidence_hash="ev")
        self.assertIsNone(row34["amount"])
        self.assertFalse(row34["applied"])

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op32", evidence_hash="ev")
        row35 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
            "d1", supervisor="op33", evidence_hash="ev")
        self.assertIsNone(row35["amount"])
        self.assertFalse(row35["applied"])

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op33", evidence_hash="ev")
        row36 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
            "d1", reviewer="op34", evidence_hash="ev")
        self.assertIsNone(row36["amount"])
        self.assertFalse(row36["applied"])

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op34", evidence_hash="ev")
        row37 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
            "d1", supervisor="op35", evidence_hash="ev")
        self.assertIsNone(row37["amount"])
        self.assertFalse(row37["applied"])

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op35", evidence_hash="ev")
        row38 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
            "d1", reviewer="op36", evidence_hash="ev")
        self.assertIsNone(row38["amount"])
        self.assertFalse(row38["applied"])

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op36", evidence_hash="ev")
        row39 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
            "d1", supervisor="op37", evidence_hash="ev")
        self.assertIsNone(row39["amount"])
        self.assertFalse(row39["applied"])
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op37", evidence_hash="ev")
        row40 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
            "d1", reviewer="op38", evidence_hash="ev")
        self.assertIsNone(row40["amount"])
        self.assertFalse(row40["applied"])
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op38", evidence_hash="ev")
        row41 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
            "d1", supervisor="op39", evidence_hash="ev")
        self.assertIsNone(row41["amount"])
        self.assertFalse(row41["applied"])

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op39", evidence_hash="ev")
        row42 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
            "d1", reviewer="op40", evidence_hash="ev")
        self.assertIsNone(row42["amount"])
        self.assertFalse(row42["applied"])
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op40", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row43 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
            "d1", supervisor="op41", evidence_hash="ev")
        self.assertIsNone(row43["amount"])
        self.assertFalse(row43["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op42", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op41", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row44 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
            "d1", reviewer="op42", evidence_hash="ev")
        self.assertIsNone(row44["amount"])
        self.assertFalse(row44["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op43", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op42", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row45 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
            "d1", supervisor="op43", evidence_hash="ev")
        self.assertIsNone(row45["amount"])
        self.assertFalse(row45["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op44", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op43", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row46 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
            "d1", reviewer="op44", evidence_hash="ev")
        self.assertIsNone(row46["amount"])
        self.assertFalse(row46["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op45", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op44", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row47 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
            "d1", supervisor="op45", evidence_hash="ev")
        self.assertIsNone(row47["amount"])
        self.assertFalse(row47["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op46", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op45", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row48 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
            "d1", reviewer="op46", evidence_hash="ev")
        self.assertIsNone(row48["amount"])
        self.assertFalse(row48["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op47", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op46", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row49 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
            "d1", supervisor="op47", evidence_hash="ev")
        self.assertIsNone(row49["amount"])
        self.assertFalse(row49["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op48", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op47", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row50 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
            "d1", reviewer="op48", evidence_hash="ev")
        self.assertIsNone(row50["amount"])
        self.assertFalse(row50["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op49", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op48", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row51 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
            "d1", supervisor="op49", evidence_hash="ev")
        self.assertIsNone(row51["amount"])
        self.assertFalse(row51["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op50", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op49", evidence_hash="ev")
        row52 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
            "d1", reviewer="op50", evidence_hash="ev")
        self.assertIsNone(row52["amount"])
        self.assertFalse(row52["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op51", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op50", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row53 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
            "d1", supervisor="op51", evidence_hash="ev")
        self.assertIsNone(row53["amount"])
        self.assertFalse(row53["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op52", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op51", evidence_hash="ev")
        row54 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
            "d1", reviewer="op52", evidence_hash="ev")
        self.assertIsNone(row54["amount"])
        self.assertFalse(row54["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op53", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op52", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row55 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
            "d1", supervisor="op53", evidence_hash="ev")
        self.assertIsNone(row55["amount"])
        self.assertFalse(row55["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op54", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op53", evidence_hash="ev")
        row56 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
            "d1", reviewer="op54", evidence_hash="ev")
        self.assertIsNone(row56["amount"])
        self.assertFalse(row56["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op55", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op54", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row57 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
            "d1", supervisor="op55", evidence_hash="ev")
        self.assertIsNone(row57["amount"])
        self.assertFalse(row57["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op56", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op55", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row58 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
            "d1", reviewer="op56", evidence_hash="ev")
        self.assertIsNone(row58["amount"])
        self.assertFalse(row58["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op57", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op56", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row59 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
            "d1", supervisor="op57", evidence_hash="ev")
        self.assertIsNone(row59["amount"])
        self.assertFalse(row59["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op58", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op57", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row60 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
            "d1", reviewer="op58", evidence_hash="ev")
        self.assertIsNone(row60["amount"])
        self.assertFalse(row60["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op59", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op58", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row61 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
            "d1", supervisor="op59", evidence_hash="ev")
        self.assertIsNone(row61["amount"])
        self.assertFalse(row61["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op60", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op59", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row62 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
            "d1", reviewer="op60", evidence_hash="ev")
        self.assertIsNone(row62["amount"])
        self.assertFalse(row62["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op61", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op60", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row63 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
            "d1", supervisor="op61", evidence_hash="ev")
        self.assertIsNone(row63["amount"])
        self.assertFalse(row63["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op62", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op61", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row64 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
            "d1", reviewer="op62", evidence_hash="ev")
        self.assertIsNone(row64["amount"])
        self.assertFalse(row64["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op63", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op62", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row65 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
            "d1", supervisor="op63", evidence_hash="ev")
        self.assertIsNone(row65["amount"])
        self.assertFalse(row65["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op64", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op63", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row66 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
            "d1", reviewer="op64", evidence_hash="ev")
        self.assertIsNone(row66["amount"])
        self.assertFalse(row66["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op65", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op64", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row67 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
            "d1", supervisor="op65", evidence_hash="ev")
        self.assertIsNone(row67["amount"])
        self.assertFalse(row67["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op66", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op65", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row68 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
            "d1", reviewer="op66", evidence_hash="ev")
        self.assertIsNone(row68["amount"])
        self.assertFalse(row68["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op67", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op66", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row69 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
            "d1", supervisor="op67", evidence_hash="ev")
        self.assertIsNone(row69["amount"])
        self.assertFalse(row69["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op68", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op67", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row70 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
            "d1", reviewer="op68", evidence_hash="ev")
        self.assertIsNone(row70["amount"])
        self.assertFalse(row70["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op69", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op68", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row71 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
            "d1", supervisor="op69", evidence_hash="ev")
        self.assertIsNone(row71["amount"])
        self.assertFalse(row71["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op70", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op69", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row72 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
            "d1", reviewer="op70", evidence_hash="ev")
        self.assertIsNone(row72["amount"])
        self.assertFalse(row72["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op71", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row73 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
            "d1", supervisor="op71", evidence_hash="ev")
        self.assertIsNone(row73["amount"])
        self.assertFalse(row73["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op72", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op71", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row74 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
            "d1", reviewer="op72", evidence_hash="ev")
        self.assertIsNone(row74["amount"])
        self.assertFalse(row74["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op73", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op72", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row75 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
            "d1", supervisor="op73", evidence_hash="ev")
        self.assertIsNone(row75["amount"])
        self.assertFalse(row75["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op74", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op73", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row76 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
            "d1", reviewer="op74", evidence_hash="ev")
        self.assertIsNone(row76["amount"])
        self.assertFalse(row76["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op75", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op74", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row77 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
            "d1", supervisor="op75", evidence_hash="ev")
        self.assertIsNone(row77["amount"])
        self.assertFalse(row77["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op76", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op75", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row78 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
            "d1", reviewer="op76", evidence_hash="ev")
        self.assertIsNone(row78["amount"])
        self.assertFalse(row78["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op77", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op76", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row79 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
            "d1", supervisor="op77", evidence_hash="ev")
        self.assertIsNone(row79["amount"])
        self.assertFalse(row79["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op78", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op77", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row80 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
            "d1", reviewer="op78", evidence_hash="ev")
        self.assertIsNone(row80["amount"])
        self.assertFalse(row80["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op79", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op78", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row81 = out.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
            "d1", supervisor="op79", evidence_hash="ev")
        self.assertIsNone(row81["amount"])
        self.assertFalse(row81["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op80", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op79", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row82 = out.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
            "d1", reviewer="op80", evidence_hash="ev")
        self.assertIsNone(row82["amount"])
        self.assertFalse(row82["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op81", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op80", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row83 = out.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
            "d1", supervisor="op81", evidence_hash="ev")
        self.assertIsNone(row83["amount"])
        self.assertFalse(row83["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op82", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op81", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row84 = out.base.base.base.base.base.base.base.base.base.review_amount_supervision(
            "d1", reviewer="op82", evidence_hash="ev")
        self.assertIsNone(row84["amount"])
        self.assertFalse(row84["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op83", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op82", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row85 = out.base.base.base.base.base.base.base.base.supervise_amount_review(
            "d1", supervisor="op83", evidence_hash="ev")
        self.assertIsNone(row85["amount"])
        self.assertFalse(row85["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op84", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op83", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row86 = out.base.base.base.base.base.base.base.review_amount_supervision(
            "d1", reviewer="op84", evidence_hash="ev")
        self.assertIsNone(row86["amount"])
        self.assertFalse(row86["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op85", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op84", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row87 = out.base.base.base.base.base.base.supervise_amount_review(
            "d1", supervisor="op85", evidence_hash="ev")
        self.assertIsNone(row87["amount"])
        self.assertFalse(row87["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op86", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op85", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row88 = out.base.base.base.base.base.review_amount_supervision(
            "d1", reviewer="op86", evidence_hash="ev")
        self.assertIsNone(row88["amount"])
        self.assertFalse(row88["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.review_amount_supervision(
                "d1", reviewer="op87", evidence_hash="ev")



        with self.assertRaises(PermissionError):
            out.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op86", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.supervise_amount_review(
                "d1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row89 = out.base.base.base.base.supervise_amount_review(
            "d1", supervisor="op87", evidence_hash="ev")
        self.assertIsNone(row89["amount"])
        self.assertFalse(row89["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.supervise_amount_review(
                "d1", supervisor="op88", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.review_amount_supervision(
                "d1", reviewer="op87", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.review_amount_supervision(
                "d1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row90 = out.base.base.base.review_amount_supervision(
            "d1", reviewer="op88", evidence_hash="ev")
        self.assertIsNone(row90["amount"])
        self.assertFalse(row90["applied"])
        with self.assertRaises(ValueError):
            out.base.base.base.review_amount_supervision(
                "d1", reviewer="op89", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.supervise_amount_review(
                "d1", supervisor="op88", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.supervise_amount_review(
                "d1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row91 = out.base.base.supervise_amount_review(
            "d1", supervisor="op89", evidence_hash="ev")
        self.assertIsNone(row91["amount"])
        self.assertFalse(row91["applied"])
        with self.assertRaises(ValueError):
            out.base.base.supervise_amount_review(
                "d1", supervisor="op90", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.review_amount_supervision(
                "d1", reviewer="op89", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.review_amount_supervision(
                "d1", reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row92 = out.base.review_amount_supervision(
            "d1", reviewer="op90", evidence_hash="ev")
        self.assertIsNone(row92["amount"])
        self.assertFalse(row92["applied"])
        with self.assertRaises(ValueError):
            out.base.review_amount_supervision(
                "d1", reviewer="op91", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.supervise_amount_review(
                "d1", supervisor="op90", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.supervise_amount_review(
                "d1", supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row93 = out.supervise_amount_review(
            "d1", supervisor="op91", evidence_hash="ev")
        self.assertIsNone(row93["amount"])
        self.assertFalse(row93["applied"])
        with self.assertRaises(ValueError):
            out.supervise_amount_review(
                "d1", supervisor="op92", evidence_hash="ev")

    def test_handover_review_supervision_rhythm(self):
        out, clk = make93()
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op46", evidence_hash="ev")
        b = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base
        pack = b.closeout.handover_pack(clk.t)
        b.closeout.sign_handover(pack, from_op="op1", to_op="op2",
                                 pack_hash=pack["hash"])
        b.supervision.register_handover_disposition(
            actor="op1", evidence_hash="ev", interval_seconds=86400,
            now=clk.t + 90000)
        b.supervision.review_handover_disposition(
            0, reviewer="op2", evidence_hash="ev")
        b.oversight.supervise_handover_review(
            0, supervisor="op3", evidence_hash="ev")
        b.oversight_review.review_handover_supervision(
            0, reviewer="op4", evidence_hash="ev")
        b.closure_review.supervise_handover_closure(
            0, supervisor="op5", evidence_hash="ev")
        b.closure_supervision.review_handover_closure_supervision(
            0, reviewer="op6", evidence_hash="ev")
        b.closure_supervision_review. \
            supervise_handover_closure_review(
                0, supervisor="op7", evidence_hash="ev")
        b.closure_supervision_review_supervision. \
            review_handover_supervision(
                0, reviewer="op8", evidence_hash="ev")
        b.closure_supervision_review_supervision_review. \
            supervise_handover_review(
                0, supervisor="op9", evidence_hash="ev")
        b.closure_supervision_review_supervision_review_supervision.review_handover_supervision(
            0, reviewer="op10", evidence_hash="ev")
        b.closure_supervision_review_supervision_review_supervision_review.supervise_handover_review(
            0, supervisor="op11", evidence_hash="ev")
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op28", evidence_hash="ev")
        b.base.base.base.base.base.base.base.review_handover_supervision(
            0, reviewer="op12", evidence_hash="ev")
        b.base.base.base.base.base.base.supervise_handover_review(
            0, supervisor="op13", evidence_hash="ev")
        b.base.base.base.base.base.review_handover_supervision(
            0, reviewer="op14", evidence_hash="ev")
        b.base.base.base.base.supervise_handover_review(
            0, supervisor="op15", evidence_hash="ev")
        b.base.base.base.review_handover_supervision(
            0, reviewer="op16", evidence_hash="ev")
        b.base.base.supervise_handover_review(
            0, supervisor="op17", evidence_hash="ev")
        b.base.review_handover_supervision(
            0, reviewer="op18", evidence_hash="ev")
        b.supervise_handover_review(
            0, supervisor="op19", evidence_hash="ev")
        out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
            0, reviewer="op20", evidence_hash="ev")
        out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
            0, supervisor="op21", evidence_hash="ev")
        out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
            0, reviewer="op22", evidence_hash="ev")
        out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
            0, supervisor="op23", evidence_hash="ev")
        out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
            0, reviewer="op24", evidence_hash="ev")
        out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
            0, supervisor="op25", evidence_hash="ev")
        out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
            0, reviewer="op26", evidence_hash="ev")
        out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
            0, supervisor="op27", evidence_hash="ev")
        for bad in [f"op{i}" for i in range(1, 28)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                    0, reviewer=bad, evidence_hash="ev")
        row = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
            0, reviewer="op28", evidence_hash="ev")
        self.assertEqual(row["overdue_seconds"], 3600)
        self.assertFalse(row["auto_schedule"])
        rhythm = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.assurance.handover_rhythm(
            interval_seconds=86400, now=clk.t + 90000)
        self.assertEqual(rhythm["verdict"], "不过")
        for bad in [f"op{i}" for i in range(1, 29)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                    0, supervisor=bad, evidence_hash="ev")
        row33 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
            0, supervisor="op29", evidence_hash="ev")
        self.assertEqual(row33["overdue_seconds"], 3600)
        self.assertFalse(row33["auto_schedule"])
        self.assertFalse(row33["auto_claim"])
        for bad in [f"op{i}" for i in range(1, 30)]:
            with self.assertRaises(PermissionError):
                out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                    0, reviewer=bad, evidence_hash="ev")
        row34 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
            0, reviewer="op30", evidence_hash="ev")
        self.assertEqual(row34["overdue_seconds"], 3600)
        self.assertFalse(row34["auto_schedule"])
        self.assertFalse(row34["auto_claim"])
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op30", evidence_hash="ev")
        row35 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
            0, supervisor="op31", evidence_hash="ev")
        self.assertEqual(row35["overdue_seconds"], 3600)
        self.assertFalse(row35["auto_schedule"])
        self.assertFalse(row35["auto_claim"])

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op31", evidence_hash="ev")
        row36 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
            0, reviewer="op32", evidence_hash="ev")
        self.assertEqual(row36["overdue_seconds"], 3600)
        self.assertFalse(row36["auto_schedule"])
        self.assertFalse(row36["auto_claim"])

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op32", evidence_hash="ev")
        row37 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
            0, supervisor="op33", evidence_hash="ev")
        self.assertEqual(row37["overdue_seconds"], 3600)
        self.assertFalse(row37["auto_schedule"])
        self.assertFalse(row37["auto_claim"])

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op33", evidence_hash="ev")
        row38 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
            0, reviewer="op34", evidence_hash="ev")
        self.assertEqual(row38["overdue_seconds"], 3600)
        self.assertFalse(row38["auto_schedule"])
        self.assertFalse(row38["auto_claim"])

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op34", evidence_hash="ev")
        row39 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
            0, supervisor="op35", evidence_hash="ev")
        self.assertEqual(row39["overdue_seconds"], 3600)
        self.assertFalse(row39["auto_schedule"])
        self.assertFalse(row39["auto_claim"])
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op35", evidence_hash="ev")
        row40 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
            0, reviewer="op36", evidence_hash="ev")
        self.assertEqual(row40["overdue_seconds"], 3600)
        self.assertFalse(row40["auto_schedule"])
        self.assertFalse(row40["auto_claim"])
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op36", evidence_hash="ev")
        row41 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
            0, supervisor="op37", evidence_hash="ev")
        self.assertEqual(row41["overdue_seconds"], 3600)
        self.assertFalse(row41["auto_schedule"])
        self.assertFalse(row41["auto_claim"])

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op37", evidence_hash="ev")
        row42 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
            0, reviewer="op38", evidence_hash="ev")
        self.assertEqual(row42["overdue_seconds"], 3600)
        self.assertFalse(row42["auto_schedule"])
        self.assertFalse(row42["auto_claim"])
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op38", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row43 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
            0, supervisor="op39", evidence_hash="ev")
        self.assertEqual(row43["overdue_seconds"], 3600)
        self.assertFalse(row43["auto_schedule"])
        self.assertFalse(row43["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op40", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op39", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row44 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
            0, reviewer="op40", evidence_hash="ev")
        self.assertEqual(row44["overdue_seconds"], 3600)
        self.assertFalse(row44["auto_schedule"])
        self.assertFalse(row44["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op41", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op40", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row45 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
            0, supervisor="op41", evidence_hash="ev")
        self.assertEqual(row45["overdue_seconds"], 3600)
        self.assertFalse(row45["auto_schedule"])
        self.assertFalse(row45["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op42", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op41", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row46 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
            0, reviewer="op42", evidence_hash="ev")
        self.assertEqual(row46["overdue_seconds"], 3600)
        self.assertFalse(row46["auto_schedule"])
        self.assertFalse(row46["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op43", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op42", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row47 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
            0, supervisor="op43", evidence_hash="ev")
        self.assertEqual(row47["overdue_seconds"], 3600)
        self.assertFalse(row47["auto_schedule"])
        self.assertFalse(row47["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op44", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op43", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row48 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
            0, reviewer="op44", evidence_hash="ev")
        self.assertEqual(row48["overdue_seconds"], 3600)
        self.assertFalse(row48["auto_schedule"])
        self.assertFalse(row48["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op45", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op44", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row49 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
            0, supervisor="op45", evidence_hash="ev")
        self.assertEqual(row49["overdue_seconds"], 3600)
        self.assertFalse(row49["auto_schedule"])
        self.assertFalse(row49["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op46", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op45", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row50 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
            0, reviewer="op46", evidence_hash="ev")
        self.assertEqual(row50["overdue_seconds"], 3600)
        self.assertFalse(row50["auto_schedule"])
        self.assertFalse(row50["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op47", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op46", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row51 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
            0, supervisor="op47", evidence_hash="ev")
        self.assertEqual(row51["overdue_seconds"], 3600)
        self.assertFalse(row51["auto_schedule"])
        self.assertFalse(row51["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op48", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op47", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row52 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
            0, reviewer="op48", evidence_hash="ev")
        self.assertEqual(row52["overdue_seconds"], 3600)
        self.assertFalse(row52["auto_schedule"])
        self.assertFalse(row52["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op49", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op48", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row53 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
            0, supervisor="op49", evidence_hash="ev")
        self.assertEqual(row53["overdue_seconds"], 3600)
        self.assertFalse(row53["auto_schedule"])
        self.assertFalse(row53["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op50", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op49", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row54 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
            0, reviewer="op50", evidence_hash="ev")
        self.assertEqual(row54["overdue_seconds"], 3600)
        self.assertFalse(row54["auto_schedule"])
        self.assertFalse(row54["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op51", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op50", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row55 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
            0, supervisor="op51", evidence_hash="ev")
        self.assertEqual(row55["overdue_seconds"], 3600)
        self.assertFalse(row55["auto_schedule"])
        self.assertFalse(row55["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op52", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op51", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row56 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
            0, reviewer="op52", evidence_hash="ev")
        self.assertEqual(row56["overdue_seconds"], 3600)
        self.assertFalse(row56["auto_schedule"])
        self.assertFalse(row56["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op53", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op52", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row57 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
            0, supervisor="op53", evidence_hash="ev")
        self.assertEqual(row57["overdue_seconds"], 3600)
        self.assertFalse(row57["auto_schedule"])
        self.assertFalse(row57["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op54", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op53", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row58 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
            0, reviewer="op54", evidence_hash="ev")
        self.assertEqual(row58["overdue_seconds"], 3600)
        self.assertFalse(row58["auto_schedule"])
        self.assertFalse(row58["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op55", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op54", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row59 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
            0, supervisor="op55", evidence_hash="ev")
        self.assertEqual(row59["overdue_seconds"], 3600)
        self.assertFalse(row59["auto_schedule"])
        self.assertFalse(row59["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op56", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op55", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row60 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
            0, reviewer="op56", evidence_hash="ev")
        self.assertEqual(row60["overdue_seconds"], 3600)
        self.assertFalse(row60["auto_schedule"])
        self.assertFalse(row60["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op57", evidence_hash="ev")



        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op56", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row61 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
            0, supervisor="op57", evidence_hash="ev")
        self.assertEqual(row61["overdue_seconds"], 3600)
        self.assertFalse(row61["auto_schedule"])
        self.assertFalse(row61["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op58", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op57", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row62 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
            0, reviewer="op58", evidence_hash="ev")
        self.assertEqual(row62["overdue_seconds"], 3600)
        self.assertFalse(row62["auto_schedule"])
        self.assertFalse(row62["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op59", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op58", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row63 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
            0, supervisor="op59", evidence_hash="ev")
        self.assertEqual(row63["overdue_seconds"], 3600)
        self.assertFalse(row63["auto_schedule"])
        self.assertFalse(row63["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op60", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op59", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row64 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
            0, reviewer="op60", evidence_hash="ev")
        self.assertEqual(row64["overdue_seconds"], 3600)
        self.assertFalse(row64["auto_schedule"])
        self.assertFalse(row64["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op61", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op60", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row65 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
            0, supervisor="op61", evidence_hash="ev")
        self.assertEqual(row65["overdue_seconds"], 3600)
        self.assertFalse(row65["auto_schedule"])
        self.assertFalse(row65["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op62", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op61", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row66 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
            0, reviewer="op62", evidence_hash="ev")
        self.assertEqual(row66["overdue_seconds"], 3600)
        self.assertFalse(row66["auto_schedule"])
        self.assertFalse(row66["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op63", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op62", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row67 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
            0, supervisor="op63", evidence_hash="ev")
        self.assertEqual(row67["overdue_seconds"], 3600)
        self.assertFalse(row67["auto_schedule"])
        self.assertFalse(row67["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op64", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op63", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row68 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
            0, reviewer="op64", evidence_hash="ev")
        self.assertEqual(row68["overdue_seconds"], 3600)
        self.assertFalse(row68["auto_schedule"])
        self.assertFalse(row68["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op65", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op64", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row69 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
            0, supervisor="op65", evidence_hash="ev")
        self.assertEqual(row69["overdue_seconds"], 3600)
        self.assertFalse(row69["auto_schedule"])
        self.assertFalse(row69["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op66", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op65", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row70 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
            0, reviewer="op66", evidence_hash="ev")
        self.assertEqual(row70["overdue_seconds"], 3600)
        self.assertFalse(row70["auto_schedule"])
        self.assertFalse(row70["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op67", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op66", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row71 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
            0, supervisor="op67", evidence_hash="ev")
        self.assertEqual(row71["overdue_seconds"], 3600)
        self.assertFalse(row71["auto_schedule"])
        self.assertFalse(row71["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op68", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op67", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row72 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
            0, reviewer="op68", evidence_hash="ev")
        self.assertEqual(row72["overdue_seconds"], 3600)
        self.assertFalse(row72["auto_schedule"])
        self.assertFalse(row72["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op69", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row73 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
            0, supervisor="op69", evidence_hash="ev")
        self.assertEqual(row73["overdue_seconds"], 3600)
        self.assertFalse(row73["auto_schedule"])
        self.assertFalse(row73["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op70", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op69", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row74 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
            0, reviewer="op70", evidence_hash="ev")
        self.assertEqual(row74["overdue_seconds"], 3600)
        self.assertFalse(row74["auto_schedule"])
        self.assertFalse(row74["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op71", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op70", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row75 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
            0, supervisor="op71", evidence_hash="ev")
        self.assertEqual(row75["overdue_seconds"], 3600)
        self.assertFalse(row75["auto_schedule"])
        self.assertFalse(row75["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op72", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op71", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row76 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
            0, reviewer="op72", evidence_hash="ev")
        self.assertEqual(row76["overdue_seconds"], 3600)
        self.assertFalse(row76["auto_schedule"])
        self.assertFalse(row76["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op73", evidence_hash="ev")

        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op72", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row77 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
            0, supervisor="op73", evidence_hash="ev")
        self.assertEqual(row77["overdue_seconds"], 3600)
        self.assertFalse(row77["auto_schedule"])
        self.assertFalse(row77["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op74", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op73", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row78 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
            0, reviewer="op74", evidence_hash="ev")
        self.assertEqual(row78["overdue_seconds"], 3600)
        self.assertFalse(row78["auto_schedule"])
        self.assertFalse(row78["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op75", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op74", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row79 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
            0, supervisor="op75", evidence_hash="ev")
        self.assertEqual(row79["overdue_seconds"], 3600)
        self.assertFalse(row79["auto_schedule"])
        self.assertFalse(row79["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op76", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op75", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row80 = out.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
            0, reviewer="op76", evidence_hash="ev")
        self.assertEqual(row80["overdue_seconds"], 3600)
        self.assertFalse(row80["auto_schedule"])
        self.assertFalse(row80["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op77", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op76", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row81 = out.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
            0, supervisor="op77", evidence_hash="ev")
        self.assertEqual(row81["overdue_seconds"], 3600)
        self.assertFalse(row81["auto_schedule"])
        self.assertFalse(row81["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op78", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op77", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row82 = out.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
            0, reviewer="op78", evidence_hash="ev")
        self.assertEqual(row82["overdue_seconds"], 3600)
        self.assertFalse(row82["auto_schedule"])
        self.assertFalse(row82["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op79", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op78", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row83 = out.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
            0, supervisor="op79", evidence_hash="ev")
        self.assertEqual(row83["overdue_seconds"], 3600)
        self.assertFalse(row83["auto_schedule"])
        self.assertFalse(row83["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op80", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op79", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row84 = out.base.base.base.base.base.base.base.base.base.review_handover_supervision(
            0, reviewer="op80", evidence_hash="ev")
        self.assertEqual(row84["overdue_seconds"], 3600)
        self.assertFalse(row84["auto_schedule"])
        self.assertFalse(row84["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op81", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op80", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row85 = out.base.base.base.base.base.base.base.base.supervise_handover_review(
            0, supervisor="op81", evidence_hash="ev")
        self.assertEqual(row85["overdue_seconds"], 3600)
        self.assertFalse(row85["auto_schedule"])
        self.assertFalse(row85["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op82", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op81", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row86 = out.base.base.base.base.base.base.base.review_handover_supervision(
            0, reviewer="op82", evidence_hash="ev")
        self.assertEqual(row86["overdue_seconds"], 3600)
        self.assertFalse(row86["auto_schedule"])
        self.assertFalse(row86["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op83", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op82", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row87 = out.base.base.base.base.base.base.supervise_handover_review(
            0, supervisor="op83", evidence_hash="ev")
        self.assertEqual(row87["overdue_seconds"], 3600)
        self.assertFalse(row87["auto_schedule"])
        self.assertFalse(row87["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.base.supervise_handover_review(
                0, supervisor="op84", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op83", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.base.review_handover_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row88 = out.base.base.base.base.base.review_handover_supervision(
            0, reviewer="op84", evidence_hash="ev")
        self.assertEqual(row88["overdue_seconds"], 3600)
        self.assertFalse(row88["auto_schedule"])
        self.assertFalse(row88["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.base.review_handover_supervision(
                0, reviewer="op85", evidence_hash="ev")



        with self.assertRaises(PermissionError):
            out.base.base.base.base.supervise_handover_review(
                0, supervisor="op84", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.base.supervise_handover_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row89 = out.base.base.base.base.supervise_handover_review(
            0, supervisor="op85", evidence_hash="ev")
        self.assertEqual(row89["overdue_seconds"], 3600)
        self.assertFalse(row89["auto_schedule"])
        self.assertFalse(row89["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.base.supervise_handover_review(
                0, supervisor="op86", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.base.review_handover_supervision(
                0, reviewer="op85", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.base.review_handover_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row90 = out.base.base.base.review_handover_supervision(
            0, reviewer="op86", evidence_hash="ev")
        self.assertEqual(row90["overdue_seconds"], 3600)
        self.assertFalse(row90["auto_schedule"])
        self.assertFalse(row90["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.base.review_handover_supervision(
                0, reviewer="op87", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.base.supervise_handover_review(
                0, supervisor="op86", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.base.supervise_handover_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row91 = out.base.base.supervise_handover_review(
            0, supervisor="op87", evidence_hash="ev")
        self.assertEqual(row91["overdue_seconds"], 3600)
        self.assertFalse(row91["auto_schedule"])
        self.assertFalse(row91["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.base.supervise_handover_review(
                0, supervisor="op88", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.base.review_handover_supervision(
                0, reviewer="op87", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.base.review_handover_supervision(
                0, reviewer="bot", evidence_hash="ev",
                actor_kind="ai")
        row92 = out.base.review_handover_supervision(
            0, reviewer="op88", evidence_hash="ev")
        self.assertEqual(row92["overdue_seconds"], 3600)
        self.assertFalse(row92["auto_schedule"])
        self.assertFalse(row92["auto_claim"])
        with self.assertRaises(ValueError):
            out.base.review_handover_supervision(
                0, reviewer="op89", evidence_hash="ev")


        with self.assertRaises(PermissionError):
            out.supervise_handover_review(
                0, supervisor="op88", evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.supervise_handover_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row93 = out.supervise_handover_review(
            0, supervisor="op89", evidence_hash="ev")
        self.assertEqual(row93["overdue_seconds"], 3600)
        self.assertFalse(row93["auto_schedule"])
        self.assertFalse(row93["auto_claim"])
        with self.assertRaises(ValueError):
            out.supervise_handover_review(
                0, supervisor="op90", evidence_hash="ev")

    def test_pack_pending_no_fake_zero(self):
        out, clk = make93()
        pack = getattr(out, PACK)(clk.t)
        self.assertEqual(pack["verdict"], "待补")
        self.assertIsNone(pack["amount"])
        self.assertFalse(pack["ai_final_money"])
        self.assertFalse(pack["ai_final_penalty"])
        ticket(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base, clk)
        pack = getattr(out, PACK)(clk.t)
        self.assertNotIn("超时", json.dumps(pack,
                                            ensure_ascii=False))

    def test_pack_fail_priority(self):
        out, clk = make93()
        late_scan_reviewed92(out, clk)
        pack = getattr(out, PACK)(clk.t)
        self.assertEqual(
            pack["items"]["unsupervised_scan_reviews"], "不过")
        self.assertEqual(pack["verdict"], "不过")
        out.supervise_scan_review(
            0, supervisor="op89", evidence_hash="ev")
        pack = getattr(out, PACK)(clk.t)
        self.assertEqual(
            pack["items"]["unsupervised_scan_reviews"], "过")

    def test_capacity_and_base_reachable(self):
        out, clk = make93()
        self.assertEqual(out.capacity_budget()["verdict"], "待补")
        budget = out.capacity_budget(tickets_per_day=100,
                                     sync_scans_per_day=24)
        self.assertIn("verdict", budget)
        pack = getattr(out, PACK)(clk.t)
        self.assertIn(
            "closure_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_review_review_review_review_review_review_review_review_review_review_review_review_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review",
            pack)
        self.assertIsNone(pack["amount"])

    def test_checkpoint_restore_tamper_drain(self):
        out, clk = make93()
        late_scan_reviewed92(out, clk)
        out.supervise_scan_review(
            0, supervisor="op89", evidence_hash="ev")
        blob = out.checkpoint()
        out.scan_supervisions.clear()
        restored = Cls.restore(
            blob, commons=out.bridge.eco,
            service=out.bridge.svc, clock=clk)
        self.assertEqual(len(restored.scan_supervisions), 1)
        self.assertEqual(restored.unsupervised_scan_reviews(), [])
        self.assertTrue(restored.verify_audit())
        rows, cursor = restored.drain_audit()
        self.assertTrue(rows)
        self.assertTrue(all(r["event_id"].startswith(
            "eco-service93:") for r in rows))
        rows2, _ = restored.drain_audit(cursor)
        self.assertEqual(rows2, [])
        snap = json.loads(blob)
        snap["state"]["seq"] = 999
        with self.assertRaises(ValueError):
            Cls.restore(json.dumps(snap), commons=out.bridge.eco,
                        service=out.bridge.svc, clock=clk)

    def test_dispute_flow_guard_amount_none(self):
        out, clk = make93()
        t = ticket(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base, clk)
        self.assertIsNotNone(t["link_id"])
        pack = getattr(out, PACK)(clk.t)
        self.assertIsNone(pack["amount"])
        self.assertFalse(pack["ai_final_money"])

    def test_audit_chain(self):
        out, clk = make93()
        late_scan_reviewed92(out, clk)
        out.supervise_scan_review(
            0, supervisor="op89", evidence_hash="ev")
        self.assertTrue(out.verify_audit())
        self.assertTrue(out.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.base.verify_audit())



if __name__ == "__main__":
    unittest.main()
