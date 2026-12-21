# S5 备份同步状态台证据 2026-12-22

待指挥官验收，不自销账。不碰真包、不碰凭证、未部署。

## 真功能
- 两腿观测录入校验：GitHub异地腿/网盘同CF故障域腿，未知腿、未来包日期（北京日历日）、坏字节、坏哈希、缺观察人/方法、凭证/内容类字段整条拒收。
- 同步落后判定：逐腿年龄（北京日历日）、相对领跑腿落后天数、in-sync/lagging-warn/lagging-alarm；缺腿 alarm-missing-leg；同日包字节或哈希不一致 halted 停闸报指挥官，不覆盖任一腿。
- 旧观测不覆盖新包；坏观测进 rejected 不垫绿；阈值 config 可覆盖。
- CLI：无参出台账 JSON+MD，`--check` 只校验一条，`--judge` 判一组观测，均实跑过。

## 现状真数
- GitHub包 2026-12-19 526,741B，年龄3天，领跑；网盘包 2026-12-17 518,508B，年龄5天，落后2天 lagging-warn；总体 warn。
- 动作：网盘腿以 GitHub 最新包为准补同步（定时同步未挂，须人工/指挥官排）。
- 指纹未登记缺14字段（sha256=null 如实）；同步齐≠可恢复；四证0/4，recoverableProven=false，productionReady=false，ruling=null。
- 阈值 warn落后1天/alarm落后3天为提案口径，待指挥官定版。

## 实物
- 核心 backup-sync-status-desk-core.mjs 6,295B sha256 a84d9fe1
- CLI backup-sync-status-desk.mjs 716B
- 台账 backup-sync-status-desk-2026-12-22.json 1,135B + .md 584B（核心实跑生成回读对版）
- 验证 verify-backup-sync-status-desk.mjs 3,457B：实跑两遍均 23 pass / 0 fail

待指挥官裁：落后阈值定版、补同步排程与唯一操作人、A/B持包席点名登记指纹后哈希比对启用；介质三决策归 James。
