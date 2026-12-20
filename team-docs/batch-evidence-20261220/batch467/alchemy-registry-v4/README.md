# 炼金指标接注册表 v4（batch467/alchemy-registry-v4）

判定**样机过**，测试 **10/10 过**（本席实跑；batch260 alchemy3 回归 8/8 不破）。

接法：import batch260 `alchemy3.catalog()` 七指标真器官不重写公式/分布/判定色；注册表经 batch265 `registry2_audit.load()` 读 batch466 v4 正本（82 源 / 25 边 / 炼金 7，sha256 `071e06fc…2564` 未动）。

实物：
- `alchemy_registry_v4.py` 8,502B（sha256 `1eaa5c5f…4916`）
- `test_alchemy_registry_v4.py` 3,431B，10/10
- `sample-output.json` 20,838B（enrich 实跑生成）；凭证扫描 0 命中

对齐实况：
- **ID 漂移三处显式别名**：alchemy3 的 `world-bank-ids/usda-psd/ofac-sdn` → 注册表正本 `wb-ids/usda/ofac`；不改 v4 正本，v5 应在 alchemy3 侧改名消别名。七指标全映射 `alc-*`，组件未解析 0。
- **v4 新源接入**：粮食 `fao` 父级细化到 `fao-production` 子源（batch409 落架 3,090 行）；航道指标加 `eia-steo` 油流面作双标佐证组件（只佐证不入公式，AIS 船数与油流 mb/d 分标禁互推）。
- **组件富集**：每组件带注册表 existing_status/shelf/freshness_sla/conflict；免费面只给头条+色+新鲜度+正本源 id，公式/组件详情会员+厂商，泄漏闸单测覆盖。
- **判定色/锚点与 alchemy3 逐项全等**（绿/黄/绿/红/红/红/绿），接线不改判定。

对齐缺口 6 条如实登记（不冒充接通）：
- 注册表册面有、实算未接：`customs-cn`（镜像副路）、`eu-sanctions`（FSD 名单面，语义真卡≠名单）——灰待补不填零。
- 状态漂移：`ofac`/`un-sc-sanctions` 注册表 existing_status 未标已采（ofac 仍「全新」），与 batch243 货架实况不符，v5 修册。

待补：alchemy3 侧 ID 改名消别名、customs-cn/eu-sanctions 实算接入、ofac/un-sc 状态修册入 v5、目录卡入台账 5356d4c6（脑嵌入阻断）、观势/厂商面改读本件富集目录、生产时点属掌舵人保留。未部署未接生产总线。
