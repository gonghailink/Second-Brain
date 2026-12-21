# S3 采集分歧对账台证据（2026-12-22，待指挥官验收，不自销账）

## 做成的真功能
三源三角锁三腿（official 官方 / independent 独立 / denominator 分母版本）同题对账台：
同一 indicator+entity+period 各腿数值并排，纯推导算 absSpread / maxRelDiff（以官方腿为参照，
无官方腿以最大绝对值为参照并明标），分类 aligned / minor-divergence / major-divergence /
single-leg-only（半锁）/ same-leg-conflict / unit-mismatch（不可比不硬算）/ all-missing；
vintage 不一致单独标记。分歧只标记、永不平均抹平、永不取舍，`resolvedValue` 恒 null；
对齐只到 aligned-awaiting-ruling，`captureAllowed` 恒 false，放行/取舍须指挥官裁定。

- 录入校验：13 字段白名单；ruling/verdict/resolvedValue/chosenLeg/captureAllowed/paid/
  registered/lockStatus/divergenceClass/凭证类字段整条拒收（台推导，不信自报）；
  value=null 须带 missingReason（缺失标记不垫 0）；period/vintage 格式、leg 枚举、
  evidenceRef 必填、synthetic 布尔、时间不超前全校验。
- 批量对账：完全重复幂等去重并计数、无效条逐条点名、同腿多源冲突逐名保留不覆盖。
- CLI：无参生成台账 JSON+MD；`--check entry.json` 只校验一条录入不写文件；
  `--reconcile entries.json` 对账一份条目文件（均实跑过 --check）。
- 分档阈值提案口径：对齐相对差 ≤0.001、轻微 ≤0.01，台内明标 proposal，待指挥官定版。

## 实算（合成演示，不入真账）
合成样本 7 条 3 组：aligned 1（相对差约 0.07%）、major-divergence 1（5.0 vs 5.4，
相对差 8%，vintage 不一致标记）、single-leg-only 1（独立腿缺失带理由，半锁）。
逐条 synthetic=true，不冒充真数据。

## 现状真数
真条目 0、真组 0（首抓未行，不垫数）；完整三锁 0/17、本地登记 0/83 口径不变；
`captureAllowed=false`、`firstCaptureDone=false`、`paid=false`、`ruling=null`、
`productionReady=false`、`selfClosed=false`、网络 0。未部署。

## 实物（comms-methods/）
- 核心 sansuo-divergence-reconcile-desk-core.mjs 12,647B sha256 `05b7166e`
- 台账 sansuo-divergence-reconcile-desk-2026-12-22.json 8,076B sha `fb7b06f1`（核心实跑生成）
- 台账 sansuo-divergence-reconcile-desk-2026-12-22.md 903B sha `7a364f50`
- 验证 verify-sansuo-divergence-reconcile-desk.mjs 5,834B sha `f06e818c`：
  生成器+验证两遍均 41 pass / 0 fail（含拒收 10 类、分类 8 类、零参照分歧不藏、
  单位不一致不硬算、去重/无效计数、台账回读）。首跑回读抓到台账 JSON 字段覆盖
  （syntheticSample 被状态对象盖掉）当场改名修复，复跑 41/0。

## 待指挥官裁
分档阈值（0.001/0.01）定版、参照腿口径（官方优先）确认、分歧组裁定落点与
半锁补腿顺序、真条目入台时点（随试点首抓裁定）；付费/商用停报 James。
