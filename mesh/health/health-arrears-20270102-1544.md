# 今日健康欠项继续 2027-01-02 15:44 CST

备份：~/memory/backups/20270102-health-arrears-1544/（旧清单+全量报告+runner副本，可回滚）

## 护CPU负荷复查错峰实效
- 15:43 loadavg 6.23/6.58/5.90（4核），CPU pressure some avg10=34.65，IO some avg10=37.27/full=13.44。
- 实测主因：并行重活+全仓长grep/du。本席长查当场停掉后 IO some avg10 37.27→9.53→8.15，full 13.44→2.83，定向查有效。
- loadavg 仍 5.85/6.44/5.92 未降到4以下，CPU pressure some avg10=38.98：错峰尚未完全见效，不冒充已好。规矩：禁全仓grep/du、定向查、重活错峰限并行，下轮（01-05）复查 loadavg<4 与 pressure。

## 脚本26件逐件证死继续
定向语料（AGENTS/MEMORY/hooks定义/systemd/非归档cron/MANIFEST/脚本互引）逐件引用+语法检查：
- 26件语法全 ok（.sh bash -n、.py py_compile、.mjs node --check）。
- 唯一证死：backup-missing-day-alert-runner.mjs 3242B refs=0，cron今日已停用（停备豁免）→ 移入 ~/hooks/scripts/archive-20270102/ 可恢复，sha256 451799e7…备份与归档一致。scripts 现25件。
- skill_autosync.sh refs=0（语料内）但今日哨兵多次绿、镜像在跑，保留不误杀。
- 其余24件均有 MANIFEST/定义/互引/在跑进程（mesh watchdog+listener 在跑、门铃/哨兵/补给日志今日新鲜），保留。对「留6」口径仍超，合并须逐件功能对照，不盲删，欠项滚下轮。

销账由指挥官亲验决定，自己不销自己。
