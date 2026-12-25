# 会员排期降档事件白名单真链真跑证据 2026-12-25

- PASS whitelist_contains_scheduled_type type=membership.downgrade_scheduled
- PASS medium_activated_before_schedule tier=medium expiresAt=2027-03-25 seq=2->3
- PASS bad_scheduled_term_rejected_no_event reason=scheduled_term_must_end_after_effective_at events=3
- PASS fulfil_publishes_downgrade_scheduled_event seq=5->6 scheduled=entry effectiveAt=2027-03-25 termEnd=2027-06-25
- PASS same_activation_id_conflict_no_event reason=activation_id_conflict events=6
- PASS disconnect_replay_idempotent_no_republish replay=already_active/already_scheduled history=1 events=6
- PASS channel_duplicate_ack_and_unknown_type_rejected duplicateSeq=6 unknown=type_not_allowed events=6
- PASS subscriber_replay_exactly_one_scheduled replayFrom0=6 scheduled=1 replayFrom6=0
- PASS effective_day_lands_entry_after_scheduled_event tier=entry expiresAt=2027-06-25 expiredSeq=7
- PASS scheduled_term_end_lands_free tier=free events=8 scheduled=1
- PASS independent_verify 

诚实边界:只本地 127.0.0.1,未接 gw 总线统一事件层、未接驾驶舱 UI、无鉴权/多租户;价格暂定草案 15/35/70 可配置,paymentOpen 调用方传入模拟开闸,模拟 payment_confirmed 无真扣款/签名;本格只补 membership.downgrade_scheduled 白名单与会员桥发布,旧链证据中排期不发事件/事件计数口径已被本格取代;price=null、sellable=0、真数未翻。
