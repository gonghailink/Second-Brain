# 八维判定 · USGS 第九源真抓 2026-12-25

判定：**过**（源可达/结构真）/ **待补**（gw/阿拉丁送达）

- 三角对账：USGS 官方 FDSN Event API 文档形态 × 活源 HTTP 200 响应（原始 GeoJSON 字节落盘）× 前八源基线（arXiv/Crossref/EuropePMC/OpenAlex待补/PubMed/Wikidata/GBIF/OSM）
- 基线：条目字段 id/mag/place/time/坐标齐全，与官方 GeoJSON schema 一致
- 缺信号：无逐条 licence 字段（USGS 数据公有领域、署名请求，全源统一）；小震级样本为实时目录常态，非抓取错误
- 标签：entries=5、raw_bytes=3875、price=null、sellable=0、真数未翻、未部署
- 下一步：gw 总线/阿拉丁送达读回后才闭环销账
