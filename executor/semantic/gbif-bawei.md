# 八维判定 GBIF 第七源

判定：**过**（源可达/结构真）/ **待补**（逐数据集 licence、gw/阿拉丁送达）。

- 三角对账：GBIF 官方 API 形态 × 活源响应 HTTP200 × 前六源基线（arXiv/Crossref/EuropePMC/OpenAlex待补/PubMed/Wikidata）。
- 基线：query=electron total_count=2307，真条目5（Electron 属名多数据集重复登记，key各异）。
- 缺信号：搜索结果无逐条 licence 字段，须按 datasetKey 补核；同名多条为多源汇聚特征非错误。
- 链未闭环：未送 gw/阿拉丁，未部署，真数未翻。
