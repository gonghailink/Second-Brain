# 八维判定 · UN Comtrade（意义引擎第三十九源，2026-12-25）

判定：**过**（源可达/结构真）/ **待补**（gw/阿拉丁送达、全量 API 订阅密钥取完整检索面）。

- 三角：官方门实查（preview 门无密钥 HTTP 200 真条目 5 条 × 全量 data 门 HTTP 401 missing subscription key 探针明记）× 活源响应（raw-response.json 4,565B，count=5）× 前三十八源基线（官方门/目录卡/读回同制）。
- 真条目：2023 年对世界（partner=0）TOTAL 商品出口 primaryValue（USD）：CHN 3,379,747,834,884 / USA 2,018,542,583,771 / DEU 1,711,347,832,972.371 / JPN 717,219,220,218.556 / IND 431,411,977,211.3。量级与 WTO/各国海关公开出口量级互证，无数量级矛盾。
- 缺信号明记：preview 响应 reporterDesc/reporterISO/cmdDesc 为 null，ISO/国名由 reporterCode 本地映射并明标 mapped；preview 门有记录/频率限制非全量面；legacyEstimationFlag 各国不一（CHN=4 等）估计口径须随值保留；无逐条 licence；年度总值非月度/商品细目面，细目在订阅密钥门后（密钥注册保留域，只登记不擅办）。
- 定位：补全球数据国际贸易面，与 WTO（新闻面）、SEC/GLEIF/Companies House（公司面）、Eurostat/Census（人口面）互补；贸易硬数据可作假数据照真的一路。
- 边界：未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻——链未闭环不销账。
