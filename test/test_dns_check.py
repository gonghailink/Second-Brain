import copy, json, subprocess, sys, unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import dns_check as dc

def run(**kw):
    r = {"run_id": "semantic-dns-1", "case_ref": "dns cohort alpha",
         "measured_at": "2026-12-25T01:50:00+08:00",
         "cohort_hash": "a" * 64, "status": "completed", "reason": None,
         "public_sources": 40, "resolved_correctly": 40,
         "a_sources": 25, "aaaa_sources": 15,
         "private_sources": 30, "rejected_private": 30,
         "declared_unresolved_rate": 0.0,
         "declared_private_accepted_rate": 0.0,
         "unresolved_target": 0.05, "private_accepted_target": 0.0,
         "rebinding_accepted": 0, "meets_target": True}
    r.update(kw)
    return r

def data(runs, **kw):
    d = {"item": "semantic_contrast100", "price": None,
         "flips_true_number": False, "true_number": "0/68",
         "runs": runs}
    d.update(kw)
    return d

class DnsCheckTest(unittest.TestCase):
    def test_valid_meets(self):
        self.assertEqual(dc.validate(data([run()]))["verdict"], "valid")

    def test_empty_no_record(self):
        r = dc.validate(data([]))
        self.assertEqual(r["verdict"], "no_dns_record")
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/68")
        self.assertIsNone(r["price"])

    def test_unresolved_rate_derived(self):
        r = run(resolved_correctly=36, declared_unresolved_rate=0.0,
                meets_target=False)
        self.assertEqual(dc.validate(data([r]))["verdict"], "invalid")
        r["declared_unresolved_rate"] = 0.1
        self.assertEqual(dc.validate(data([r]))["verdict"], "valid")

    def test_private_accepted_rate_derived(self):
        r = run(rejected_private=27, declared_private_accepted_rate=0.0,
                meets_target=False)
        self.assertEqual(dc.validate(data([r]))["verdict"], "invalid")
        r["declared_private_accepted_rate"] = 0.1
        self.assertEqual(dc.validate(data([r]))["verdict"], "valid")

    def test_a_aaaa_both_positive_and_sum(self):
        self.assertEqual(dc.validate(data([run(aaaa_sources=0,
            a_sources=40)]))["verdict"], "invalid")
        self.assertEqual(dc.validate(data([run(a_sources=24)]))["verdict"],
                         "invalid")

    def test_rebinding_blocks_meets(self):
        r = run(rebinding_accepted=1)
        self.assertEqual(dc.validate(data([r]))["verdict"], "invalid")
        r["meets_target"] = False
        self.assertEqual(dc.validate(data([r]))["verdict"], "valid")

    def test_rebinding_exceeds_public(self):
        r = run(rebinding_accepted=41, meets_target=False)
        self.assertEqual(dc.validate(data([r]))["verdict"], "invalid")

    def test_hiding_rejected(self):
        self.assertEqual(dc.validate(data([run(meets_target=False)]))["verdict"],
                         "invalid")

    def test_small_sample_cannot_meet(self):
        r = run(public_sources=10, resolved_correctly=10, a_sources=6,
                aaaa_sources=4)
        self.assertEqual(dc.validate(data([r]))["verdict"], "invalid")
        r["meets_target"] = False
        self.assertEqual(dc.validate(data([r]))["verdict"], "valid")

    def test_bool_not_int(self):
        self.assertEqual(dc.validate(data([run(public_sources=True)]))["verdict"],
                         "invalid")

    def test_exceeds_class(self):
        self.assertEqual(dc.validate(data([run(resolved_correctly=41)]))["verdict"],
                         "invalid")
        self.assertEqual(dc.validate(data([run(rejected_private=31)]))["verdict"],
                         "invalid")

    def test_failed_attention(self):
        r = run(status="failed", reason="resolver unreachable in sandbox")
        for f in ("public_sources", "resolved_correctly", "a_sources",
                  "aaaa_sources", "private_sources", "rejected_private",
                  "declared_unresolved_rate",
                  "declared_private_accepted_rate", "unresolved_target",
                  "private_accepted_target", "rebinding_accepted",
                  "meets_target"):
            r[f] = None
        out = dc.validate(data([r]))
        self.assertEqual(out["verdict"], "dns_attention")
        self.assertEqual(out["attention_ids"], ["semantic-dns-1"])

    def test_failed_metrics_must_null(self):
        r = run(status="skipped", reason="no resolver fixture")
        self.assertEqual(dc.validate(data([r]))["verdict"], "invalid")

    def test_forbidden_fields(self):
        for f in ("hostname", "ip_address", "resolved_ip", "nameserver",
                  "dns_token", "source_url", "sealed_answer"):
            r = run(); r[f] = "x"
            self.assertEqual(dc.validate(data([r]))["verdict"], "invalid", f)

    def test_duplicate_cohort_and_ref(self):
        r2 = run(run_id="semantic-dns-2")
        self.assertEqual(dc.validate(data([run(), r2]))["verdict"], "invalid")

    def test_time_backwards_and_no_tz(self):
        r2 = run(run_id="semantic-dns-2", case_ref="dns cohort beta",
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
                 dns_hash=dc.dns_hash(runs))
        self.assertEqual(dc.validate(d)["verdict"], "valid")
        d2 = copy.deepcopy(d); d2["declared_counts"]["total"] = 2
        self.assertEqual(dc.validate(d2)["verdict"], "invalid")
        d3 = copy.deepcopy(d); d3["dns_hash"] = "0" * 64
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
        self.assertEqual(out["verdict"], "no_dns_record")
        self.assertFalse(out["flips_true_number"])

if __name__ == "__main__":
    unittest.main()
