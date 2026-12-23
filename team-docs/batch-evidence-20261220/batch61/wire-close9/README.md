# 接线收口九（batch61 第1线）

承 batch59 收口八，清此后未入总线真器官缺口，import 真器官不重写：

- `security` 器官新增监督闭环面 11 动作（batch60 security8：
  偏差复核不过再验证、接线复核逾期处置/复核、复测跟踪升级/
  确认、巡检交接确认/节律、监督闭环包、检查点、审计排水、
  收口盘点九），`SecuritySupervision(oversight=收口八同一
  SecurityOversight)`，guard/assurance/close/gov/ops/core
  同一账本。再验证异于认领/处置/原复核人且真跑 watchdog；
  逾期处置不重置节律、节律待补不登记冒充；交接确认须接手人
  本人令牌（receiver 即令牌 actor，交出人冒充拒，测试实证）。
- `pricing` 器官新增十三代 13 动作（batch60 pricing13，此前
  未入总线，收口八只接 12 代）：完成复核监督（第三人、late
  不洗白、只登记不改记录）/争议处置复核（不转 confirmed）/
  切换复测跟踪（实账转过才可关）/SLA 复核完成监督/延期批准
  复核（was_overdue 留痕）/年度复核完成登记（到期才推进）/
  监督包。`SurvivalOversight(review=收口八同一
  SurvivalAssuranceReview)`，ops/gov 一本账。
- `eco_service` 器官新增六代保障监督面 17 动作（batch59
  eco-service6，此前未入总线，收口八只接五代）：逾期扫描
  复核（不洗白 late）/发布回执争议（处置不转已核验）/切换
  复测跟踪（实账转过才可关）/评审行动项延期治理/金额跟踪
  复核（复核不开通、amount 仍 None）/交接逾期处置/监督包。
  `EcoServiceSupervision(assurance=收口八同一
  EcoServiceAssurance)`，closeout/gov/ops/bridge 同账。
- batch59/60 其余件非器官不入总线：evidence/regression/
  dual-ledger 底稿、cockpit-face9 快照 HTML、night-handover5
  交接登记，盘点诚实登记。

身份只来自令牌（再验证/处置/复核/升级/确认/监督/认领/关闭/
提案/批准人一律令牌 actor，payload 自报剥离）；异人护栏器官
拒同人。security 豁免前置策略闸（enforce 开无政策
pricing/eco fail-closed 而 supervision 面可达，测试实证）；
pricing/eco_service 信封先过前置闸。秘钥扫描/幂等/熔断/审计
链承收口一至八，恢复不走总线。

测试：`python3 -m unittest test_wire_close9` **10/10 过**
（收口八回归 12/12、security8 11/11、pricing13 12/12、
eco-service6 12/12 不破）。

判定：样机接线收口过，未部署。待补：政策真值登记齐后 enforce
真接线验收、再验证/逾期处置/升级/交接确认节律真挂载、S/C/
费率与三指标真值登记（金额建议非定案，钱永不 AI 终裁）、争议
金额团队定案真值与支付施工（保留域）、真排班表/通知通道/发布
真通道/渠道切换真执行、语义原文采集入层（真卡仍 0）、cockpit
真数据线与截图验收、真 gw 传输与真鉴权、审计落账本/D1 预算、
生产时点属掌舵人保留。
