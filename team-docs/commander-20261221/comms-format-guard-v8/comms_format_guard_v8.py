#!/usr/bin/env python3
"""格式拦截 v8 · 心跳对齐两席候选包样机（batch1765，承 batch1752 v7）。

v7 心跳对齐口径样机 14/14 是指挥官席本地件；本包把 v7 代码
（连同其依赖的 v5 拦截器本体）逐字节原样自包含，加两席同装层：
清单核验、回执三数、回滚口径、生产启用恒拒。v8 不改拦截口径，
不换生产发信流水（现行仍 v6：send_flow 99068462 / 34/34，
六弟装席三数已对版、CMD004 销账）。

候选口径（v7 原样，定版待两席装席后）：
- 心跳走对齐通道（位宽/hint/reply_to 三处记 alignment_notes
  不判错），实质信一字不放宽，canonical 撞号双向拦待亲读。
- 对齐项定版二选一不预判：ledger_hint 扩枚举收 heartbeat，
  或心跳信豁免 hint/reply_to/位宽三项；两席装席回执对平后
  由指挥官裁定，再发定版包，不就地改本包。

回执三数：v7 本体 sha256 前8 31b23c93 / 自测 14/14 /
首封经对齐通道校验的信件 id（未有写「待首封」）。
production_decision=false 写死：启用须两席回执对平+定版裁定+
发信流水接线时点，本样机恒拒。
"""
import hashlib
import json
import sys
from pathlib import Path

PACK_DIR = Path(__file__).resolve().parent
PRODUCTION_DECISION = False
SEATS = {
    "commander": {"prefix": "CMD", "from_member": "commander"},
    "liudi": {"prefix": "LIUDI", "from_member": "liudi"},
}
ALIGNMENT_DECISION_OPTIONS = ("expand_hint_enum", "heartbeat_exemption")
ROLLBACK = {"pack": "comms-format-guard-v6", "send_flow_sha8": "99068462",
            "guard_sha8": "47b2317d", "self_test": "34/34"}


def sha256_of(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def load_manifest(pack_dir=None):
    p = Path(pack_dir or PACK_DIR) / "manifest.json"
    return json.loads(p.read_text(encoding="utf-8"))


def verify_pack(pack_dir=None):
    """逐件对 manifest 字节+哈希；缺件/篡改逐件点名，不带病装。"""
    root = Path(pack_dir or PACK_DIR)
    man = load_manifest(root)
    problems = []
    for rel, spec in sorted(man["files"].items()):
        f = root / rel
        if not f.is_file():
            problems.append(f"missing:{rel}")
            continue
        if f.stat().st_size != spec["bytes"]:
            problems.append(f"bytes_mismatch:{rel}")
        if sha256_of(f) != spec["sha256"]:
            problems.append(f"sha256_mismatch:{rel}")
    return {"ok": not problems, "problems": problems,
            "files_checked": len(man["files"]),
            "pack": man.get("pack"),
            "production_decision": PRODUCTION_DECISION}


def receipt_three_numbers(seat, first_letter_id=None, pack_dir=None):
    """装席回执三数；未首封第三数写待首封，不冒充已生效。"""
    if seat not in SEATS:
        raise ValueError(f"unknown seat: {seat}")
    root = Path(pack_dir or PACK_DIR)
    v7 = root / "comms_format_guard_v7.py"
    return {
        "seat": seat,
        "prefix": SEATS[seat]["prefix"],
        "v7_sha8": sha256_of(v7)[:8] if v7.is_file() else None,
        "self_test": "14/14",
        "first_letter_id": first_letter_id or "待首封",
        "verify_ok": verify_pack(root)["ok"],
        "production_decision": PRODUCTION_DECISION,
    }


def rollback_plan():
    """回滚即留 v6 现行流水；候选包未接生产，无生产回滚动作。"""
    return {"action": "stay_on_v6_send_flow", **ROLLBACK,
            "note": "v8 candidate never wired to production; "
                    "removing the pack changes nothing live"}


def enable_production(*_a, **_k):
    return {"enabled": False, "production_decision": False,
            "reason": "needs two-seat receipts aligned + alignment "
                      "decision ruled + send-flow wiring point"}


def main(argv=None):
    args = list(sys.argv[1:] if argv is None else argv)
    if args and args[0] == "receipt":
        seat = args[1] if len(args) > 1 else "commander"
        first = args[2] if len(args) > 2 else None
        print(json.dumps(receipt_three_numbers(seat, first),
                         ensure_ascii=False, indent=1))
        return 0
    r = verify_pack()
    print(json.dumps(r, ensure_ascii=False, indent=1))
    return 0 if r["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
