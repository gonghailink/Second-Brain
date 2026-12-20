"""槽位表审计转正实跑（承 batch381 槽位表 / batch385 补位哨接线 /
batch388 回填纪律审计闸，真器官 import 不重写）。

转正定义（不洗白）：
1. 种子表先审计：batch381 起表 25 缺口判不过，复现 batch388 结论。
2. 证据销账：种子 S1-S6 六线逐线查盘面实物（路径/字节/mtime），
   实物在盘才销账；started_at 真值无一手记录，用实物最早 mtime
   作 proxy 并在事件里明标 started_at_source，不冒充派单时刻。
3. 候选正表：种子六线交付落账（实物五字段）+ 同槽补位后继代
   （派单时刻取前代实物最晚 mtime≈交付同轮补位，明标来源），
   S7 派本审计线（派单时刻 17:54:49 派单消息一手时间）。
   候选表审计过（缺口 0、占用 7/7、补位判定 silent）才落盘为
   slot-table-live.json；batch381 正本不覆盖——切换正本属主会话，
   本件只交候选+审计报告，切换后主会话须持续 assign/complete
   回填，否则 >120s 审计自动判 stale 不过（实跑报告里现场演示）。
4. 对账：外部交付回报六线 vs 候选表 deliver 事件，reconcile 过。
"""
import copy
import hashlib
import os
import sys
from datetime import datetime, timezone

BASE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(BASE, "..", "..")
sys.path.insert(0, os.path.join(ROOT, "batch388", "slot-table-backfill"))
sys.path.insert(0, os.path.join(ROOT, "batch381", "slot-table-reserve"))
import backfill as bf  # noqa: E402
import slot_table as st  # noqa: E402

SEED_PATH = os.path.join(ROOT, "batch381", "slot-table-reserve", "slot-table.json")
AUDIT_DISPATCH_AT = "2026-12-20T17:54:49+08:00"  # 本线派单消息时刻（一手）

# 种子六线证据：generation -> (实物相对路径, tests, verdict, 后继代卡)
EVIDENCE = {
    "eco-service165": ("batch227/eco-service165", "12/12", "样机过",
                       ("eco-service166", "eco-service", "生态客服一百六六",
                        "batch228/eco-service166")),
    "pricing236": ("batch290/pricing236", "12/12", "样机过",
                   ("pricing238", "pricing", "收费生存二三八",
                    "batch292/pricing238")),
    "security142": ("batch202/security142", "12/12", "样机过",
                    ("security144", "security", "安全底座一百四四",
                     "batch204/security144")),
    "wire-close186": ("batch242/wire-close186", "5/5", "样机接线收口过",
                      ("wire-close187", "wire-close", "接线收口一八七",
                       "batch243/wire-close187")),
    "govern-exec159": ("batch431/govern-exec159.md", "日志落行回读", "部分过/待补",
                       ("cockpit-face189", "cockpit-face", "母体可见面一八九",
                        "batch436/cockpit-face189.html")),
    "slot-table-reserve": ("batch381/slot-table-reserve", "12/12", "样机过",
                           ("slot-table-backfill", "slot-table-backfill",
                            "槽位表实时回填纪律", "batch388/slot-table-backfill")),
}


def _iso(ts):
    return datetime.fromtimestamp(ts, timezone.utc).astimezone().isoformat(timespec="seconds")


def scan_evidence(root=ROOT):
    """逐线查盘面实物：字节合计（剔 __pycache__）、最早/最晚 mtime。"""
    out = {}
    for gid, (rel, tests, verdict, _next) in EVIDENCE.items():
        path = os.path.join(root, rel)
        if os.path.isdir(path):
            files = [os.path.join(r, f) for r, _d, fs in os.walk(path)
                     for f in fs if "__pycache__" not in r]
        elif os.path.isfile(path):
            files = [path]
        else:
            files = []
        if not files:
            out[gid] = {"path": rel, "found": False}
            continue
        mtimes = [os.path.getmtime(f) for f in files]
        out[gid] = {
            "path": rel, "found": True, "files": len(files),
            "bytes": sum(os.path.getsize(f) for f in files),
            "earliest_mtime": _iso(min(mtimes)),
            "latest_mtime": _iso(max(mtimes)),
            "tests": tests, "verdict": verdict,
        }
    return out


def _card(card_id, line, task, output_path):
    return {"card_id": card_id, "line": line, "task": task,
            "output_path": output_path, "acceptance": "交付回报路径/字节/测试/判定/待补",
            "estimate_tier": "M", "reserved": False,
            "next_pointer": "同线下一代逐线补位"}


