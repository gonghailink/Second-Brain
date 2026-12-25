# 八维判定 Eurostat Dissemination Statistics 1.0 API (2026-12-25)
判定: 过 (源可达/结构真) / 待补 (gw/阿拉丁送达)
- 三角: 官方门实查 (ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/demo_pjan, JSON-stat 2.0, 无密钥, 维度过滤语法活源验证) x 活源响应 (HTTP 200, source=ESTAT, updated 2026-12-10T23:00:00+0100) x 前三十四源基线 (官方门/无密钥/目录卡/读回同形)。
- 真条目 5 (2024-01-01 人口, sex=T, age=TOTAL, unit=NR): DE Germany 83,456,045 / FR France 68,669,303 (status=p provisional) / IT Italy 58,971,230 / ES Spain 48,619,695 / PL Poland 36,620,970。
- 基线对照: 本源补全球数据欧洲官方统计面 (欧盟成员国人口/经济/社会全域数据集入口), 与 World Bank 全球人口面、OECD SDMX 发达国家统计面互补; DE 人口量级与 World Bank 同年口径同量级, FR 值带 provisional 标记须随值保留。
- 缺信号明记: 无逐条 licence 字段 (Eurostat 署名复用口径登记在卡); JSON-stat 维度索引序由响应 category.index 决定 (本响应 geo 序 DE/ES/FR/IT/PL, 与请求序不同), 解码须钉 index 不可按请求序硬套; status=p 仅 FR 一条, 其余无 status 不等于终值保证; 本格只抓 demo_pjan 一数据集一期, 全域数据集目录 (catalogue) 未抓。
- 边界: 未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻, 链未闭环不销账。
