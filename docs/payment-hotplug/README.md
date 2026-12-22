# 支付热插拔注册表 + mock（CMD135/136/140）

- `registry.mjs`：渠道插件注册表，统一契约 `create_order/verify_webhook/refund/query`；
  环境变量 `PAYMENT_PROVIDERS`（白名单）、`PAYMENT_DEFAULT`（默认渠道，关掉自动回退到
  第一个启用渠道）、`PAYMENT_<X>_ENABLED` / `PAYMENT_CHANNEL_<X>_ENABLED`（热插拔启停）。
  改变量即换渠道，不改代码、不改会员逻辑；会员只认订单状态机
  `pending -> paid/failed/closed`、`paid -> refunded`，非法迁移抛错。
- `mock-adapter.mjs`：mock 渠道全契约实现，`price=null`，`mode=live` 直接拒绝——
  真支付开通、定价、密钥值仍保留域，密钥只走环境变量/secret 绑定，面板视图
  （`panelView`）只显渠道名/启停/模式/secret 引用名，永不显值。
- Stripe 槽位已注册（mock 背书），live 适配器待保留域放行后按同契约替换；
  其余线（强器官重写/Stripe 适配器 mock/Stripeflare 钱包骨架）随后续逐线同标准交付。

验证：`node docs/payment-hotplug/test.mjs`
