# brain.note_added 生产桥 outbox 真链证据(2026-12-25)

只本地 127.0.0.1,未推仓、未部署,主席亲推。

## 真跑结果 ALL PASS(12/12 步)

1. PASS channel_down_note_landed_pending — 笔记落账+pending 同账本,通道事件 0
2. PASS rejects_no_land_no_publish — 凭证/冲突/无效三拒,账本 sha 不变,凭证值不落账
3. PASS replay_idempotent_channel_down — 重放不重复入 outbox,借机补发仍 pending
4. PASS flush_after_recovery_seq1 — 补发恰一封 seq1,payload 无正文带 bodySha256,订阅者恰收一封
5. PASS flush_and_replay_noop_after_sent — 再补发 noop,已 sent 重放不重发
6. PASS online_add_seq2 — 在线新增直达 seq2
7. PASS crash_before_commit_both_absent — exit42 笔记与 outbox 同无,事件仍 2
8. PASS crash_after_commit_pending_together — exit43 笔记与 pending 同账本,事件未发
9. PASS flush_crash_note_seq3 — 新进程补发 seq3
10. PASS crash_after_ack_event_in_channel_pending — exit44 事件已入通道 seq4,outbox 仍 pending
11. PASS duplicate_ack_no_double_land — 补发 duplicate ack 原 seq4,事件不双落
12. PASS channel_reject_dead_letter_no_retry — 通道拒凭证记 dead_letter,flush 跳过不重试,事件仍 4

## 实物
- brain_note_executor.js / brain_event_bridge.js / crash_child.js
- run_evidence.js / verify_chain.js
- brain-note-ledger.json 3964B / event-ledger.json 1634B

## 诚实边界
- 本地 JSON 账本 tmp+fsync+rename 原子提交,不是生产 DB 事务;
  崩溃点为注入钩子处真子进程退出,非随机 kill/断电验证。
- 未接 gw 总线统一事件层、未接大脑文章库本体、未接驾驶舱 UI,
  无鉴权/多租户;笔记正文只落本地账本,事件 payload 不带正文。
- price=null、sellable=0、真数未翻。入仓建议
  executor/brain-note/outbox-evidence.md + 执行器/桥/共享件同推,
  只推证据则生产桥不生效。
