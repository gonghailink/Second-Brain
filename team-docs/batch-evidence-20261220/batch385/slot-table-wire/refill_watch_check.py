"""补位哨只查版接槽位表（batch385）。

接线：补位哨改读 batch381 槽位表正本判定，替代旧双信号猜测。
纪律（14:47 卡死教训写进代码）：
- 只查不派不施工不写文件：本模块无任何写路径，判定结果只打印 JSON，
  派单/补位由主会话（D0 专线）执行。
- 满 7 静默（action=silent）；<7 报缺槽清单（action=refill，缺几补几）；
  空槽 >120s 另报 stuck；储备可用 <5 报 below_floor。
- 表损坏/校验不过 fail-closed：action=report_error + 退出码 2，
  不猜、不静默、不自动修表。
- D0 专线不计入干活槽占用。
- 单轮只读两文件，目标 <30s（实测毫秒级），180s 超时预算内必回。
"""
import hashlib
import json
import os
import sys
import time

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                "..", "..", "batch381", "slot-table-reserve"))
import slot_table as st  # noqa: E402

DEFAULT_TABLE = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                             "..", "..", "batch381", "slot-table-reserve", "slot-table.json")
DEFAULT_QUEUE = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                             "..", "..", "batch381", "slot-table-reserve", "reserve-queue.json")


def _sha256(path):
    with open(path, "rb") as f:
        return hashlib.sha256(f.read()).hexdigest()


def check(table_path=DEFAULT_TABLE, queue_path=DEFAULT_QUEUE, at=None):
    """只读判定一轮。返回 dict；输入文件哈希前后对账证明未写。"""
    t0 = time.monotonic()
    before = {p: _sha256(p) for p in (table_path, queue_path)}
    table = st.load_json(table_path)
    queue = st.load_json(queue_path)
    action, empty = st.refill_decision(table)
    result = {
        "at": at or st.now_iso(),
        "action": action,
        "empty_slots": empty,
        "running": st.running_count(table),
        "occupancy": "%d/7" % st.running_count(table),
        "stuck_slots": st.stuck_slots(table, at=at),
        "reserve": st.reserve_health(queue),
        "dedicated_counted": False,
        "dispatch": False,
        "construct": False,
        "writes": False,
        "elapsed_ms": round((time.monotonic() - t0) * 1000, 1),
    }
    after = {p: _sha256(p) for p in (table_path, queue_path)}
    result["inputs_unchanged"] = before == after
    if not result["inputs_unchanged"]:
        raise RuntimeError("只查版竟改动输入文件，判定作废")
    return result


def main(argv):
    table_path = argv[1] if len(argv) > 1 else DEFAULT_TABLE
    queue_path = argv[2] if len(argv) > 2 else DEFAULT_QUEUE
    try:
        result = check(table_path, queue_path)
    except Exception as exc:  # fail-closed：报卡点不静默
        print(json.dumps({"action": "report_error", "error": str(exc),
                          "dispatch": False, "construct": False, "writes": False},
                         ensure_ascii=False))
        return 2
    print(json.dumps(result, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
