"""夜巡对齐抽查样机测试: python3 test_night_align.py"""
import tempfile
from datetime import date
from pathlib import Path

from night_align import LandedItem, run_patrol, sample_items

PATROL = date(2026, 12, 20)  # 查 2026-12-19 落地件


def good(item_id, evidence):
    text = f"正本原文……登记标记-{item_id}……完"
    return LandedItem(item_id=item_id, title="落地件", landed_on="2026-12-19",
                      canonical="母体正本", marker=f"登记标记-{item_id}",
                      canonical_text=text, readback_chars=len(text),
                      evidence_path=evidence, owner="liudi")


def main():
    passed = 0
    with tempfile.TemporaryDirectory() as td:
        ev = str(Path(td) / "evidence.md")
        Path(ev).write_text("实物", encoding="utf-8")

        # 1 全过: 偏差为空 (偏差才报, 上层可静默)
        r = run_patrol([good("a", ev), good("b", ev)], PATROL)
        assert r["verdict"] == "过" and r["deviations"] == [], r
        passed += 1

        # 2 登记标记不在正本原文 -> 不过, 带责任席
        bad = good("c", ev)
        bad.canonical_text = "正本原文没有标记"
        bad.readback_chars = len(bad.canonical_text)
        r = run_patrol([bad], PATROL)
        assert r["verdict"] == "不过"
        assert r["deviations"][0]["owner"] == "liudi"
        assert any("未出现" in x for x in r["deviations"][0]["reasons"])
        passed += 1

        # 3 未回读 -> 待补 (不冒充过, 也不误判不过)
        nr = good("d", ev)
        nr.canonical_text = None
        nr.readback_chars = None
        r = run_patrol([nr], PATROL)
        assert r["verdict"] == "待补", r
        passed += 1

        # 4 回读字数对不上 -> 不过 (口头回读数不算数)
        mm = good("e", ev)
        mm.readback_chars += 100
        r = run_patrol([mm], PATROL)
        assert r["verdict"] == "不过"
        assert any("对不上" in x for x in r["deviations"][0]["reasons"])
        passed += 1

        # 5 实物路径不存在 -> 不过; 无路径 -> 待补
        ghost = good("f", str(Path(td) / "nope.md"))
        assert run_patrol([ghost], PATROL)["verdict"] == "不过"
        noev = good("g", "")
        assert run_patrol([noev], PATROL)["verdict"] == "待补"
        passed += 1

        # 6 未指定正本/无标记 -> 不过
        nc = good("h", ev)
        nc.canonical = ""
        nc.marker = ""
        assert run_patrol([nc], PATROL)["verdict"] == "不过"
        passed += 1

        # 7 非前一日落地件 -> 待补并说明不在抽查面
        old = good("i", ev)
        old.landed_on = "2026-12-18"
        r = run_patrol([old], PATROL)
        assert r["verdict"] == "待补" and r["checked_date"] == "2026-12-19"
        passed += 1

        # 8 确定性抽样: 20件抽5, 同日重跑同一批; 幂等报告哈希
        items = [good(f"item-{n:02d}", ev) for n in range(20)]
        s1 = [i.item_id for i in sample_items(items, PATROL, 5)]
        s2 = [i.item_id for i in sample_items(items, PATROL, 5)]
        assert s1 == s2 and len(s1) == 5
        r1, r2 = run_patrol(items, PATROL), run_patrol(items, PATROL)
        assert r1["report_hash"] == r2["report_hash"]
        assert r1["total_landed"] == 20 and r1["sampled"] == 5
        passed += 1

        # 9 只查不补: 报告明示 auto_fix=False, 偏差件不被改写
        bad2 = good("j", ev)
        bad2.marker = "不存在的标记"
        before = (bad2.canonical, bad2.marker, bad2.readback_chars)
        r = run_patrol([bad2], PATROL)
        assert r["auto_fix"] is False
        assert (bad2.canonical, bad2.marker, bad2.readback_chars) == before
        passed += 1

        # 10 混合判定优先级: 不过 > 待补 > 过
        pend = good("k", ev)
        pend.canonical_text = None
        pend.readback_chars = None
        fail = good("l", ev)
        fail.marker = "缺失标记"
        r = run_patrol([good("m", ev), pend, fail], PATROL)
        assert r["verdict"] == "不过" and len(r["deviations"]) == 2
        passed += 1

    print(f"night-align tests: {passed}/10 passed")


if __name__ == "__main__":
    main()
