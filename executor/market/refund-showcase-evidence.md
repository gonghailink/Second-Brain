# 结算退款事件驱展示销量回滚真链证据 2026-12-25

- 真链:两件 medium 上架批准→四笔成交进展示(A 销量2/额12000/分22/排名1,B 销量2/额10000/排名2)→退款事件 settlement.refunded→回滚链桥订阅驱动展示账本真回滚→market.showcase_rolled_back 回通道
- 部分退款 4000:只扣成交额 A 额8000 销量2 分22,排名翻转 A2/B1;补退 6000 全额:A 销量1/额2000/分21
- 未计数订单(未批件成交)退款 stop(order_not_counted_in_showcase)展示不动;不存在订单退款判定拒不发事件
- ord-a2 全额退后重复退款:展示 already_rolled_back 不双扣(A 销量0/额0/分20);结算执行器累计退款可超订单额为已知缺口,本格只封展示侧
- 断线重连全量重放:already_applied 4 + already_seen 1 幂等,展示账本 sha 不变
- 共享件改动:通道白名单补 settlement.refunded/market.showcase_rolled_back,结算桥 refund 改异步真发事件(旧结算实时格退款步预期已被取代、证据未重跑),成交桥 countedOrders 补 grossCents
- 独立读回 VERIFY ALL PASS;事件账本 sha256 fa97265249305f0af91b748e39048c1a8dccf58862de96eef73e5650b0e809e6,9715B
- 边界:只本地 127.0.0.1、marketOpen 模拟开闸生产市场未开通、权重 1/2/4 可配置默认、未接 gw 总线/驾驶舱 UI、无鉴权多租户、模拟结算退款无真支付、price=null、sellable=0、真数未翻
