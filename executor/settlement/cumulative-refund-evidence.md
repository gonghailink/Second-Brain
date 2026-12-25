# 结算累计退款超额判定真修真跑证据 2026-12-25

修前实证：sell10000 后 refund6000 两次均执行，累计12000>成交，平台-200/冻结-1800；gross100 分两次退5 平台多扣1。
修法：`settlement_check.checkRefundClawback` 新增 `alreadyRefundedCents` 累计判定（已退+本笔>成交即 `stop/cumulative_refund_exceeds_gross`，带 refundableCents），扣回按累计前后净额差算防取整漂移；`settlement_executor.refund` 传账本 refundedCents。

- {"step":"refund 6000/10000","decision":"refund_executed","cumulative":6000,"refundable":4000}
- {"step":"refund 6000 again cumulative 12000>gross","decision":"stop","reason":"cumulative_refund_exceeds_gross","refundableCents":4000,"ledgerShaUnchanged":true,"balances":{"platform":400,"dev-1":{"frozen":3600,"released":0,"debt":0}}}
- {"step":"refund remaining 4000 exact full","decision":"refund_executed","status":"refunded_full","balances":{"platform":0,"dev-1":{"frozen":0,"released":0,"debt":0}}}
- {"step":"refund 1 after full","decision":"stop","reason":"cumulative_refund_exceeds_gross","ledgerShaUnchanged":true}
- {"step":"drift gross100 refund5+5","platformClawbacks":[1,0],"balances":{"platform":9,"dev-1":{"frozen":0,"released":0,"debt":0},"dev-2":{"frozen":81,"released":0,"debt":0}}}
- {"step":"released refund1500 then 501 cumulative2001>2000","decision":"stop","reason":"cumulative_refund_exceeds_gross","debt":1350,"ledgerShaUnchanged":true}
- {"step":"released refund remaining 500 exact full","decision":"refund_executed","balances":{"platform":9,"dev-1":{"frozen":0,"released":0,"debt":0},"dev-2":{"frozen":81,"released":0,"debt":0},"dev-3":{"frozen":0,"released":1800,"debt":1800}}}

```
PASS refunded<=gross all orders
PASS platform>=0
PASS seller balances >=0
PASS platform reconciles
PASS history refund == orders refunded
PASS ord-cum-1 full refunded
PASS ord-drift refunded 10
PASS ord-rel debt==developerCents
PASS no credential fields
VERIFY 9/9 ALL PASS
```

诚实边界：只本地账本真执行，未推仓、未接 gw 总线、无真支付/转账/签名，price=null、sellable=0、真数未翻。入仓建议：code/settlement_check.js + code/settlement_check.test.js + executor/settlement/settlement_executor.js 三件同推。
