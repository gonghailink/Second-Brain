# 采集解锁集预备更新 v3 证据（2026-12-22，S3，待指挥官验收不自销账）

补的缺口：v2 登记晨包 23组72件、零后悔 update2，已过期（现晨包 25组80件、零后悔 v3）；本件刷新登记并三方对账，v2 原件不改不删。

实算：逐闸对账 5/5 一致（P2←W1/W6、P5/P4←W2、P7←W5，owner/注入/注入字段/停报/executed/executionAllowed/网络逐项对版，mismatches=[]）；覆盖 uncovered=[]、逆映射对版、无依赖 W3/W4 单列；就绪 6/6，可注入仅 W3/W4，注入序 W6→W1→W2→W3→W4→W5 与零后悔 v3 对版；合成模拟与零后悔 v3 逐项对版，全 ruled captureAllowed 仍 false（解锁≠放行）；首抓集 P2+P5+P4、验收加 P7，两闸均未解锁。

实物（comms-methods/）：核心 sansuo-unlock-set-prep-detail-update3-core.mjs 5,497B sha256 5684ede1；生成器 sansuo-unlock-set-prep-detail-update3-plan.mjs 827B sha 018048b9；方案件 sansuo-unlock-set-prep-detail-update3-2026-12-22.json 5,852B sha be600b02（核心实跑生成）；验证 verify-sansuo-unlock-set-prep-detail-update3.mjs 2,801B sha 08e7bbeb，实跑两遍 31 pass / 0 fail（含校验器拒 14 类，晨包计数下限口径防互嵌振荡）；回归解锁 v2 37/0、零后悔 v3 34/0 未破。

边界照实：ruling=null、executed=false、executionAllowed=false、captureAllowed=false、firstCaptureDone=false、paid=false、productionReady=false、networkRequests=0、完整三锁 0/17、本地登记 0/83。不首抓、不付费、不部署。

待指挥官裁：P2/P5/P4 先裁确认与逐项字段定版（P7 在 E7 前）、逐闸执行门三方对账验收与注入序确认、部分裁定登记落点与过期天数、v2 过期登记刷新口径；付费/商用停报 James。
