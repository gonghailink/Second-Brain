# 商店履约组排期期限真链真跑证据 2026-12-25

- PASS shop_medium_fulfil_activated_with_term tier=medium expiresAt=2027-03-25 seq=2->3
- PASS scheduled_guards_rejected_no_order_no_event reasons=downgrade_not_sold_in_shop/scheduled_downgrade_requires_current_expiry/scheduled_downgrade_current_term_already_ended events=3
- PASS shop_assembles_scheduled_term effectiveAt=2027-03-25 scheduledExpiresAt=2027-06-25 amount=45 seq=4
- PASS unconfirmed_no_schedule reason=payment_not_confirmed events=4
- PASS fulfil_drives_scheduled_downgrade_with_term scheduled=entry termEnd=2027-06-25 tierHeld=medium events=5
- PASS replay_idempotent_already_scheduled replay=already_active/already_scheduled history=1 events=5
- PASS effective_day_lands_scheduled_tier_with_term tier=entry expiresAt=2027-06-25 seq=6
- PASS scheduled_term_end_lands_free_data_retained tier=free events=7
- PASS independent_verify 

诚实边界:只本地 127.0.0.1,未接 gw 总线统一事件层、未接驾驶舱 UI、无鉴权/多租户;价格暂定草案 15/35/70 可配置,paymentOpen 调用方传入模拟开闸,模拟 payment_confirmed 无真扣款/签名;默认即时降档商店仍不卖,排期降档须显式入口+现档期限;通道无排期白名单型,排期落账不发 membership 事件;price=null、sellable=0、真数未翻。
