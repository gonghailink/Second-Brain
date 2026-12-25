# market 提交/退回改/拒绝/重提事件白名单与 outbox 真链证据（2026-12-25）

本地真跑：通道白名单 31→35 型，新增 `market.listing_submitted` / `market.listing_rejected` / `market.listing_changes_requested` / `market.listing_resubmitted`；四型全走市场账本内嵌 outbox 同文件、同一次 tmp+fsync+rename 原子提交，提交后才发布。断通道落账 pending、重启补发；判定拒绝（市场未开通/自审/清单未全/非退回改重提）与幂等重放不入 outbox 不误发，重放借机补发 pending；三崩溃点（提交前同无/提交后发布前同有/ack 后 duplicate 不双落）；凭证字段旧条目 dead_letter 不重试。

- PASS whitelist_35_four_new_types size=35
- PASS submit_pending_while_channel_down state=pending_review attempts=1
- PASS rejections_no_mis_send closed=stop self=stop check=stop
- PASS submit_replay_idempotent_flush_attempt attempts=2
- PASS flush_submitted_once_then_noop seq=1
- PASS changes_requested_sent_replay_no_mis_send seq=2
- PASS resubmit_pending_while_channel_down attempts=1
- PASS resubmit_flushed_after_restart seq=3
- PASS rejected_sent_with_reason seq=4
- PASS crash_before_commit_both_absent exit=42 events=5
- PASS crash_after_commit_both_present_same_file exit=43 status=pending
- PASS crash_pending_flushed_once seq=6
- PASS crash_after_ack_pending_but_event_in_channel exit=44 events=10
- PASS retry_after_ack_duplicate_no_double_event attempts=2
- PASS credential_entry_dead_letter_no_retry status=dead_letter error=channel_reject:credential_field_rejected
- PASS independent_readback_verify VERIFY ALL PASS 12/12

- market-ledger.json（含 outbox）11855B sha256 971a9b9746a00ca871780c6d78a1dee618b9b65498643ea9282c08b13249f5f6
- event-ledger.json 4924B sha256 047af1733831fd1b59f78d2d538ac9ded25437a6c3ec04b4b3ddbca21bcbf1fa

诚实边界：只本地 127.0.0.1；同文件原子提交是本地 JSON tmp+fsync+rename，不是生产 DB 事务；崩溃点为注入钩子处真子进程退出；marketOpen 调用方传入演示，生产市场未开通含管理员；未接 gw 总线统一事件层、未接驾驶舱 UI、无鉴权/多租户；小修变更仍无白名单事件，下架走 delist_event_bridge；旧 market 证据 seq 期望早于 submitted 事件、未擅改旧证据；price=null、sellable=0、真数未翻。
入仓建议：executor/market/review-events-outbox-evidence.md + realtime/ws_event_channel.js + market-realtime/market_event_bridge.js + market_outbox_publisher.js + dev-market/market_executor.js 共享件同推；只推证据则四型事件不生效。
