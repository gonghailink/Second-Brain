# 接线收口八（batch59 第1线）

承 batch57 收口七，清此后未入总线真器官缺口，import 真器官不重写：

- `security` 器官新增保障监督面 12 动作（batch58 security7：
  偏差处置复核、接线复核登记/节律、延期复核、复测跟踪开/关、
  巡检交接包/双签、监督包、检查点、审计排水、收口盘点八），
  `SecurityOversight(guard=收口七同一 SecurityGuard)`，
  assurance/close/gov/ops/core 同一账本。接线复核的
  `bus_state` 由总线自读 `security_enforce` 实况、不信
  payload 自报（承收口六接线验收同口径）；偏差复核真跑
  watchdog、漂移再现重开认领面由器官判定，只报不自动关闸。
- `pricing` 器官新增十二代 16 动作（batch57 pricing12，此前
  未入总线，收口七只接 9/10/11 代）：节律完成复核（逾期
  late 不洗白、复核异于登记人）/发布回执争议处置（处置
  不等于回执转 confirmed）/渠道切换后复测/SLA 复核完成
  登记/行动项延期治理（was_overdue 留痕）/年度双签复核
  节律/保障复核包。`SurvivalAssuranceReview(assurance=
  收口七同一 SurvivalAssurance)`，ops/gov 一本账。
- `eco_service` 器官新增五代保障收口面 18 动作（batch57
  eco-service5，此前未入总线，收口六只接三/四代）：扫描
  完成登记（逾期 late_seconds 不洗白）/月报发布回执
  （blocked 拒冒充 published）/渠道切换治理/评审行动项/
  金额复核后跟踪（跟踪不开通、amount 仍 None）/交接节律/
  保障包。`EcoServiceAssurance(closeout=收口六同一
  EcoServiceCloseout)`，gov/ops/bridge 同账。
- batch57/58 其余件非器官不入总线：night-handover4 交接
  登记、cockpit-face8 快照 HTML、semantic-ingest4 施工单、
  govern-exec9 治理登记、dual-ledger 预备底稿，盘点诚实登记。

身份只来自令牌（复核/认领/关闭/提案/批准/登记/签署人一律
令牌 actor，payload 自报剥离；业务参数 `action_owner`/
`receiver` 改名绕开剥离面，不动前代）；复核/批准/验收/关闭
异人、巡检交接双签异人，器官拒同人。security 豁免前置策略
闸（enforce 开无政策 pricing/eco fail-closed 而 oversight
面可达，测试实证）；pricing/eco_service 信封先过前置闸。
秘钥扫描/幂等/熔断/审计链承收口一至七，恢复不走总线。

测试：`python3 -m unittest test_wire_close8` **12/12 过**
（收口七回归 12/12、security7 13/13、pricing12 12/12、
eco-service5 12/12 不破）。

判定：样机接线收口过，未部署。待补：政策真值登记齐后 enforce
真接线验收、复核/巡检/扫描/交接节律真挂载、S/C/费率与三指标
真值登记（金额建议非定案，钱永不 AI 终裁）、争议金额团队定案
真值与支付施工（保留域）、真排班表/通知通道/发布真通道/渠道
切换真执行、语义原文采集入层（真卡仍 0）、cockpit 真数据线与
截图验收、真 gw 传输与真鉴权、审计落账本/D1 预算、生产时点
属掌舵人保留。
