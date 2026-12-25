# 个人中心 outbox 死信重放真链证据 2026-12-25

- PASS normal_register_sent seq=1
- PASS channel_reject_dead_letter attempts=1 err=channel_reject:credential_field_rejected
- PASS second_legacy_dead_letter err=channel_reject:type_not_allowed
- PASS flush_does_not_retry_dead attempted=0 dead=2
- PASS list_dead_letters [{"id":"personal.key_registered:dl-user:legacy-bad","type":"personal.key_registered","attempts":1,"lastError":"channel_reject:credential_field_rejected","enqueuedAt":"2026-12-25T04:25:56.201Z","replayCount":0},{"id":"personal.unknown:dl-user:legacy-2","type":"personal.unknown","attempts":1,"lastError":"channel_reject:type_not_allowed","enqueuedAt":"2026-12-25T04:25:56.201Z","replayCount":0}]
- PASS replay_guards_reject_no_state_change operator_and_reason_required,credential_field_rejected:token,not_dead_letter:sent,entry_missing
- PASS replay_fixed_payload_sent_with_audit seq=2 attempts=2
- PASS replay_sent_again_rejected_no_double events=1
- PASS replay_unfixed_type_dead_again attempts=2 err=channel_reject:type_not_allowed
- PASS restart_list_and_batch_guard dead=1 batchSent=0

合计 10/10

诚实边界:只本地 127.0.0.1,未接 gw 总线统一事件层,未接驾驶舱 UI,未部署,price=null,sellable=0,真数未翻。
死信重放须操作者+理由留痕,id/type 不可变,fixedPayload 禁凭证字段,payload 永不带 Key 值只带指纹/状态/开关;未知类型死信无白名单修复重放仍死,不冒充已送达。重放操作者为调用方字符串,无鉴权/多租户/审批流。
