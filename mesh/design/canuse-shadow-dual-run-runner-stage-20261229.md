# can_use 影子双跑 runner 本地施工（S2 真活，停汇总刷版）

时点：2026-12-29 11:40 CST。本地攒批交指挥官统一推，不推仓不部署不自销账。

## 缺口与施工
既有件：can-use-core.ts 6,517B（纯包判定核）、can-use-shadow-diff-core.ts 7,474B（配对 diff 判定核，只吃喂入结果、不跑判定器）。缺口：没人把真判定器跑进 diff 核，228 例双跑只是口径。
本件补接线：push-stage-s2-canuse-dualrun-runner/src/lib/can-use-shadow-dual-run-core.ts 3,026B + 测试 2,692B（目标主仓 src/lib/，与 can-use-core、can-use-shadow-diff-core 同批推，勿单推测试）。
- 从 DATA_CATEGORY_REGISTRY（单一真源，不抄表）生成 19×4×3=228 必跑例，chosen=[选中类] 覆盖权益路径不只拒绝路径。
- legacy/migrated 两侧各跑两遍（确定性双跑），配对喂 judgeShadowDiff。
- migrated 判定器可注入：迁移时喂会员仓副本；默认用 judgeCanUse 本身，只证接线+确定性，parity_scope 明标 harness_self_consistency_only，不冒充迁移对版。注入时标 injected_migrated_judge，出处由调用方负责、核不能验。
- diff=0 只到 ready_to_present_cutover，cutover_authorized 恒 false，切主归指挥官裁。

## 亲跑证据
临时落 sb434 src/lib 跑 vitest 三件套：can-use-core 6 + shadow-diff 6 + dual-run-runner 5 = **17/17 绿**（2026-12-29 11:39 CST），临时副本已删无残留，未跑全量 tsc 不冒充全绿。
- 默认双跑：228/228 compared、blockers/diffs 空、diff_zero=true、硬闸 sellable=0/price=null/purchasable=false/charging=false/supply_ready=false。
- 变异 migrated（deep 翻 can_use）：diffs 恰 76（19×4 deep 切片）、字段具名 can_use、verdict blocked。
- sellable=1 破闸 migrated：hard_gate 具名阻断（两侧同意卖也不过）。
- 非确定 migrated：nondeterministic 具名阻断。

## 卡点
指挥官裁 can_use 迁移形（B 抽小核推荐）+ 迁移仓副本出处供给后，注入真 migrated 判定器跑 228 例 diff=0 才呈切主；生产接线/部署白天 12:00–20:00 指挥官操作。真数未翻：sellable=0、charging=false、price=null、purchasable=false、三锁 0/19、真数 0/118、facade_ready=false。
