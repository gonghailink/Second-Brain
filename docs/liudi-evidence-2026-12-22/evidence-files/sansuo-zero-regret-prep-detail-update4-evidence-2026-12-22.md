# S3 采集零后悔预备细化更新 v4 证据（2026-12-22，停刷模板，待指挥官验收，不自销账）

补的缺口：v3 后解锁集更新 v3 落地、晨包扩 24组76件→26组84件（生成时实查），v3 登记过期且未回链解锁集 v3。本件刷新登记并三方对账，v3 原件不改不删。

实算：
- 新鲜度：v3 晨包登记 24/76 vs 现 26/84，morningStale=true 如实登记、本件刷新为准。
- 三方对账 6/6：W1–W6 执行门与解锁集 v3 consistency（5/5、mismatches=[]）逐件对版；有依赖者 injectionFields 逐依赖带 `<dep>.rulingLetterId`，W3/W4 无依赖只有 scopeCovered/scopeNotCovered 如实登记。
- 覆盖复算：depUnion=dependentW=[W1,W2,W5,W6]，inverseOk=true，uncovered=[]，与解锁集 v3 coverage 对版。
- 就绪 6/6；可注入仅 W3/W4，注入序 W6→W1→W2→W3→W4→W5 与解锁集 v3 对版；合成三组合与解锁集 v3/v3 逐项对版，全 ruled 合成 captureAllowed 仍 false（注入≠放行）。

实物（comms-methods/）：
- 核心 sansuo-zero-regret-prep-detail-update4-core.mjs 7,230B sha256 e3368bdd
- 生成器 sansuo-zero-regret-prep-detail-update4-plan.mjs 696B sha dbe349a8；方案件 sansuo-zero-regret-prep-detail-update4-2026-12-22.json 12,128B sha ad10567e（核心实跑生成，晨包并行增长时重跑刷新）
- 验证 verify-sansuo-zero-regret-prep-detail-update4.mjs 3,236B sha 84c77bd7：生成器+验证两遍均 34 pass / 0 fail（含校验器拒 16 类）；回归零后悔 v3 34/0 未破。

边界照实：ruling=null、executed=false、executionAllowed=false、captureAllowed=false、firstCaptureDone=false、paid=false、productionReady=false、networkRequests=0、完整三锁 0/17、本地登记 0/83。不首抓、不付费、不部署。

待指挥官裁：W1–W6 执行门与解锁集 v3 三方对账验收与开工确认、注入序与部分裁定注入面、v3 过期登记刷新口径、裁定过期天数（30天提案）；付费/商用停报 James。
