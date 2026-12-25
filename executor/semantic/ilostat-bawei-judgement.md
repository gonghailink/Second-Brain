# 八维判定 ILOSTAT 官方 API (2026-12-25)
判定: 过 (源可达/结构真) / 待补 (gw/阿拉丁送达)
- 三角: 官方门实查 (rplumber.ilo.org 无密钥 HTTP 200 x5 国逐国调用; 多国同呼 HTTP 500、SDMX 门 sdmx.ilo.org 超时 500 均明记不绕) x 活源响应 (每国 201-205B CSV, 2023-2024 两年) x 前三十六源基线 (官方门/目录卡/读回同形)。
- 真条目 5 (2024 失业率, 15岁以上, 两性合计): China 4.59% / United States 4.022% / Germany 3.364% / Japan 2.5% / India 4.173%。
- 基线对照: 本源补全球数据国际劳工统计面, 与 BLS 美国劳工面 (USA 量级同阶)、Eurostat/OECD 统计面互补; JPN 低、CHN 高的相对序与 WHO/World Bank 国家面无矛盾。
- 缺信号明记: obs_status=R 为修订值须随值保留 (CHN 无标记); 各国 source_code 不同 (XA 编码) 为各国劳工力调查来源, 口径非完全同构; 无逐条 licence 字段 (ILO 署名复用口径登记在卡); 年度值非月度实时; 多国批量调用 500 未解, 规模化须逐国节流或 bulk 门。
- 边界: 未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻, 链未闭环不销账。
