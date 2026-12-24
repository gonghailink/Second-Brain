# 市场事件接实时通道真跑证据 2026-12-25

- PASS channel_and_bridge_up port=33799
- PASS submit_ledger_only_whitelist_gap no_whitelist_type_for_submit events=0
- PASS self_approve_reject_no_event decision=stop events=0
- PASS request_changes_ledger_only_gap no_whitelist_type_for_request_listing_changes events=0
- PASS review_replay_idempotent_no_event events=0
- PASS approve_published_live_received seq=1 countries=US,GB
- PASS material_change_gap_then_reapprove_published seq=2 reviewId=rv-3
- PASS reject_ledger_only_whitelist_gap no_whitelist_type_for_reject_listing events=2
- PASS offline_approve_replayed_on_reconnect replayCount=1 headSeq=3
- PASS independent_readback_verify VERIFY ALL PASS

```
PASS events_3
PASS seq_continuous
PASS all_listing_approved
PASS event_ids_unique
PASS approve_reviews_match_history
PASS approved_listings_state
PASS rejected_listing_no_event
PASS no_credential_fields
VERIFY ALL PASS
```

诚实边界:本地真链一格,不是生产实时——未接 gw 总线统一事件层、未接驾驶舱订阅 UI、无鉴权/多租户;marketOpen 调用方传入本地开闸演示,生产市场仍未开通含管理员;通道白名单只有 market.listing_approved,提交/退回改/拒绝/重提/实质变更只落账标缺口;price=null、sellable=0、真数未翻。
