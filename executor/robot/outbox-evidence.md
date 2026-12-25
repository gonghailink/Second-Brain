# 机器人马上反应事件 outbox 补发真链证据(2026-12-25,只本地)

## 修的真缺口
旧机器人执行器落账后无事件桥:可逆执行/不可逆停确认/确认执行全不发事件,
通道断开更无补发。现改:机器人状态变更与待发事件同账本 `ledger.outbox`、
同一次 tmp+fsync+rename 原子提交,提交后才发布;通道断开只记 pending,
`flushOutbox()` 从盘重读按原序补发、首封失败即停保序;事件 id 由触发
事件 id 派生不变,duplicate ack 视为已送达;通道 reject 记 dead_letter。

## 共享件改动
- `robot-immediate-20261225/robot_immediate_executor.js`(6,962B):账本新增
  内嵌 `outbox[]`(旧账本自动迁移);`onEvent/confirm` 接受
  `makeOutboxEvents(result)` + `beforeCommit` 崩溃注入钩子,经 `commit()`
  同事务提交;outbox 事件入账前扫凭证字段、同 id 异包冲突拒绝。
- `realtime-20261225/ws_event_channel.js`(7,049B):白名单新增
  `robot.action_executed` / `robot.confirmation_pending` /
  `robot.confirmation_resolved`;`listen(port=0)` 可指定端口(断/恢复同址)。
- 新增 `robot-outbox-20261225/robot_event_bridge.js`(9,049B):发布/补发/
  保序/duplicate/dead_letter 与会员 outbox 同构。

## 实物(robot-outbox-20261225/)
- `robot_event_bridge.js` 9,049B
- `run_evidence.js` 9,341B(真 WebSocket 通道断/恢复 + 真子进程三崩溃点)
- `crash_child.js` 1,234B(exit 42/43/44)
- `verify_chain.js` 2,964B(独立进程两账对账 12/12)
- `robot-ledger.json` 5,182B sha256 `cc1fe930…2bbb`
- `event-ledger.json` 2,388B sha256 `a669275c…12eb`
- `evidence-robot-outbox-20261225.json` 5,717B sha256 `2519da29…a872`

## 真跑结果 ALL PASS(12/12 步 + 独立读回 12/12)
1. 通道断开可逆开灯即时执行(延迟约 29ms,含落账),事件 pending 不丢。
2. 通道断开补发仍 pending,attempts 记账不重复入队。
3. 通道断开不可逆开门锁停确认,门不解锁,confirmation_pending 入 outbox。
4. 他人确认被拒,账本 sha 不变,不入 outbox。
5. 主人确认执行(通道仍断),门解锁,action_executed(confirmed)入 outbox。
6. 幂等重放 already_seen、凭证字段拒,均不入 outbox 账本不动。
7. 提交前崩 exit42:移动与 outbox 同无。
8. 提交后发布前崩 exit43:播报与 pending outbox 同有,通道事件仍 0。
9. 通道恢复补发四封按序 seq1–4,订阅者恰收四封,再补发 noop。
10. ack 后标记 sent 前崩 exit44:事件已入通道 seq5,outbox 仍 pending。
11. 补发 duplicate ack 原 seq5,事件不双落,再补发 noop。
12. 不可逆删除在线停确认 seq6 + 主人拒绝 resolved seq7,文件不删。

回归:副本真跑旧 robot-immediate 链 ALL PASS + verify 全过;
旧 realtime 通道链 ALL PASS + verify 全过。共享件改动未打坏旧口径。

## 诚实边界
本地真链一格,不是生产上线——同文件原子提交是本地 JSON tmp+fsync+rename,
不是生产 DB 事务;崩溃点为注入钩子处真子进程退出,非随机 kill/断电验证;
机器人状态为本地账本模拟,未接真机器人/真设备、未接 gw 总线统一事件层、
无鉴权/多租户;名字未定版,只称"机器人马上反应"工作名;
price=null、sellable=0、真数未翻。
入仓建议 `executor/robot/outbox-evidence.md` + 上述三共享件同推,
只推证据不推共享件则 outbox 不生效。
