# S3 采集校验台证据 2026-12-22（待指挥官验收，不自销账）

## 真功能
- 行级模式校验：字段规则必填/类型（number/integer/string/boolean/date）/范围/枚举/正则/唯一，逐行逐字段实算违规，逐条列 rowIndex/field/rule/detail，汇总 byRule/byField/坏行数/违规率。
- 模式本身先校验：重复字段、坏类型、min>max、坏正则、数值规则误用、空模式整单拒。
- 判定纯推导：零行 `unknown-no-rows` 违规率 null 不垫绿；零违规只到 `pass-awaiting-acceptor`；有违规 `violations-found`。自报 violationCount/passed/verdict、凭证类字段（嵌套也查）整条拒；未知字段逐行记违规；台永不自判合格、永不自动修复删行。
- CLI：无参生成台账 JSON+MD；`--check file.json`（{schema,rows}）只校验，违规 exit1（坏样例实跑 pattern 违规 exit1，快照在 ~/.cache/s3-validation-desk-bak/，未用 /tmp）。

## 现状真数
- 三试点（WDI GDP / OECD 失业 / Eurostat une_rt_a）首抓未行，各带 3 字段模式、行数 0，判定全 `unknown-no-rows`，总违规 0 不冒充合格。
- 完整三锁 0/17，登记 0/83，`captureAllowed=false`、`firstCaptureDone=false`、`paid=false`、`productionReady=false`、`ruling=null`、`selfClosed=false`。

## 实物（comms-methods/）
- 核心 sansuo-validation-desk-core.mjs 10,899B sha256 `426379f5`
- 验证 verify-sansuo-validation-desk.mjs 3,441B，实跑两遍均 28 pass / 0 fail（模式拒收 6 类、干净行、十类违规逐名、空行未知、自报/凭证拒、行数帽、种子真数）
- 台账 sansuo-validation-desk-2026-12-22.json 1,783B sha `d222a0df`（核心实跑生成）+ MD 661B

## 待指挥官裁
- 字段规则集与三试点模式口径定版、违规处置（隔离/退回）落点、首抓后真行入台时点与唯一操作人；付费/商用停报 James。
