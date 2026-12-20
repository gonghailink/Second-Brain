# 厂商面接注册表 v4（batch474/vendor-registry-v4）

判定**样机过**，测试 **9/9 过**（本席实跑；batch413 回归 10/10、batch467 回归 10/10 不破）。

承 batch467 待补「厂商面改读富集目录」销账：厂商 API（batch413 `AlchemyAPI`，内含 batch264 首卖面 + batch266 入驻/配额/webhook 真器官）子类扩面改读 batch467 富集目录（注册表 v4 正本 82 源/25 边/炼金 7，`source-registry-v4.json` sha256 `071e06fc…2564` 未动），不重写任何器官。

实物：
- `vendor_registry_v4.py` 11,298B（sha256 `b42bd2f0…a8e9e`）
- `test_vendor_registry_v4.py` 6,482B，9/9
- `sample-output.json` 20,068B（demo 真跑生成）；凭证扫描 0 命中

新增路由（样机形态，未部署未接生产总线）：
- `GET /v1/catalog/free` 公开免费面：七指标头条+判定色+新鲜度+正本源 id，公式/组件泄漏闸单测守。
- `GET /v1/catalog` 已批准厂商：富集目录详情分级——公式/组件/口径只给已批准对应 scope 的指标（debt/grain 样例 full），未批 scope 与无 scope 指标（chokepoint/debt_x_sanctions/population）只给头条；未批准/暂停厂商 403，关开关切断目录面。
- `GET /v1/registry` 已批准厂商：版本/计数/正本路径/对齐缺口（eu-sanctions 等如实登记不冒充接通）。
- `GET /v1/sources/<id>` 已批准厂商：单源白名单字段；别名 id（world-bank-ids→wb-ids）归一明标，未知 404 不编造。
- 付费响应（debt/trade/grain/screen）附 `registry_provenance`：正本源 id/组件状态/新鲜度 SLA/冲突标签与实算并列分标，指标是证据不冒充八维判定。
- 目录读不计点（发现面，配额实测 used=0）；付费计点口径不变（债务 2 点，只计点不标价）；目录接线不放松 scope 纪律（未批 trade 仍 403）。

待补：无 scope 三指标新 scope 须平台圈裁定入册（batch264 SCOPES 扩容+配额定价）；真鉴权（厂商 Key 经总线分发、身份来自令牌，现头形态）；富集目录缓存失效与注册表 v5 切换联动；观势面改读富集目录（batch467 另一待补）；目录卡入台账 5356d4c6（脑嵌入阻断）；生产时点属掌舵人保留。未部署未接生产总线。
