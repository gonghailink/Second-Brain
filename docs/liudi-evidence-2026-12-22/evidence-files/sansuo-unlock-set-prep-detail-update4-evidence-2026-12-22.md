# S3 采集解锁集预备更新 v4 证据（2026-12-22，停刷模板，待指挥官验收，不自销账）

不首抓、不付费、不部署。唯一操作人 S3 本席。

## 补的缺口
解锁集 v3 登记晨包 25组80件、零后悔 v3 已过期（现晨包 27组88件缺失0、零后悔 v4 落地）。本件刷新登记并三方对账，v3 原件不改不删。

## 实算
- 新鲜度：v3 晨包登记 25/80 vs 现 27/88，`morningStale=true` 如实登记、本件刷新为准；三源指纹全在。
- 逐件对账 **6/6**：W1–W6 执行门逆映射 dependentPrep、consistentWithUnlockV3 标志、owner 指挥官、逐依赖 `<dep>.rulingLetterId` 注入字段（W3/W4 无依赖只有 scopeCovered/scopeNotCovered）、停报≥3、干跑建成、未执行、网络0、可注入面与依赖一致，`mismatches=[]`。
- 逐闸对账 **5/5**：P2←W1/W6、P5/P4←W2、P7←W5，与零后悔 v4 unlockConsistency 5/5 对版。
- 覆盖 `uncovered=[]`、depUnion=[W1,W2,W5,W6] 与零后悔 v4 对版，无依赖 W3/W4 单列；就绪 6/6，可注入仅 W3/W4，注入序 W6→W1→W2→W3→W4→W5，模拟/注入序/可注入面与零后悔 v4 逐项对版，合成全 ruled `captureAllowed` 仍 false（解锁≠放行）；首抓集 P2+P5+P4、验收加 P7，两闸均未解锁。

## 实物（comms-methods/）
- 核心 sansuo-unlock-set-prep-detail-update4-core.mjs 6,570B sha256 `6d842974`
- 生成器 sansuo-unlock-set-prep-detail-update4-plan.mjs 875B sha `77b520fe`；方案件 sansuo-unlock-set-prep-detail-update4-2026-12-22.json 8,303B sha `54186bf8`（核心实跑生成）
- 验证 verify-sansuo-unlock-set-prep-detail-update4.mjs 3,195B sha `f5ab6d72`：生成器+验证两遍均 **36 pass / 0 fail**（含校验器拒 16 类，晨包计数下限口径防互嵌振荡）
- 回归：解锁集 v3 verify 31/0 未破；零后悔 v4 verify 现 33/1，红在 saved-matches-build——其落盘件内嵌晨包 26/84、现晨包已扩 27/88，快照过期所致，非本件打破，如实登记不垫绿，待零后悔下一轮刷新。

## 边界照实
`ruling=null`、`executed=false`、`executionAllowed=false`、`captureAllowed=false`、`firstCaptureDone=false`、`paid=false`、`productionReady=false`、`networkRequests=0`、完整三锁 **0/17**、本地登记 **0/83**。

## 待指挥官裁
P2/P5/P4 先裁确认与逐项字段定版（P7 在 E7 前）、逐件执行门三方对账验收与注入序确认、部分裁定登记落点与过期天数、v3 过期登记刷新口径；付费/商用停报 James。
