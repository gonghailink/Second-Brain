# 会员栏目 · 驾驶舱（面板线 2026-12-22）

五件骨架归件：面板（会员栏目）+ 会员（开关）+ 总线（验票，本地模拟）。

## 内容
- `cockpit.mjs` 驾驶舱页：侧栏会员栏目 7 区（我的会员/钱包点数/功能开关/订单订阅/智能体钱包/数据权限/邀请返佣）+ 管理员写面 + 20 节点，中文默认/English 切换，多用户演示切换
- `panel20-server.mjs` 20 节点亮/锁由会员后端 can_use 真算（basic 8 / advanced 2 / team_only 9 / call platform_off）
- `membership-backend.mjs` + `entitlement-migration.sql` 会员后端真落账（entitlement 四表 + admin_events 审计）
- `membership-column-zh.html` 会员栏目中文静态预览
- `cockpit-membership.png` 截图验收
- 测试：`node test-cockpit.mjs` 22/22 PASS；`node test-panel20.mjs` 28/28 PASS（仓内自包含实跑）

## 口径（不变）
开关归会员系统、总线只验票不设数据开关；基础免费、高级默认关、单项+套餐、管理员全功能直通、他人原始数据连管理员不可见；price=null，Stripe/USDT 热插拔未开通。

## 诚实边界
本地半枝，未部署；session 为演示头模拟，生产须母体真 session + gw capability 票 + D1 预算/备份 + 部署裁定；钱包/订单/返佣为演示数据；生产 gw 0/20、部署 0、可开卖 0。
