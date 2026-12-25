# 宿主三入口事件 outbox 补发真链 · 实跑证据 2026-12-25

- 会员账本: `membership-ledger.json` sha256 `7c22d7347d70def7c9113421cef4b3596bafa3d66141ffea6413127f8deeff95`
- 事件账本: `event-ledger.json` sha256 `a487aec073fc23f5737fcd37e7f44026693cc86491d3fd6cc58bf5e089f66bbc`
- 通道断开支付回调: activated,published=outbox_pending,outbox pending=1,通道事件=0,驾驶舱 tier=medium/outbox待发=1
- 回调重放(通道断): already_active,outbox 仍 1 件不重复入队
- 通道恢复+宿主重启: 启动补发 sent=1,订阅者收 seq=1 membership.activated 恰一封
- 手动补发+回调重放(通道通): attempted=0,通道事件仍 1,幂等
- 通道再断+定时 sweep: 到期回收 tier=free,expired 入 outbox pending,驾驶舱商店关/笔记保留 2/outbox待发=1
- 通道恢复+宿主重启: 启动补发 sent=1,订阅者收 seq=2 membership.expired 恰一封;手动 sweep/补发 attempted=0
- 原始重发同事件 id: duplicate ack seq=1,通道事件仍 2
- 独立读回:
```
PASS user_free_reclaimed
PASS data_retained
PASS history_activated_then_expired
PASS outbox_two_all_sent
PASS outbox_types_order
PASS outbox_ack_seq_1_2
PASS events_two_seq_1_2
PASS event_ids_match_outbox
PASS event_ids_unique
PASS payload_user_match
PASS no_credential_fields
PASS attempts_recorded
VERIFY ALL PASS 12/12
```
- 总判定: PASS
- 边界: 只本地 127.0.0.1;支付回调模拟形状无真扣款/签名;未接 gw 总线统一事件层、未注入冻结驾驶舱 UI、无鉴权/多租户;未部署,price=null,sellable=0,真数未翻。
- 入仓建议: `executor/host/host-outbox-evidence.md` + 共享件 `host-20261225/host.js`(三入口改走桥)同推,只推证据则补发不生效。
