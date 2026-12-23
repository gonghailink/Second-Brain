# 生态客服三 · 跨域桥治理收口样机（batch51 第4线，本地未部署）

承 batch48 eco-service2 运营层真器官 import 串联，不重写任一
器官，补桥的治理收口层，逐项对二代待补：值班排班登记面、
SLA 批准值落构造接线、质量评审会、通知渠道健康、争议金额
定案登记面、容量预算、治理日报、含二代全状态的检查点与
审计排水。

## 实物
- `eco_service3.py`：EcoServiceGov——register_operator/add_shift
  只真人（同人班次重叠拒承 service6），coverage_plan 缺口逐段
  只出计划不自动排班；apply_approved_sla 仅已批准提案可落、
  版本对账防旧参数冒充、生效值存本层副本模块默认永不偷改，
  watchdog3 按生效 SLA 预警/超时各报一次、关案不报、通知经
  二代发件箱去重；hold_review 校准样本 <10 判待补不开会，
  两位不同真人决议只存哈希，永不自动改阈值；channel_health
  按发件箱 acked/escalated 实账算失败率，样本 <5 待补，
  超线只报偏差不自动切换；register_amount_decision 团队定案
  须两位真人+证据哈希，登记不等于开通——amount 仍 None、
  不接支付，施工时点属保留域；capacity_budget 假设显式才
  估算，对 D1 处置一档读 3.5M/写 70k 判定；gov_report 一包
  哈希封存正文不入包；检查点含二代全状态、篡改拒恢复；
  审计哈希链排水 event_id 确定性、游标幂等。
- `test_eco_service3.py`：12 项 unittest 实跑全过；eco-service2
  回归 12/12、eco-service1 回归 12/12 不破。

## 判定
样机过。待补：真鉴权（身份须来自令牌）、真值班表与通知通道、
同步扫描 cron 挂载、SLA/校准/渠道阈值真数据定版、争议金额
团队定案真值与支付施工（保留域）、桥状态落共享存储前算 D1
读写预算、十七类类目正本对齐、生产时点属掌舵人保留。
未部署未接生产总线；钱/处罚永不 AI 终裁、正文不入账。
