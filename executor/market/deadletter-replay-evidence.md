# 市场 outbox 死信重放真链（2026-12-25，只本地）

## 修的真缺口
旧 `MarketOutboxPublisher` 的 `dead_letter` 是终态：通道 reject 后
`flushOutbox()` 不重试、无任何重放路，事件永久卡死。与会员死信
重放同构，在 `market_outbox_publisher.js`（9,344B，sha256
`082b5624…86ca`）新增死信重放门：
- `listDeadLetters()` 死信清单；`replayDeadLetter(id,{operator,reason,fixedPayload})`
  单封重放；`replayDeadLetters(...)` 批量重放。
- 守卫：仅 `dead_letter` 可重放，须操作者+理由留痕，事件 id/type
  不可变，`fixedPayload` 只能换 payload 且禁凭证字段（递归查）；
  判定拒绝不改账（账本 sha 不变实证）。
- 审计：`replayHistory[]` 记 at/operator/reason/previousError/
  previousAttempts/payloadFixed/原 payload sha256；`replayCount`
  累计，attempts 不归零。

## 实物（`market-deadletter-replay-20261225/`）
- `run_evidence.js` 8,048B，真 WebSocket 通道
- `verify_chain.js` 2,208B，独立读回 8/8
- 市场账本（含 outbox）3,506B、事件账本 910B
- `evidence-market-deadletter-replay-20261225.json`

## 真跑结果 ALL PASS（9/9 步 + 独立读回 8/8）
1. 正常提交 sent seq1。
2. 带凭证字段旧事件真发被通道拒 → dead_letter，attempts=1，
   `channel_reject:credential_field_rejected`。
3. flush 不重试死信 attempted=0。
4. 死信清单列出 2 封 replayCount=0。
5. 四守卫全拒且账本 sha 不变：无操作者/理由、fixedPayload 带
   token、已 sent 重放、缺失 id。
6. 去凭证 fixedPayload + 操作者/理由重放 → sent seq2，attempts=2，
   replayCount=1，审计齐，原 payload 哈希留痕。
7. 已 sent 再重放被拒，事件恰一封不双落。
8. 未知类型死信无修复重放仍死（type 不可变），attempts=2，
   审计累计，不冒充送达。
9. 新桥重启死信清单从盘读回，批量无授权重放 sent=0 不改账。

回归：旧 market-outbox-tx 独立读回 12/12。

## 诚实边界
本地真链一格，不是生产上线——同文件原子提交是本地 JSON，不是
生产 DB 事务；重放操作者身份是调用方传入字符串，无鉴权/多租户/
审批流；未知类型死信须白名单修复后才能重放成功，本格不改白名单；
生产市场未开通含管理员；未接 gw 总线统一事件层、未接驾驶舱 UI；
price=null、sellable=0、真数未翻。入仓建议
`executor/market/deadletter-replay-evidence.md` + 共享件
`market_outbox_publisher.js` 同推，只推证据则重放门不生效。
