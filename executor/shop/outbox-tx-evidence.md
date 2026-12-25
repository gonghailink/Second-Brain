# 商店账与 outbox 同事务真链证据（2026-12-25）

本地真跑：outbox 内嵌商店账本 `ledger.outbox`，下单/履约/取消/权益回收变更与待发事件同文件、同一次 tmp+fsync+rename 原子提交，提交后才发布。三个真进程崩溃点验证履约/取消事件；下单事件通道断开记 pending、重启补发；到期回收事件同走 outbox；重放与 duplicate ack 幂等。

- PASS order_placed_via_outbox seq=1
- PASS crash_before_commit_both_absent exit=42 state=pending_payment
- PASS crash_after_commit_both_present_same_file exit=43 state=fulfilled status=pending
- PASS restart_flush_once_then_noop seq=2 attempts=1
- PASS confirm_replay_no_new_outbox status=already_fulfilled
- PASS crash_after_ack_pending_but_event_in_channel exit=44 attempts=1 events=4
- PASS retry_after_ack_duplicate_no_double_event attempts=2 duplicate=true
- PASS place_tx_pending_while_channel_down state=pending_payment status=pending
- PASS placed_pending_flushed_after_restart seq=5 attempts=2
- PASS expire_drives_reclaim_via_outbox state=reclaimed seq=7
- PASS expire_replay_already_reclaimed_no_event status=already_reclaimed events=8
- PASS independent_readback_verify VERIFY ALL PASS (12/12)

- shop-ledger.json（含 outbox）7192B sha256 4e7dd69a35e8b5f2c59e82d89e61e31ae6fa1f50447695866dcda00bebeb86b9
- event-ledger.json 3776B sha256 d0fba748bfab1e9ca1d436f8f3ca7e256f60fca21cb862b79a3dcf38ab6d57ac

诚实边界：只本地 127.0.0.1；同文件原子提交是本地 JSON tmp+fsync+rename，不是生产 DB 事务；崩溃点为注入钩子处真子进程退出；价格暂定草案 15/35/70 可配置，paymentOpen 调用方传入演示，模拟 payment_confirmed 无真扣款/签名；未接 gw 总线统一事件层、未接驾驶舱 UI、无鉴权/多租户；price=null、sellable=0、真数未翻。
入仓建议：executor/shop/outbox-tx-evidence.md + shop_executor.js + shop_outbox_publisher.js + shop-realtime/shop_event_bridge.js + membership-shop-reclaim/expire_reclaim_bridge.js 共享件同推；只推证据不推共享件则同事务不生效。
