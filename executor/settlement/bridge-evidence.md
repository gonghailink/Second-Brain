# 结算事件接实时通道真跑证据 2026-12-25

- PASS channel_and_bridge_up port=46247
- PASS sell_published_live_received seq=1 split=1000/9000 holdDays=7
- PASS idempotent_replay_no_event events=1
- PASS frozen_release_reject_no_event decision=frozen events=1
- PASS refund_ledger_only_whitelist_gap no_whitelist_type_for_refund clawback=50/450 events=1
- PASS release_published_live_received seq=2 amount=8550
- PASS release_replay_no_event events=2
- PASS offline_sale_replayed_on_reconnect replayCount=1 headSeq=3
- PASS independent_readback_verify VERIFY ALL PASS

```
PASS event_seq_contiguous
PASS event_types_order
PASS event_ids_unique
PASS sold_split_90_10_snapshot
PASS released_amount_after_refund
PASS refund_ledger_only_no_event
PASS balances_match
PASS no_credential_fields
VERIFY ALL PASS
```

诚实边界:本地真链一格,不是生产实时——未接 gw 总线统一事件层、未接驾驶舱订阅 UI、无鉴权/多租户、真实支付/转账/打款未接;退款通道白名单无 settlement.refunded 只落账标缺口;price=null、sellable=0、真数未翻。
