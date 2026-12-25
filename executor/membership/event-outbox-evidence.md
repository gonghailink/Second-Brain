# 会员事件发布失败 outbox 补发真链证据（2026-12-25）

本地真跑：会员账先落、通道真关闭致发布失败、outbox pending、通道按同一事件账重启后新桥从盘补发、ack 后崩溃重发 duplicate ack 不双落、到期事件同路、通道 reject 记 dead_letter 不无限重试。

- PASS online_publish_sent_and_outbox_marked seq=1 attempts=1
- PASS ledger_committed_publish_failed_outbox_pending tier=advanced error=channel_not_open events=1
- PASS restart_flush_delivers_pending_live attempts=2 seq=2
- PASS flush_again_noop_idempotent attempted=0 events=2
- PASS crash_after_ack_retry_duplicate_ack_no_double_event attempts=3 duplicate=true events=2
- PASS expire_committed_publish_failed_outbox_pending error=channel_not_open events=2
- PASS expire_pending_flushed_after_restart attempts=2 seq=3
- PASS channel_reject_dead_letter_not_retried error=channel_reject:type_not_allowed
- PASS independent_readback_verify VERIFY ALL PASS (12/12)

- membership-ledger.json 3145B sha256 5e4b4c1a6ace28878e43b069104700629c9053e5e565ff9344abd331cfc79106
- event-ledger.json 2922B sha256 c6507f75076623d6256568478be631c358124a3eba88399f569257517023145c
- outbox-ledger.json 4283B sha256 e1c5d5939905831abac69076b3bf6e5c197af39580c5c478b3d6b90c34055f04

诚实边界：只本地 127.0.0.1；未接 gw 总线统一事件层、未接驾驶舱 UI、无鉴权/多租户；模拟 payment_confirmed 无真扣款/签名；price=null、sellable=0、真数未翻。
入仓建议：executor/membership/event-outbox-evidence.md + membership-realtime/membership_event_bridge.js 共享件同推；只推证据不推桥则 outbox 不生效。
