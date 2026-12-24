#!/usr/bin/env python3
"""备份四证 sync 证最小真执行（只本地，不联网，不删除，不碰凭证）。

真动作：取本地最新真包 brain-YYYY-MM-DD.json.gpg，同步到本地冷存目录
（镜像远端 R2 前缀 NexusPrime/brain-cold/），哈希比对 + 读回验证。
纪律照 SYNC-APPROVAL.md：只增不删；同名同 sha 幂等跳过；
同名 sha 不符停跑告警不覆盖；删旧包走 keep-2 保留域，本件无删除调用。
差集判定复用 code/sync_check.py 的 check()（upload/skip/conflict）。
诚实边界：本地冷存真跑 != 远端 R2 定时同步证翻牌（handler/secret/cron
仍欠，见 SYNC-APPROVAL 待批格）；本件证明同步动作链本身真能跑通。
"""
import hashlib
import json
import os
import shutil
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

CST = timezone(timedelta(hours=8))
HERE = Path(__file__).resolve().parent
SRC_DIR = Path.home() / "workspace/repos/second-brain/backups"
DST_DIR = HERE / "cold-store-local/NexusPrime/brain-cold"
RECEIPT_DIR = HERE / "sync-true-run-receipt"
sys.path.insert(0, str(HERE / "code"))
from sync_check import check as sync_diff_check  # noqa: E402


def sha256_of(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def pack_entry(p):
    return {"name": p.name, "bytes": p.stat().st_size, "sha256": sha256_of(p)}


def list_packs(d):
    if not d.is_dir():
        return []
    return [pack_entry(p) for p in sorted(d.glob("brain-*.json.gpg"))]


def run_once():
    started = datetime.now(CST).isoformat(timespec="seconds")
    src_packs = list_packs(SRC_DIR)
    if not src_packs:
        return {"ok": False, "error": f"源目录无真包: {SRC_DIR}"}
    latest = src_packs[-1]
    src = SRC_DIR / latest["name"]
    DST_DIR.mkdir(parents=True, exist_ok=True)
    dst = DST_DIR / latest["name"]

    before_dst = list_packs(DST_DIR)
    before_diff = sync_diff_check([latest], before_dst)
    before_state = {
        "dst_dir": str(DST_DIR),
        "dst_packs": [p["name"] for p in before_dst],
        "dst_has_latest": dst.is_file(),
        "diff_upload": before_diff["upload"],
        "diff_skip": before_diff["skip"],
        "diff_conflict": before_diff["conflict"],
    }

    if before_diff["conflict"]:
        return {"ok": False, "outcome": "conflict_stop_no_overwrite",
                "started_at_cst": started, "source": latest,
                "before": before_state}

    if dst.is_file() and sha256_of(dst) == latest["sha256"] \
            and dst.stat().st_size == latest["bytes"]:
        outcome = "skip_idempotent_already_synced"
    else:
        tmp = DST_DIR / (latest["name"] + ".part")
        shutil.copyfile(src, tmp)
        with open(tmp, "rb+") as f:
            os.fsync(f.fileno())
        if sha256_of(tmp) != latest["sha256"]:
            return {"ok": False, "outcome": "copy_hash_mismatch_no_promote",
                    "started_at_cst": started, "source": latest,
                    "before": before_state, "tmp_left": str(tmp)}
        os.replace(tmp, dst)
        outcome = "synced"

    # 读回验证：重新打开冷存文件算哈希，与源对平；再跑差集应为 skip
    readback = pack_entry(dst)
    after_dst = list_packs(DST_DIR)
    after_diff = sync_diff_check([latest], after_dst)
    ok = (readback["sha256"] == latest["sha256"]
          and readback["bytes"] == latest["bytes"]
          and after_diff["skip"] == [latest["name"]]
          and not after_diff["conflict"] and not after_diff["upload"])
    return {
        "ok": ok,
        "outcome": outcome,
        "started_at_cst": started,
        "finished_at_cst": datetime.now(CST).isoformat(timespec="seconds"),
        "source_path": str(src),
        "source": latest,
        "dst_path": str(dst),
        "before": before_state,
        "readback": readback,
        "hash_match": readback["sha256"] == latest["sha256"],
        "bytes_match": readback["bytes"] == latest["bytes"],
        "after_diff_skip": after_diff["skip"],
        "after_diff_upload": after_diff["upload"],
        "after_diff_conflict": after_diff["conflict"],
        "after_dst_packs": [p["name"] for p in after_dst],
        "network_used": False,
        "deletion_executed": False,
        "flips_sync_proof": False,
        "boundary": "本地冷存真跑通同步链;远端R2定时同步证仍欠handler/secret/cron两回执,不翻证",
    }


def main():
    first = run_once()
    second = run_once()  # 幂等复跑：应 skip 且读回仍对平
    receipt = {"first_run": first, "idempotent_rerun": second,
               "all_ok": bool(first.get("ok") and second.get("ok")
                              and second.get("outcome") == "skip_idempotent_already_synced")}
    RECEIPT_DIR.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now(CST).strftime("%Y%m%d-%H%M%S")
    out = RECEIPT_DIR / f"sync-true-run-{stamp}.json"
    out.write_text(json.dumps(receipt, ensure_ascii=False, indent=2) + "\n",
                   encoding="utf-8")
    print(json.dumps(receipt, ensure_ascii=False, indent=2))
    print(f"RECEIPT {out}")
    return 0 if receipt["all_ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
