"""槽位表实时回填纪律层（承 batch381 slot-table-reserve 真器官，不重写）。

病根（batch381 起表实证）：表建好了，但 S1-S6 started_at=null、
output_path=「见各线交付回报（主会话回填）」占位、events 只有 trial_start。
表若不实时回填，补位哨读它判定就是读一张过期表——跟没表一样，
压缩醒来还会按旧表重复派。纪律写进代码，不靠记性：

1. 派单即回填：assign 同一轮落表，started_at/output_path 必须实数，
   占位符（见各线/待回填/{batch}/{gen}/null）一律拒收。
2. 交付即回填+同一轮补位：complete 落实物五字段后立刻同槽 assign 下一单，
   refill_delay 记账；无储备卡时记 refill_pending+理由，空槽时钟照走，
   >120s 判卡死（承 batch381 EMPTY_SLOT_STUCK_SECONDS）。
3. 回填只补空不改实：backfill_running 只填 null/占位，已有实数与新值
   不一致拒收（防事后篡改 started_at 洗白空槽分钟）。
4. 审计闸：audit_table 查 running 缺实数/占位、empty 无 emptied_at、
   updated_at 过期（>120s 未回填）、running 无 assign 事件、
   deliver 事件缺实物字段；有缺口判不过并逐项列，不填零不洗白。
5. 对账：外部交付回报清单 vs 表内 deliver 事件，回报有表无=未回填缺口。
6. 落盘闸：save_backfilled 审计不过拒写正本（防半截/过期表冒充正本），
   原子写承 batch381 save_json。
"""
import os
import sys

sys.path.insert(
    0,
    os.path.join(
        os.path.dirname(os.path.abspath(__file__)),
        "..", "..", "batch381", "slot-table-reserve",
    ),
)
import slot_table as st  # noqa: E402

PLACEHOLDER_MARKERS = ("见各线", "待回填", "主会话回填", "{batch}", "{gen}", "TBD", "待补")
STALE_SECONDS = st.EMPTY_SLOT_STUCK_SECONDS  # 120s 一个补位周期


def is_placeholder(value):
    if value in (None, ""):
        return True
    return any(m in str(value) for m in PLACEHOLDER_MARKERS)


def _slot(table, slot_id):
    return next(s for s in table["slots"] if s["slot"] == slot_id)


def audit_table(table, at=None):
    """回填审计：逐项列缺口，判定过/不过。at 缺省不查过期（历史表审计）。"""
    st.validate_table(table)
    gaps = []
    assign_gids = {e.get("generation_id") for e in table["events"]
                   if e["kind"] in ("assign", "backfill_assign")}
    for s in table["slots"]:
        if s["state"] == "running":
            for field in ("started_at", "output_path", "last_artifact_at", "line", "task"):
                if is_placeholder(s.get(field)):
                    gaps.append({"slot": s["slot"], "kind": "running_missing",
                                 "field": field, "generation_id": s.get("generation_id")})
            if s.get("generation_id") not in assign_gids:
                gaps.append({"slot": s["slot"], "kind": "running_without_assign_event",
                             "generation_id": s.get("generation_id")})
        elif s["state"] == "empty" and not s.get("emptied_at"):
            gaps.append({"slot": s["slot"], "kind": "empty_without_emptied_at",
                         "note": "空槽时钟未起，卡死判定无从算起"})
    for e in table["events"]:
        if e["kind"] == "deliver":
            for field in ("artifact_path", "artifact_bytes", "tests", "verdict"):
                if e.get(field) in (None, "") or is_placeholder(e.get(field)):
                    gaps.append({"slot": e.get("slot"), "kind": "deliver_missing",
                                 "field": field, "generation_id": e.get("generation_id")})
    if at is not None:
        age = (st.parse_iso(at) - st.parse_iso(table["updated_at"])).total_seconds()
        if age > STALE_SECONDS:
            gaps.append({"slot": None, "kind": "table_stale",
                         "stale_seconds": int(age),
                         "note": "updated_at 超一个补位周期未回填"})
    return {
        "verdict": "过" if not gaps else "不过",
        "gaps": gaps,
        "gap_count": len(gaps),
        "occupancy": "%d/7" % st.running_count(table),
        "events": len(table["events"]),
        "updated_at": table["updated_at"],
    }


def backfill_running(table, slot_id, started_at, output_path, at=None):
    """只补空不改实：填 running 槽的 null/占位字段，实数冲突拒收。"""
    slot = _slot(table, slot_id)
    if slot["state"] != "running":
        raise ValueError("%s 非 running 不可回填在制字段" % slot_id)
    if is_placeholder(started_at) or is_placeholder(output_path):
        raise ValueError("回填值本身是占位符拒收: %r %r" % (started_at, output_path))
    for field, value in (("started_at", started_at), ("output_path", output_path),
                         ("last_artifact_at", started_at)):
        current = slot.get(field)
        if not is_placeholder(current) and current != value and field != "last_artifact_at":
            raise ValueError("%s %s 已有实数 %r 与回填 %r 冲突拒收（防篡改）"
                             % (slot_id, field, current, value))
        if is_placeholder(current):
            slot[field] = value
    at = at or st.now_iso()
    # 起表缺 assign 事件的，补记 backfill 事件（不伪造 assign 时刻）
    if not any(e["kind"] == "assign" and e.get("generation_id") == slot["generation_id"]
               for e in table["events"]):
        table["events"].append({"at": at, "kind": "backfill_assign", "slot": slot_id,
                                "generation_id": slot["generation_id"],
                                "started_at": started_at, "output_path": output_path})
    table["updated_at"] = at
    return slot


