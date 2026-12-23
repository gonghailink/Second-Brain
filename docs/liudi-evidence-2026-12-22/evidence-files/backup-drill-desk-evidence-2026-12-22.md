# S5 备份演练台证据 2026-12-22（待指挥官验收，不自销账）

与演练记录台（8步勾选计时）、演练计时台（逐步预算/RTO）、验证台（四法检查项推导）分工：本台管演练场次登记、开演前置闸、发现项跟踪与演练节奏，不执行恢复、不碰真包/凭证、不购买、不部署。

## 实物（comms-methods/）
- 核心 backup-drill-desk-core.mjs 7,940B sha256 `fb7d80b9`
- CLI backup-drill-desk.mjs 1,657B sha `a31872ec`（无参出台账写 JSON/MD；--check 只校验一条并推导就绪，自报 ready 实测拒收 exit1）
- 台账 backup-drill-desk-2026-12-22.json 1,684B sha `c4e9fe15`（CLI 实跑生成）+ .md 777B sha `cb88abe1`
- 验证 verify-backup-drill-desk.mjs 4,231B sha `420c6472`：实跑两遍均 26 pass / 0 fail，记账后回读复跑见开关账；回归演练记录台 39/0、演练计时台 18/0 未破

## 真功能
- 场次登记校验：drillId/packId/mode（synthetic/isolated-real）/operator/reviewer（异人）/scheduledDate + 六前置布尔逐项；自报 ready/passed/verdict/recoverableProven、凭证、金额字段嵌套也整条拒收。
- 开演前置闸推导不信自报：真演练须指纹登记齐/目录清点齐/解密沙箱先过/隔离确认/持包席点名/验收人点名六项全齐，缺项逐名列 gaps 且 blocked；全齐也只到 ready-awaiting-commander-release，放行归指挥官、台不自放行。合成演练只须隔离确认，合成通过永不等于可恢复证明。
- 发现项跟踪：findingId/title/owner/dueDate，关闭只到 closed-awaiting-acceptor 且关闭人≠负责人；逾期 open 逐名列。
- 登记闸：同 drillId 同字段幂等、异字段冲突停闸报指挥官不覆盖；未知包场次逐名列。
- 节奏推导：逐包真演练场数/上次日期/距今天数，30 天节奏为提案口径（never-drilled/overdue-proposal/within-cadence-proposal）。

## 现状真数
- 已知包 2：pack-2026-12-19（GitHub 腿 526,741B）、pack-2026-12-17（网盘腿 518,508B）
- 真演练场次登记 **0**，判定 `real-drill-never-run`，两包节奏 never-drilled
- 就绪探针（只推导不入账）：两包真演练均 blocked，各缺六前置全项——指纹仍缺 14 字段、目录 missingHash=2、解密仅合成、隔离未确认、A/B 持包席未点名、验收人未点名
- 发现项 open 0、逾期 0，无假场次入账

## 边界照实
演练台就绪≠可恢复；四证 0/4，recoverableProven=false，productionReady=false，ruling=null，executed=false，purchaseAllowed=false，amount=null。

待指挥官裁：六前置口径与 30 天节奏定版、前置补齐顺序与唯一操作人、首场真演练放行时点；介质三决策与购买归 James（钱只列不买）。
