# 会员结算真跑证据 2026-12-25

- {"step":"sell ord-1 10000c","result":"settled","platform":1000,"developer":9000,"status":"frozen","releaseAt":"2027-01-01T04:16:00.000Z"}
- {"step":"replay ord-1","result":"already_settled","ledgerShaUnchanged":true}
- {"step":"release day3 frozen","result":"frozen","releasable":0}
- {"step":"refund 500 frozen","result":"refund_executed","platformClawback":50,"developerClawback":450,"source":"frozen_balance"}
- {"step":"release day8","result":"released","amount":8550}
- {"step":"ord-2 release","result":"released","amount":1800}
- {"step":"ord-2 refund after release","result":"refund_executed","platformClawback":20,"developerClawback":180,"source":"future_earnings","debt":180}

balances: {"platform":1130,"dev-1":{"frozen":0,"released":10350,"debt":180}}

```
PASS ord1 split 9000/1000 snapshot
PASS ord1 frozen refund clawback 450/50
PASS ord2 released then refund debt
PASS platform balance recomputed
PASS dev frozen zero released 10350
PASS history sequence
sha256 144a6eb3255a28bb09f5d7972a5f3f7091f4810b0342bb4e7730dadc832d09fa
VERIFY ALL PASS
```

诚实边界:本地账本真执行,真实支付/转账未接,sellable=0,真数未翻。
