# 八维判定 · 第一百六十八源 data.gov.ly（复探第89/141源）

判定：**过真抓 / 待补交付**。只本地，未部署，未推仓，price=null，sellable=0，真数未翻。

## 三角
- 真探：tasked 域 data.gov.ly 八探针（CKAN package_search/package_list/status_show、根路径、http、www、opendata.gov.ly、data.json，描述性 UA）全 RemoteDisconnected 无响应体；官方门 opendata.gia.gov.ly/dashboard CKAN package_search HTTP200/28,288B，真条目 5、total=166，门户根 200/24,310B。对照 example.com 200/577B、gia.gov.ly 200（读至 300,001B 截断），证明出口活、断连在 tasked 域侧。不绕墙、不伪装。
- 基线：第89源与第141源同门同 source_id（data-gov-ly-libya-open-data），本格 raw 与前两格逐字节同 sha256 `7e9fd8cd…f8e92`，total 166、首5条同，平台稳定无新增信号；重复面明记不双计，源计数不得把本格算独立源。
- 公开记录：承第89源登记，利比亚开放数据门户由 General Information Authority 运营，CKAN 门在 /dashboard 路径下；样本 5 条 licence 全 other-open、isopen=true，逐数据集 conditional，不外推全量。

## 缺信号
未送 gw 总线/阿拉丁、无交付读回，链未闭环不销账；tasked 域 data.gov.ly 域名归属与门户定性待补核；全量只取首5条。源登记≠检索能力。本源补利比亚总索引面（北非/阿拉伯语面，ar/en 已在全语言网关）。
