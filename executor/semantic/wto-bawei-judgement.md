# 八维判定 · WTO 官方 RSS（意义引擎第二十三源）

- 判定：**过**（源可达/结构真）/ **待补**（gw/阿拉丁送达、逐条 licence 复核、Timeseries 贸易数据 API 密钥）
- 三角：官方门实查（api.wto.org/timeseries/v1 探针 HTTP 401 missing subscription key，密钥注册属保留域不擅办；改走 WTO 官方 RSS latest_news_e.xml 无密钥合法门）× 活源响应（HTTP 200，feed 共 10 条，取最新 5 条真条目，2026-12-17 至 12-22）× 前二十二源基线（官方门/无 auth/目录卡/读回同规矩）。
- 缺信号明记：RSS 是新闻面非贸易统计面，Timeseries 数据面待密钥（保留域）；无逐条 licence 字段（源级 WTO 网站条款署名、逐条 conditional）；pubDate 只有日期无时分；description 为摘要非全文。
- 本源补全球数据贸易政策/争端新闻面，与 IMF/OECD 宏观面互补；贸易统计真数待 Timeseries 密钥开通后另抓。
- 诚实边界：未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻——链未闭环不销账。
