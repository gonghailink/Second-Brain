# S2 语义解锁集预备更新 v4 证据（2026-12-22，停刷模板，待指挥官验收，不自销账）

补的缺口：解锁 v3 早于零后悔更新 v3 与晨包 update12（25 组 101 件、verify 527/0），三方逐件一致性未对账。本件对账解锁 v3 × 零后悔 v3 × 晨包现版，v3 原件不改不删。

实算结果：
- W1–W8 逐件一致：名/里程碑/依赖对版，prepBuilt=ready=consistent=8/8，正式门 owner 指挥官、注入字段含 ruling_letter_id、停报 ≥4 条，可注入 0/8，注入序 W2→W3→W1→W6→W4→W5→W7→W8 两源对版，三里程碑 10/9/11 全 locked，待裁 34 三处一致；晨包登记（unlock_update_v3 / zero_regret_update_v3 两组字段）与现值逐项对版，晨包总数字不嵌入（null 快照）防互嵌振荡。
- 覆盖复算：解锁并集 19 项，预备覆盖 9 项（P01/P02/P05/P07/P08/P09/P11/P12/P16），无覆盖 10 项逐名 P06/P17/P18/P19/P20/P21/P22/P25/P33/P34 不垫绿；逐里程碑 M1 covered4/uncovered6、M2 3/6、M3 5/6，与零后悔 v3 per_milestone_coverage 逐项一致。校准链 7 项不在官方解锁集如实保留。
- 合成状态机：仅 covered 全 ruled 恒 partially-unlocked、仅 uncovered 全 ruled 恒 partially-unlocked、全 ruled 只到 unlocked-pending-execution-ruling、无裁定信 id 恒 locked，execution_allowed 恒 false；解锁≠注入≠放行。

实物（semantic-prototype/）：
- 生成器 unlock_set_prep_update_v4_2026_12_22.py 9,954B sha256 前缀 `d1634d2e`
- 方案件 unlock-set-prep-update-v4-2026-12-22.json 10,715B sha `547c0cfa`（生成器实跑生成）
- 验证 verify-unlock-set-prep-update-v4-2026-12-22.py 4,041B sha `dc14affa`：生成+验证两遍均 **37 pass / 0 fail**（含源新鲜度、覆盖复算、校验器拒 19 类变异），记账后回读复跑见开关账；回归解锁 v3 全过、零后悔 v3 23/0 未破。

边界照实：ruling=null、executed=false、execution_allowed=false、盲评 0/64、阈值 0.40、winner=null、密封键未打开、reviewers_named=false、items_deleted=0、productionReady=false、self_closed=false。未部署。

待指挥官裁：无预备覆盖 10 项补件与否、解锁集先裁确认（P33/P34 元波优先）、逐项裁定信字段定版、校准链依赖边补否、裁定过期天数（30 天提案）、W1–W8 注入序与正式注入确认、部分裁定登记落点。
