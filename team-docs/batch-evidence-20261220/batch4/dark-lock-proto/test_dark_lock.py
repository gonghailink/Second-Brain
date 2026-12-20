import unittest, copy
from dark_lock import create_vault, open_vault

class TestDarkLock(unittest.TestCase):
    def setUp(self):
        self.vault, self.rec = create_vault("correct horse 八维", "秘密:母舰坐标")

    def test_roundtrip(self):
        self.assertEqual(open_vault(self.vault, passphrase="correct horse 八维"), "秘密:母舰坐标")

    def test_wrong_passphrase_rejected(self):
        with self.assertRaises(ValueError):
            open_vault(self.vault, passphrase="wrong")

    def test_recovery_slot(self):
        self.assertEqual(open_vault(self.vault, recovery=self.rec), "秘密:母舰坐标")

    def test_wrong_recovery_rejected(self):
        with self.assertRaises(ValueError):
            open_vault(self.vault, recovery="0000-0000-0000-0000-0000-0000")

    def test_tamper_rejected(self):
        v = copy.deepcopy(self.vault)
        import base64
        ct = bytearray(base64.b64decode(v["ct"])); ct[0] ^= 1
        v["ct"] = base64.b64encode(bytes(ct)).decode()
        with self.assertRaises(ValueError):
            open_vault(v, passphrase="correct horse 八维")

    def test_ciphertext_not_plaintext(self):
        self.assertNotIn("母舰", self.vault["ct"])

class TestDarkLockStrength(unittest.TestCase):
    """五线五批第3线: 强度补3项 空口令/大文本/恢复码格式"""

    def test_empty_passphrase_rejected(self):
        with self.assertRaises(ValueError):
            create_vault("", "秘密")
        with self.assertRaises(ValueError):
            create_vault(None, "秘密")
        vault, _ = create_vault("真口令-八维", "秘密")
        with self.assertRaises(ValueError):
            open_vault(vault, passphrase="")

    def test_large_text_roundtrip(self):
        # ~1.5MB 中英混合大文本, 验证openssl管道与EtM在大载荷下完整
        big = ("母舰坐标-八维判定-dark-lock-0123456789\n" * 30000)
        self.assertGreater(len(big.encode()), 1_000_000)
        vault, rec = create_vault("大文本口令", big)
        self.assertEqual(open_vault(vault, passphrase="大文本口令"), big)
        self.assertEqual(open_vault(vault, recovery=rec), big)
        self.assertNotIn("母舰坐标", vault["ct"][:2000])

    def test_recovery_code_format(self):
        import re
        vault, rec = create_vault("格式口令", "秘密")
        # 6组x4位大写十六进制, 连字符分隔 (48bit熵, 原型口径)
        self.assertRegex(rec, r"^[0-9A-F]{4}(-[0-9A-F]{4}){5}$")
        self.assertEqual(len(rec), 29)
        # 两柜恢复码不重复
        _, rec2 = create_vault("格式口令", "秘密")
        self.assertNotEqual(rec, rec2)
        # 小写/去连字符/截断均拒绝 (格式敏感, 不做归一化放行)
        for bad in (rec.lower(), rec.replace("-", ""), rec[:-1], rec + "-0000"):
            with self.assertRaises(ValueError):
                open_vault(vault, recovery=bad)

if __name__ == "__main__":
    unittest.main(verbosity=2)
