# 大脑笔记 outbox 死信重放真链证据(2026-12-25)

只本地 127.0.0.1,未推仓、未部署,主席亲推。

## 修的真缺口
旧桥 dead_letter 为终态无重放路。共享发布器新增死信重放门,
大脑桥暴露 listDeadLetters/replayDeadLetter/replayDeadLetters:
仅死信可重放,须操作者+理由,id/type 不可变,fixedPayload
禁凭证字段、禁正文 body、noteId 须对版;审计 replayHistory,
attempts 累计不归零。

## 真跑结果 ALL PASS(9/9 步)

1. PASS normal_add_sent — 正常新增 sent seq1
2. PASS flush_dead_letters — 首封旧条目通道拒记 dead_letter,保序停发次封仍 pending
3. PASS flush_no_retry_dead — 次封亦死信后 flush 不重试死信
4. PASS list_dead_letters — 死信清单 2 封
5. PASS guards_reject_no_land — 六守卫全拒:无操作者/凭证/正文/noteId错位/已sent/缺失,账本 sha 不变
6. PASS replay_fixed_sent — 修复重放 sent seq2,审计齐,payload 无正文无凭证
7. PASS replay_sent_rejected_no_double — 已 sent 再重放被拒不双落
8. PASS unknown_type_still_dead — 未知类型无修复重放仍死,type 不可变不冒充送达
9. PASS restart_list_and_batch_guard — 重启死信清单从盘读回,批量无授权重放不送达

## 诚实边界
- 本地 JSON 账本,不是生产 DB 事务;操作者为调用方字符串,
  无鉴权/多租户/审批流。未知类型死信须白名单修复后才可送达。
- 未接 gw 总线/大脑文章库本体/驾驶舱 UI;price=null、sellable=0、
  真数未翻。入仓建议 executor/brain-note/deadletter-replay-evidence.md
  + 桥/共享发布器同推,只推证据则重放门不生效。
