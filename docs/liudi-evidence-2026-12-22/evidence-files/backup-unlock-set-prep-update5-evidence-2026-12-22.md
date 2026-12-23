# 备份解锁集预备更新 v5 证据（2026-12-22，S5 真功能，停刷模板）

待指挥官验收，不自销账。只对账+合成模拟，不执行、不部署，v4 原件不改不删。

## 补的缺口
v4 只回链零后悔更新 v3；其后零后悔更新 v4 落地（四方对账 ok、逐里程碑
prepGate 依赖/missing/injectable 对版、验证 34/0），晨包扩至 update15
（29 组 79 件缺失 0）。本件四方对账并逐里程碑挂 v4 可注入面/注入序，
刷新过期登记。

## 实算结果
- 四方对账 ok：解锁 v4 门并集 8 件（Z1/Z2/Z3/Z4/Z5/Z8/Z9/Z10，浮动
  Z6/Z7 不在门内）与零后悔 v4 gateUnion/floatPrep 对版；就绪 10/10，
  覆盖 `uncovered=[]`，`prevUncovered=[C09,C14]` 逐名保留不擦账。
- 逐里程碑核查 6/6 对版：prepIds/可注入面/注入序/locked 与零后悔 v4
  milestoneChecks 逐项一致；逐件依赖与零后悔 v4 noneRuled perItem 对版。
- 逐里程碑可注入面：①②③演练/演练周期均仅 Z8，④介质无（Z5 归
  James）；现状可注入 1/10，注入序 Z8→Z1→Z9→Z2→Z3→Z4→Z10→Z5→Z6→Z7
  逐里程碑过滤对版。
- 新鲜度：晨包 stale-refreshed（26,031→28,854B，27组73件→29组79件）
  如实刷新，解锁 v4/零后悔 v4 登记 new-source；晨包计数下限口径防互嵌振荡。
- 六里程碑全 `locked`；合成 partial→partial、全裁→
  `unlocked-pending-execution-ruling`，`executionAllowed` 恒 false，注入≠放行。

## 实物（comms-methods/）
- 核心 `backup-unlock-set-prep-update5-core.mjs` 11,075B sha256 `76605161`
- 生成器 `backup-unlock-set-prep-update5-plan.mjs` 1,562B sha `448d9cf8`；
  方案件 `backup-unlock-set-prep-update5-2026-12-22.json` 16,529B sha
  `80a0eb57`（generatedAt 随重跑变，哈希以当次为准）
- 验证 `verify-backup-unlock-set-prep-update5.mjs` 5,023B sha `7588706f`：
  生成器+验证两遍 **34 pass / 0 fail**（含校验器拒 12 类）；回归解锁 v4
  32/0、零后悔 v4 34/0 未破。改前快照 `/tmp/s5-unlock-bak5/`。

## 边界照实
`ruling=null`、`executed=false`、`executionAllowed=false`、四证 **0/4**、
`recoverableProven=false`、`productionReady=false`、amount/durationDays=null；
不拉真包、不碰凭证、不购介质、不开户绑卡、不删文件、未部署。

## 待裁
指挥官：v5 四方对账口径确认、逐里程碑可注入面与注入序确认、最小解锁集
口径、裁定信字段定版、部分裁定登记落点、零后悔正式执行确认顺序；
Z5 介质三决策归 James（钱只列不买）。
