# 八维判定 UNdata 官方 SDMX REST API (2026-12-25)
判定: 过 (源可达/结构真) / 待补 (gw/阿拉丁送达)
- 三角: 官方门实查 (data.un.org/ws/rest/dataflow 目录 HTTP 200 列 15 dataflow/6 agency; DF_SDG_GLH 数据查询 Accept text/csv HTTP 200) x 活源响应 (raw-response.csv 13,129B, 五国 2015-2024 共 33 行) x 前三十九源基线 (官方门/目录卡/读回同形)。
- 真条目 5 (SI_POV_DAY1 国际贫困线以下人口占比, 各国最新年): China 2022 0.0% / United States 2024 1.1% / Germany 2022 0.7% / Japan 2020 1.2% / India 2022 5.3%; 单位 PT, 基期 2021 PPP, obs_status=X, nature=G, source_detail=World Bank Poverty and Inequality Portal 随值保留。
- 基线对照: 本源补全球数据联合国 SDG 官方汇总面, 与 World Bank 人口/贫困面、UNICEF/WHO/UNESCO 联合国机构面互补; 印度最高、发达国家低的相对序与 ILOSTAT/Eurostat 国家面无矛盾。
- 缺信号明记: 各国最新年不一致 (2020-2024) 为调查年份差异, 不可当同年横截面; China 0.0 为四舍五入后值非绝对零; India 原始仅 1 行 (2022); 无逐条 licence 字段 (UNdata 条款/署名口径登记在卡); 同门探针失败明记不绕: DF_UNDATA_COUNTRYDATA 数据查询 404 NoRecordsFound、DF_UNDATA_WDI 500 服务端 SQL 错误、旧 DownloadHandler 回 HTML 非 CSV——UNdata SDMX 面并非全 dataflow 可用, 规模化须逐 flow 验活。
- 边界: 未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻, 链未闭环不销账。
