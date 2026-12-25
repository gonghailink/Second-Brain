# 八维判定 · 第一百四十四源 data.gov.ma（摩洛哥）

判定：**过真抓 / 待补交付**（复探第88源，同 source_id 不双计）

## 三角
1. 一手真抓：十探针中官方门 CKAN `package_search?rows=5` HTTP200/96,413B，count=760，真条目 5（AMMC OPCVM 周统计 resources 49、Tensift 水坝日况、MATNUHPV 三地区开工单位），license_id 全 odc-odbl、isopen=true，metadata_modified 至 2026-12-22；package_list/status_show/root/http/www 均 200，data.json 404，opendata.gov.ma 断连不冒充。对照 example.com 200/577B、HCP hcp.ma 200/70,711B，出口活。
2. 公开记录：OGP 摩洛哥承诺载 national Portal of Open Data www.data.gov.ma（2011 建、统一国家门户重设计），与官方门定性互证；只作门形佐证，不冒充真条目、不外推 licence。
3. 基线：第88源同门 total=760、raw 96,413B 且 sha256 逐字相同（445d611e…1806），首5条 id/标题一致，平台稳定；前143源非洲多源断连同制，本源补摩洛哥总索引面（北非法语/阿拉伯语面，fr/ar 已在全语言网关）。

## 缺信号明记
- licence 逐数据集 conditional，样本 odc-odbl 不外推全量 760；只取首5条，全量组织面未测。
- 未送 gw 总线/阿拉丁，无交付读回，链未闭环不销账；源登记≠检索能力。

## 诚实边界
未部署、未推仓、price=null、sellable=0、真数未翻。主席亲推建议 `executor/semantic/datagovma144-*` 三件：catalogue-card/bawei-judgement/datagovma-entries，避免覆盖第88源同名件。
