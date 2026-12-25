# 八维判定 · 第五十九源 data.gov.au CKAN API

- 判定：**待补**（官方门实查 HTTP 503 站点预防性下线，真条目 0；gw/阿拉丁送达亦待补）
- 三角：官方门实查（status_show / package_search rows=5 / package_search rows=1 / organization_list 四探针全 HTTP 503、同一 211,725B HTML 停机页）× 活源响应（官网明示：预防性下线保护在线服务与数据持有，预计 2027-01-04 09:00 恢复）× 前五十八源基线（与 OpenAlex/Semantic Scholar/GDELT 首抓 429 同制：取不到数如实登记，不冒充过）
- 基线对照：与 HDX/data.gov/data.europa.eu/data.gov.uk/Open Government Canada 同为数据集目录面；本源为澳大利亚联邦官方开放数据门户 CKAN 本体（API 挂 /data/api/3），补澳大利亚政府数据集总索引面，dataset name/id 将作对齐硬键、organization_name 作机构过滤键，与 GBIF/iNaturalist 等亚太面互补
- 缺信号明记：无真条目/total/组织数，503 只证明抓取时点全站下线、不证明源长期不可达；停机为官方明示的预防性措施而非限流或鉴权墙，不绕路、不换门冒充；licence 逐数据集口径待站点恢复后实抓核验，不可 blanket 声称
- 诚实边界：未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻——链未闭环不销账；站点恢复后单发 fetch_true.py 补真条目
