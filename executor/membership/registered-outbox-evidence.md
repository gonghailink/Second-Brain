# membership.registered 白名单与 outbox 真链证据(2026-12-25)

只本地 127.0.0.1,未推仓、未部署,主席亲推。

## 做了什么
- 通道白名单新增 `membership.registered`(现 31 型)。
- `registerFree` 支持同事务 outbox:注册与待发事件同会员账本、
  同一次 tmp+fsync+rename 原子提交;凭证字段/无效输入拒绝不落账。
- `MembershipEventBridge.register` 改异步发布:断通道 pending,
  flushOutbox 补发,重放借机补发/已 sent 不重发,拒绝不误发。
- MCP/API 双协议注册入口先预连通道,连不上仍落账 pending。

## 真跑结果 ALL PASS(14/14 步)

1. PASS whitelist_has_membership_registered — 白名单 31 型含 membership.registered
2. PASS channel_down_register_landed_pending — 注册落账+pending 同账本,通道事件 0
3. PASS rejects_no_land_no_publish — 凭证/无效 userId/data/at 四拒,账本 sha 不变,凭证值不落账
4. PASS replay_idempotent_channel_down — 重放不改数据/history,不重复入 outbox,借机补发仍 pending
5. PASS flush_after_recovery_seq1 — 补发恰一封 seq1,payload 无用户数据,订阅者恰收一封
6. PASS flush_and_replay_noop_after_sent — 再补发 noop,已 sent 重放不重发
7. PASS online_register_seq2 — 在线注册直达 seq2
8. PASS crash_before_commit_both_absent — exit42 注册与 outbox 同无,事件仍 2
9. PASS crash_after_commit_pending_together — exit43 注册与 pending 同账本,事件未发
10. PASS flush_crash_register_seq3 — 新桥补发 seq3
11. PASS crash_after_ack_event_in_channel_pending — exit44 事件已入通道 seq4,outbox 仍 pending
12. PASS duplicate_ack_no_double_land — 补发 duplicate ack 原 seq4,事件不双落
13. PASS channel_reject_dead_letter_no_retry — 通道拒凭证记 dead_letter,flush 跳过不重试,事件仍 4
14. PASS independent_readback_verify — VERIFY ALL PASS (12/12)

## 实物
- membership_executor.js / membership_event_bridge.js /
  ws_event_channel.js / dual_protocol_server.js(共享件)
- crash_child.js / run_evidence.js / verify_chain.js
- membership-ledger.json 10885B / event-ledger.json 3052B

## 诚实边界
- 本地 JSON 账本 tmp+fsync+rename 原子提交,不是生产 DB 事务;
  崩溃点为注入钩子处真子进程退出,非随机 kill/断电验证。
- 未接 gw 总线统一事件层、未接驾驶舱生产 UI、无鉴权/多租户;
  事件 payload 不带用户数据本体。生产仍 2 分钟轮询。
- price=null、sellable=0、真数未翻。入仓建议
  executor/membership/registered-outbox-evidence.md + 上述四共享件同推,
  只推证据则 registered 真链不生效。
