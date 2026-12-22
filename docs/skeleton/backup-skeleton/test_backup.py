import hashlib
from backup import BackupSkeleton, BackupError

TEAM = {"id": "liudi", "role": "team"}
ADMIN = {"id": "cmd", "role": "admin"}
HELM = {"id": "helmsman", "role": "helmsman"}
PUBLIC = {"id": "u1", "role": "public"}

passed = 0
def ok(cond, name):
    global passed
    assert cond, name
    passed += 1

def raises(fn, code, name):
    global passed
    try:
        fn()
    except BackupError as e:
        assert str(e) == code, (name, e)
        passed += 1
        return
    raise AssertionError(name)

b = BackupSkeleton()
raises(lambda: b.create_package(PUBLIC, ["brain.md"], b"x"), "PERMISSION_DENIED", "public denied")
raises(lambda: b.create_package(TEAM, ["brain.md"], b"x", encrypted=False), "MUST_ENCRYPT", "must encrypt")
raises(lambda: b.create_package(TEAM, ["flash-note.md"], b"x"), "FLASH_EXCLUDED", "flash excluded")
raises(lambda: b.create_package(TEAM, ["闪念.txt"], b"x"), "FLASH_EXCLUDED", "flash cn excluded")

ids = []
for i in range(4):
    p = b.create_package(TEAM, ["brain.md", "ledger.csv"], f"payload-{i}".encode())
    ids.append(p["id"])
    raises(lambda pid=p["id"]: b.register_upload(TEAM, pid, channel="direct_r2"), "BUS_ONLY", "bus only")
    b.register_upload(TEAM, p["id"])
    ok(b.verify_readback(TEAM, p["id"], hashlib.sha256(f"payload-{i}".encode()).hexdigest()), "readback ok")

plan = b.keep2_plan(ADMIN)
ok(plan["keep"] == ids[-2:], "keep latest2")
ok(plan["pending_delete_approval"] == ids[:2], "pending delete older")
raises(lambda: b.approve_delete(ADMIN, ids[0]), "RESERVED_HELMSMAN_ONLY", "admin cannot delete")
raises(lambda: b.approve_delete(HELM, ids[-1]), "NOT_IN_DELETE_PLAN", "keep pkg not deletable")
ok(b.approve_delete(HELM, ids[0])["deleted"], "helmsman delete approved")
raises(lambda: b.decrypt_check(TEAM, ids[-1], raw_passphrase="secret"), "NO_RAW_PASSPHRASE", "no raw passphrase")
raises(lambda: b.decrypt_check(TEAM, ids[-1]), "VAULT_REF_REQUIRED", "vault ref required")
ok(b.decrypt_check(TEAM, ids[-1], vault_ref="vault://backup-pass"), "decrypt check ok")
ok(len(b.audit_log()) >= 10, "audit trail")

print(f"{passed}/{passed} passed")
