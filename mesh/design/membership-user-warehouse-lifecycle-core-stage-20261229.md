# 会员用户仓生命周期状态机核 stage（2026-12-29 S2 真活）

判定：待补——生命周期状态机纯核已施工亲测，用户仓图纸未定版、真建仓未获掌舵人点头、未建仓、未删任何用户数据、未收费。本地攒批交指挥官统一推，不推仓、不部署、不自销账。

## 亲读与缺口

- 亲读现有核：`sb434/src/lib/deletion-lifecycle-core.ts` 2,944B 只有删号段（refund/expiry 降级、删号 30 天保留），且 `membership_cancel` 与删号同路起钟、时间戳缺省 `Date.now()` 不确定、无恢复转移、无状态合法性校验、未知/声称字段静默吞、getter 会触发。
- 供给描述符核（`push-stage-s3-user-warehouse-supply`，核 13,875B）只判供给证据齐不齐，不判生命周期转移合不合法。注册建免费仓→付款升级→到期/退款降级→删号保留→宽限内恢复→宽限后才删，此前无机器状态机，各面自判易漂移（如降级误起删号钟、宽限内误判可删、恢复回错档）。

## stage 两件

`push-stage-s2-user-warehouse-lifecycle/src/lib/`（目标主仓 `src/lib/`+`test/unit/` 同批推、推前远端重对齐，勿单推测试）：核 7,952B `73444de6…` + 测试 5,910B `8801a52a…`。纯核零 IO、计划面 only：

- 六态 `none/free_active/paid_active/downgraded_readonly_export/retention_recoverable/eligible_for_deletion`、七事件 `register/payment_confirmed/entitlement_expired/refund/user_delete_account/restore_account/retention_elapsed`，非法转移逐件具名拒（如已建仓再 register、免费态 refund、保留态再删）。
- 到期/退款只降级 readonly+export、数据仍可读、`delete_after_ms=null` 不起删号钟；删号起保留窗，`retention_days` 指挥官配置供给、缺供具名拒不编默认（图纸 30 天由配置钉，核内不写死）。
- 宽限内 restore 回删前态（删前态只认三活跃态）；恰到/过窗 restore 具名拒；`retention_elapsed` 窗前 1ms 拒、到窗只到 `eligible_for_deletion`，真删归生产删除 job+审计。
- 未知/声称字段（如 `warehouse_created:true`）整单拒、敌意 getter 不触发、时间戳安全整数+`state_since` 不未来；`warehouse_created_by_core/user_data_deleted_by_core/charged_by_core` 恒 false、sellable=0、charging=false、price=null、purchasable=false。

## 验证

临时落 sb434 vitest **新核 8/8 + 旧删号核 3/3 共 11/11 绿**（注册/升级/降级不起钟/删号起窗缺配置拒/宽限内恢复窗后拒/到窗才 eligible/敌意输入/全链 register→paid→降级→paid→保留→恢复），临时副本已删无残留，未跑全量 tsc 不冒充全绿；合成转移不冒充真建仓/真删数据。

## 卡点

指挥官定版用户仓图纸（存储栈 Artifacts 一人一仓/R2 加密冷存/D1 索引、四档容量配置、保留窗天数钉值、操作/检查席）→ 掌舵人点头真建仓（保留域）→ 推 stage 同批远端重对齐、与供给描述符核同批 → 接注册/付款/到期/删号面 → 白天 12:00–20:00 指挥官部署回读七例。首收/收费归掌舵人，删用户数据另裁。旧删号核 `membership_cancel` 起钟口径与本核分叉，定版时指挥官一并裁（取消会员≠删号建议只降级）。

硬闸不变：sellable=0、charging=false、price=null、purchasable=false、三锁 0/19、真数 0/118、facade_ready=false。
