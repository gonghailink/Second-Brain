# S5 备份演练计时台真功能证据（2026-12-22，待指挥官验收，不自销账）

- 核心 backup-drill-timing-desk-core.mjs：8步逐步耗时对预算（提案口径）、超时标记、最慢步与占比、步间空档 gap、总时长对 RTO 30分钟提案、缺步 incomplete 不垫绿、两轮对比 delta/退步/改进逐名；凭证类字段/负数/未知步拒收；CLI 无参合成样例、`--check run.json` 只分析不写。
- 合成样例实算：总1500000ms、步和1470000ms、空档30000ms、最慢 hash-recheck 700000ms 占47.6% 且超时100000ms（预算600000）、RTO达成、verdict=overtime-steps。
- 验证 verify-backup-drill-timing-desk.mjs 两遍 18 pass / 0 fail。
- 边界：合成计时≠真演练，recoverableProven=false、四证0/4、productionReady=false、ruling=null、未部署、不碰真包/凭证。预算/RTO为提案待指挥官定版；介质三决策归James。
