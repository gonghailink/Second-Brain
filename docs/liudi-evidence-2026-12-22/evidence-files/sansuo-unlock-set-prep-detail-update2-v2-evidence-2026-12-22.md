# S3 采集解锁集预备更新 v2 证据（停刷模板，待指挥官验收，不自销账）

补的缺口：解锁集 v1（update）晨包登记 21组64件已过期（现 23组72件、内嵌晨包哈希不符），且未回链零后悔 v2 的 W1-W6 逐件执行门。本件刷新登记、逐闸挂依赖预备门、模拟与零后悔 v2 逐项对版；v1 不改不删（其证据件 sansuo-unlock-set-prep-detail-update2-evidence 为 v1，本件另名不覆盖）。

## 实算
- 新鲜度：v1 晨包登记 21/64 vs 现 23/72，morningStale=true、哈希不符如实登记，本件刷新为准，晨包缺失 0。
- 解锁集不变：首抓 P2+P5+P4、验收再加 P7，现状全 pending、无 rulingLetterId，两闸均未解锁。
- 逐闸依赖预备门：P2←W1/W6、P5←W2、P4←W2、P7←W5，逐件实读零后悔 v2（owner 指挥官、注入字段含逐依赖 rulingLetterId、停报每件≥3 条、executed/executionAllowed 恒 false），依赖错位报错。
- 预备就绪 6/6；可注入仅 W3/W4，注入序 W6→W1→W2→W3→W4→W5，与 v1/零后悔 v2 对版。
- 合成模拟三组合（仅 P2 / 仅 P5 / 全 ruled）与零后悔 v2 simulations 逐项对版；全 ruled 合成 captureAllowed 仍 false（解锁≠放行）。

## 实物（comms-methods/）
- 核心 sansuo-unlock-set-prep-detail-update2-core.mjs 7,240B sha256 58a496f9
- 生成器 sansuo-unlock-set-prep-detail-update2-plan.mjs 783B sha b5b1d02d：实读三源推导，只读源件。
- 方案件 sansuo-unlock-set-prep-detail-update2-2026-12-22.json 7,859B sha 6a8c53a0（核心实跑生成）。
- 验证 verify-sansuo-unlock-set-prep-detail-update2.mjs 4,057B sha 433c1f79：实跑两遍 37 pass / 0 fail（含校验器拒 14 类）；回归解锁集 v1 30/0、零后悔 v2 32/0 未破。

## 边界照实
ruling=null、executed=false、executionAllowed=false、captureAllowed=false、firstCaptureDone=false、paid=false、productionReady=false、networkRequests=0、完整三锁 0/17、本地登记 0/83。不首抓、不付费、不部署。

待指挥官裁：P2/P5/P4 先裁确认与逐项字段定版（P7 在 E7 前）、逐闸依赖预备执行门定版、注入序与可注入面确认、部分裁定登记落点与过期天数、v1 过期登记刷新口径；付费/商用停报 James。
