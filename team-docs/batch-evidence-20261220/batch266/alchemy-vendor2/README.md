# 数据炼金厂商面二 · 入驻+配额账本+SLA/webhook 样机 (batch266)

承 batch264 首卖面真器官 (`VendorGate/SCOPES/PLANS/COST` import 不重写),
补其待补清单中的 SLA/webhook, 并把入驻与配额做成可审计样机。测试 10/10 过,
batch264 回归 8/8 不破 (均本席实跑)。

## 厂商入驻流程 (`VendorOnboarding`)
状态机: `draft → submitted → under_review → approved / rejected`,
批准后可 `suspended → approved` 恢复, 或 `revoked` 终局。
- 申请须带法人名/国家/联系邮箱/用途/同意条款, 缺项提交直接拒并列缺项。
- 只有平台圈能审核/驳回/暂停/吊销 (三圈定版 ffaeb44a), 厂商不能自批;
  批准 scope 必须是申请 scope 的子集; 驳回必须留理由 (可申诉)。
- 批准即开 batch264 开关; 暂停/吊销即切断接口、数据保留、审计留痕。
- Key 只登记 `key_id` + 指纹, 密钥值经总线分发, 永不入账/入文件/入输出。

## 配额账本 (`QuotaLedger`)
- 追加式哈希链: 每笔带 `prev_hash/entry_hash`, 篡改可检 (`verify_chain`)。
- 按月周期独立结算 (跨月余额清零、旧账保留); `request_id` 幂等不重扣不重记。
- 余额面: quota/used/remaining/used_pct + 80/90/100% 阈值信号 (接 webhook)。
- 平台圈可记 SLA 点数抵扣; 只计点不标价, 金额团队定案、施工时点保留域,
  退款 AI 备单真人批准, 点数抵扣非现金退款。
- 超配额拒且不落账。

## SLA (`SLAMonitor`)
分档目标 trial/vendor/enterprise: 可用率 99.0/99.5/99.9%、
p95 延迟 2000/1000/500ms、支持响应 72/24/4h。
探针实测评估 uptime/p95/错误预算消耗; 无探针判**待补**不冒充达标;
违约给建议抵扣点数, 待平台圈确认入账, 非自动现金赔付。

## Webhook (`WebhookBus`)
事件: `vendor.approved/rejected/suspended/revoked`、`quota.threshold`、
`sla.breach`、`indicator.updated`。https 订阅、事件幂等、
HMAC-SHA256 签名 (`verify_signature` 验签)、失败退避重试 60/300/1800s、
四次失败入死信。密钥只存内存私表, 订阅视图/投递记录/样本输出均不带密钥值
(测试守)。投递 transport 注入式, 样机不真发网络。

## 待补
真鉴权 (厂商 Key 经总线分发与轮换)、真 KYB 核验、真计费/支付接线 (保留域)、
webhook 真投递与签名时间戳防重放、SLA 探针真挂载与节律、配额账本落共享存储前
算 D1 读写预算、EU FSD 合法门、目录卡入台账 5356d4c6 (脑嵌入 HTTP400 阻断)、
生产时点属掌舵人保留。未部署未接生产总线。

运行: `python3 alchemy_vendor2.py demo`
测试: `python3 -m unittest test_alchemy_vendor2` 10/10 过 (本席实跑)。
