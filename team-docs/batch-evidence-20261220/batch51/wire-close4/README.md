# 接线收口四（batch51 第1线）

batch50 安全治理面入总线：承 batch49 收口三（batch48 三代层）与 batch50 security3，import 真器官不重写。本地样机，未部署，未接生产总线。

## 接入面

- `security` 器官新增治理面 13 动作（`gov_*` + `closeout4_inventory`）：覆盖补齐计划、阈值提案/双人批/显式 apply、冻结演练登记/异人复核、安全评审会、交接包、容量预算、日报、检查点、审计排水、收口盘点四。`SecurityGovernance(ops=收口三同一 SecurityOps)`，core 亦同一 SecurityFoundation——政策/事件/阈值一本账：收口二登记的政策覆盖计划同账可见，阈值 apply 直接改同一 ops 在跑 `sla_warn/sla_breach`（测试实证 1800→900），登记不偷改承器官。
- 身份只来自令牌：提案/批准/发起/复核人一律令牌 actor，payload 自报（proposer/initiator 等）剥离；自批/同人复核器官拒；评审会本人必在席、第二真人 `co_human` 业务登记，样本不足判待补不开会。只读盘点面（gov_coverage_plan/gov_daily_report/closeout4_inventory）任何已鉴权令牌，其余仅 admin/platform。
- security 器官豁免前置策略闸防冻结锁死承收口二：enforce 开且无政策时 pricing 信封 fail-closed、治理面仍可达（测试实证）。enforce 默认关，政策真值未登记齐不冒充全覆盖。
- 秘钥扫描/幂等/熔断/审计链承收口一至三（复用收口三信封面）；恢复不走总线。`health` 新增 `gen_close4_layers/security_gov_wired`。
- batch50 cockpit-face4 是可见面快照 HTML，非器官不入总线，收口盘点诚实登记真数据线未接。

## 测试

`python3 -m unittest test_wire_close4` — 8/8 过；收口三回归 9/9、security3 回归 13/13 不破。真器官实证：覆盖计划无清单待补→登记政策后 enforce_ready、阈值自批拒/异人批/版本对账/apply 改在跑阈值、演练异人复核不真冻结、评审样本闸、交接包无 payload、enforce 豁免、秘钥拒、幂等与审计排水游标。

## 待补

政策真值逐项登记未齐（enforce 默认关）、阈值/SLA 真数据定版、真值班表/通知通道、cockpit 可见面真数据线与截图验收、真 gw 传输与真鉴权源、审计落统一账本/D1 化预算、检查点恢复人工流程、生产时点属掌舵人保留。
