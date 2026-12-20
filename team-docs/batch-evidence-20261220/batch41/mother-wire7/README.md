# 母体接线七（五线四十一批第1线，2026-12-20）

batch40 五代四件入总线，挂回既有四域器官不另起器官名，总线仍 14 器官
一信封门，health 新增 gen5_layers。本地样机，未部署，未接生产总线。

- 采集 collect5 运营面：slo_board / scan_incidents / claim_incident /
  resolve_incident / collect_watchdog / run_and_record / coverage /
  recovery_plan / budget_guard / 检查点 / 审计排水。Collect5(core=接线六
  collect4) 同账；扫描/认领/结案/跑批仅 platform/admin，认领人只来自
  令牌，结案须证据承器官；never 待补不冒充故障，十七类空位不编类名。
- 生态 ecosystem5 入口编排：submit_application / review_application /
  pending_applications / call_chain / retirement_plan / close_retirement /
  evaluate_alerts / ack_alert / daily_report / eco5_d1_budget / 检查点 /
  排水。EcosystemGate(ops=接线六同一运营面) 同一联邦插座；申请 owner
  只来自令牌，双审/退役关闭/告警认领仅 admin/platform 真人面，双审
  不同人、自审拒、登记不开通三圈仍把关承器官；信封不带 callable，
  call_chain 以 results_by_node 适配 executor（error 记失败转移候选）。
- 收费 pricing5：metric_register / metric_status / metric_verify /
  close_month / close_alerts / pricing5_audit_drain / pricing5_verify。
  SurvivalClose(inputs=接线六同一 S/C/费率登记面)，四代登记喂五代
  结账；指标登记仅 admin/platform、by 只来自令牌，样本不足/过期待补，
  预警只报偏差不自动改价，ai_final_money 恒 False 承器官。
- 客服 service5 治理面：register_operator / set_duty /
  suggest_assignee / handover_pack / sync_deliveries / ack_delivery /
  register_lang / draft_for_user / lang_coverage / propose_forbidden /
  approve_forbidden / quality_report / gov_drain / gov_checkpoint /
  gov_metrics。ServiceGov(face=接线六同一用户面) 同账；值班/词表/投递
  仅 admin/platform，提案人/批准人只来自令牌且自批拒，语言坐标与草稿
  user_id 只来自令牌，未备语言待补不假翻译，正文不入交接包。

恢复（restore）不走总线，整状态替换属人工运维面。actor/role 只来自
令牌，自报身份字段剥离；秘钥嵌套扫描、幂等重放、器官熔断、审计
哈希链承接线二至六。

测试：test_mother_wire7.py 6/6 过（health 五代层+三四代仍通；采集
SLO never 待补→开案认领结案→跑批同账目录卡 1 点→覆盖待补；生态
双审不同人→登记不开通→三圈开后 call_chain 过→退役无替代待补→日报
金额 None；收费指标样本闸→结账运营过团队待补→四代登记同账喂结账
团队不过→预警排水；客服值班分派只建议→投递账→语言 fr 缺口草稿
待补→词表自批拒他批升版→质量待补交接无正文；幂等/秘钥/检查点闸）。
接线六回归 6/6 不破。

判定：样机接线过。待补：真 gw 传输与真鉴权源、审计落账本/D1 化
预算、采集真源 fetcher 与 25 源真名对账、生态真节点联调与配额金额
团队定案、收费 S/C/费率与三指标真值登记及法律审核、客服真值班表
与真通知通道、检查点恢复人工流程、各器官自身待补不因接线消失、
生产时点属掌舵人保留。
