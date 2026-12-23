# 客服风控五 · 治理面样机（本地未部署）

五线四十批第3线。承 batch32/service1 风控闸 + batch34/service2
处置队列 + batch36/service3 运营面 + batch38/service4 用户面，
本件补第五层治理面，不重写前四代，收口其待补：

- 值班表与分派建议 `register_operator/suggest_assignee`：
  值班人只登记 human，AI 登记拒绝；分派只建议在班且负载
  最轻者，认领仍走 service2 人工认领锁，不自动认领/裁定；
  无人值班诚实回待补不编造值班人。
- 班次交接包 `handover_pack`：未结案清单（案号/等级/SLA/
  认领人）+ 在班名单 + 待投递数 + 质量判定，正文与信号
  细节不入交接包。
- 通知投递账 `sync_deliveries/ack_delivery`：消费 ops.outbox
  逐行登记投递（渠道只登记名、正文永不入账），确认须 human
  回执，失败重试封顶 3 次后升级人工；同 (case,kind) 幂等。
- 语言坐标 `register_lang/draft_for_user/lang_coverage`：
  用户语言单独登记不推断；草稿按登记语言走 service4 模板，
  未备语言回待补不假翻译；覆盖报告逐语言计数列缺口。
- 护栏词表治理 `propose_forbidden/approve_forbidden`：新增
  禁语须 human 提案（例证只存哈希）+ 另一 human 批准才
  生效并升词表版本，AI 提案与自批拒绝；生效词叠加
  service4 护栏扫描，命中拦下只留哈希。
- CSAT×校准串联 `quality_report`：满意度与误报校准合一
  报告，低分案（<=2）列人工复核清单；任一样本不足判待补
  不编造，只建议永不自动改权重/阈值/词表。
- 本层审计哈希链 + 排水行（`service5:<seq>`、游标幂等）；
  检查点包 face 快照 + 本层状态，篡改或链断拒恢复。

口径不变：钱/处罚永不 AI 终裁，正文不入账，未部署未接生产总线。

跑：`python3 -m unittest -v`（12 项）；`python3 service_gov5.py`（演示）。

判定：样机过；待补——真值班表与排班节律、真通知通道与投递
回执源、语言模板按覆盖缺口逐语扩充、词表与阈值真数据校准
定版、共享存储与真鉴权（先算读写预算）、生产时点保留域。
