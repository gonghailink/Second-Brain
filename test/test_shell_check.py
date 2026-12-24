import copy
import unittest

from shell_check import check, main

BASE = {
    "checked_at": "2026-12-24T22:28:00+08:00",
    "workflow": "ci.yml",
    "default_shell": "bash",
    "steps": [
        {"job_id": "test", "step_id": "build", "os": "linux",
         "shell": None, "run_present": True},
        {"job_id": "test", "step_id": "win", "os": "windows",
         "shell": "pwsh", "run_present": True},
        {"job_id": "test", "step_id": "checkout", "os": "linux",
         "shell": None, "run_present": False},
    ],
    "declared_step_count": 3, "declared_explicit_shell_count": 1,
    "synthetic": False, "price": None,
}


def variant(**kw):
    r = copy.deepcopy(BASE)
    r.update(kw)
    return r


def one(os_name="linux", shell="bash", run_present=True, **kw):
    step = {"job_id": "j", "step_id": "s", "os": os_name,
            "shell": shell, "run_present": run_present}
    return variant(steps=[step], declared_step_count=1,
                   declared_explicit_shell_count=None, **kw)


class ShellCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(BASE)
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"]); self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])
        self.assertEqual(r["effective_shells"], ["bash", "pwsh"])
        self.assertEqual(r["explicit_shell_count"], 1)

    def test_undeclared_shell_pending(self):
        r = check(one(shell=None, default_shell=None))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("shell_undeclared_os_default_not_evidence:j/s",
                      r["pending"])

    def test_inherits_default(self):
        self.assertEqual(check(one(shell=None))["verdict"], "ok")

    def test_cmd_powershell_windows_only(self):
        for shell in ("cmd", "powershell"):
            self.assertEqual(check(one("linux", shell))["verdict"], "invalid")
            self.assertEqual(check(one("windows", shell))["verdict"], "ok")

    def test_sh_not_on_windows(self):
        self.assertEqual(check(one("windows", "sh"))["verdict"], "invalid")
        self.assertEqual(check(one("macos", "sh"))["verdict"], "ok")

    def test_bash_pwsh_python_all_os(self):
        for shell in ("bash", "pwsh", "python"):
            for os_name in ("linux", "macos", "windows"):
                self.assertEqual(check(one(os_name, shell))["verdict"], "ok",
                                 (shell, os_name))

    def test_unknown_and_case_shell_invalid(self):
        for shell in ("zsh", "Bash", " bash", ""):
            self.assertEqual(check(one(shell=shell))["verdict"], "invalid", shell)

    def test_custom_shell_pending_needs_placeholder(self):
        r = check(one(shell="python -u {0}"))
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(check(one(shell="python -u"))["verdict"], "invalid")

    def test_default_custom_pending_once(self):
        r = check(one(shell=None, default_shell="python {0}"))
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(len(r["pending"]), 1)

    def test_default_shell_invalid(self):
        self.assertEqual(check(one(default_shell="fish"))["verdict"], "invalid")

    def test_shell_on_uses_step_invalid(self):
        r = check(one(shell="bash", run_present=False))
        self.assertIn("shell_on_uses_step:j/s", r["errors"])

    def test_duplicate_step_and_unknown_os(self):
        step = {"job_id": "j", "step_id": "s", "os": "linux",
                "shell": "bash", "run_present": True}
        r = variant(steps=[step, dict(step)], declared_step_count=2,
                    declared_explicit_shell_count=2)
        self.assertIn("step_duplicate:j/s", check(r)["errors"])
        self.assertEqual(check(one(os_name="freebsd"))["verdict"], "invalid")

    def test_run_present_not_bool(self):
        self.assertEqual(check(one(run_present="yes"))["verdict"], "invalid")

    def test_declared_mismatch_bool(self):
        self.assertIn("declared_step_count_mismatch",
                      check(variant(declared_step_count=True))["errors"])
        self.assertIn("declared_explicit_shell_count_mismatch",
                      check(variant(declared_explicit_shell_count=2))["errors"])

    def test_empty_pending(self):
        r = check(variant(steps=[], declared_step_count=0,
                          declared_explicit_shell_count=0))
        self.assertEqual(r["verdict"], "pending")

    def test_credential_price_synthetic_claim(self):
        self.assertEqual(check(variant(token="x"))["errors"],
                         ["credential_field_rejected"])
        self.assertEqual(check(variant(price=1))["verdict"], "invalid")
        self.assertEqual(check(variant(synthetic=True))["verdict"],
                         "synthetic_not_counted")
        self.assertEqual(check(variant(ci_green=True))["verdict"], "invalid")
        self.assertEqual(check(variant(cancel_authorized=True))["verdict"],
                         "invalid")

    def test_checked_at_timezone_required(self):
        self.assertEqual(check(variant(checked_at="2026-12-24T22:28:00"))
                         ["verdict"], "invalid")

    def test_dry_run(self):
        self.assertEqual(main([]), 0)


if __name__ == "__main__":
    unittest.main()
