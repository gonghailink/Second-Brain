# 八维判定 · iNaturalist（意义引擎第四十九源，2026-12-25）

判定：**过**（源可达/结构真）/ **待补**（gw/阿拉丁送达、逐条 licence 与坐标精度口径）。

- 三角：官方门实查（observations 无密钥 HTTP 200 真条目 5 条 × taxa 第二门 HTTP 200，首条 taxon_id=4328 / Pelecanus occidentalis 对版）× 活源响应（raw-response.json 199,605B，total_results=46,803,062）× 前四十八源基线（官方门/目录卡/读回同制）。
- 真条目：research-grade、Aves、有照片、按 created_at 降序最新 5 条，observed_on 2026-12-23 至 2026-12-24：Pelecanus occidentalis（Brown Pelican）/ Anas acuta（Northern Pintail）×2 / Sayornis nigricans（Black Phoebe）/ Sayornis saya（Say's Phoebe）；id 唯一、quality_grade 全 research、iconic_taxon_name 全 Aves、rank 全 species。
- 缺信号明记：最新 5 条全在美国加州且含同种重复，非全球代表样本，不可外推分布；total_results 为该过滤口径总量、随新观察增长须带抓取时点；5 条 identifications_count 均为 1，research-grade 判定细节未逐条展开；1 条 observation license_code=null（其照片为 cc-by-nc），其余 observation/photo 均为 cc-by-nc，内容使用须逐条过 licence 闸、不可 blanket 复用；本格只保留 place_guess，未入条目精确坐标，坐标精度/遮蔽口径待规模化前定版；观察者身份字段未入条目。
- 定位：补全球数据公民科学物种观察面，与 GBIF（物种出现聚合面）、Wikidata（实体面）、USGS（地学事件面）互补；taxon_id 可作跨源物种对齐键，research-grade 过滤可作质量闸一路。
- 边界：未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻——链未闭环不销账。
