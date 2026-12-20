# 接线收口五（batch53 第1线）

batch52 安全收口面入总线：承 batch51 收口四（security3 治理面）
与 batch52 security4，import 真器官不重写。本地样机，未部署，
未接生产总线。

## 接入面

- `security` 器官新增收口面 15 动作（`close_*` +
  `closeout5_inventory`）：enforce 开闸就绪闸/双人申请批准/关闸、
  政策到期复核登记/到期清单/复核、事件复盘/缺口、通知渠道
  健康、值班交接双签、透明月报、检查点、审计排水、收口盘点五。
  `SecurityClose(gov=收口四同一 SecurityGovernance)`，ops/core
  亦同一 SecurityOps/SecurityFoundation——政策/事件/阈值/演练
  一本账：收口二登记政策、收口四阈值 apply 与演练复核后，
  就绪闸四门同账判过（测试实证）。
- 真接缝诚实登记：security4 `approve_enforce` 只登记本层开闸
  状态，不等于收口二总线前置闸 `security_enforce` 已开；盘点
  分开报 `close_enforce_state` 与 `security_enforce`，测试实证
  本层 on 而总线仍 off。总线开闸仍走 `set_enforce` 异人确认
  令牌，真接线验收待补。
- 身份只来自令牌：申请/批准/登记/复核/复盘/交出人一律令牌
  actor，payload 自报剥离；自批/批准人自复核/关闭人自复盘
  器官拒；交接接手人 `incoming` 业务登记须异于交出人、包哈希
  不符拒签。只读盘点面（就绪闸/到期清单/复盘缺口/渠道健康/
  月报/盘点）任何已鉴权令牌，其余仅 admin/platform。
- security 器官豁免前置策略闸防冻结锁死承收口二：enforce 开
  且无政策时 pricing 信封 fail-closed、收口面仍可达（测试
  实证）。enforce 默认关，政策真值未登记齐不冒充全覆盖。
- 秘钥扫描/幂等/熔断/审计链承收口一至四（复用收口三信封面）；
  恢复不走总线。`health` 新增
  `gen_close5_layers/security_close_wired`。
- batch52 其余件非器官不入总线：cockpit-face5 可见面快照
  HTML、semantic-ingest2 施工单、govern-exec7 治理登记，
  收口盘点诚实登记真数据线/原文入层未落地。

## 测试

`python3 -m unittest test_wire_close5` — 9/9 过；收口四回归
8/8、security4 回归 13/13 不破。真器官实证：就绪闸缺门待补
→同账登记齐判过、无清单不就绪、开闸自批拒/异人批且不冒充
总线 enforce、政策复核到期与异人护栏、事件复盘缺口与关闭人
自复盘拒、渠道样本闸、交接双签与哈希拒、enforce 豁免、秘钥
拒、幂等与审计排水游标。

## 待补

政策真值逐项登记未齐（enforce 默认关）、security4 开闸登记与
总线 set_enforce 真接线验收、政策复核周期/渠道失败线真数据
定版、真值班表/通知通道、cockpit 可见面真数据线与截图验收、
语义原文采集入层（真卡仍 0）、真 gw 传输与真鉴权源、审计落
统一账本/D1 化预算、检查点恢复人工流程、生产时点属掌舵人
保留。
