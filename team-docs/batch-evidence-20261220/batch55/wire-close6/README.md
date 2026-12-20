# 接线收口六（batch55 第1线）

batch54 保障/运营收口面入总线：承 batch53 收口五（security4
入总线）与 batch54 security5、eco-service4，import 真器官
不重写。本地样机，未部署，未接生产总线。

## 接入面

- `security` 器官新增保障面 14 动作（`assure_*` +
  `closeout6_inventory`）：enforce 持续守护、接线验收登记、
  政策复核节律、复盘行动项挂/验/逾期、渠道切换提案/批准/
  执行回执、交接节律、保障包、检查点、审计排水、收口盘点六。
  `SecurityAssurance(close=收口五同一 SecurityClose)`，
  gov/ops/core 亦同一账本——收口二登记政策、收口四阈值
  apply 与演练、收口五开闸后，守护判过；期望面扩出未登记
  政策即漂移报偏差去重、只报不自动关闸（测试实证）。
- 接线验收 `bus_state` 不信 payload 自报：由总线自读
  `security_enforce` 实况传入，自报 on 而总线 off 判待补；
  总线真开闸后登记须异于开闸批准人（测试实证）。
- `eco_service` 器官新增治理面 12 动作（`gov_*`）+ 运营收口
  面 15 动作（`closeout_*`）：eco-service3 治理面此前未入
  总线（收口三只接一二代），本批与 eco-service4 一并接——
  排班登记/覆盖计划/SLA apply/评审会/渠道健康/金额定案
  登记 + 扫描节律/交接双签/失败线治理/评审跟踪/金额复核/
  月报发布闸/容量/日报/检查点/排水。
  `EcoServiceGov(ops=收口三同一 EcoServiceOps)`、
  `EcoServiceCloseout(gov=同一治理层)`，bridge/ops 同账。
  金额定案登记后第三人复核、amount 仍 None 不开通；月报
  三门未齐 blocked 不冒充 published（测试实证）。
- 真接缝一处实证已绕：业务参数原名 `owner/approver` 会被
  信封面当自报身份剥离（收口二 IDENTITY_KEYS），改名
  `action_owner/amount_approver` 登记，不动前代剥离面。
- 身份只来自令牌：提案/批准/登记/复核/交出/签署人一律令牌
  actor，payload 自报剥离；第二真人以 second/amount_approver/
  incoming 业务参数登记须异人，器官拒同人。只读盘点面任何
  已鉴权令牌，其余仅 admin/platform。security 豁免前置策略
  闸承收口二，eco_service 信封先过前置闸承收口三（enforce
  开无政策 eco 拒、保障面可达，测试实证）。秘钥扫描/幂等/
  熔断/审计链承收口一至五；恢复不走总线。`health` 新增
  `gen_close6_layers/security_assurance_wired/eco_gov_wired/
  eco_closeout_wired`。
- batch54 其余件非器官不入总线：cockpit-face6 可见面快照
  HTML、night-handover3 交接登记、dual-ledger 预备底稿，
  收口盘点诚实登记。

## 测试

`python3 -m unittest test_wire_close6` — 10/10 过；收口五
回归 9/9、security5 13/13、eco-service4 12/12、
eco-service3 12/12 不破。真器官实证：守护未开闸待补→同账
开闸判过→漂移去重不自动关闸、接线验收自报拒/总线自读/
异人登记、复核节律与行动项全流、渠道切换双人批与第三人
回执（健康判不过以合成发件箱种子实证，标注 synthetic）、
eco 排班/评审样本闸/金额定案与复核、扫描节律逾期、交接
双签哈希拒、失败线版本对账 apply、月报 blocked、enforce
闸面、秘钥拒、幂等与审计排水游标。

## 待补

政策真值逐项登记未齐（enforce 默认关）、接线验收真接线
实证（政策齐+总线开闸）、守护/复核/交接/扫描节律真挂载、
真值班表/通知通道/渠道切换真执行、生态争议金额团队定案
真值与支付施工（保留域）、cockpit 可见面真数据线与截图
验收、真 gw 传输与真鉴权源、审计落统一账本/D1 化预算、
检查点恢复人工流程、生产时点属掌舵人保留。
