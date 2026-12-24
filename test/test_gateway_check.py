"""gateway_check 测试：reachable/unreachable/manifest 互证/新鲜度/CLI。"""
import json, subprocess, sys, tempfile, unittest
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from gateway_check import check_gateway

AS_OF = datetime(2026, 12, 24, 10, 30, tzinfo=timezone.utc)


def reachable(**kw):
    r = {"checked_at": "2026-12-24T10:00:00+00:00",
         "status": "reachable", "gateway_version": "2.23.0",
         "source": "probe", "http_status": 200,
         "probe_method": "GET", "latency_ms": 120,
         "error_kind": None, "note": "probe ok"}
    r.update(kw)
    return r


def unreachable(**kw):
    r = {"checked_at": "2026-12-24T10:00:00+00:00",
         "status": "unreachable", "gateway_version": None,
         "source": "unreachable", "http_status": None,
         "probe_method": "GET", "latency_ms": None,
         "error_kind": "timeout", "note": "unreachable 不猜"}
    r.update(kw)
    return r


class GatewayCheckTest(unittest.TestCase):
    def test_reachable_ok_and_manifest_match(self):
        m = {"gateway_version": "2.23.0",
             "gateway_version_source": "probe"}
        r = check_gateway(reachable(), m, "2.23.0", AS_OF, 2)
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["gateway_version"], "2.23.0")

    def test_unreachable_ok_and_manifest_marked(self):
        m = {"gateway_version": None,
             "gateway_version_source": "unreachable"}
        self.assertTrue(check_gateway(unreachable(), m)["ok"])

    def test_unreachable_must_not_guess_version(self):
        r = check_gateway(unreachable(gateway_version="2.23.0"))
        self.assertFalse(r["ok"])

    def test_reachable_needs_probe_source_and_200(self):
        self.assertFalse(check_gateway(reachable(source="cache"))["ok"])
        self.assertFalse(check_gateway(reachable(http_status=503))["ok"])
        self.assertFalse(check_gateway(reachable(gateway_version=None))["ok"])

    def test_write_method_and_secret_field_rejected_no_echo(self):
        self.assertFalse(check_gateway(reachable(probe_method="POST"))["ok"])
        r = check_gateway(reachable(api_key="SECRETVALUE"))
        self.assertFalse(r["ok"])
        self.assertNotIn("SECRETVALUE", json.dumps(r))

    def test_manifest_mismatch_is_drift(self):
        r = check_gateway(reachable(),
                          {"gateway_version": "2.22.0",
                           "gateway_version_source": "probe"})
        self.assertFalse(r["ok"])
        self.assertTrue(r["drift"])
        r2 = check_gateway(unreachable(),
                           {"gateway_version": "2.23.0",
                            "gateway_version_source": "probe"})
        self.assertTrue(r2["drift"])

    def test_expected_version_drift(self):
        r = check_gateway(reachable(), expected_version="2.24.0")
        self.assertFalse(r["ok"])
        self.assertTrue(r["drift"])

    def test_freshness_and_future(self):
        old = reachable(checked_at="2026-12-24T05:00:00+00:00")
        self.assertFalse(check_gateway(old, as_of=AS_OF,
                                       max_age_hours=2)["ok"])
        future = reachable(checked_at="2026-12-24T11:00:00+00:00")
        self.assertTrue(check_gateway(future, as_of=AS_OF)["drift"])
        naive = reachable(checked_at="2026-12-24T10:00:00")
        self.assertFalse(check_gateway(naive)["ok"])

    def test_synthetic_never_counts(self):
        r = check_gateway(reachable(synthetic=True))
        self.assertFalse(r["ok"])
        self.assertTrue(r["synthetic_not_counted"])

    def test_cli_exit_codes(self):
        here = Path(__file__).parent
        with tempfile.TemporaryDirectory() as td:
            good = Path(td) / "r.json"
            good.write_text(json.dumps(reachable()))
            bad = Path(td) / "b.json"
            bad.write_text(json.dumps(unreachable(error_kind=None)))
            for path, code in ((good, 0), (bad, 1),
                               (Path(td) / "nope.json", 2)):
                p = subprocess.run(
                    [sys.executable, str(here / "gateway_check.py"),
                     str(path)], capture_output=True, text=True)
                self.assertEqual(p.returncode, code, p.stdout + p.stderr)


if __name__ == "__main__":
    unittest.main()
