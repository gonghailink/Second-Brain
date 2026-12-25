# 个人中心开关驱市场展示隐藏真链证据 2026-12-25

- 种子:两件上架批准+结算成交→展示账本两件,viewer 默认开全可见
- 真链:个人中心开关关→personal.developer_product_switch→链桥订阅驱动可见性账本 hidden(藏2件)→market.showcase_visibility_changed 回通道
- 他人默认开不受影响、展示账本本体不动不下架;他人代改拒(only_owner)、同值未变更不发事件
- 重开恢复可见2件;断线全量重放 already_driven 幂等,不发新事件终态不漂移
- 独立读回 VERIFY ALL PASS (9/9);事件账本 sha256 e5c164fb397d248d7d7f27e898f31e3a4a9bc30dce202a86b762c5d221895bbe,4416B
- 边界:只本地 127.0.0.1、开关正家个人中心默认开只藏自己视图、marketOpen 模拟开闸生产市场未开通、未接 gw 总线/驾驶舱 UI、无鉴权多租户、price=null、sellable=0、真数未翻
