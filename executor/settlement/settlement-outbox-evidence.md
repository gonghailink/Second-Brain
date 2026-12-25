# 结算事件 outbox 同事务真链证据 2026-12-25

结算状态变更与待发事件写入同一结算账本 `ledger.outbox`,同一次 tmp+fsync+rename 原子提交;真子进程三处崩溃注入(提交前/提交后发布前/ack 后标记前),重启补发,duplicate ack 幂等。

- PASS channel_up port=38805
- PASS crash_before_commit_nothing_committed exit=41 ledgerExists=false events=0
- PASS crash_after_commit_order_and_outbox_same_ledger exit=42 pending=settlement.sold:ord-outbox-1 events=0
- PASS restart_flush_publishes_pending sent=1 seq=1 attempts=1
- PASS release_crash_after_commit_pending exit=42 events=1
- PASS crash_after_ack_before_mark_still_pending exit=43 eventSeq=2 attempts=1
- PASS reflush_duplicate_ack_idempotent duplicate=true seq=2 events=2 attempts=2
- PASS refund_committed_and_published seq=3 clawback=50/450
- PASS replays_and_reflush_no_new_event events=3 outbox=3 attempted=0
- PASS rejected_mutations_no_outbox_no_event self=self_purchase_no_settlement_farming refund=cumulative_refund_exceeds_gross
- PASS subscriber_replay_three_unique settlement.sold,settlement.released,settlement.refunded
- PASS independent_readback_verify VERIFY ALL PASS

```
PASS order_released_partial_refund
PASS balances_platform950_dev_released9000_debt450
PASS outbox_three_all_sent
PASS outbox_ids_unique
PASS events_three_seq_continuous
PASS event_ids_unique
PASS ack_seq_matches_event_seq
PASS released_attempts_two_duplicate_marked
PASS history_three_mutations
PASS no_credential_fields
VERIFY ALL PASS
```

诚实边界:本地真链一格,不是生产上线——单机 JSON 账本原子替换,不是生产数据库事务;未接 gw 总线统一事件层、未接驾驶舱 UI、无鉴权/多租户、真实支付/转账/打款未接;price=null、sellable=0、真数未翻。入仓建议 `executor/settlement/settlement-outbox-evidence.md` + `settlement_executor.js` + `settlement_event_bridge.js` 三件同推,只推证据则 outbox 不生效。
