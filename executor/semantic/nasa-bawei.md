# 八维判定 · NASA 第十源真抓 2026-12-25

判定：**过**（源可达/结构真）/ **待补**（gw/阿拉丁送达）

- 三角对账：NASA Image and Video Library 官方 API 文档形态（images-api.nasa.gov）× 活源 HTTP 200 响应（原始 JSON 字节 7185 落盘）× 前九源基线（arXiv/Crossref/EuropePMC/OpenAlex待补/PubMed/Wikidata/GBIF/OSM/USGS）
- 基线：total_hits=2230、条目字段 nasa_id/title/center/date_created/media_type/href 齐全，与官方 collection schema 一致
- 缺信号：无逐条 licence 字段（NASA 媒体一般公有领域、署名请求，个别条目可能有限制，逐条使用前须核）；搜索结果为相关性排序非时间序
- 标签：entries=5、raw_bytes=7185、price=null、sellable=0、真数未翻、未部署
- 下一步：gw 总线/阿拉丁送达读回后才闭环销账