def promote(seed, evidence):
    """种子表 -> 候选正表。证据缺一线即拒转正（fail-closed）。"""
    missing = [g for g, e in evidence.items() if not e["found"]]
    if missing:
        raise ValueError("证据缺失拒转正: %s" % ",".join(sorted(missing)))
    table = copy.deepcopy(seed)
    for slot in table["slots"]:
        if slot["state"] != "running":
            continue
        gid = slot["generation_id"]
        ev = evidence[gid]
        _rel, _t, _v, nxt = EVIDENCE[gid]
        # 只补空不改实；started_at 用实物最早 mtime proxy，明标来源
        bf.backfill_running(table, slot["slot"], ev["earliest_mtime"],
                            ev["path"], at=ev["latest_mtime"])
        table["events"].append({
            "at": ev["latest_mtime"], "kind": "audit_note", "slot": slot["slot"],
            "generation_id": gid,
            "started_at_source": "artifact_earliest_mtime_proxy",
            "note": "派单真时刻无一手记录，proxy 明标不冒充；空槽分钟不以此洗白",
        })
        # 交付落账（实物五字段）+ 同槽补位后继代（同轮补位口径）
        bf.complete_and_refill(
            table, slot["slot"], ev["path"], ev["bytes"], ev["tests"],
            ev["verdict"], next_card=_card(*nxt), at=ev["latest_mtime"])
        table["events"].append({
            "at": ev["latest_mtime"], "kind": "audit_note", "slot": slot["slot"],
            "generation_id": nxt[0],
            "started_at_source": "predecessor_delivery_same_round_refill",
            "note": "后继代派单时刻取前代交付同轮补位口径，主会话回填真时刻后以真值为准",
        })
    # S7 空槽派本审计线，派单时刻一手
    bf.backfill_assign(table, "S7", _card(
        "slot-audit-live", "slot-audit-live", "槽位表审计转正实跑",
        "batch393/slot-audit-live"), at=AUDIT_DISPATCH_AT)
    table["promoted_from"] = "batch381/slot-table-reserve/slot-table.json"
    table["promotion_note"] = ("候选正表：审计过待主会话切换正本；切换后须持续回填，"
                               ">120s 未回填审计判 stale 不过")
    return table


def sha256_file(path):
    with open(path, "rb") as f:
        return hashlib.sha256(f.read()).hexdigest()


def main():
    seed = st.load_json(SEED_PATH)
    seed_sha_before = sha256_file(SEED_PATH)
    seed_audit = bf.audit_table(seed)
    evidence = scan_evidence()
    candidate = promote(seed, evidence)
    snapshot_at = candidate["updated_at"]
    cand_audit = bf.audit_table(candidate, at=snapshot_at)
    live_audit = bf.audit_table(candidate, at=st.now_iso())
    reconcile = bf.reconcile_deliveries(
        candidate, [{"generation_id": g} for g in EVIDENCE])
    refill = bf.refill_delays(candidate)
    decision = st.refill_decision(candidate)
    cand_path = os.path.join(BASE, "slot-table-live.json")
    if cand_audit["verdict"] == "过":
        st.save_json(cand_path, candidate)
    report = {
        "at": st.now_iso(),
        "seed": {"path": "batch381/slot-table-reserve/slot-table.json",
                 "sha256": seed_sha_before, "audit": seed_audit},
        "evidence": evidence,
        "evidence_found": "%d/%d" % (sum(1 for e in evidence.values() if e["found"]),
                                     len(evidence)),
        "candidate": {"path": "batch393/slot-audit-live/slot-table-live.json",
                      "snapshot_at": snapshot_at, "audit_at_snapshot": cand_audit,
                      "audit_live_now": live_audit,
                      "refill_decision": {"action": decision[0], "empty": decision[1]},
                      "reconcile": reconcile, "refill_delays": refill},
        "seed_unchanged": sha256_file(SEED_PATH) == seed_sha_before,
        "verdict": "候选正表审计过/正本切换待主会话" if cand_audit["verdict"] == "过"
                   else "不过",
        "note": "started_at proxy 明标；候选表不持续回填 >120s 即 stale 不过（live 审计现场演示）；"
                "batch381 正本未覆盖，切换与持续回填属主会话，六弟同表同步待发信对版。",
    }
    out = os.path.join(BASE, "audit-live-report.json")
    st.save_json(out, report)
    print("seed verdict=%s gaps=%d | evidence %s | candidate verdict=%s gaps=%d "
          "occupancy=%s decision=%s | live-now verdict=%s gaps=%d -> %s"
          % (seed_audit["verdict"], seed_audit["gap_count"],
             report["evidence_found"], cand_audit["verdict"],
             cand_audit["gap_count"], cand_audit["occupancy"], decision[0],
             live_audit["verdict"], live_audit["gap_count"], out))
    return report


if __name__ == "__main__":
    main()
