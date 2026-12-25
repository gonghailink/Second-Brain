# 实时事件通道白名单与 outbox 总盘点真读回（2026-12-25，只本地）

通道 `realtime-20261225/ws_event_channel.js` 7135B sha256 `fbe347cf49bfcea3bf0802ad3f66f2f5d1c62c3513253bbf761cdc8eceb086a6`；白名单 **30 型**（脚本从 ALLOWED_TYPES 实抽）。
分类：outbox同事务 **23** / 直发派生无outbox **6** / 无生产者 **1**。

| 事件型 | 生产桥 | outbox | 证据 |
|---|---|---|---|
| `membership.activated` | membership-realtime-20261225/membership_event_bridge.js | outbox同事务 | membership-outbox-tx-20261225/evidence-membership-outbox-tx-20261225.md |
| `membership.downgrade_scheduled` | membership-realtime-20261225/membership_event_bridge.js | outbox同事务(桥) | membership-downgrade-scheduled-event-20261225/evidence-membership-downgrade-scheduled-event-20261225.md |
| `membership.downgrade_cancelled` | membership-realtime-20261225/membership_event_bridge.js | outbox同事务(桥) | membership-upgrade-cancel-scheduled-20261225/evidence-membership-upgrade-cancel-scheduled-20261225.md |
| `membership.expired` | membership-realtime-20261225/membership_event_bridge.js | outbox同事务 | membership-outbox-tx-20261225/evidence-membership-outbox-tx-20261225.md |
| `membership.quota_expanded` | membership-upgrade-quota-20261225/upgrade_quota_bridge.js | 直发派生(无outbox) | membership-upgrade-quota-20261225/evidence-membership-upgrade-quota-20261225.md |
| `membership.quota_shrunk` | membership-expire-quota-20261225/expire_quota_bridge.js | 直发派生(无outbox) | membership-expire-quota-20261225/evidence-membership-expire-quota-20261225.md |
| `settlement.sold` | settlement-realtime-20261225/settlement_event_bridge.js | outbox同事务 | settlement-outbox-20261225/evidence-settlement-outbox-20261225.md |
| `settlement.released` | settlement-realtime-20261225/settlement_event_bridge.js | outbox同事务 | settlement-outbox-20261225/evidence-settlement-outbox-20261225.md |
| `settlement.refunded` | settlement-realtime-20261225/settlement_event_bridge.js | outbox同事务 | settlement-outbox-20261225/evidence-settlement-outbox-20261225.md |
| `market.listing_approved` | market-realtime-20261225/market_event_bridge.js | outbox同事务 | market-outbox-tx-20261225/evidence-market-outbox-tx-20261225.md |
| `market.listing_delisted` | market-delist-showcase-chain-20261225/delist_event_bridge.js | outbox同事务 | market-outbox-tx-20261225/evidence-market-outbox-tx-20261225.md |
| `market.showcase_updated` | settlement-market-chain-20261225/sold_showcase_bridge.js | 直发派生(无outbox) | settlement-market-chain-20261225/evidence-settlement-market-chain-20261225.md |
| `market.showcase_removed` | market-delist-showcase-chain-20261225/delist_showcase_bridge.js | 直发派生(无outbox) | market-delist-showcase-chain-20261225/evidence-market-delist-showcase-chain-20261225.md |
| `market.showcase_rolled_back` | settlement-refund-showcase-chain-20261225/refund_showcase_bridge.js | 直发派生(无outbox) | settlement-refund-showcase-chain-20261225/evidence-settlement-refund-showcase-chain-20261225.md |
| `market.showcase_visibility_changed` | personal-market-hide-20261225/switch_visibility_bridge.js | 直发派生(无outbox) | personal-market-hide-20261225/evidence-personal-market-hide-20261225.md |
| `brain.note_added` | — | 无生产者(仅白名单+凭证拒绝测试) | — |
| `personal.key_registered` | personal-realtime-20261225/personal_event_bridge.js | outbox同事务 | personal-outbox-tx-20261225/evidence-personal-outbox-tx-20261225.md |
| `personal.key_verified` | personal-realtime-20261225/personal_event_bridge.js | outbox同事务 | personal-outbox-tx-20261225/evidence-personal-outbox-tx-20261225.md |
| `personal.key_disconnected` | personal-realtime-20261225/personal_event_bridge.js | outbox同事务 | personal-outbox-tx-20261225/evidence-personal-outbox-tx-20261225.md |
| `personal.developer_product_switch` | personal-realtime-20261225/personal_event_bridge.js | outbox同事务 | personal-outbox-tx-20261225/evidence-personal-outbox-tx-20261225.md |
| `shop.order_placed` | shop-realtime-20261225/shop_event_bridge.js | outbox同事务 | shop-outbox-tx-20261225/evidence-shop-outbox-tx-20261225.md |
| `shop.order_fulfilled` | shop-realtime-20261225/shop_event_bridge.js | outbox同事务 | shop-outbox-tx-20261225/evidence-shop-outbox-tx-20261225.md |
| `shop.order_cancelled` | shop-realtime-20261225/shop_event_bridge.js | outbox同事务 | shop-outbox-tx-20261225/evidence-shop-outbox-tx-20261225.md |
| `shop.entitlement_reclaimed` | membership-shop-reclaim-20261225/expire_reclaim_bridge.js | outbox同事务 | shop-outbox-tx-20261225/evidence-shop-outbox-tx-20261225.md |
| `matrix_social.switch_evaluated` | matrix-outbox-20261225/matrix_event_bridge.js | outbox同事务 | matrix-outbox-20261225/evidence-matrix-outbox-20261225.md |
| `call.switch_evaluated` | call-outbox-20261225/call_event_bridge.js | outbox同事务 | call-outbox-20261225/evidence-call-outbox-20261225.md |
| `call.gates_assessed` | call-outbox-20261225/call_event_bridge.js | outbox同事务 | call-outbox-20261225/evidence-call-outbox-20261225.md |
| `robot.action_executed` | robot-outbox-20261225/robot_event_bridge.js | outbox同事务 | robot-outbox-20261225/evidence-robot-outbox-20261225.md |
| `robot.confirmation_pending` | robot-outbox-20261225/robot_event_bridge.js | outbox同事务 | robot-outbox-20261225/evidence-robot-outbox-20261225.md |
| `robot.confirmation_resolved` | robot-outbox-20261225/robot_event_bridge.js | outbox同事务 | robot-outbox-20261225/evidence-robot-outbox-20261225.md |

