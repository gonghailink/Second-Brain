import tempfile, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from intake_ledger import IntakeLedger

def main():
    with tempfile.TemporaryDirectory() as d:
        p = f"{d}/ledger.jsonl"
        led = IntakeLedger(p)
        assert led.add({"id": "F-1", "title": "Mika", "source": "frontier-issue4", "due": "2026-12-23"}) == "added"
        assert led.add({"id": "F-1", "title": "dup", "source": "x"}) == "duplicate"  # 幂等
        assert led.add({"id": "F-2", "title": "Talorys", "source": "frontier-issue4", "due": "2026-12-23"}) == "added"
        led.transition("F-1", "registered")
        try:
            led.transition("F-1", "absorbed"); assert False, "无落地器官应拒绝吸收"
        except ValueError:
            pass
        led.transition("F-1", "absorbed", landing_organ="语义引擎", verification="盲测过", licence="MIT")
        led.transition("F-2", "watch")
        led2 = IntakeLedger(p)  # 重开恢复
        s = led2.summary(today="2026-12-24")
        assert s["total"] == 2 and s["by_status"]["absorbed"] == 1 and s["by_status"]["watch"] == 1, s
        assert s["overdue"] == [], s  # 已吸收/备查不算逾期
        led2.add({"id": "F-3", "title": "stale", "source": "pool", "due": "2026-12-23"})
        assert led2.summary(today="2026-12-24")["overdue"] == ["F-3"]
    print("TEST_OK 6/6")

if __name__ == "__main__":
    main()
