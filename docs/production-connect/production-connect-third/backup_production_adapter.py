"""生产接通三: backup骨架接远端R2清单真数(只读, 不删不传不碰凭证).

远端清单源: backup-acceptance-prep/acceptance-evidence.json
(2026-12-22 11:10 只读验收逐包拉回 sha256 对版 5/5 的证据);
本适配器当场复算本地五包 sha256 与证据对平, 再喂骨架跑
create/register_upload(gw_bus)/verify_readback/keep2_plan,
并实证管理员删包被拒(保留域)。不连远端、不删除、不上传。
"""
import hashlib
import json
import pathlib
import sys

ROOT = pathlib.Path.home() / "workspace/brain-maintenance"
sys.path.insert(0, str(ROOT / "realwork-20261222/backup-skeleton"))
from backup import BackupError, BackupSkeleton  # noqa: E402

EVIDENCE = ROOT / "realwork-20261222/backup-acceptance-prep/acceptance-evidence.json"
LOCAL_DIR = pathlib.Path.home() / "workspace/repos/second-brain/backups"


def run(evidence_path=EVIDENCE, local_dir=LOCAL_DIR):
    ev = json.loads(pathlib.Path(evidence_path).read_bytes())
    packs = sorted(ev["remote_packs"], key=lambda p: p["name"])
    b = BackupSkeleton()
    team = {"id": "commander", "role": "team"}
    rows = []
    for p in packs:
        local = pathlib.Path(local_dir) / p["name"]
        payload = local.read_bytes()
        local_sha = hashlib.sha256(payload).hexdigest()
        pkg = b.create_package(team, [p["name"]], payload, encrypted=True)
        b.register_upload(team, pkg["id"], channel="gw_bus")
        readback_ok = b.verify_readback(team, pkg["id"], p["remote_sha256"])
        rows.append({
            "name": p["name"],
            "skeleton_id": pkg["id"],
            "bytes": len(payload),
            "local_sha256_recomputed": local_sha,
            "evidence_local_sha256": p["local_sha256"],
            "remote_sha256_evidence": p["remote_sha256"],
            "sha_three_way_match": local_sha == p["local_sha256"] == p["remote_sha256"],
            "readback_ok_in_skeleton": readback_ok,
        })
    plan = b.keep2_plan({"id": "commander", "role": "admin"})
    name_of = {r["skeleton_id"]: r["name"] for r in rows}
    # 保留域实证: 管理员删待批包必拒, 不真删
    delete_deny = None
    if plan["pending_delete_approval"]:
        try:
            b.approve_delete({"id": "commander", "role": "admin"},
                             plan["pending_delete_approval"][0])
            delete_deny = "NOT_DENIED"
        except BackupError as e:
            delete_deny = str(e)
    return {
        "evidence_date": ev.get("date"),
        "remote_dir": ev.get("remote_dir"),
        "remote_packs_in_evidence": len(packs),
        "registered_in_skeleton": len(rows),
        "sha_three_way_match": sum(1 for r in rows if r["sha_three_way_match"]),
        "readback_ok_in_skeleton": sum(1 for r in rows if r["readback_ok_in_skeleton"]),
        "keep_latest2": [name_of[i] for i in plan["keep"]],
        "pending_delete_approval": [name_of[i] for i in plan["pending_delete_approval"]],
        "admin_delete_deny": delete_deny,
        "criteria_from_evidence": ev.get("criteria"),
        "local_gap_dates": ev.get("local_gap_dates"),
        "audit_entries": len(b.audit_log()),
        "rows": rows,
    }


if __name__ == "__main__":
    out = run()
    print(json.dumps(out, ensure_ascii=False, indent=2))
    (pathlib.Path(__file__).parent / "live-result.json").write_text(
        json.dumps(out, ensure_ascii=False, indent=2))
