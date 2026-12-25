# 八维判定 · 意义引擎第五十五源 data.gov（2026-12-25）

- 判定：**过**（源可达/结构真）/ **待补**（gw/阿拉丁送达、个人 api.data.gov 密钥取生产/自动化查询面、逐数据集 licence 核验、资源本体未抓）
- 三角：官方门实查（Catalog API v4 search HTTP 200 × organizations HTTP 200 × 退役 CKAN 门 HTTP 404）× 活源响应（112 个发布组织、dataset_count 合计 526,155，最新收割 2026-12-25T00:32Z）× 前五十四源基线（HDX 同为 CKAN 式目录面，data.gov 补美国联邦/州/地方/部落政府数据集总目录面）
- 真条目 5 条：按 last_harvested_date 最新收割，均为内政部垦务局（Bureau of Reclamation）水库大坝日泄流量时序数据集（East Canyon / Scofield / Joes Valley / Vallecito / Lemon，modified 2026-12-22，access=public）；每条带 slug/identifier/title/publisher/组织/access_level/licence/rights/issued/modified/last_harvested_date/keyword/theme/distribution_titles/目录 URL
- 缺信号明记：最新 5 条是同一批收割的同类水库时序，非全目录代表样本；5 条 dcat.license 全为 null，licence 不可 blanket 声称，须逐数据集核；v4 search 响应无 total count 字段（只有 after 游标），526,155 是组织 dataset_count 合计、非检索总数；本格只抓目录元数据，未抓 distribution 本体（RISE API/时序数据待规模化时按 licence 逐源取）；旧 CKAN 门 catalog.data.gov/api/3/action/package_search 实测 404，与官方文档「v4 取代 CKAN」一致，旧集成路径不可再依赖
- 密钥面：本格用官方公开 DEMO_KEY（文档明示探索用，30/IP/小时、50/IP/日；实测响应头 X-Ratelimit-Limit=10、Remaining=9）；生产/自动化查询须个人 api.data.gov 密钥，属保留域，只登记不擅办
- 互补：与 HDX（人道数据集目录）、Census/BLS/EPA/SEC 等美国单机构源互补——data.gov 是美国政府数据集总索引，slug/identifier 可作数据集对齐硬键，organization slug 可作机构过滤键
- 诚实边界：未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻——链未闭环不销账
