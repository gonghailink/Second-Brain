# 会员执行器事件接实时通道真跑一格(2026-12-25,只本地)

会员执行器真落账后,状态真变更经桥发布到实时事件通道,订阅者真收。

## 做了什么
- `membership_event_bridge.js`(3,433B):包会员执行器,activated→`membership.activated`、expired→`membership.expired`(通道白名单类型);幂等重放/判定拒绝/未到期不发事件;事件 id 由 activationId/到期点派生,通道侧幂等再挡一层。
- `run_evidence.js`(6,511B):真通道+真桥+真订阅者全流程真跑。
- `verify_bridge.js`(1,307B):独立进程会员账本×事件账本对账 7/7。

## 真跑结果 ALL PASS(exit 0)
1. 注册 free 只落账不发事件——通道白名单暂无 `membership.registered`,如实记缺口不冒充。
2. payment_confirmed 激活 medium → 事件 seq=1 订阅者实时收到(replay=false),payload 带 tier/opened=[virtual_shop,virtual_ads,iot_connect,data_interface]/reservedStillOff 含 matrix_social。
3. 同 activationId 重放 already_active → 不发事件,事件账本仍 1 条。
4. 无支付确认升 advanced 被拒(paid_tier_requires_payment_confirmed)→ 不发事件。
5. 真等 2.6s 到期回收 → `membership.expired` seq=2 实时收到,closed 四开关,dataRetained=true。
6. 订阅者断线期间第二用户激活 entry(seq=3),重连 lastSeq=2 真重放 1 条。
7. 独立读回 7/7 PASS:事件 3 条 seq 连续/类型序/id 唯一/两用户档位与数据/history 对账/无凭证字段。

## 诚实边界
本地 127.0.0.1 真链一格,不是生产实时:未接 gw 总线统一事件层、未接驾驶舱订阅 UI、无鉴权/多租户/背压,支付为模拟 payment_confirmed 形状无真扣款。price=null、sellable=0、真数未翻。下一步真链:结算/市场执行器事件同桥、驾驶舱订阅、gw 总线接入、补 membership.registered 白名单,需主席定落点。入仓建议 `executor/membership/membership_event_bridge.js` + 证据档。
