#!/usr/bin/env python3
"""keep-2 本地真跑（合成测试包，只本地，不碰真包/远端/凭证）。

动作链：测试冷存多版本真列包 -> 复用 code/keep2_check.check() 判定
（最新 2 保留、其余拟删、批复清单不符 DRIFT 停手）-> 逐包点名真删旧版
-> 删后读回对账（恰剩保留集、保留包哈希不变）-> 加新包滚动再跑
-> 幂等复跑。删前逐包验 TEST 标记：无标记一律拒删，结构上删不到真包。
真数不翻：远端 R2 keep-2 删除属保留域，待掌舵人批后主席亲跑
（KEEP2-APPROVAL.md），本件 flips_keep2_proof=false，price=null。
"""
import hashlib, json, os, sys
from datetime import datetime, timezone, timedelta
from pathlib import Path

BASE = Path(__file__).resolve().parent
TEST_COLD = BASE / "keep2-test-cold-store" / "NexusPrime" / "brain-cold"
RECEIPT_DIR = BASE / "keep2-true-run-receipt"
sys.path.insert(0, str(BASE / "code"))
from keep2_check import check as keep2_check

CST = timezone(timedelta(hours=8))
TEST_MARKER = "KEEP2-TEST-PACK-NOT-A-REAL-BACKUP"
SEED_DATES = ["2026-12-17", "2026-12-18", "2026-12-19", "2026-12-21", "2026-12-22"]
ROLLOVER_DATE = "2026-12-23"


def now_cst():
    return datetime.now(CST).isoformat(timespec="seconds")


def sha256_bytes(data):
    return hashlib.sha256(data).hexdigest()


def list_packs():
    packs = []
    for p in sorted(TEST_COLD.glob("brain-*.json.gpg")):
        data = p.read_bytes()
        packs.append({"name": p.name, "bytes": len(data), "sha256": sha256_bytes(data)})
    return packs


def seed_pack(date_str, entries):
    body = {"test_pack": True, "marker": TEST_MARKER, "pack_date": date_str,
            "entries": [{"id": f"test-entry-{date_str}-{i}", "pad": "x" * 40}
                        for i in range(entries)]}
    data = json.dumps(body, ensure_ascii=False, sort_keys=True).encode()
    path = TEST_COLD / f"brain-{date_str}.json.gpg"
    path.write_bytes(data)
    return {"name": path.name, "bytes": len(data), "sha256": sha256_bytes(data)}


def reset_test_cold():
    """只清测试目录内带 TEST 标记的包；发现无标记文件即停手。"""
    assert "keep2-test-cold-store" in str(TEST_COLD)
    TEST_COLD.mkdir(parents=True, exist_ok=True)
    for p in TEST_COLD.iterdir():
        if p.is_file():
            if TEST_MARKER.encode() not in p.read_bytes():
                raise SystemExit(f"ABORT 测试目录内有无标记文件，拒清: {p.name}")
            p.unlink()


def run_keep2(label, approved=None):
    before = list_packs()
    verdict = keep2_check(before, approved)
    step = {"label": label, "at_cst": now_cst(), "before": before,
            "verdict": verdict, "deleted": [], "outcome": None}
    if not verdict["ok"]:
        step["outcome"] = "drift_stop_nothing_deleted" if verdict.get("drift") else "check_error_stop"
        step["after"] = list_packs()
        step["dir_unchanged"] = step["after"] == before
        return step
    # 删前逐包验标记：任一无标记，整步拒删
    for name in verdict["delete"]:
        if TEST_MARKER.encode() not in (TEST_COLD / name).read_bytes():
            step["outcome"] = f"abort_unmarked_pack_{name}"
            step["after"] = list_packs()
            return step
    by_name = {p["name"]: p for p in before}
    for name in verdict["delete"]:
        (TEST_COLD / name).unlink()
        step["deleted"].append(by_name[name])
    after = list_packs()
    step["after"] = after
    step["readback_exactly_keep"] = [p["name"] for p in after] == sorted(verdict["keep"])
    kept_before = {p["name"]: p["sha256"] for p in before if p["name"] in verdict["keep"]}
    step["kept_hashes_unchanged"] = all(
        p["sha256"] == kept_before[p["name"]] for p in after)
    step["outcome"] = "pruned_to_keep2" if verdict["delete"] else "already_keep2_idempotent"
    return step


