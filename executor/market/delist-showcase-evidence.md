# 市场下架事件驱展示移除真链证据 2026-12-25

- 真链:上架批准+成交入展示(med rank1/ent rank2)→实质变更下架 market.listing_delisted→链桥订阅驱动展示真移除+剩余重排名(ent rank1)→market.showcase_removed 回通道,移除快照留痕销量/成交额
- 小修 keep_listing_approved 不下架不发事件;下架期成交 stop(listing_not_approved)不进展示;下架重放判定拒不双移除
- 重批后新成交真重入展示(新单 sales=1,旧单不重计);再下架移除后重审拒绝 already_removed;从未展示下架 stop(not_in_showcase)
- 断线重连全量重放:4 笔下架 already_removed/stop 幂等,展示账本 sha 不变
- 独立读回 VERIFY ALL PASS (11/11);事件账本 sha256 82e6ba189f4da40d9d7c6991465e32a6b3963fef4f5e9ac161e1563201718608,7879B
- 边界:只本地 127.0.0.1、下架判定复用 checkListingChange/checkListingReview 不另造、marketOpen 模拟开闸生产市场未开通、未接 gw 总线/驾驶舱 UI、无鉴权多租户、模拟结算无真支付、price=null、sellable=0、真数未翻
