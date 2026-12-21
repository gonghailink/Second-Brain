# S3 采集解锁集预备更新 v5 证据（2026-12-22，停刷模板，待指挥官验收，不自销账）

## 缺口
解锁集 v4 登记晨包 27组88件、零后悔 v4 已过期（晨包 update16 现 29组96件缺失0、零后悔 v5 落地）。本件刷新登记并三方对账，v4 原件不改不删。

## 实算
- 新鲜度：v4 晨包登记 27/88 vs 现 29/96，morningStale=true 如实登记、本件刷新为准。
- 逐件对账 6/6：W1–W6 执行门与解锁集 v4 dependentPrep 逆映射逐项一致（P2←W1/W6、P5/P4←W2、P7←W5），owner 指挥官、逐依赖 rulingLetterId+scopeCovered/scopeNotCovered、停报≥3、干跑建成、未执行、网络0。
- 逐闸对账 5/5，mismatches=[]；覆盖 uncovered=[]，无依赖 W3/W4 单列；就绪 6/6，现状可注入仅 W3/W4，注入序 W6→W1→W2→W3→W4→W5 与零后悔 v5 对版。
- 合成模拟与零后悔 v5 逐项对版，全 ruled captureAllowed 仍 false（解锁≠放行）；首抓集 P2+P5+P4、验收加 P7，两闸均未解锁。
- 互嵌如实登记：零后悔 v5 verify 现 33/1（saved-matches-build，晨包 28/92→29/96 漂移），内容口径未变，不改原件垫绿；解锁 v4 verify 回归 36/0。

## 实物（comms-methods/）
- 核心 sansuo-unlock-set-prep-detail-update5-core.mjs 6,581B sha256 e9cce287
- 生成器 sansuo-unlock-set-prep-detail-update5-plan.mjs 875B sha 5e18fdb7；方案件 sansuo-unlock-set-prep-detail-update5-2026-12-22.json 8,303B sha c28baa6f（核心实跑生成）
- 验证 verify-sansuo-unlock-set-prep-detail-update5.mjs 3,195B sha 888a4b87：生成器+验证两遍均 36 pass / 0 fail（含校验器拒16类，晨包计数下限口径防互嵌振荡）

## 边界
ruling=null、executed=false、executionAllowed=false、captureAllowed=false、firstCaptureDone=false、paid=false、productionReady=false、networkRequests=0、完整三锁 0/17、本地登记 0/83。不首抓、不付费、不部署。

## 待指挥官裁
P2/P5/P4 先裁确认与逐项字段定版（P7 在 E7 前）、逐件执行门与解锁集 v4 三方对账验收与注入序确认、部分裁定登记落点与过期天数、v4 过期登记刷新口径；付费/商用停报 James。
