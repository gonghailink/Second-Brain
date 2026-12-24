# 八维判定 · 第八源 OpenStreetMap Nominatim

判定：**过**（源可达/结构真）/ **待补**（gw/阿拉丁送达、多条目样本）

- 三角对账：官方 Nominatim 使用政策（1 req/s、描述性 UA、ODbL 署名）× 活源响应 HTTP 200 × 前七源基线（arXiv/Crossref/EuropePMC/OpenAlex429/PubMed/Wikidata/GBIF）
- 基线对照：前源多为文献/物种册，本源为地理实体册，补全球数据地理面
- 缺信号：q=Berlin 只回 1 条（relation 62422，Nominatim 去重），多条目需换查询词；无逐条 licence 字段，ODbL 全源统一
- 标签：entries=1、raw 原始 HTTP JSON 字节落盘、licence=ODbL、price=null、sellable=0、真数未翻
- 下一步：gw 总线/阿拉丁送达闭环后才销账
