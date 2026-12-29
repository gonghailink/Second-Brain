# 验票路由接线 stage 2026-12-29（S5真活，待主席验收，未自销账，未推仓未部署）

判定：待补——挂载缺口已补成 stage+路由集成测试亲跑 8/8，生产仍未接线未部署。
承 S4 路由 stage（核 2,386B `760dd20a`、路由 1,770B `33e86794`、核测试 8/8），
本件补它缺的两样：app.ts 挂载补丁、路由层集成测试（此前只有核测试）。

## stage 件（push-stage-s5-ticket-verify-wiring/，目标 gw 仓 packages/proxy/src/）
- routes/membership-verify.ts 1,770B `33e86794`、routes/membership-verify-core.ts
  2,386B `760dd20a`：承 S4 原件逐字，未改。
- routes/membership-verify.route.test.ts 3,127B `7b5557a4`：新增。按挂载行原样
  `app.route('/api/membership', membershipVerifyRoutes)` 挂载，8 例断言：
  无票 401、can_use 200（下划线开关名归一、sellable 钳 0、no-store）、
  开关关 403 can_use_false、军师 RESERVED 403（开关开也不放）、
  未知 403 unknown_feature、畸形 400、错方法 405/未知路径 404、响应不回显票面。
- app-ts-mount.patch.md 955B：亲读本地 gw app.ts 定位两处插入点
  （import cliRoutes 行后、app.route('/api/cli') 行后），各加一行，勿整件覆盖。

## 验证亲跑
- 临时 harness（sb434 vitest）：真实 cli.ts memberVerdict 原件（8,117B）+
  鉴权桩（同签名：无 Bearer 401、注入 apiKey.metadata）+ 本 stage 路由/核/测试，
  **8/8 绿**。临时副本已删。
- 未跑 gw 整树 tsc（本地脏树既有红），不冒充全绿；生产 requireApiKey 真鉴权
  与真票四态回读须部署后验（步7/8，指挥官白天窗口+保留域）。
- 真数格：本地准备，未翻格。sellable=0、charging=false 硬闸不变。

## 交指挥官
1. 路由名 /api/membership/verify 与 sellable 钳0 定版；与远端验票 core 对版防双真相。
2. 推 stage 三件+app.ts 两行挂载（远端重对齐）；部署 12:00–20:00+生产回读四态；
   真票自签复验后吊销复测 401。

硬闸不变：sellable=0、charging=false、price=null、purchasable=false、三锁 0/19、真数 0/118、facade_ready=false。
