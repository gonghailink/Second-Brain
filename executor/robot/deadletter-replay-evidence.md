# 机器人马上反应事件 outbox 死信重放真链证据 2026-12-25

## 修的真缺口
旧桥 dead_letter 是终态:通道 reject 后 flush 不重试、无重放路,事件永久卡死。
现 robot_event_bridge.js 新增死信重放门 listDeadLetters/replayDeadLetter(s):
仅 dead_letter 可重放,须操作者+理由留痕,id/type 不可变,
fixedPayload 只能换 payload 且禁凭证字段,审计 replayHistory,attempts 不归零。

- PASS normal_action_sent seq=1
- PASS channel_reject_dead_letter attempts=1 err=channel_reject:credential_field_rejected
- PASS flush_does_not_retry_dead attempted=0 dead=1
- PASS list_dead_letters [{"id":"robot.action_executed:ev-bad","type":"robot.action_executed","attempts":1,"lastError":"channel_reject:credential_field_rejected","enqueuedAt":"2026-12-25T04:27:38.125Z","replayCount":0}]
- PASS replay_guards_reject_no_state_change operator_and_reason_required,credential_field_rejected:token,not_dead_letter:sent,entry_missing
- PASS replay_fixed_payload_sent_with_audit seq=2 attempts=2
- PASS replay_sent_again_rejected_no_double events=1
- PASS replay_unfixed_type_dead_again attempts=2 err=channel_reject:type_not_allowed
- PASS normal_chain_unblocked_by_dead pendingSeq=3 resolvedSeq=4
- PASS restart_list_and_batch_guard dead=1 batchSent=0

合计 10/10

诚实边界:只本地 127.0.0.1,机器人状态为本地账本模拟,未接真机器人/真设备,
未接 gw 总线统一事件层,无鉴权/多租户,重放操作者为调用方传入字符串无审批流;
未知类型死信须白名单修复后才能重放成功,本格不改白名单,不冒充送达;
名字未定版只称工作名;price=null,sellable=0,真数未翻。
入仓建议 executor/robot/deadletter-replay-evidence.md + 桥共享件 robot_event_bridge.js 同推,
只推证据则重放门不生效。
