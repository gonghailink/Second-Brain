# 八维判定 · PubMed 第五源真抓

- 判定: **过(源可达/结构真) / 待补(逐篇 licence、gw/阿拉丁送达)**
- 三角对账: 官方 E-utilities 形态(esearch→esummary,无密钥 3 req/s) × 活源响应(HTTP 200,total_count=1100868,真条目 5 条 PMID 齐全) × 前四源基线(arXiv/Crossref/EuropePMC 真抓、OpenAlex 429 待补)
- 基线对照: 查询词同为 electron,条目结构(标题/作者/期刊/日期/DOI)与前源同型可比
- 缺信号: esummary 不带 licence 字段,逐篇 licence 待 efetch/PMC 核;pubdate 含 2027 期刊排期日期,非抓取错误
- 原始字节: raw-esearch.json + raw-esummary.json 为原始 HTTP JSON 字节落盘
- 边界: 未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻,链未闭环不销账
