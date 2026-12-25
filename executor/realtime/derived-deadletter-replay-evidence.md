# 派生事件 outbox 死信重放真链证据（2026-12-25）

派生六型 quota/showcase 跨 quota/showcase 两账本验死信重放门：通道 reject 记 dead_letter 后 flush 不重试；重放须操作者+理由，id/type 不可变，fixedPayload 禁凭证字段，审计 replayHistory 留痕；重放成功 sent 不双落，守卫拒绝不改账，未知类型重放仍死不冒充。

- PASS normal_derived_sent seq=1
- PASS channel_reject_dead_letter attempts=1 err=channel_reject:credential_field_rejected
- PASS flush_does_not_retry_dead attempted=1 dead=2
- PASS list_dead_letters ["market.showcase_updated:dl-bad","market.showcase_removed:dl-unknown"]
- PASS replay_guards_reject_no_state_change operator_and_reason_required,credential_field_rejected,entry_missing
- PASS replay_fixed_payload_sent_with_audit seq=2 attempts=2
- PASS sent_replay_rejected_no_double reason=not_dead_letter:sent events=1
- PASS unknown_type_replay_still_dead attempts=2 err=channel_reject:type_not_allowed
- PASS cross_ledger_replay_independent seq=3
- PASS restart_list_and_batch_noauth_no_change dead=market.showcase_removed:dl-unknown batchSent=0

- quota-ledger.json 1476B sha256 195bad3589c5129c825836f30706c9dd3d247d5c31053288e74410ba231ede20
- showcase-ledger.json 1858B sha256 0d0bc274c30937457226250f04cb0dee754f0c1b4e821a24db0ede0b22e7b129
- event-ledger.json 739B sha256 9748b8dcb4a1d058edd0c7fbcf272ba22dce650dcf3cd94fc51c3fffe9f31ca1

诚实边界：只本地 127.0.0.1；同文件原子提交是本地 JSON tmp+fsync+rename，不是生产 DB 事务；重放操作者身份是调用方传入字符串，无鉴权/多租户/审批流；未知类型死信须白名单修复后才能重放成功；未接 gw 总线统一事件层、未接驾驶舱生产 UI；price=null、sellable=0、真数未翻。
入仓建议：executor/realtime/derived-deadletter-replay-evidence.md + derived_outbox_publisher.js 共享件同推；只推证据则重放门不生效。
