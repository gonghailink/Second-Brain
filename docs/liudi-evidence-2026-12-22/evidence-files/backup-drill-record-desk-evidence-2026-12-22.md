# S5 备份恢复演练记录台真功能证据（2026-12-22，待指挥官验收，不自销账）

- 核心 `backup-drill-record-desk-core.mjs` 3942B sha256 `b7dfa55f`：8 步演练（指纹核对/隔离确认/解密沙箱/目录清点/哈希复核/抽样回读/销毁清理/结果登记）状态机，逐步 start→pass/fail 勾选，前置必过才许下一步，逐步计时 durationMs 与总时长 totalMs 实算，操作人≠复核人，凭证类字段/备注拒收，时间倒退拒收。
- 验证 `verify-backup-drill-record-desk.mjs` 1880B sha `6523343f`：实跑两遍 **39 pass / 0 fail**（含拒收：缺字段/同人/凭证字段/跳步/未开先过/时间倒退/凭证备注/失败后续步/未完收尾/未知步）。
- 合成演练实跑：8/8 pass，逐步 500ms，总 4800ms，verdict=`synthetic-drill-pass`。
- 边界照实：不碰真包、不碰凭证、未部署；合成通过 ≠ 真包可恢复，`recoverableProven=false` 恒定，四证仍 0/4，真演练待指纹登记+隔离+介质决策齐后另行放行。
- 待指挥官裁：8 步口径与计时字段定版、真演练放行条件；介质三决策归 James。
