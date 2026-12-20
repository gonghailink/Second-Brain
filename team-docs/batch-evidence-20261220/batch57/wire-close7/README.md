# 接线收口七（batch57 第1线）

承 batch55 收口六，清此前未入总线真器官缺口，import 真器官不重写：

- `security` 器官新增保障复核面 13 动作（batch56 security6：
  偏差认领/处置、未结清单、接线复核节律、行动项延期提案/批准、
  渠道切换后复测、守护巡检登记/节律、保障复核包、检查点、
  审计排水、收口盘点七），`SecurityGuard(assurance=收口六同一
  SecurityAssurance)`，close/gov/ops/core 同一账本。漂移未清
  不许关偏差由器官真跑 watchdog 判定（冻结漂移实证：处置判
  不过、解冻后同账判过），只报不自动关闸。
- `pricing` 器官新增九/十/十一代 14+19+18 动作（batch51
  pricing9、batch53 pricing10、batch55 pricing11，此前均未入
  总线，收口三只接 7/8 代）：交接包/换班双人批/SLA 通知/
  就绪闸/回滚回执/年签/容量/透明包；节律计划/交接双签/
  SLA 阈值双人批显式 apply/渠道健康/发布闸（blocked 不冒充
  published）/回执复核/质量评审/跑道；完成登记（逾期 late
  不洗白）/发布回执/渠道切换治理/SLA 复核节律/行动项/
  保障包。`SurvivalCloseout(gov8=收口三同一
  SurvivalGovernance)` → `SurvivalRhythm` →
  `SurvivalAssurance`，ops/gov 一本账。
- batch55/56 其余件非器官不入总线：semantic-ingest3 施工单、
  govern-exec8 治理登记、cockpit-face7 快照 HTML、证据/回归/
  双账底稿，盘点诚实登记。

身份只来自令牌（认领/处置/提案/批准/登记/复核/签署人一律
令牌 actor，payload 自报剥离；业务参数 `swap_person`/
`action_owner` 改名绕开剥离面，不动前代）；换班批准须第三人、
延期批准异于提案人与负责人、行动项验收异于负责人，器官拒同人。
security 豁免前置策略闸（enforce 开无政策 pricing fail-closed
而 guard 面可达，测试实证）；pricing 信封先过前置闸。秘钥扫描/
幂等/熔断/审计链承收口一至六，恢复不走总线。

测试：`python3 -m unittest test_wire_close7` **12/12 过**
（收口六回归 10/10、security6 12/12、pricing11 14/14 不破）。

判定：样机接线收口过，未部署。待补：政策真值登记齐后 enforce
真接线验收、偏差/巡检/复核节律真挂载、S/C/费率与三指标真值
登记（金额建议非定案，钱永不 AI 终裁）、真排班表/通知通道/
发布真通道/渠道切换真执行、语义原文采集入层（真卡仍 0）、
cockpit 真数据线与截图验收、真 gw 传输与真鉴权、审计落账本/
D1 预算、生产时点属掌舵人保留。
