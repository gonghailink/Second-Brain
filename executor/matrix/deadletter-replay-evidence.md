# 矩阵社交 outbox 死信重放真链证据 2026-12-25

- PASS normal_evaluate_sent_off_reserved seq=1 on=false
- PASS channel_reject_dead_letter attempts=1 err=channel_reject:credential_field_rejected
- PASS flush_does_not_retry_dead attempted=0 dead=1
- PASS list_dead_letters [{"id":"matrix_social.switch_evaluated:u-old:99","type":"matrix_social.switch_evaluated","attempts":1,"lastError":"channel_reject:credential_field_rejected","enqueuedAt":"2026-12-25T00:00:00.000Z","replayCount":0}]
- PASS replay_guards_reject_no_state_change operator_and_reason_required,credential_field_rejected:token,not_dead_letter:sent,entry_missing
- PASS replay_fixed_payload_sent_with_audit seq=2 attempts=2
- PASS replay_sent_again_rejected_no_double events=1
- PASS replay_unfixed_type_dead_again attempts=2 err=channel_reject:type_not_allowed
- PASS restart_list_and_batch_guard dead=1 batchSent=0

合计 9/9

诚实边界:只本地 127.0.0.1,矩阵社交生产仍 OFF_RESERVED 灰锁含管理员,开闸属掌舵人保留域;未接 gw 总线统一事件层,未部署,price=null,sellable=0,真数未翻。
死信重放须操作者+理由留痕,id/type 不可变,fixedPayload 禁凭证字段;未知类型死信无白名单修复重放仍死,不冒充已送达;重放只送达评估事件,不冒充开通。
