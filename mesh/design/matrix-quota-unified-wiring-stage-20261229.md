# 矩阵配额统一接线 stage（2026-12-29 S5 真活本地攒批）

判定：待补——统一接线纯核已施工亲测 8/8，生产未接线、矩阵未开门、验收仍 0/19。承群配额接线核（S2）与消息/调用配额核（S4）。

## 缺口亲核（亲读两核原文）
- 两核都写明同一独立计数行族（scope=matrix_public，一行含 groups_used + messages_used/calls_used/window_started_at_ms + counter_version），但两核 snapshot() 都拒绝未知字段：统一行喂任一核必拒 `quota_counter_invalid`。按文档接线根本跑不通——本件测试第 1 例亲证此洞。
- 两核只在输出里具名隔离前置 `precondition`，无任何入口要求隔离闸已过的证据；调用方漏过隔离闸，配额核照样放行判定。
- 两核各自 CAS 只写自己那几列：同行并发（建群+发消息）后写者整行覆盖会踩掉先写者列，无统一版本合并面。

## stage 两件（`push-stage-s5-matrix-quota-unified/src/lib/`，目标主仓 `src/lib/`，推前远端重对齐；依赖 S2 群配额核+S4 消息/调用核同批推，勿单推）
- `matrix-quota-unified-wiring-core.ts` 6,834B，md5 `f6677542…`：纯核零 IO/零时钟/零随机，now_ms 注入。单一入口 action=group_create/message/call。
  - 先验隔离证据：`isolation_gate_passed===true` 才判配额，缺失/假值具名 `matrix_isolation_gate_not_passed`，不泄配额算术；配额永不开 OFF_RESERVED、不替代隔离闸。
  - 收统一计数行、拆子计数委托两核算术，数字零复制（群配额真相仍四档核、消息/调用上限仍指挥官配置、缺配置仍具名 not_finalized 不兜底）；tier_claim 不转发、永不读。
  - 三动作共用一个 counter_version：放行带唯一 CAS 提交计划，next_counter_row 写回整行、未触列逐字保留、版本恰 +1，冲突重读重判禁盲重试；拒绝 commit=null 写无。
  - 团队 scope/坏列/stale/敌意 getter/未知字段 fail-closed 具名；硬闸回显 sellable=0/price=null/purchasable=false/charging=false。
- `matrix-quota-unified-wiring-core.test.ts` 4,637B，md5 `6b8401e2…`，8 例（限额合成样例只验算术非定版数）。

## 验证亲跑
临时落 sb434（连同 S2/S4 两核）跑 vitest **8/8 绿**（统一行喂旧核必拒亲证、建群放行整行 CAS 兄弟列保留、消息放行群列保留版本恰+1、无隔离证据四形态先拒、entry 群/呼叫零具名、缺限额配置 not_finalized、团队 scope/坏列/stale fail-closed、tier_claim 不开额+敌意 fail-closed），临时副本已删无残留；未跑全量 tsc 不冒充全绿。

## 接线四步（指挥官推仓后同轮）
1. 推 S2+S4+本件三核同批（远端重对齐勿整件覆盖）；三入口（建群/发送/呼叫）统一改调本核，先过隔离闸传证据。
2. 公共面独立计数表一行六列（scope/actor 唯一，groups/messages/calls/window/version）；同事务 CAS 整行写回+预留行幂等键唯一约束；删群释放同事务。
3. 验收实测：无隔离证据三动作全拒、entry 建群/呼叫确拒、并发建群+发消息只成一后重读重判、兄弟列零踩踏对账、团队面零影响、坏计数不退额。
4. 白天 12:00–20:00 指挥官部署回读；消息/调用上限与窗长定版落配置不改核。

## 卡点
四档消息/调用上限与窗长、公共实例形态与 19 项定版归指挥官；开门/收费归掌舵人。任一步未过不开门，OFF_RESERVED 不擅自开；推仓归指挥官不弹卡。

硬闸不变：sellable=0、charging=false、price=null、purchasable=false、三锁 0/19、真数 0/118、facade_ready=false。未接线、未开门、未部署、未收费，不自销账。
