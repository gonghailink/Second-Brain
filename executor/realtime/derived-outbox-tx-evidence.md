# 直发派生6型 outbox 同事务真链证据（2026-12-25）

六型 membership.quota_expanded/quota_shrunk、market.showcase_updated/removed/rolled_back/visibility_changed 由直发改同事务：状态变更与待发事件同账本文件、同一次 tmp+fsync+rename 原子提交，提交后才发布；通道断开 pending、恢复补发；quota_expanded 三真进程崩溃点；重放与 duplicate ack 幂等。showcase_updated 两生产者（成交/降档权重）同改。

- PASS quota_expanded_outbox_sent seq=1
- PASS showcase_updated_sold_outbox_sent seq=2 sales=1
- PASS showcase_rolled_back_outbox_sent seq=3
- PASS showcase_visibility_outbox_sent seq=4
- PASS quota_shrunk_outbox_sent seq=5
- PASS showcase_updated_tier_outbox_sent seq=6
- PASS showcase_removed_outbox_sent seq=7
- PASS replay_no_new_derived_events events=7
- PASS channel_down_pending_not_lost attempts=1
- PASS channel_recovery_flush_once seq=8
- PASS crash_before_commit_both_absent exit=42
- PASS crash_after_commit_both_present exit=43
- PASS crash_after_ack_pending_event_in_channel exit=44 events=9
- PASS retry_after_ack_duplicate_no_double seq=9 duplicate=true
- PASS independent_readback_verify VERIFY ALL PASS 10/10

- quota-ledger.json 7339B sha256 d691238a4c329ab3234c6533b80acd482a295a056d2a706ca5978868ed5539f5
- crash-quota-ledger.json 3617B sha256 3a5a86edee58982bef1fb5396564ef98417658406a2d238c17f34ee1d93321d2
- market-ledger.json 186B sha256 c246deb2007830bfd2df46d3a8f55aff53246a00df75eb0e17644fa5cb278baf
- showcase-ledger.json 6470B sha256 87950dd558434dd4c6dba0d307f8e242481856395ccac6d70ca12a7d1a259752
- visibility-ledger.json 1364B sha256 e3b2aeeac77f3f37e3b904d5f315440805d922b49f8017744a0ce48457a6f352
- event-ledger.json 7948B sha256 b9f4ddc64dd2c8571f78058619eab024c2f1705e62045f1339607ac8dc7ce87b

回归：副本真跑旧七链，expire-quota/settlement-market/personal-hide/market-delist 全 ALL PASS；upgrade-quota 与 tier-weight 红在旧证据 seq 期望未跟上后来新增 downgrade_scheduled/cancelled 事件（功能步全对），refund 红在旧证据期望累计超额重复退款发事件、已被累计退款修复取代——均非本格打坏，未擅改旧证据。
诚实边界：只本地 127.0.0.1；同文件原子提交是本地 JSON tmp+fsync+rename，不是生产 DB 事务；崩溃点为注入钩子处真子进程退出，非随机 kill/断电；未接 gw 总线统一事件层、未接驾驶舱生产 UI、无鉴权/多租户；生产市场未开通，上游事件为本地真通道注入；price=null、sellable=0、真数未翻。
入仓建议：executor/realtime/derived-outbox-tx-evidence.md + derived_outbox_publisher.js + quota_executor.js + 七桥（upgrade/expire quota、sold/refund/delist/tier showcase、switch visibility）共享件同推；只推证据则同事务不生效。
