# 会员降档/到期驱展示权重降真链证据 2026-12-25

- PASS activations_no_showcase_yet driven=2 events=2
- PASS listings_approved seq=3,4
- PASS sales_showcase_weights_4_2 adv score=41 med score=21
- PASS downgrade_scheduled_weight_held decision=downgrade_scheduled weight=4 events=8
- PASS expiry_drives_weight_drop adv w=2 score=21 med w=0 score=1 events=12
- PASS no_showcase_expiry_stop events=14
- PASS sale_after_expiry_no_weight_resurrect med sales=2 w=0 score=2
- PASS full_replay_idempotent replayed=6 events=16
- PASS independent_verify 

诚实边界:只本地 127.0.0.1,未接 gw 总线统一事件层、未接驾驶舱 UI、无鉴权/多租户;marketOpen 调用方传入模拟开闸,生产市场仍未开通含管理员;模拟 payment_confirmed 无真扣款/签名;降档排期到期落 scheduledTier 且其 expiresAt 为空(排期档期限未定,待下一格);price=null、sellable=0、真数未翻。
