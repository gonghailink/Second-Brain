"""生产接通三适配器测试: 真数对平 + 保留域拒绝 + 垃圾输入拒绝."""
import json
import pathlib
import tempfile

from backup_production_adapter import run

passed = 0


def ok(cond, name):
    global passed
    assert cond, name
    passed += 1


out = run()
ok(out["remote_packs_in_evidence"] == 5, "remote packs 5")
ok(out["registered_in_skeleton"] == 5, "registered 5")
ok(out["sha_three_way_match"] == 5, "sha three-way 5/5")
ok(out["readback_ok_in_skeleton"] == 5, "readback 5/5")
ok(out["keep_latest2"] == ["brain-2026-12-21.json.gpg",
                            "brain-2026-12-22.json.gpg"], "keep latest2")
ok(len(out["pending_delete_approval"]) == 3, "pending delete 3")
ok(out["admin_delete_deny"] == "RESERVED_HELMSMAN_ONLY", "admin delete denied")
ok(out["criteria_from_evidence"]["C4_keep2_held"] is False, "C4 honestly false")

# 垃圾证据: 缺 remote_packs 必报错, 不假成功
with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as f:
    json.dump({"date": "x"}, f)
    bad = f.name
try:
    run(evidence_path=pathlib.Path(bad))
    raise AssertionError("bad evidence accepted")
except (KeyError, TypeError):
    passed += 1

print(f"{passed}/{passed} passed")
