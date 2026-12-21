# 备份解锁集预备更新 v4 证据（2026-12-22，S5 真功能，停刷模板）

待指挥官验收，不自销账。只对账+合成模拟，不执行、不部署、不拉真包、不碰凭证、不购介质、不删文件。v3 原件不改不删，改前快照 `/tmp/s5-unlock-bak4/`。

## 补的缺口
v3 未回链零后悔更新 v3 的逐件依赖/可注入面/注入序，晨包登记 25 组 67 件已过期（现 update13：27 组 73 件缺失 0）。本件三方对账（解锁 v3 × 零后悔 v3 × 晨包）并逐里程碑挂可注入面与注入序。

## 实算
- 三方对账 ok：里程碑门并集 Z1/Z2/Z3/Z4/Z5/Z8/Z9/Z10 与零后悔 v3 gateUnion 对版，浮动 Z6/Z7 不在门内；就绪 10/10，覆盖 uncovered=[]，prevUncovered=[C09,C14] 逐名保留。
- 逐里程碑可注入面：①Z8 ②Z8 ③Z8 ④无（Z5 归 James）演练 Z8 演练周期 Z8；现状可注入仅 Z8（1/10），注入序 Z8→Z1→Z9→Z2→Z3→Z4→Z10→Z5→Z6→Z7 逐里程碑过滤对版。
- 新鲜度：晨包 stale-refreshed（23,493→26,031B）如实刷新，解锁 v3/零后悔 v3 登记为 new-source；晨包计数下限口径防互嵌振荡。
- 六里程碑全 locked；合成 partial→partial、全裁→unlocked-pending-execution-ruling，executionAllowedAfterFull=false，注入≠放行。

## 实物（comms-methods/）
- 核心 backup-unlock-set-prep-update4-core.mjs 8,930B sha256 `56e94e62`
- 生成器 backup-unlock-set-prep-update4-plan.mjs 1,562B sha `be2fd9f3`；方案件 backup-unlock-set-prep-update4-2026-12-22.json 15,619B sha `c1c8af79`（generatedAt 随重跑变，哈希以当次为准）
- 验证 verify-backup-unlock-set-prep-update4.mjs 4,439B sha `63478273`：生成器+验证两遍 32 pass / 0 fail（含校验器拒 11 类），记账后回读复跑；回归解锁 v3 30/0、零后悔 v3 31/0 未破。

## 边界照实
ruling=null、executed=false、executionAllowed=false、四证 0/4、recoverableProven=false、productionReady=false、amount/durationDays=null。

## 待裁
指挥官：v4 三方对账口径确认、逐里程碑可注入面与注入序确认、最小解锁集口径、裁定信字段定版、部分裁定登记落点、零后悔正式执行确认顺序。James：Z5 介质三决策（钱只列不买）。
