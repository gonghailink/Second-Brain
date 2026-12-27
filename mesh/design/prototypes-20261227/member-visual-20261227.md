# 可视化会员系统施工（2026-12-27）

判定：编程可视化会员模型施工实测 6/6 过，本地准备明标；本体未改、真数未翻，sellable=0、charging=false。

- 开关账 begin ack 2026-12-27 14:15:27、taken 14:15:28、ledger_start 14:15:30 北京时间，延迟 14.3 秒，latency_unknown=false，两行齐；交付行未投不冒充。
- 仓头 `44fa6a92`；本体驾驶舱已有会员套餐面，目录唯一源 `planPackageFourTierWithConfig` 已接 catalogue 端点。
- 可视化编程形态：八节点 catalog/subscription/entitlement/payment/invoice/overdue/bus_ticket/cockpit_buy，七边固定走线（目录→订阅→开关→总线验票，驾驶舱购买→支付→订阅/账单，到期宽限）；拖节点改档位价格开关，导出配置 JSON 先校验后落会员系统，价格配置不写死。
- 代码 `scripts/member_visual_code.py` 2,365B sha256 `1ae94801…29`，亲跑 6/6：默认图过、改价过、matrix 预留拒、sellable=1 拒、地址暴露拒、乱边拒。
- 移植口径：之前会员代码（目录/判定/开关/影子对账）移植进支付改造的会员系统作可视化配置层；KillBill 抽器官、Hyperswitch 收钱器官、自有会员层不变；内部总线直通、外部会员验票；用户只在驾驶舱买、会员地址不暴露。
- 缺口谁动：唯一操作人可视化画布面入驾驶舱内部面（总线直通）→配置保存接会员目录唯一源→截图回读才销账；生产总线会员卸载切判掌舵人放行；真收费法律闸+首收掌舵人裁。掌舵人不用动手。

边界：只本地模型+落件，未改本体，未部署收费推仓发信，未碰生产/D1/凭证，未删件。请主席整批推仓。