## 缺口（真读回所见，不掩盖）
- `brain.note_added`：仅白名单 + realtime run_evidence 凭证拒绝测试，无生产桥、无证据档——白名单预留型。
- 直发派生 6 型（quota_expanded/shrunk、showcase_updated/removed/rolled_back/visibility_changed）：订阅主事件后直发派生事件，桥内无 outbox/flushOutbox，崩溃窗口未关；其上游主事件本身已 outbox。
- membership downgrade_scheduled/cancelled：桥已 outbox 同构，但专属证据为事件白名单链证据，非崩溃注入 outbox 证据（activated/expired 有 membership-outbox-tx 崩溃证据）。
- market/shop 桥本体 dead_letter 在共享 publisher（market_outbox_publisher.js / shop_outbox_publisher.js），桥文件本身不含 dead_letter 字面。
- 无白名单事件面：market 提交/退回改/拒绝/重提、membership.registered 等未入白名单（各证据档已明记）。

## 诚实边界
只本地 127.0.0.1 WebSocket 通道 + 本地 JSON 账本 tmp+fsync+rename，不是生产 DB 事务；**未接 gw 总线统一事件层**（通道/桥代码无 gw 端点引用，各证据档均明记未接）、未接驾驶舱生产 UI、无鉴权/多租户/背压/跨实例广播，生产仍 2 分钟轮询，不冒充真实时上线。price=null、sellable=0、真数未翻。入仓建议 `executor/realtime/outbox-inventory-evidence.md`，主席亲推；共享件（通道+各桥+执行器）须同推，只推总表不生效。
