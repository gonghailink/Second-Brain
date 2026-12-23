# S3 采集三锁判定台证据（2026-12-22，待指挥官验收，不自销账）

真功能：三腿录入（官方/独立/分母版本，每腿 state present/half/missing + evidenceRef）→ 锁态纯推导，不信自报 lockStatus；判定台永不放行。

## 实算
- 三试点承登记台实查：WDI/OECD/Eurostat 均官方齐/独立半/分母齐 → half-locked 3/3，三腿齐待裁 0，80 空槽未判定恒不算锁。
- OECD 许可挡首抓单列（独立闸，锁态不清许可）。
- 合成三腿齐只到 `three-legs-present-awaiting-ruling`，`captureAllowed=false`、`completeLockDeclared=false`；分歧恒 `diverged-half-locked`；全缺 `unlocked`。
- 拒收实测：自报 lockStatus/captureAllowed/ruling、凭证字段、未知字段/腿、present/half 无证据、missing 带假证据、坏 state、缺腿、divergence 非布尔、未来时间、无 sourceId。

## 实物（comms-methods/）
- 核心 `sansuo-three-lock-judgement-desk-core.mjs` 8,777B sha256 `c808a08a`（CLI 无参生成台账，`--check entry.json` 只校验不写，合成全齐实跑过）
- 台账 `sansuo-three-lock-judgement-desk-2026-12-22.json` 5,011B sha `5ee94cc3` + `.md` 923B sha `2f64aae5`，核心实跑生成回读对版
- 验证 `verify-sansuo-three-lock-judgement-desk.mjs` 3,155B sha `6f62126e`：实跑两遍均 31 pass / 0 fail；回归许可台 28/0、登记台 23/0 未破

## 边界照实
`ruling=null`、`executed=false`、`captureAllowed=false`、`firstCaptureDone=false`、`paid=false`、`productionReady=false`、`selfClosed=false`、网络 0；完整三锁 0/17、本地登记 0/83 不变。合成全齐条不入台账冒充。

待指挥官裁：三腿 state/证据口径定版、独立腿补齐路径与分歧对账口径、83 源真表下发后逐源判定执行序；付费/商用停报 James。
