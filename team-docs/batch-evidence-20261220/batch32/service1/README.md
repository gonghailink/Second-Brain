# 客服风控一 · 样机（本地未部署）

五线三十二批第3线。承接 batch6/service-triage（分诊）、batch8/service-audit
（审计落账）、batch9/service-chain（串联）：本件补自动回复/自动动作前的风控闸。

信号：工单爆发（窗口计数）、别名养号（一邮箱一账号归一：+tag/Gmail 点号/
googlemail）、反复退款、拒付威胁、绕过验证索凭证、冒充、索要他人数据、
终裁后重复申诉、违法请求（养号/批量注册等）、辱骂威胁。
分档：low 自动回复可 / medium 自动回复+标记 / high 停自动动作转人工 /
critical 严重升级。风控只标记与限自动动作，永不 AI 终裁钱与处罚
（`ai_final_money/ai_final_penalty` 恒 False，测试实证）；正文不入账，
只存 summary_hash 与信号名；event_id 幂等拒重。

跑：`python3 -m unittest -v`；`python3 service_risk.py`（演示一件低风险）。

判定：样机过；待补——权重/阈值真数据校准、多语言信号实测、接分诊入口
自动落审计账本、窗口计数迁共享存储前算读写预算、生产时点保留域，未部署。
