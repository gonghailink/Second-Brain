# 采集零后悔预备细化更新 v6 证据（2026-12-22，停刷模板，真功能，待指挥官验收不自销账）

补的缺口：v5 后解锁集更新 v5 落地、晨包扩 28组92件→30组100件（生成时实查），v5 登记过期且未回链解锁集 v5。本件刷新登记并三方对账，v5 原件不改不删。

实算：
- 新鲜度：v5 晨包登记 28/92 vs 现 30/100，`morningStale=true` 如实登记、本件刷新为准。
- 三方对账 6/6：W1–W6 执行门与解锁集 v5 consistency（逐 prep 6/6、逐闸 5/5、mismatches=[]）逐件对版；有依赖者 injectionFields 逐依赖带 `<dep>.rulingLetterId`，W3/W4 无依赖只有 scopeCovered/scopeNotCovered 如实登记。
- 覆盖复算：depUnion=dependentW=[W1,W2,W5,W6]，inverseOk=true，uncovered=[]，与解锁集 v5 coverage 对版。
- 就绪 6/6；可注入仅 W3/W4，注入序 W6→W1→W2→W3→W4→W5 与解锁集 v5 对版；合成三组合与解锁集 v5/v5 逐项对版，全 ruled 合成 `captureAllowed` 仍 false（注入≠放行）。

实物（comms-methods/）：
- 核心 sansuo-zero-regret-prep-detail-update6-core.mjs 7,338B sha256 `4ab97a08`
- 生成器 sansuo-zero-regret-prep-detail-update6-plan.mjs 696B sha `544cd881`；方案件 sansuo-zero-regret-prep-detail-update6-2026-12-22.json 15,566B sha `38cfc4b4`（核心实跑生成）
- 验证 verify-sansuo-zero-regret-prep-detail-update6.mjs 3,268B sha `d246edf5`：生成器+验证两遍均 34 pass / 0 fail（含校验器拒 16 类）；回归解锁集更新 v5 36/0 未破，零后悔 v5 33/1（saved-matches-build 一项因晨包互嵌计数过期变红，内容口径未变，不垫绿、不改原件）

边界照实：`ruling=null`、`executed=false`、`executionAllowed=false`、`captureAllowed=false`、`firstCaptureDone=false`、`paid=false`、`productionReady=false`、`networkRequests=0`、完整三锁 0/17、本地登记 0/83。

待指挥官裁：W1–W6 执行门与解锁集 v5 三方对账验收与开工确认、注入序与部分裁定注入面、v5 过期登记刷新口径、裁定过期天数（30天提案）；付费/商用停报 James。