def main():
    started = now_cst()
    reset_test_cold()
    seeded = [seed_pack(d, 30 + i * 7) for i, d in enumerate(SEED_DATES)]
    steps = []
    # 负对照：批复清单漏一包（清单过期形态）-> DRIFT 停手，零删除
    steps.append(run_keep2("drift_negative_control", approved={
        "keep": ["brain-2026-12-21.json.gpg", "brain-2026-12-22.json.gpg"],
        "delete": ["brain-2026-12-17.json.gpg", "brain-2026-12-18.json.gpg"]}))
    # 真跑一：5 包 -> 保留最新 2，逐包真删旧 3
    steps.append(run_keep2("prune_5_to_2"))
    # 滚动：新包入冷存 -> 保留集前移，旧保留包变拟删
    rollover_seed = seed_pack(ROLLOVER_DATE, 65)
    steps.append(run_keep2("rollover_new_pack_prune"))
    # 幂等复跑：恰 2 包，零删除
    steps.append(run_keep2("idempotent_rerun"))

    checks = {
        "drift_stopped_zero_delete": steps[0]["outcome"] == "drift_stop_nothing_deleted"
            and steps[0]["deleted"] == [] and steps[0]["dir_unchanged"],
        "prune_deleted_old3": [d["name"] for d in steps[1]["deleted"]] == [
            "brain-2026-12-17.json.gpg", "brain-2026-12-18.json.gpg",
            "brain-2026-12-19.json.gpg"],
        "prune_readback_keep2": steps[1]["readback_exactly_keep"]
            and steps[1]["kept_hashes_unchanged"],
        "rollover_deleted_1221": [d["name"] for d in steps[2]["deleted"]] == [
            "brain-2026-12-21.json.gpg"],
        "rollover_readback_keep2": steps[2]["readback_exactly_keep"]
            and steps[2]["kept_hashes_unchanged"],
        "idempotent_zero_delete": steps[3]["outcome"] == "already_keep2_idempotent"
            and steps[3]["deleted"] == [],
        "final_exactly_latest2": [p["name"] for p in list_packs()] == [
            "brain-2026-12-22.json.gpg", "brain-2026-12-23.json.gpg"],
    }
    receipt = {
        "proof": "keep2", "mode": "local_true_run_test_packs_only",
        "started_at_cst": started, "finished_at_cst": now_cst(),
        "test_cold_store": str(TEST_COLD.relative_to(BASE)),
        "seeded": seeded, "rollover_seed": rollover_seed,
        "steps": steps, "checks": checks,
        "all_checks_pass": all(checks.values()),
        "final_packs": list_packs(),
        "deleted_total": [d for s in steps for d in s["deleted"]],
        "flips_keep2_proof": False, "price": None,
        "boundary": "合成测试包本地真跑；远端 R2 keep-2 删除属保留域待批，"
                    "真包未删、未联网、未碰凭证，备份仍 0/4。",
    }
    RECEIPT_DIR.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now(CST).strftime("%Y%m%d-%H%M%S")
    receipt_path = RECEIPT_DIR / f"keep2-true-run-{stamp}.json"
    receipt_path.write_text(json.dumps(receipt, ensure_ascii=False, indent=2),
                            encoding="utf-8")
    print(json.dumps({"outcome": "keep2_true_run_done",
                      "all_checks_pass": receipt["all_checks_pass"],
                      "checks": checks,
                      "final": [p["name"] for p in receipt["final_packs"]],
                      "deleted": [d["name"] for d in receipt["deleted_total"]],
                      "receipt": str(receipt_path.relative_to(BASE))},
                     ensure_ascii=False))
    return 0 if receipt["all_checks_pass"] else 1


if __name__ == "__main__":
    sys.exit(main())
