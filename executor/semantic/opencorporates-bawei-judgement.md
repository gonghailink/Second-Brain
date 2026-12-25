# 八维判定 · OpenCorporates（意义引擎第三十二源）

- 判定：**过**（源可达/结构真）/ **待补**（API 令牌、gw/阿拉丁送达、逐数据集 licence 复核）
- 三角：官方 API 探针（`api.opencorporates.com/v0.4/companies/search` 无令牌 HTTP 401 `Invalid Api Token`，83B）× 官方 robots.txt 明示 sitemap 门活源响应（`sitemap/sitemap1.xml.gz` HTTP 200，476,610B，40,000 条公司 URL）× 前三十一源基线（官方门/目录卡/证据 sha/price=null 口径一致）
- 真条目：5 条 gb 公司登记标识（jurisdiction_code + company_number + opencorporates_url + lastmod），如 gb/05957738、gb/SC322354；原始响应 `raw-response.xml.gz` sha256 `ba2d5efd…125ff`，条目档 1,065B sha256 `7caee4d4…0282ff4`
- 缺信号（明记）：API 须 api_token 才能取公司名/状态/成立日/官员等登记字段，令牌注册属保留域未擅办；网页搜索 HTTP 403 浏览器验证未绕；sitemap 样本只有标识与 lastmod、无公司名与状态，且 sitemap 索引 lastmod 停在 2025-02-01、条目 lastmod 跨 2015–2025 非实时登记面；无逐条 licence 字段
- 定位：补全球数据公司登记标识面；真登记字段面待 API 令牌后以同一目录卡续抓，不另开平行通道
- 诚实边界：未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻——链未闭环不销账
