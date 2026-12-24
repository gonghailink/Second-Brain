# 机器人即时反应真跑一格证据（2026-12-25，只本地）

名字未定版（掌舵人 2026-12-24：不知道叫什么，就是搞真实机器人马上反应的功能），本件用工作名，不冒充定版名。

## 做了什么
本地事件触发执行器：事件进来即时反应并量延迟；可逆动作（开灯/关灯/移动/播报）真执行落账本；不可逆动作（开门锁/删除文件/付款/对外发送）停下等主人确认，确认才执行、拒绝即取消、60 秒超时作废。判定：动作白名单、不可逆分类、凭证字段拒绝只报字段名、事件 id 幂等、确认人须为主人。状态真落本地 JSON 账本（tmp+rename 原子写+fsync），每次变更留 history。

## 实物
- `robot_immediate_executor.js` 5,716B（onEvent/confirm）
- `run_evidence.js` 3,396B（12 步真跑断言）
- `verify_robot.js` 1,102B（独立进程读回对账）
- `robot-ledger.json` 921B sha256 `fe11fa42014c45150df332c3a724fd66fba149a46169ca2f340308d8e7ea4b44`
- `evidence-robot-immediate-20261225.json` 2,869B（每步前后态+延迟）

## 真跑结果 ALL PASS（exit 0）
1. 可逆开灯即时执行，延迟 25.4ms（含账本 fsync）；移动到厨房 24.8ms
2. 同事件重放 already_seen 幂等，账本 sha 不变
3. 不可逆开门锁停 pending_confirmation，门未开
4. 他人确认被拒 only_owner_confirms，账本不动；主人拒绝，门仍锁
5. 付款停确认，主人批准后真执行 paidTotal=50
6. 未知动作 robot.fly 拒；凭证字段 apiKey 拒只报字段名
7. 删除文件确认超时作废，文件未删
8. 独立进程读回 8/8 PASS → VERIFY ALL PASS

## 诚实边界
本地账本真执行一格，不是真机器人已接——未接 gw 总线、未接真设备/万物智联手脚、无真传感器事件源，机器人状态是本地账本模拟态。下一步真链：事件源（实时通道）→此执行器、真设备驱动、驾驶舱确认 UI，需主席定落点。price=null、sellable=0、真数未翻。入仓建议 `executor/robot/robot_immediate_executor.js` + 证据档，主席亲推。
