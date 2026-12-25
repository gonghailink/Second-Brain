# MCP/API双协议事件 outbox 补发真链证据(2026-12-25)

真 MCP stdio 子进程 + 真 REST HTTP 子进程 + 真 WebSocket 事件通道断/恢复两轮,只本地 127.0.0.1。

- PASS `rest_start_channel_down` :: startupFlush={"attempted":0,"sent":0,"channelDown":true,"pending":0,"deadLetter":0,"results":[]}
- PASS `mcp_activate_channel_down_pending` :: published={"kind":"outbox_pending","id":"membership.activated:act-dual-outbox-1","attempts":1,"error":"channel_not_open"} restOutbox={"total":1,"pending":1,"sent":0,"deadLetter":0} events=0
- PASS `mcp_replay_channel_down_idempotent` :: flushedOnReplay={"attempted":0,"sent":0,"channelDown":true,"pending":1,"deadLetter":0,"results":[]}
- PASS `rest_restart_startup_flush` :: startupFlush.sent=1 manualAttempted=0 events=1 seq=1
- PASS `rest_upgrade_channel_down_mcp_reads_pending` :: mcpOutbox={"total":2,"pending":1,"sent":1,"deadLetter":0} eventsStill=1
- PASS `mcp_restart_startup_flush_rest_replay_idempotent` :: mcpFlushAttempted=0 sent=2 events=2 seq=1,2
- PASS `credential_rejected_both_ledger_unchanged` :: mcpField=apiKey restField=data.nested.secret

账本 sha256 `420b03e237ba2d4a76ef43c5890d047fadf9e2fdde3d55e9a6df4ca0c608af23`;事件账本 sha256 `6dedb5735f6d1cc1293538f0f0ff5c2be4c910629bda4cc2a462481fe302d683`。

诚实边界:本地双协议outbox真链;未接gw总线统一事件层/生产DB/驾驶舱UI,无鉴权多租户,模拟payment_confirmed无真扣款签名,未部署;price=null、sellable=0、真数未翻。
入仓建议:`executor/mcp-api/mcp-api-outbox-evidence.md` + 共享件 `dual_protocol_server.js` 同推,只推证据则双协议 outbox 不生效。
