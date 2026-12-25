# 市场账与 outbox 同事务真链证据（2026-12-25）

本地真跑：outbox 内嵌市场账本 `ledger.outbox`，批准/下架变更与待发事件同文件、同一次 tmp+fsync+rename 原子提交，提交后才发布。三个真进程崩溃点验证批准事件；下架事件通道断开记 pending、重启补发；重放与 duplicate ack 幂等。

- PASS crash_before_commit_both_absent exit=42 state=pending_review outbox=0
- PASS crash_after_commit_both_present_same_file exit=43 state=approved status=pending
- PASS restart_flush_once_then_noop seq=1 attempts=1
- PASS review_replay_no_new_outbox decision=already_reviewed
- PASS crash_after_ack_pending_but_event_in_channel exit=44 attempts=1 events=2
- PASS retry_after_ack_duplicate_no_double_event attempts=2 duplicate=true
- PASS delist_tx_pending_while_channel_down state=pending_review status=pending
- PASS delist_pending_flushed_after_restart seq=3 attempts=2
- PASS independent_readback_verify VERIFY ALL PASS (12/12)

- market-ledger.json（含 outbox）4721B sha256 27464f320dfcc450e323ba76caab64ee14589391797224da1d1a1af9e824a619
- event-ledger.json 1494B sha256 d63541ab3429694001383da6e77b0d08ffe30274535c7564b7d06cdd5299b460

诚实边界：只本地 127.0.0.1；同文件原子提交是本地 JSON tmp+fsync+rename，不是生产 DB 事务；崩溃点为注入钩子处真子进程退出；marketOpen 调用方传入演示，生产市场未开通含管理员；未接 gw 总线统一事件层、未接驾驶舱 UI、无鉴权/多租户；提交/退回改/拒绝/重提/小修在本桥无白名单事件；price=null、sellable=0、真数未翻。
入仓建议：executor/market/outbox-tx-evidence.md + market_executor.js + market_outbox_publisher.js + market-realtime/market_event_bridge.js + market-delist-showcase-chain/delist_event_bridge.js 共享件同推；只推证据不推共享件则同事务不生效。