def backfill_assign(table, slot_id, card, at=None):
    """派单即回填：卡的 output_path 必须已填实（{batch} 已展开），占位拒派。"""
    if is_placeholder(card.get("output_path")):
        raise ValueError("派单 output_path 占位未展开拒收: %r" % card.get("output_path"))
    return st.assign(table, slot_id, card, at=at)


def complete_and_refill(table, slot_id, artifact_path, artifact_bytes, tests,
                        verdict, next_card=None, pending_reason=None, at=None):
    """交付即回填 + 同一轮补位。无下一单须给理由，空槽时钟照走不洗白。"""
    if is_placeholder(artifact_path) or not artifact_bytes:
        raise ValueError("交付实物路径/字节占位或为零拒收（缺真值不填零）")
    if next_card is None and not pending_reason:
        raise ValueError("交付后无下一单必须记 refill_pending 理由，不许静默空槽")
    at = at or st.now_iso()
    event = st.complete(table, slot_id, artifact_path, artifact_bytes, tests, verdict, at=at)
    if next_card is not None:
        backfill_assign(table, slot_id, next_card, at=at)
        table["events"].append({"at": at, "kind": "refill", "slot": slot_id,
                                "generation_id": next_card["card_id"],
                                "refill_delay_seconds": 0})
        event["refill_delay_seconds"] = 0
    else:
        table["events"].append({"at": at, "kind": "refill_pending", "slot": slot_id,
                                "reason": pending_reason})
        event["refill_delay_seconds"] = None
    table["updated_at"] = at
    return event


def refill_delays(table):
    """从事件链算每槽交付→下一次派单的补位延迟，>120s 列违规。"""
    delays, pending = [], {}
    for e in table["events"]:
        if e["kind"] == "deliver":
            pending[e["slot"]] = e
        elif e["kind"] in ("assign", "backfill_assign") and e["slot"] in pending:
            d = pending.pop(e["slot"])
            delay = (st.parse_iso(e["at"]) - st.parse_iso(d["at"])).total_seconds()
            delays.append({"slot": e["slot"], "delivered": d["generation_id"],
                           "refilled_with": e.get("generation_id"),
                           "delay_seconds": int(delay),
                           "violation": delay > STALE_SECONDS})
    return {
        "delays": delays,
        "violations": [d for d in delays if d["violation"]],
        "still_empty": sorted(pending),
        "max_delay_seconds": max((d["delay_seconds"] for d in delays), default=None),
    }


def reconcile_deliveries(table, reported):
    """外部交付回报 vs 表内 deliver 事件对账。reported=[{generation_id,...}]。"""
    in_table = {e["generation_id"] for e in table["events"] if e["kind"] == "deliver"}
    reported_ids = {r["generation_id"] for r in reported}
    return {
        "reported": len(reported_ids),
        "in_table": len(in_table),
        "unbackfilled": sorted(reported_ids - in_table),
        "verdict": "过" if reported_ids <= in_table else "不过",
    }


def save_backfilled(path, table, at=None):
    """落盘闸：审计不过拒写正本，返回审计结果。"""
    audit = audit_table(table, at=at)
    if audit["verdict"] != "过":
        raise ValueError("槽位表回填审计不过拒落盘: %d 处缺口" % audit["gap_count"])
    st.save_json(path, table)
    return audit


def main():
    base = os.path.dirname(os.path.abspath(__file__))
    seed_path = os.path.join(base, "..", "..", "batch381", "slot-table-reserve",
                             "slot-table.json")
    table = st.load_json(seed_path)
    report = {
        "audited": "batch381/slot-table-reserve/slot-table.json",
        "at": st.now_iso(),
        "audit": audit_table(table),
        "refill": refill_delays(table),
        "discipline": "派单即回填/交付即回填同一轮补位/只补空不改实/"
                      "审计不过拒落盘/空槽>120s判卡死",
        "note": "起表缺口如实列不过，不填零不洗白；主会话按 backfill_running "
                "逐槽补实数后审计转过才可作补位哨判定正本。",
    }
    out = os.path.join(base, "audit-report.json")
    st.save_json(out, report)
    print("audit verdict=%s gaps=%d occupancy=%s -> %s"
          % (report["audit"]["verdict"], report["audit"]["gap_count"],
             report["audit"]["occupancy"], out))
    return report


if __name__ == "__main__":
    main()
