# S6 真功能交付证据：驾驶舱评分面更新核查（第二次更新）

- 时间：2026-12-22 05:02 CST（快照 collectedAt 2026-12-21T21:02:48Z）
- 状态：待指挥官验收，不自销账；不部署；唯一操作人 S6 本席
- 停刷模板：本件只核查更新评分实数面，无模板闸

## 核查发现
- 旧快照（04:55 CST）过期：真功能 94 件、六线交付 96 件 163.9 件/时；界面节内嵌样本同为旧数，file:// 回退会显过期数。
- 真数源重跑刷新：主席真功能台账真 124 件/模板 0 件；健康摘要模板样 798 节占比 0.284、星 2814、本体 5,025,416B。

## 更新动作
1. `chair-real-function-ledger.mjs` + `chair-cockpit-health-summary.mjs` 重跑刷新真数源。
2. `cockpit-scoring-real-numbers-core.mjs` 重跑生成新快照（3,049B sha256 前缀 `0ae7db4b`）。
3. 内嵌样本原地同步新数：节文件与驾驶舱各唯一命中 1 处（realCount 94→124、sixLineDeliveries 96→125、deliveriesPerHour 163.9→175.2），同步后深查重复元素 id 0、坏锚点 0、本节 1 处、本体 5,025,418B（并行增长，报告时重数）。
4. 验证 `verify-cockpit-scoring-real-numbers.mjs` 实跑 16 pass / 0 fail，记账后回读复跑。

## 新实数（05:02 CST，并行增长报告时重数）
- 真功能 124 件、模板 0 件、模板样占比 28.4%、星 2814。
- 六线交付 125 件（S1 20/S2 20/S3 22/S4 20/S5 23/S6 20），175.2 件/时；台账真功能 124 与交付登记 125 差 1，为并行时点/口径差，如实并列不调平。token 无机器实数待补不垫数。
- 带队维待补不打分：头像内容无机器实数、chair-anchor 过期 1031 分钟如实标 stale、MAIN 交付登记 0 不冒充。
- 诚实账 6 项全列（四证 0/4、盲评 0/64、三锁 0/17 登记 0/83、未部署、验收未销账、全量回归 3806 未跑），指针全存在，自销账 0。
- 提案分 63（真功能 25+效率 25+诚实 13，带队待补，3 维）；`finalScore=null`、`ruling=null`、分数线未定。

## 实物（驾驶舱 files/）
- 核心 cockpit-scoring-real-numbers-core.mjs 6,839B sha256 `728a1c79`（未改）
- 快照 cockpit-scoring-real-numbers-2026-12-22.json 3,049B sha `0ae7db4b`
- 验证 verify-cockpit-scoring-real-numbers.mjs 3,347B sha `facd21a5`，16/0
- 界面节 cockpit-scoring-real-numbers-section.html 2,122B sha `4a87ccd2`

## 边界照实
`productionReady=false`，未部署；评分权重/分数线待 James 定版，带队维（头像内容/token）机器实数待补，截图未做（装机须批准）。
