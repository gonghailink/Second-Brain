import copy, json, subprocess, sys, unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import user_agent_check as dc

def run(**kw):
    r = {"run_id": "semantic-user-agent-1", "case_ref": "user agent cohort alpha",
         "measured_at": "2026-12-25T01:50:00+08:00",
         "cohort_hash": "a" * 64, "status": "completed", "reason": None,
         "identified_sources": 40, "fetched_identified": 40,
         "named_bot_sources": 25, "aaanamed_bot_sources": 15,
         "impersonation_attempts": 30, "rejected_impersonation": 30,
         "declared_unidentified_rate": 0.0,
         "declared_impersonation_accepted_rate": 0.0,
         "unidentified_target": 0.05, "impersonation_accepted_target": 0.0,
         "spoofed_accepted": 0, "meets_target": True}
    r.update(kw)
    return r

def data(runs, **kw):
    d = {"item": "semantic_contrast100", "price": None,
         "flips_true_number": False, "true_number": "0/68",
         "runs": runs}
    d.update(kw)
    return d

class UserAgentCheckTest(unittest.TestCase):
    def test_valid_meets(self):
        self.assertEqual(dc.validate(data([run()]))["verdict"], "valid")

    def test_empty_no_record(self):
        r = dc.validate(data([]))
        self.assertEqual(r["verdict"], "no_user_agent_record")
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/68")
        self.assertIsNone(r["price"])

    def test_unidentified_rate_derived(self):
        r = run(fetched_identified=36, declared_unidentified_rate=0.0,
                meets_target=False)
        self.assertEqual(dc.validate(data([r]))["verdict"], "invalid")
        r["declared_unidentified_rate"] = 0.1
        self.assertEqual(dc.validate(data([r]))["verdict"], "valid")

    def test_impersonation_accepted_rate_derived(self):
        r = run(rejected_impersonation=27, declared_impersonation_accepted_rate=0.0,
                meets_target=False)
        self.assertEqual(dc.validate(data([r]))["verdict"], "invalid")
        r["declared_impersonation_accepted_rate"] = 0.1
        self.assertEqual(dc.validate(data([r]))["verdict"], "valid")

    def test_named_contact_both_positive_and_sum(self):
        self.assertEqual(dc.validate(data([run(aaanamed_bot_sources=0,
            named_bot_sources=40)]))["verdict"], "invalid")
        self.assertEqual(dc.validate(data([run(named_bot_sources=24)]))["verdict"],
                         "invalid")

    def test_spoofed_blocks_meets(self):
        r = run(spoofed_accepted=1)
        self.assertEqual(dc.validate(data([r]))["verdict"], "invalid")
        r["meets_target"] = False
        self.assertEqual(dc.validate(data([r]))["verdict"], "valid")

    def test_spoofed_exceeds_identified(self):
        r = run(spoofed_accepted=41, meets_target=False)
        self.assertEqual(dc.validate(data([r]))["verdict"], "invalid")

    def test_hiding_rejected(self):
        self.assertEqual(dc.validate(data([run(meets_target=False)]))["verdict"],
                         "invalid")

    def test_small_sample_cannot_meet(self):
        r = run(identified_sources=10, fetched_identified=10, named_bot_sources=6,
                aaanamed_bot_sources=4)
        self.assertEqual(dc.validate(data([r]))["verdict"], "invalid")
        r["meets_target"] = False
        self.assertEqual(dc.validate(data([r]))["verdict"], "valid")

    def test_bool_not_int(self):
        self.assertEqual(dc.validate(data([run(identified_sources=True)]))["verdict"],
                         "invalid")

    def test_exceeds_class(self):
        self.assertEqual(dc.validate(data([run(fetched_identified=41)]))["verdict"],
                         "invalid")
        self.assertEqual(dc.validate(data([run(rejected_impersonation=31)]))["verdict"],
                         "invalid")

    def test_failed_attention(self):
        r = run(status="failed", reason="identity fixture unreachable in sandbox")
        for f in ("identified_sources", "fetched_identified", "named_bot_sources",
                  "aaanamed_bot_sources", "impersonation_attempts", "rejected_impersonation",
                  "declared_unidentified_rate",
                  "declared_impersonation_accepted_rate", "unidentified_target",
                  "impersonation_accepted_target", "spoofed_accepted",
                  "meets_target"):
            r[f] = None
        out = dc.validate(data([r]))
        self.assertEqual(out["verdict"], "user_agent_attention")
        self.assertEqual(out["attention_ids"], ["semantic-user-agent-1"])

    def test_failed_metrics_must_null(self):
        r = run(status="skipped", reason="no identity fixture")
        self.assertEqual(dc.validate(data([r]))["verdict"], "invalid")

    def test_forbidden_fields(self):
        for f in ("user_agent_string", "ua_header", "fingerprint",
                  "spoofed_identity", "ua_token", "source_url",
                  "sealed_answer"):
            r = run(); r[f] = "x"
            self.assertEqual(dc.validate(data([r]))["verdict"], "invalid", f)

    def test_duplicate_cohort_and_ref(self):
        r2 = run(run_id="semantic-user-agent-2")
        self.assertEqual(dc.validate(data([run(), r2]))["verdict"], "invalid")

    def test_time_backwards_and_no_tz(self):
        r2 = run(run_id="semantic-user-agent-2", case_ref="user agent cohort beta",
                 cohort_hash="b" * 64,
                 measured_at="2026-12-25T01:40:00+08:00")
        self.assertEqual(dc.validate(data([run(), r2]))["verdict"], "invalid")
        r3 = run(measured_at="2026-12-25T01:50:00")
        self.assertEqual(dc.validate(data([r3]))["verdict"], "invalid")

    def test_synthetic_price_flips(self):
        self.assertEqual(dc.validate(data([run()], synthetic=True))["verdict"],
                         "invalid")
        self.assertEqual(dc.validate(data([run()], price=1))["verdict"],
                         "invalid")
        self.assertEqual(dc.validate(data([run()],
            flips_true_number=True))["verdict"], "invalid")
        self.assertEqual(dc.validate(data([run()],
            true_number="1/68"))["verdict"], "invalid")

    def test_declared_counts_and_hash(self):
        runs = [run()]
        d = data(runs, declared_counts={"completed": 1, "total": 1},
                 user_agent_hash=dc.user_agent_hash(runs))
        self.assertEqual(dc.validate(d)["verdict"], "valid")
        d2 = copy.deepcopy(d); d2["declared_counts"]["total"] = 2
        self.assertEqual(dc.validate(d2)["verdict"], "invalid")
        d3 = copy.deepcopy(d); d3["user_agent_hash"] = "0" * 64
        self.assertEqual(dc.validate(d3)["verdict"], "invalid")

    def test_placeholder_ref(self):
        self.assertEqual(dc.validate(data([run(case_ref="todo")]))["verdict"],
                         "invalid")

    def test_no_network_imports(self):
        src = Path(dc.__file__).read_text()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn(bad, src)

    def test_cli_dry_run(self):
        p = subprocess.run([sys.executable, "-B", dc.__file__],
                           capture_output=True, text=True)
        self.assertEqual(p.returncode, 1)
        out = json.loads(p.stdout)
        self.assertEqual(out["verdict"], "no_user_agent_record")
        self.assertFalse(out["flips_true_number"])

if __name__ == "__main__":
    unittest.main()
