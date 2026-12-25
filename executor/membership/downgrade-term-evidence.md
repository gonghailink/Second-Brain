# 降档排期档期限真接线真跑证据 2026-12-25

- PASS medium_activated_expanded seq=1->2 limit=1024 usage=500
- PASS downgrade_scheduled_with_term_held scheduled=entry termEnd=2027-06-25T00:00:00.000Z events=2
- PASS scheduled_term_not_after_effective_rejected reason=scheduled_term_must_end_after_effective_at
- PASS before_effective_not_expired remainingMs=86400000
- PASS effective_day_lands_scheduled_tier_with_term tier=entry expiresAt=2027-06-25T00:00:00.000Z limit=300 overage=200 seq=3->4
- PASS within_scheduled_term_held remainingMs=86400000 events=4
- PASS scheduled_term_end_lands_free_second_shrink tier=free limit=4 overage=496 events=6
- PASS upgrade_cancels_scheduled_downgrade toTier=free events=12
- PASS full_replay_idempotent replayed=3
- PASS independent_verify 

诚实边界:只本地 127.0.0.1,未接 gw 总线统一事件层、未接驾驶舱 UI、无鉴权/多租户;模拟 payment_confirmed 无真扣款/签名;旧调用未带 scheduledExpiresAt 兼容放行并明标 scheduledTermUnset,落地期限仍为空(须调用方带期限才闭环);商店下单面尚未组 scheduledExpiresAt;price=null、sellable=0、真数未翻。
