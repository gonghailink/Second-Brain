import json, os, subprocess, sys, tempfile, unittest
sys.path.insert(0, os.path.dirname(__file__))
from handler_check import check_handler

HERE = os.path.dirname(__file__)
SKELETON = open(os.path.join(HERE, "..", "handler-skeleton",
                             "handler.pseudo.js"), encoding="utf-8").read()


class T(unittest.TestCase):
    def test_real_skeleton_passes(self):
        r = check_handler(SKELETON, "skeleton")
        self.assertTrue(r["ok"], r["errors"])
        self.assertFalse(r["flips_true_number"]); self.assertEqual(r["true"], "0/4")
        self.assertEqual(r["delete_hits"], []); self.assertEqual(r["secret_hits"], [])

    def test_wired_mode_rejects_skeleton_placeholder(self):
        r = check_handler(SKELETON, "wired")
        self.assertFalse(r["ok"])
        self.assertTrue(any("not_implemented_skeleton" in e for e in r["errors"]))

    def test_skeleton_without_marker_rejected(self):
        src = SKELETON.replace("not_implemented_skeleton", "wired_impl")
        self.assertFalse(check_handler(src, "skeleton")["ok"])
        self.assertTrue(check_handler(src, "wired")["ok"])

    def test_delete_call_rejected_no_echo(self):
        src = SKELETON + "\nawait env.BACKUP_BUCKET.delete(key);\n"
        r = check_handler(src)
        self.assertFalse(r["ok"]); self.assertEqual(len(r["delete_hits"]), 1)
        self.assertNotIn("BACKUP_BUCKET.delete(key)", json.dumps(r))

    def test_comment_delete_word_not_call(self):
        src = SKELETON + "\n// 本 handler 禁止 delete 调用，只增不删\n"
        self.assertTrue(check_handler(src)["ok"])

    def test_secret_literal_rejected_no_echo(self):
        fake = "sk-" + "A" * 24
        r = check_handler(SKELETON + f'\nconst k = "{fake}";\n')
        self.assertFalse(r["ok"]); self.assertEqual(len(r["secret_hits"]), 1)
        self.assertNotIn(fake, json.dumps(r))

    def test_d1_insert_rejected(self):
        src = SKELETON + '\nawait env.DB.prepare("INSERT INTO t VALUES (?)").run();\n'
        r = check_handler(src)
        self.assertFalse(r["ok"]); self.assertTrue(r["d1_write_hits"])

    def test_missing_outcome_and_receipt_field(self):
        src = SKELETON.replace("skipped_same_sha", "skipped")
        self.assertFalse(check_handler(src)["ok"])
        src = SKELETON.replace("remote_key: key,", "")
        r = check_handler(src)
        self.assertFalse(r["ok"])
        self.assertTrue(any("remote_key" in e for e in r["errors"]))

    def test_put_before_head_order_rejected(self):
        src = SKELETON.replace("env.BACKUP_BUCKET.head(key)",
                               "env.BACKUP_BUCKET.put(key, body)", 1)
        r = check_handler(src)
        self.assertFalse(r["ok"])

    def test_no_readback_rejected(self):
        # 去掉 put 后第二次 head（回读），只留幂等查
        parts = SKELETON.split("env.BACKUP_BUCKET.head(key)")
        src = parts[0] + "env.BACKUP_BUCKET.head(key)" + \
            "env.BACKUP_BUCKET.headGone(key)".join(parts[1:])
        r = check_handler(src)
        self.assertFalse(r["ok"])
        self.assertTrue(any("回读" in e for e in r["errors"]), r["errors"])

    def test_empty_and_bad_mode(self):
        self.assertFalse(check_handler("")["ok"])
        self.assertFalse(check_handler(SKELETON, "prod")["ok"])
        self.assertFalse(check_handler(None)["ok"])

    def test_cli_exit_codes(self):
        here = os.path.dirname(__file__)
        script = os.path.join(here, "handler_check.py")
        # 缺省扫骨架正本过
        self.assertEqual(subprocess.run(
            [sys.executable, script], capture_output=True).returncode, 0)
        with tempfile.TemporaryDirectory() as td:
            p = os.path.join(td, "h.js")
            open(p, "w").write(SKELETON + "\nbucket.delete(k);\n")
            self.assertEqual(subprocess.run(
                [sys.executable, script, p], capture_output=True).returncode, 1)
            self.assertEqual(subprocess.run(
                [sys.executable, script, p + "x"],
                capture_output=True).returncode, 2)
            open(p, "w").write(SKELETON)
            self.assertEqual(subprocess.run(
                [sys.executable, script, "--mode", "wired", p],
                capture_output=True).returncode, 1)


if __name__ == "__main__":
    unittest.main()
