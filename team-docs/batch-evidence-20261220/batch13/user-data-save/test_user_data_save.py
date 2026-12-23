import os, tempfile, unittest
from user_data_save import UserDataSave, LocalStore, MemoryStore, SaveError, PermissionDenied

class TestUserDataSave(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.svc = UserDataSave(LocalStore(self.tmp.name))
    def tearDown(self): self.tmp.cleanup()

    def test_roundtrip(self):
        m = self.svc.save("alice", "alice", "notes.txt", "秘密数据".encode(), "pw1")
        self.assertEqual(m["backend"], "local-user-layer")
        self.assertEqual(self.svc.read("alice", "alice", "notes.txt", "pw1"), "秘密数据".encode())

    def test_ciphertext_no_plaintext(self):
        self.svc.save("alice", "alice", "a.bin", b"PLAINTEXT-MARKER", "pw1")
        raw = open(os.path.join(self.tmp.name, "alice", "a.bin.blob"), "rb").read()
        self.assertNotIn(b"PLAINTEXT-MARKER", raw)

    def test_wrong_passphrase_rejected(self):
        self.svc.save("alice", "alice", "a.bin", b"x", "pw1")
        with self.assertRaises(SaveError): self.svc.read("alice", "alice", "a.bin", "wrong")

    def test_admin_cannot_read_other(self):
        self.svc.save("alice", "alice", "a.bin", b"x", "pw1")
        with self.assertRaises(PermissionDenied): self.svc.read("admin", "alice", "a.bin", "pw1")
        with self.assertRaises(PermissionDenied): self.svc.list("admin", "alice")
        with self.assertRaises(PermissionDenied): self.svc.delete("admin", "alice", "a.bin")

    def test_admin_same_path_own_data(self):
        self.svc.save("admin", "admin", "mine.bin", b"y", "pwA")
        self.assertEqual(self.svc.read("admin", "admin", "mine.bin", "pwA"), b"y")

    def test_export_and_delete(self):
        self.svc.save("alice", "alice", "a.bin", b"1", "pw1")
        self.svc.save("alice", "alice", "b.bin", b"2", "pw1")
        self.assertEqual(self.svc.export("alice", "alice", "pw1"), {"a.bin": b"1", "b.bin": b"2"})
        self.assertTrue(self.svc.delete("alice", "alice", "a.bin"))
        self.assertEqual([m["name"] for m in self.svc.list("alice", "alice")], ["b.bin"])
        self.assertFalse(self.svc.delete("alice", "alice", "a.bin"))

    def test_list_metadata_only(self):
        self.svc.save("alice", "alice", "a.bin", b"hello", "pw1")
        m = self.svc.list("alice", "alice")[0]
        self.assertEqual(set(m), {"owner", "name", "backend", "cipher_bytes", "cipher_sha256"})

    def test_traversal_and_empty_pass_rejected(self):
        with self.assertRaises(SaveError): self.svc.save("alice", "alice", "../evil", b"x", "pw1")
        with self.assertRaises(SaveError): self.svc.save("alice", "alice", "a.bin", b"x", "")

    def test_pluggable_backend(self):
        svc = UserDataSave(MemoryStore())
        svc.save("bob", "bob", "k.bin", b"v", "pwB")
        self.assertEqual(svc.read("bob", "bob", "k.bin", "pwB"), b"v")

    def test_tamper_rejected(self):
        self.svc.save("alice", "alice", "a.bin", b"data", "pw1")
        p = os.path.join(self.tmp.name, "alice", "a.bin.blob")
        raw = bytearray(open(p, "rb").read()); raw[-1] ^= 1
        open(p, "wb").write(raw)
        with self.assertRaises(SaveError): self.svc.read("alice", "alice", "a.bin", "pw1")

if __name__ == "__main__":
    unittest.main(verbosity=2)
