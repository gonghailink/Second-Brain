# 商店真跑一格证据 2026-12-25
判定复用 shop_logic.validatePurchaseIntent;价格暂定15/35/70可配置草案,paymentOpen显式传入,不真扣款。
9步全PASS:支付未开拒/中级季付105到期2027-03-25/重放幂等账本不变/入门月付15/取消未付/非确认拒履约账本不变/确认履约产激活事件act-ord-shop-1/履约重放幂等/管理员拒。
独立读回6/6 VERIFY ALL PASS。边界:本地账本,真实支付未接,sellable=0,真数未翻。入仓建议 executor/membership/shop_executor.js+证据档。
