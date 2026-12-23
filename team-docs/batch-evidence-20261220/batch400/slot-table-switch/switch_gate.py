"""槽位表正本切换验证（batch400）。

问题：补位哨判定正本从旧双信号（账本活动+mesh心跳猜在制数）
切到 batch381 槽位表，何时才许切？batch385 已验证只查判定器能读表，
batch388 已验证回填纪律，但现行种子表审计 25 缺口判不过——
此时硬切等于拿过期表当正本，压缩醒来按旧表重复派，比双信号更坏。

本件是切换闸，不是切换本身（cron 本体改调用属主会话维护）：
1. 审计闸：batch388 audit_table 必须过（running 实数齐、assign 事件齐、
   empty 有 emptied_at、updated_at 不过期）。不过 -> 挡切，双信号照旧。
2. 储备闸：可用储备 >=5（batch381 RESERVE_FLOOR），否则切过去也无货补。
3. 影子双跑闸：切换前至少 3 轮影子对照，双信号在制数与槽位表在制数
   逐轮一致、判定器无 report_error、单轮 <30s（180s 超时预算内）。
   不足 3 轮判待补（不是不过：数据没攒够），任一轮不一致判不过。
4. 只查纪律：判定器 inputs_unchanged 必须真，dispatch/construct/writes
   全 False（承 batch385，14:47 卡死教训）。
5. 回滚预案随判定产出：切换后任一轮 report_error/审计转不过/双跑不一致，
   立刻退回双信号并报卡点，不静默、不自动修表。

判定三选一：过（许切）/ 不过（挡切，列 blockers）/ 待补（影子轮数不足）。
钱/处罚永不 AI 终裁；未部署未接生产总线。
"""
import hashlib
import json
import os
import sys

_HERE = os.path.dirname(os.path.abspath(__file__))
for _rel in (("batch381", "slot-table-reserve"),
             ("batch385", "slot-table-wire"),
             ("batch388", "slot-table-backfill")):
    sys.path.insert(0, os.path.join(_HERE, "..", "..", *_rel))
import slot_table as st  # noqa: E402
import backfill as bf  # noqa: E402
import refill_watch_check as rwc  # noqa: E402

SHADOW_ROUNDS_REQUIRED = 3
ROUND_BUDGET_MS = 30000
TARGET_SLOTS = 7


def shadow_compare(dual_running, slot_result):
    """一轮影子对照：双信号在制数 vs 槽位表判定。返回对照记录。

    旧双信号阈值是 5、新槽位是 7，动作口径不同不直接比 action，
    只比在制数实数；动作由在制数按 7 槽口径推导后对 slot action。
    """
    derived_action = "silent" if dual_running >= TARGET_SLOTS else "refill"
    agree = (dual_running == slot_result["running"]
             and derived_action == slot_result["action"]
             and slot_result.get("inputs_unchanged") is True
             and not slot_result.get("dispatch")
             and not slot_result.get("construct")
             and not slot_result.get("writes")
             and slot_result.get("elapsed_ms", 10 ** 9) < ROUND_BUDGET_MS)
    return {
        "dual_running": dual_running,
        "slot_running": slot_result["running"],
        "derived_action": derived_action,
        "slot_action": slot_result["action"],
        "elapsed_ms": slot_result.get("elapsed_ms"),
        "agree": agree,
    }


