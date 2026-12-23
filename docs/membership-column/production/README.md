# 会员栏目生产迁移准备包（面板线 2026-12-22）

五件归件：会员（开关账）+ 面板（栏目七区）。**准备就绪，未执行生产。**

## 内容
- `migration.sql` 合并幂等迁移：entitlement 四表（catalog/grants/quota_ledger/audit）+ 栏目七账表（wallet_ledger/membership_orders/agents/agent_executions/referral_bindings/referral_ledger/data_permissions）；11 表/10 索引/10 append-only 触发器；catalog 种子 7（basic2 on / advanced5 off）；price 恒 NULL（CHECK 锁）。
- `readback.sql` 执行后只读回读：11 表在册、种子 7、price_not_null=0、触发器 10。

## 本地验收（2026-12-22 实跑）
- sqlite 双跑幂等 ok；回读种子 7 / price_not_null 0 / 触发器 10。
- 探针拒：wallet 改/删（append-only）、订单 price 非 NULL、agent key_ref 非 vault: 前缀。
- 与生产现表零冲突（生产 15 表无同名，memberships 与 membership_orders 不同表）。
- 栏目真账测试 33/33 + cockpit 22/22 + panel20 28/28（仓内）。

## 生产执行闸（主席亲手，顺序不可乱）
1. D1 当日写预算核（DDL+种子写量小，仍须查当日用量，70k 预警/90k 熔断口径）。
2. 备份包在手（R2 latest 包可回读）后才执行。
3. 目标库 = 母体大脑库 second-brain-db（会员账归母体，gw BRAIN_DB 只读选库已备）。
4. 执行 migration.sql 一次；失败停手不重试盲跑，先看报错。
5. readback.sql 回读四数全对才算落地；不对不宣称。
6. 回滚：新表无存量数据，停用即不接线；删表属不可逆，须掌舵人逐件批，不在本包授权内。

## 诚实边界
未执行生产迁移、未部署、price=null、无真支付；真 session/gw 票/支付回调入账仍待接。开关归会员件、总线不设数据开关不变。
