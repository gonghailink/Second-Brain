# S3 采集版本对比台证据（2026-12-22，待指挥官验收，不自销账）

## 做成的真功能
同一源同一指标两个版本（vintage）逐行对比台，承版本钉台的钉级差异之下做行级对比：
按 entity+period 对齐新旧两版，分类 unchanged / revised（轻微/中度/重大三档）/
added-in-new / removed-in-new / missing-to-value / value-to-missing / missing-both /
unit-mismatch（不可比不硬算）；修订幅度 absRevision/relRevision 实算（旧值 0 相对
幅度 null 不垫数、标 material-revision-zero-base），汇总修订数/重大数/最大与平均相对
修订/最大修订逐名 top5。修订只标记、永不取舍新旧值，`resolvedValue` 恒 null；
判定只到 identical-awaiting-ruling / revised-awaiting-ruling，采用哪版须指挥官裁定，
`captureAllowed` 恒 false。不同源或不同指标判 incomparable，不硬算。

- 录入校验：快照 7 字段 + 行 5 字段白名单；ruling/verdict/resolvedValue/chosenVersion/
  captureAllowed/paid/registered/lockStatus/productionReady/凭证类字段嵌套也整条拒收
  （台推导，不信自报）；value=null 须带 missingReason 不垫 0；period 格式、synthetic
  布尔、重复行键、行数帽 200（与版本钉台同口径）全校验。
- CLI：无参生成台账 JSON+MD；`--check snapshot.json` 只校验不写（坏样例实跑拒收
  exit 1）；`--compare old.json new.json` 两版对比。
- 修订分档阈值提案口径：轻微相对修订 ≤0.001、重大 >0.01，台内明标 proposal，
  待指挥官定版。

## 实算（合成演示，不入真账）
合成旧版 5 行 → 新版：revised 1（AAA 100→108，相对修订 8% 重大）、unchanged 1、
missing-to-value 1、value-to-missing 1、added-in-new 1、removed-in-new 1，
totalKeys 6，verdict=revised-awaiting-ruling。逐条 synthetic=true，不冒充真数据。

## 现状真数
真对比 0（首抓未行，不垫数）；完整三锁 0/17、本地登记 0/83 口径不变；
`captureAllowed=false`、`firstCaptureDone=false`、`paid=false`、`ruling=null`、
`productionReady=false`、`selfClosed=false`、网络 0。未部署。

## 实物（comms-methods/）
- 核心 sansuo-version-compare-desk-core.mjs 11,592B sha256 `84006eb1`
- 台账 sansuo-version-compare-desk-2026-12-22.json 5,982B sha `4ad58f54`（核心实跑生成）
- 台账 sansuo-version-compare-desk-2026-12-22.md 724B sha `d07c74e0`
- 验证 verify-sansuo-version-compare-desk.mjs 5,078B sha `bcfa8324`：
  实跑两遍均 31 pass / 0 fail（拒收 11 类、分类 6 类、重大 8% 实算、相同版/
  不可比/单位不一致/零基/轻微档、台账回读）；回归版本钉台 23/0 未破。

## 待指挥官裁
修订分档阈值（0.001/0.01）定版、重大修订处置口径（出分歧表/停用旧版时点）、
与版本钉台 supersedes 链并轨方式、真版本入台时点（随试点首抓裁定）；
付费/商用停报 James。
