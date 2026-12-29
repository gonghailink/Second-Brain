# chosen 选择入口本地施工核查（S2 真活 2026-12-29，本地攒批交指挥官统一推）

判定：待补——四核亲跑全绿，入口→路由端到端链核已补施工亲测；生产未接线、未部署、真数未翻（本地准备）。不自销账、不推仓、不部署。

## 亲跑证据（临时落 sb434，跑完已删无残留）

- read 核 membership-category-selection-core（7,620B）测试 5/5
- reselect 核 membership-chosen-reselect-core（7,631B）测试 5/5
- route 核 membership-chosen-reselect-route-core（10,046B）测试 8/8
- entry 核 cockpit-chosen-card-entry-core（9,351B）测试 6/6
- 合计首轮 24/24 绿；未跑全量 tsc 不冒充全绿。

## 缺口与补施工

缺口：四核各自过测，但入口 submit 载荷是否被路由面逐字接受、路由 readback 是否等于入口 desired 集，无机器判定，契约漂移无人守。

补 stage 两件（push-stage-s2-chosen-entry-route-chain/src/lib/，目标主仓 src/lib/，同批推勿单推测试，依赖 read+reselect+route+entry 四核先推）：
- chosen-entry-route-chain-core.ts 2,445B md5 838ec0d2：纯核零 IO。入口先判，submit 非空才逐字作路由 body 转发；入口拒绝不达路由；路由拒绝具名 stage=route；readback 与 desired 不等具名 chosen_chain_readback_mismatch；execution_authorized/applied 恒 false。
- chosen-entry-route-chain-core.test.ts 2,431B md5 f6ca47e0：4 例（转发逐字+readback 等 desired+append 行对版、入口配额拒不达路由、陈旧 rows_version 路由段具名拒、无指挥官配置入口禁用链停）。

复跑五套合计 **28/28 绿**（5 文件）。

## 卡点

指挥官裁冷却时长+中级配额+已购可选（无配置入口恒禁用不猜默认）；resolver 快照三字段 rows_version/last_change_at/membership_expires_at 派生口径待裁（供给描述符已备）；推仓远端重对齐后白天 12:00–20:00 指挥官部署回读四态（过闸/配额拒/冷却拒/陈旧版）。

硬闸不变：sellable=0、charging=false、price=null、purchasable=false、三锁 0/19、真数 0/118、facade_ready=false。
