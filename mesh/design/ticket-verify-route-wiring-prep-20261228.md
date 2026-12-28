# 验票路由接线准备表 2026-12-28（S2夜线，待主席验收，未自销账）

判定：待补。验票纯函数已实跑绿，生产路由未接线；本件只备接线表，不施工、不部署。

## 现状实数（亲核）
- core 纯函数 `membership-ticket-verify.ts`（gw mesh-v1）：实跑无票 401 `no_ticket`、畸形 401 `malformed_ticket`、can_use=false 403 具名、can_use=true 200 ok；search/code 无生产路由引用。
- CLI 面已接线且生产验过：`packages/proxy/src/routes/cli.ts`，`app.ts:238` 挂 `/api/cli`，`requireApiKey` 验票；22:53 新 bundle（3a5ef4a6）三接口 200 对版、无票 401、POST 405、验后吊销复测 401。
- 口径分叉一处：验票函数 sellable 为会员结论回显（票面 sellable=1 回显 1），CLI 面 sellable 硬 0。接线前须指挥官定版，推荐总线面统一钳 0（sellable=0 硬闸不靠票面自报）。
- 图纸口径：开关判定在会员、总线只验票（can_use 结论由会员出）；can_use 判定现仍在主仓，迁会员仓准备表已落（S2 前件），本接线不自判档位。

## 接线表（施工照此，唯一操作人待主席点名）
| 步 | 做什么 | 落点 | 验收数 |
|---|---|---|---|
| 1 | 定版 sellable 回显口径（钳0/回显） | 指挥官裁定落字 | 裁定号在册 |
| 2 | core 函数导出面确认（index 导出、类型票面结构与会员 can_use 结论字段对版） | gw packages/core | tsc 0、单测 5/5 不退 |
| 3 | proxy 新增验票路由（建议 `POST /api/membership/verify`，只验不写；或挂现有面由指挥官定） | packages/proxy/src/routes/ + app.ts 挂载一行 | 路由表新增 1、旧路由 0 变动 |
| 4 | 鉴权顺序：先 requireApiKey（无票/畸形 401）→ 读会员结论 → can_use=false 403 具名原因 → true 200 | 路由内 | 四态实跑 401/401/403/200 |
| 5 | 硬闸：sellable 按步1口径、charging=false、军师/通话/矩阵 RESERVED 永不放行、未知档 fail-closed | 路由内 | 票面写 true 也不开（同 CLI 面已验口径） |
| 6 | 测试：四态 + RESERVED + sellable 篡改 + 过期/revoked fail-closed | routes/*.test.ts | 全绿，计数落件 |
| 7 | 部署（保留域，批准卡合并 1 张，查配置变量段防冲走）+ 生产回读四态 | gw proxy | 回读日志四态对版、bundle 号记录 |
| 8 | 真票复验后吊销（自签授权口径同 CLI 面） | D1 测试票 | 吊销复测 401，不留活口 |

## 卡点具名
- 步1 sellable 口径、步3 路由名/挂载面：指挥官定版。
- 步7 部署：保留域，掌舵人放行 + 批准通道预检。
- can_use 判定迁会员仓未完成前，票面结论来源以会员 metadata 为准，不在总线新写判定逻辑（防双份分叉，同双协议教训）。

硬闸不变：sellable=0、charging=false、price=null、purchasable=false、三锁 0/19、真数 0/118。
