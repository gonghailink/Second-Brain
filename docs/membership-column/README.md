# 会员栏目 · 驾驶舱（面板线 2026-12-22）

五件骨架归件：面板（会员栏目）+ 会员（开关）+ 总线（验票，本地模拟）。

## 内容
- `cockpit.mjs` 驾驶舱页：侧栏会员栏目 7 区（我的会员/钱包点数/功能开关/订单订阅/智能体钱包/数据权限/邀请返佣）+ 管理员写面 + 20 节点，中文默认/English 切换，多用户演示切换
- `panel20-server.mjs` 20 节点亮/锁由会员后端 can_use 真算（basic 8 / advanced 2 / team_only 9 / call platform_off）
- `membership-backend.mjs` + `entitlement-migration.sql` + `column-migration.sql` 会员后端真落账（entitlement 四表 + 七区真账表：钱包账/订单/智能体/执行/返佣绑定+账/数据权限，append-only+幂等）
- `column()` 七区全由账表派生（demo=false），事件入账（充值/订单履约/智能体扣点/返佣计提）面板即时反映；渠道启停读环境变量只显名不显密钥
- `membership-column-zh.html` 会员栏目中文静态预览
- `cockpit-membership.png` 截图验收
- 测试：`node test-column-true-data.mjs` 33/33 PASS；`node test-cockpit.mjs` 22/22 PASS；`node test-panel20.mjs` 28/28 PASS；`node test-membership-order-gate.mjs` 16/16 PASS（下单占位关闸）；`node test-membership-order-cancel.mjs` 16/16 PASS（订单区取消 pending 占位单）；`node test-membership-order-expire.mjs` 16/16 PASS（pending 占位单30分钟过期自动关闭）；`node test-membership-order-dedupe.mjs` 16/16 PASS（防重复 pending 占位单）；`node test-membership-order-late-paid.mjs` 16/16 PASS（迟到支付回调闸：超 TTL 未扫 pending 迟到 paid 不履约置 expired）（仓内自包含实跑）

## 口径（不变）
开关归会员系统、总线只验票不设数据开关；基础免费、高级默认关、单项+套餐、管理员全功能直通、他人原始数据连管理员不可见；price=null，Stripe/USDT 热插拔未开通。

## 诚实边界
本地半枝，未部署；session 为演示头模拟，生产须母体真 session + gw capability 票 + D1 预算/备份 + 部署裁定；钱包/订单/智能体/返佣/数据权限已接真账表（本地 sqlite，生产 D1 同形迁移待预算/备份/回读）；真支付回调入账待支付开通；生产 gw 0/20、部署 0、可开卖 0。
