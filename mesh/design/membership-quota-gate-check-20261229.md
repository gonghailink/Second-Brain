# 会员配额闸本地施工核查（S2真活 2026-12-29）

判定：待补——配额闸核缺口已补+测试亲跑10/10，未接生产、落点matrix_gate/sale_only待指挥官裁。本地攒批交指挥官统一推，未推仓未部署。sellable=0不翻，真数格未翻（本地准备）。

## 亲读
- 现有核 push-stage-s4-quota-gate/src/lib/data-category-quota-gate-core.ts 7,140B：单一配额真相 free0/headline entry1/deep medium5/deep advanced19/deep_api，quota_by_tier有界0..19，chosen+purchased统一选择集，addon预留具名不授权，license/gap不权益，敌意输入fail-closed。原测7/7亲跑绿。
- 注册表19类亲核：gap行多（education/trade/governance等）、military_spending license_blocked。

## 缺口补齐（新stage push-stage-s2-quota-gate-check/src/lib/，超集取代s4版只推一版）
- 核 8,240B md5 f0864f1c；测 5,509B md5 2e67b7ab。目标主仓src/lib/同批推勿单推测试，推前远端重对齐。
1. free配额覆盖>0与headline深度分叉：原核报within_quota非空但deep_entitled=0、over_quota=false静默矛盾。现具名拒 invalid_quota_config:free_deep_quota_requires_depth_ruling，指挥官裁free深度+配额同裁才放。
2. gap/license行占配额槽不权益静默吞槽：新增 blocked_within_quota_ids 具名。
3. chosen优先挤掉purchased进超额不具名：新增 displaced_purchased_ids（ok与matrix_gate拒两路都带）。
4. sale_only ok=true易误读放行：新增 denial_required_on_sale_face 明示售卖面仍欠拒绝。

## 验证亲跑
临时落sb434 src/lib跑vitest 10/10绿（原7+新3：free覆盖拒、gap占槽具名、sale_only拒绝旗+挤掉已购具名），临时副本已删无残留，未跑全量tsc不冒充全绿。

## 卡点
指挥官裁落点matrix_gate(推荐)/sale_only+free深度配额同裁→推stage超集→矩阵/售卖/can_use三面改调闸核删双真相→76格+can_use回归→白天12:00-20:00指挥官推仓部署回读。

硬闸不变：sellable=0、charging=false、price=null、purchasable=false、supply_ready=false、三锁0/19、真数0/118、facade_ready=false。