def evaluate_switch(table, queue, shadow_rounds, at=None):
    """切换闸判定。shadow_rounds=[shadow_compare 记录...]（时间序）。"""
    blockers = []
    pending = []

    audit = bf.audit_table(table, at=at)
    if audit["verdict"] != "过":
        blockers.append({
            "gate": "audit",
            "detail": "槽位表回填审计不过 %d 处缺口，切过去是拿过期表当正本"
                      % audit["gap_count"],
            "gap_count": audit["gap_count"],
        })

    reserve = st.reserve_health(queue)
    if reserve["below_floor"]:
        blockers.append({
            "gate": "reserve",
            "detail": "可用储备 %d < %d，切过去无货补位先补卡"
                      % (reserve["usable"], st.RESERVE_FLOOR),
        })

    if len(shadow_rounds) < SHADOW_ROUNDS_REQUIRED:
        pending.append({
            "gate": "shadow",
            "detail": "影子双跑 %d/%d 轮，轮数不足不许切"
                      % (len(shadow_rounds), SHADOW_ROUNDS_REQUIRED),
        })
    else:
        recent = shadow_rounds[-SHADOW_ROUNDS_REQUIRED:]
        bad = [r for r in recent if not r["agree"]]
        if bad:
            blockers.append({
                "gate": "shadow",
                "detail": "最近 %d 轮影子对照 %d 轮不一致，双信号与槽位表对不上"
                          % (SHADOW_ROUNDS_REQUIRED, len(bad)),
                "bad_rounds": bad,
            })

    if blockers:
        verdict = "不过"
    elif pending:
        verdict = "待补"
    else:
        verdict = "过"
    return {
        "verdict": verdict,
        "switch_allowed": verdict == "过",
        "canonical_after": "slot-table" if verdict == "过" else "dual-signal",
        "blockers": blockers,
        "pending": pending,
        "audit": {"verdict": audit["verdict"], "gap_count": audit["gap_count"],
                  "occupancy": audit["occupancy"]},
        "reserve": reserve,
        "shadow_rounds": len(shadow_rounds),
        "shadow_required": SHADOW_ROUNDS_REQUIRED,
    }


def switch_plan():
    """切换与回滚步骤（判定过后主会话执行，本件不自动切 cron）。"""
    return {
        "steps": [
            "快照现行补位哨配置与槽位表（哈希登记，可逆锁）",
            "补位哨 cron 改调用 batch385 refill_watch_check 只查判定器",
            "连看 3 轮：满7静默/缺槽报清单/无超时无 report_error",
            "双账检查点登记切换时刻与三轮实数",
        ],
        "rollback_triggers": [
            "任一轮 report_error（表损坏/generation重复/文件缺失）",
            "审计转不过（回填断档，updated_at 过期）",
            "影子对照再现不一致",
        ],
        "rollback": "立刻退回双信号判定并报卡点（卡在哪/哪条规矩/谁动），"
                    "不静默、不自动修表、不拿过期表硬撑",
    }


def _sha256(path):
    with open(path, "rb") as f:
        return hashlib.sha256(f.read()).hexdigest()


def main():
    table_path = rwc.DEFAULT_TABLE
    queue_path = rwc.DEFAULT_QUEUE
    table = st.load_json(table_path)
    queue = st.load_json(queue_path)
    # 真表影子一轮：双信号在制数本席无一手实数（属主会话/cron），
    # 不编造——以槽位表自身在制数作对照只验判定器通路，标注 dual_source。
    slot_result = rwc.check(table_path, queue_path)
    shadow = [shadow_compare(slot_result["running"], slot_result)]
    shadow[0]["dual_source"] = "self-check-only（双信号实数待主会话影子轮回填，不编造）"
    result = evaluate_switch(table, queue, shadow)
    report = {
        "at": st.now_iso(),
        "table": "batch381/slot-table-reserve/slot-table.json",
        "table_sha256": _sha256(table_path),
        "queue_sha256": _sha256(queue_path),
        "slot_check": slot_result,
        "shadow": shadow,
        "gate": result,
        "plan": switch_plan(),
        "note": "现行种子表审计不过+影子轮数不足，切换闸挡切属预期；"
                "主会话逐槽回填实数、影子双跑满3轮一致后重跑本闸。",
    }
    out = os.path.join(_HERE, "switch-report.json")
    st.save_json(out, report)
    print("switch verdict=%s allowed=%s blockers=%d pending=%d -> %s"
          % (result["verdict"], result["switch_allowed"],
             len(result["blockers"]), len(result["pending"]), out))
    return report


if __name__ == "__main__":
    main()
