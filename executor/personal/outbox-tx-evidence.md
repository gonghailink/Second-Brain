# 个人中心事件 outbox 同事务真链证据（2026-12-25）

本地真跑：outbox 内嵌个人中心账本 `ledger.outbox`，指纹登记/验证/开关/断开变更与待发事件同文件、同一次 tmp+fsync+rename 原子提交，提交后才发布。三个真进程崩溃点验证：提交前崩两者同无；提交后发布前崩两者同有、补发恰一封；ack 后标记 sent 前崩、补发 duplicate ack 不双落。通道断开时断开变更与 pending 同文件同在，重启补发。

凭证字段三层拒绝：输入带 apiKey/nested token 整单拒且账本 sha 不变；outbox 事件 payload 带凭证字段在入账前拒且不落账；旧/损坏条目真发被通道拒后记 dead_letter 不重试。测试凭证值不进主账本/事件账本。

- PASS register_committed_and_sent seq=1 state=connected_unverified
- PASS credential_inputs_rejected_ledger_unchanged events=1 outbox=1
- PASS crash_before_commit_both_absent exit=42 state=connected_unverified outbox=1
- PASS crash_after_commit_both_present_same_file exit=43 state=verified status=pending
- PASS restart_flush_once_then_noop seq=2 attempts=1
- PASS verify_replay_no_new_outbox changed=false history=2
- PASS crash_after_ack_pending_but_event_in_channel exit=44 attempts=1 events=3
- PASS retry_after_ack_duplicate_no_double_event attempts=2 duplicate=true
- PASS disconnect_tx_and_pending_same_file_channel_down status=pending attempts=1
- PASS disconnect_pending_flushed_after_restart seq=4 attempts=2
- PASS credential_outbox_event_rejected_before_commit error=credential_field_rejected
- PASS switch_on_after_rejection_sent seq=5
- PASS channel_credential_reject_dead_letter_no_retry deadLetter=1 events=5
- PASS independent_readback_verify VERIFY ALL PASS (12/12)

- personal-ledger.json（含 outbox）3839B sha256 4a12d915be275ea073ddd3bf8922ff9bb3d8cf18fbda6bbd1f8913f5c81c6078
- event-ledger.json 1625B sha256 fcd588299bde1330bb57944dd29a90e9d13774d950fdb1121e061bceb7e0c8bc

诚实边界：只本地 127.0.0.1；同文件原子提交是本地 JSON tmp+fsync+rename，不是生产 DB 事务；崩溃点为注入钩子处真子进程退出，非随机 kill/断电验证；只用测试指纹，未接收/存储/发布真 Key；未接 gw 总线统一事件层、未接驾驶舱 UI、无鉴权/多租户；price=null、sellable=0、真数未翻。
入仓建议：executor/personal/outbox-tx-evidence.md + personal-center/personal_center_executor.js + personal-realtime/personal_event_bridge.js 共享件同推；只推证据不推共享件则同事务不生效。
