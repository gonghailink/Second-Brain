# 八维判定 · 第140源 data.gov.eg（复探）

判定：**待补**。官方门全断连，真条目 0，如实登记不冒充过；与此前埃及卡同 source_id，本格为复探，重复面明记不双计。

三角：
1. 真抓：八探针（CKAN package_search/package_list/status_show、根、http、www、opendata.gov.eg、data.json，描述性 UA）全 RemoteDisconnected 无响应体；对照 example.com 200/577B、CAPMAS capmas.gov.eg 200/1845B，证明出口活且埃及统计面可达，egypt.gov.eg 同断连，断连在门户侧。不绕墙、不伪装、不拿 CAPMAS 统计面冒充官方总索引条目。探针档 api-probe.json 2139B sha256 40a4d481…；条目档 datagoveg-entries.json 168B entries=[] total=null。
2. 公开记录：埃及 2025-08 首个国家开放数据政策生效，NCAI 过渡监管，定 data.gov.eg 为单一国家门户、API/批量下载、CC-BY/ODC-BY 许可方向、阿英元数据；MCIT 称统一门户在开发中。只作门形/政策佐证，不冒充真条目、不外推逐数据集 licence。
3. 基线：前139源非洲多源全断连同制，并与此前埃及卡同门全断连互证（当时 5 探针全断）。

缺信号：无真条目/total/组织数；断连只证明此出口此时不可达，不证明源永久下线，亦不证明门户已建成上线，建成状态待补核。本源补埃及总索引面（北非/阿拉伯语·英语面，ar/en 已在全语言网关）；源登记≠检索能力。

边界：未送 gw 总线/阿拉丁、未部署、未推仓、price=null、sellable=0、真数未翻。
