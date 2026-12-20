# 客服风控二 · 处置队列样机（本地未部署）

五线三十四批第3线。承接 batch32/service1 风控闸（信号打分分档）：
本件补 high/critical 之后的处置面，不重复打分。

- 入队：low 放行、medium 只观察不开案、high/critical 开案；
  同用户同类未结案合并计数、等级只升不降、SLA 取更紧者；event_id 幂等。
- 队列：critical 优先、分数次之、SLA 截止再次；SLA critical 30 分钟 /
  high 4 小时 / medium 24 小时（样机参数，待真数据校准），超时清单可查。
- 冷却：有未结 high/critical 案的用户停自动回复/自动动作，只转人工。
- 人工终裁：认领与裁定 actor 必须 human，AI 拒绝（钱/处罚永不 AI 终裁）；
  认领锁防双人同案，只有认领人可裁；钱/处罚裁定须 reason+evidence 哈希；
  critical 的冻结/封号/退款批准须不同第二人复核。
- 处置阶梯：dismiss/warn/limit_features/freeze_readonly/
  refund_approve/refund_reject/ban，对齐警告→限流→冻结只读→封号。
- 申诉：关案后一次，须新证据哈希，重复证据/二次申诉拒绝，终裁站得住。
- 审计：哈希链 append-only，只存哈希与信号名，正文不入账，篡改可检出。

跑：`python3 -m unittest -v`；`python3 service_risk2.py`（演示入队）。

判定：样机过；待补——与 service1 闸真串联落审计账本、真鉴权与
共享存储（先算读写预算）、SLA/双人复核阈值真数据校准、通知人工
入口（AI 客服接入口）、生产时点保留域，未部署未接生产总线。
