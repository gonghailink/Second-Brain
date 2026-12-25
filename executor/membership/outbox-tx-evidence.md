# 会员账与 outbox 同事务真链证据（2026-12-25）

本地真跑：outbox 内嵌会员账本 `ledger.outbox`，会员变更与待发事件同文件、同一次 tmp+fsync+rename 原子提交，提交后才发布。三个真进程崩溃点验证：提交前崩两者同无；提交后发布前崩两者同有、补发恰一封；ack 后标记 sent 前崩、补发 duplicate ack 不双落。到期 sweep 同事务。

- PASS crash_before_commit_both_absent exit=42 tier=free outbox=0
- PASS crash_after_commit_both_present_same_file exit=43 tier=medium status=pending
- PASS restart_flush_once_then_noop seq=1 attempts=1
- PASS activation_replay_no_new_outbox decision=already_active
- PASS crash_after_ack_pending_but_event_in_channel exit=44 attempts=1 events=2
- PASS retry_after_ack_duplicate_no_double_event attempts=2 duplicate=true
- PASS expire_tx_free_and_pending_same_file tier=free status=pending
- PASS expire_pending_flushed_after_restart seq=3 attempts=2
- PASS independent_readback_verify VERIFY ALL PASS (11/11)

- membership-ledger.json（含 outbox）6848B sha256 54bfb12bd7de7b6d5069eae67876d64de7539308e6c5d14e16fbe4528d899f49
- event-ledger.json 2890B sha256 8d94b9ce8b0be52996a0a3eb28baca4f988359e922d97aab6300190e8e21a50b

诚实边界：只本地 127.0.0.1；同文件原子提交是本地 JSON tmp+fsync+rename，不是生产 DB 事务；崩溃点为注入钩子处真子进程退出；未接 gw 总线统一事件层、未接驾驶舱 UI、无鉴权/多租户；模拟 payment_confirmed 无真扣款/签名；price=null、sellable=0、真数未翻。
入仓建议：executor/membership/outbox-tx-evidence.md + membership_executor.js + membership-realtime/membership_event_bridge.js 共享件同推；只推证据不推共享件则同事务不生效。
