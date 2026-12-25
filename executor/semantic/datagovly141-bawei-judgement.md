# 八维判定 · 第141源 data.gov.ly（复探第89源）

判定：**过真抓 / 待补交付**。与第89源同 source_id `data-gov-ly-libya-open-data`，本格为复探，重复面明记不双计。

## 三角
1. 真抓实数：tasked 域 data.gov.ly 八探针（CKAN package_search/package_list/status_show、根、http、www、opendata.gov.ly、data.json，描述性 UA）全 RemoteDisconnected 无响应体；官方门 opendata.gia.gov.ly/dashboard CKAN package_search HTTP200/28,288B，真条目 5、total=166，门户根 200/24,310B。对照 example.com 200/577B、gia.gov.ly 200（读至 300,001B 截断），证明出口活、断连在 tasked 域侧。不绕墙、不伪装。
2. 公开记录/门形：官方门为 General Information Authority 的 CKAN 门（/dashboard 路径，承第89源登记的 Microsoft connector 公开记录）；样本 5 条全 license_id=other-open、isopen=true，licence 逐数据集 conditional，不外推全量。
3. 基线：第89源同门 total=166、首5条同；本次 raw 与第89源 raw **逐字节同 sha256** `7e9fd8cd…8e92`，平台稳定、无新增条目信号。

## 缺信号
未送 gw 总线/阿拉丁、无交付读回；tasked 域 data.gov.ly 仍全断连，其域名归属与是否曾为现行官方门待补核；全量只取首5条。源登记≠检索能力。

## 边界
只本地，未部署、未推仓，price=null、sellable=0、真数未翻——链未闭环不销账，主席亲推（建议 `executor/semantic/datagovly141-*` 三件：catalogue-card/bawei-judgement/datagovly-entries，避免覆盖第89源同名件）。
