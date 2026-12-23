# batch656 统一实时事件层 F2.5 样机

判定**事件层样机过 / 未部署未建库**，测试 **20/20 过**（本席实跑），
凭证扫描仅拒绝字段名、无凭证值。
承掌舵人 2026-12-20 20:16「有没有实时的有状态功能」+ 20:17
「检查整体母体开发图纸，看看有哪些是需要实时有状态的完善」；
batch654 审计判定图纸有实时设计未成统一层、缺口 7 处，本件
落其完善建议 **F2.5 统一事件层**，图纸承 batch649 定版，
接口承 batch651 MCP/API、batch607 五账。

## 实物
- `realtime_event_layer.py` 13,034B sha256 `1307072b…` — 事件层核心
- `contract.json` 2,614B — 主题分级/信封/时延指标真跑生成
- `test_realtime_event_layer.py` 4,889B — 20/20
- `sample-output.json` 1,526B — 真场景跑：信到即醒+模型黄灯+
  五灯+工单迁移+离线补拉

## 哪些要实时有状态（16 主题三级，机器可读入 contract）
- **必须实时秒级**：comms.message 信到即醒、comms.ack 两级回执、
  seat.presence 在场、office.work_order 工单迁移、cockpit.lamps
  五灯、admin.switch 开关切断、social.session 矩阵会话。
- **准实时分钟级**：asset.model_health 模型死活、quota.usage
  资源余量、quality.ci、asset.source_fresh 83 源新鲜度、
  fund.order 售卖订单、alert 告警、chart.user_stream 用户流。
- **不必实时批处理**：brain.article、collect.round——实时化
  只烧 D1 额度（batch654 判定）。

## 机制（单测守）
单一写入口 publish：信封 id/seq/topic_seq/subject/ts_bj/
payload_hash/evidence/switch_word/version/idempotency_key；
凭证字段拒、交付销账无 evidence 拒、未知主题拒，拒件入死信
留痕；幂等键重发不双记；工单/开关 expected_version 乐观锁
防双席同改。订阅游标补拉 + snapshot+delta 离线重连；scope
隔离 user 面物理无内部主题、seat 只见自己相关。在场 TTL
900s、回执 seen→done 不回退、@叫醒 >60s 无 seen 升级。
告警同灯同因冷却 2h 去重。背压有界队列满先丢心跳类，
critical（信件/工单/开关/模型/订单/告警）永不丢。
高频主题内存聚合小时一行入账，逐哨预算合计恰 1,000 行/日
（信件250/模型100/D1 50/CI100/83源200/售卖200/告警100），
禁逐事件写 D1。时延指标入验收：叫醒<60s、灯变推送<10s、
开关切断<30s。传输选型 F3：驾驶舱 SSE 先行+聊天 API 回执、
MCP 通知走 gw 总线，后备 GitHub 账本信件不拆。

真跑样例：35 事件全序，30 次心跳聚合为 1 行入账（连五灯
共 2 行），快照 seq34 后断线重连 delta 只补 1 件工单交付，
回执 seen 后叫醒不升级。诚实注：样机心跳逐次入内存 log，
生产须 publish 侧同席位节流合并，只状态变化才发事件。

## 待补
F2 建 nexus-erp 小库（保留域批后亲手）→ F3 SSE/gw webhook
信到即醒真接线+探活哨接线（模型灰4黄1 转真灯）→ 开关切断
广播代理面+时延实测入五灯 → 社交会话流式协议 → 两席对版
回执三数（核心哈希/主题表/补拉实测）→ 驾驶舱截图验收；
判定日 2026-12-25 判试行值。脑登记待 embedding 恢复。
未部署、未建库、未接生产总线，不冒充已实时。
