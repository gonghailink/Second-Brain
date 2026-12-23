# S3 采集修订台证据 2026-12-22（待指挥官验收，不自销账）

## 真功能
- 修订事件登记校验：12 字段白名单（revisionId/sourceId/indicator/entity/period/unit/oldValue/newValue/oldVintageDate/newVintageDate/reasonCode/evidenceRef）；period 支持 YYYY / YYYY-MM / YYYYQn；新 vintage 须晚于旧、假日期、同值冒充修订、坏原因码（6 类）、缺证据指针整条拒；自报 materiality/severity/verdict/resolvedValue/chosenValue、captureAllowed/paid/registered/ruling、凭证类字段（嵌套也拒）整条拒收，重要性只推导不信自报。
- 单条推导：绝对/相对修订、方向、符号翻转、零基（相对幅度 null 不垫数）、修订滞后天数；重要性分档提案口径——相对修订 ≤0.1% 轻微、≤1% 中度、其余重大，符号翻转与零基恒重大。
- 修订链：同源同指标同实体同期按 newVintageDate 串链，逐环核 oldValue 等于上一环 newValue，断链逐名列 expected/actual 不取舍；累计修订（首旧→末新）实算。
- 注册表汇总：同 id 同字段幂等计数、异字段冲突停闸、无效逐名、重大数/分档计数/原因计数、符号翻转与零基逐名、平均绝对相对修订与平均带符号相对修订（修订偏差）、最大相对修订逐名；空表统计恒 null 不垫数。
- CLI：无参生成台账 JSON+MD；`--check event.json` 只校验推导不写（自报 materiality 样例实跑拒收 exit 1）；`--analyze events.json` 批量注册表分析。
- 与版本对比台分工：彼为两版快照逐行对比，本台为单条修订事件链与偏差统计，不重复造口径。

## 合成实算（不入真账）
- 100→108（滞后 30 天）：相对修订 8% 重大、方向 up；100→100.05 轻微；100→100.5 中度；2→-1 符号翻转重大；0→3 零基重大、相对幅度 null。
- 链 100→108→106：连续无断链，累计 +6 / +6%；改第二环 oldValue=999 断链逐名命中（expected 108 / actual 999）。

## 现状真数
- 真修订事件 **0**（首抓未行，不塞合成）；完整三锁 **0/17**、本地登记 **0/83**、未付费、未联网、未部署。

## 实物
- 核心 sansuo-revision-desk-core.mjs 8,402B sha256 `06e23b6f`
- 台账 sansuo-revision-desk-2026-12-22.json 777B sha `b113f879` + .md 381B，核心实跑生成回读对版
- 验证 verify-sansuo-revision-desk.mjs 3,952B：实跑两遍均 30 pass / 0 fail；回归版本对比台 31/0 未破；记账后回读复跑见开关账

## 边界
`ruling=null`、`resolvedValue=null`、`captureAllowed=false`、`firstCaptureDone=false`、`paid=false`、`productionReady=false`、`selfClosed=false`、网络 0。修订只标记不取舍新旧值。

## 待指挥官裁
重要性分档阈值（0.1%/1%）定版、原因码 6 类口径、断链处置与重大修订升级口径、真修订事件入台时点（首抓后）；付费/商用停报 James。
