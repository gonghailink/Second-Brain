# 通话开关 outbox 死信重放真链（2026-12-25，只本地）

## 修的真缺口
旧桥 `dead_letter` 是终态：通道 reject 后 flush 不重试、无重放路，事件永久卡死。在 `call-outbox-20261225/call_event_bridge.js` 新增死信重放门：`listDeadLetters()` / `replayDeadLetter(id,{operator,reason,fixedPayload})` / `replayDeadLetters(...)`。守卫：仅 dead_letter 可重放，须操作者+理由留痕，id/type 不可变，fixedPayload 禁凭证字段（递归查），且不得把通话改成开通（on/callOn=true 或 reservedState≠OFF_RESERVED 一律拒）；判定拒绝不改账。审计 `replayHistory[]` + `replayCount`，attempts 累计不归零。

## 真跑 ALL PASS 9/9 + 独立读回 7/7
1. init OFF_RESERVED，管理员评估 callOn=false 正常 sent seq1。
2. 注入带凭证字段旧事件+未知类型事件，flush 后两封 dead_letter attempts=1；再 flush attempted=0 不重试死信。
3. 五守卫全拒且账本 sha 不变：无操作者/理由、fixedPayload 带 token、fixedPayload on=true、已 sent 重放、缺失 id。
4. 去凭证 fixedPayload+操作者/理由重放 sent seq2，attempts=2、replayCount=1、审计齐、原 payload 哈希留痕、on 仍 false。
5. 已 sent 再重放被拒，事件恰一封不双落。
6. 未知类型无修复重放仍 dead_letter attempts=2，不冒充送达。
7. 新桥重启死信清单从盘读回，批量无授权重放 sent=0，通话仍关。

## 诚实边界
本地真链一格，不是生产上线：本地 JSON 原子提交非生产 DB 事务；重放操作者为调用方字符串，无鉴权/多租户/审批流；未知类型须白名单修复后才能重放成功。通话公共层仍 OFF_RESERVED 灰锁含管理员，未租机/装机/建账号/买号码，未接 LiveKit/CF Realtime 生产/gw 总线/驾驶舱 UI；price=null、sellable=0、真数未翻。入仓建议 `executor/call/deadletter-replay-evidence.md` + 桥共享件 `call_event_bridge.js` 同推，只推证据则重放门不生效。
