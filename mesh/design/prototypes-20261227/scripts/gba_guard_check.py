#!/usr/bin/env python3
"""GBA 防双点判定: ISO 周键幂等口径复算 (本地判定, 不点火不联网)。
口径: week_key = ISO 年-W周 (date -u +%G-W%V 同义)。
同周键已跑 -> skip; 跨周 -> allow; permissions 最小段须在补丁后 workflow 中存在。
"""
import datetime, pathlib, sys

def week_key(d: datetime.date) -> str:
    iso = d.isocalendar()
    return f"{iso[0]}-W{iso[1]:02d}"

def decide(today: datetime.date, last_run_week: str | None) -> str:
    if last_run_week is None:
        return "allow"
    return "skip" if week_key(today) == last_run_week else "allow"

def selftest() -> int:
    checks = []
    # 1 周键计算: 2026-12-28 周一 = 2026-W53
    checks.append(("week_key_2026-12-28", week_key(datetime.date(2026,12,28)) == "2026-W53"))
    # 2 同周跳过: 2026-12-28 已跑, 12-30 同周再点 -> skip
    checks.append(("same_week_skip", decide(datetime.date(2026,12,30), "2026-W53") == "skip"))
    # 3 跨周放行: 2027-01-04 下一周 -> allow
    checks.append(("cross_week_allow", decide(datetime.date(2027,1,4), "2026-W53") == "allow"))
    # 4 无历史放行
    checks.append(("no_history_allow", decide(datetime.date(2026,12,28), None) == "allow"))
    # 5 permissions 最小段存在于补丁后副本, 且只有 contents: read
    wf = pathlib.Path.home()/"workspace/custom-skills/obsidian-wiki-brain/wiki/gba-patch-work/aladdin-weekly.yml"
    txt = wf.read_text() if wf.exists() else ""
    checks.append(("permissions_minimal", "\npermissions:\n  contents: read\n" in txt and "contents: write" not in txt))
    # 6 周键带进 ingest + concurrency 串行兜底仍在
    checks.append(("week_in_ingest", "week=$WEEK_KEY" in txt and "concurrency:" in txt))
    # 7 原件无 permissions (补丁确有增量, 非空补丁)
    orig = pathlib.Path(str(wf)+".orig")
    checks.append(("orig_no_permissions", orig.exists() and "\npermissions:" not in orig.read_text()))
    ok = sum(1 for _,v in checks if v)
    for name,v in checks:
        print(f"{'ok' if v else 'FAIL'} {name}")
    print(f"selftest ok {ok}/{len(checks)} week_key_2026-12-28={week_key(datetime.date(2026,12,28))}")
    return 0 if ok == len(checks) else 1

if __name__ == "__main__":
    sys.exit(selftest() if "--selftest" in sys.argv else selftest())
