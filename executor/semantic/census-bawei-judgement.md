# 八维判定 U.S. Census Bureau Population Estimates bulk (2026-12-25)
判定: 过 (源可达/结构真) / 待补 (gw/阿拉丁送达、API 密钥取 ACS 检索面)
- 三角: 官方门实查 (api.census.gov ACS 查询无密钥回 Missing Key HTML 页 HTTP 200, 密钥注册属保留域只登记不擅办; 改走官方 bulk 门 www2.census.gov NST-EST2024-ALLDATA.csv 无密钥) x 活源响应 (HTTP 200, 41,378B, Last-Modified 2024-12-19, 66 行含全国/大区/州) x 前三十五源基线 (官方门/目录卡/读回同形, Companies House bulk 先例)。
- 真条目 5 (2024-07-01 人口估计 POPESTIMATE2024): California 39,431,263 / Texas 31,290,831 / Florida 23,372,215 / New York 19,867,248 / Pennsylvania 13,078,751。
- 基线对照: 本源补全球数据美国官方人口统计面, 与 Eurostat 欧洲人口面、World Bank 全球人口面、BLS 美国劳工面互补; CA 量级与 World Bank 美国总量占比同量级自洽, TX/FL 2024 净增居前与 NPOPCHG 列自洽。
- 缺信号明记: 估计值非普查实数 (estimates base 2020 普查基数 + 出生/死亡/迁移分量推算, 随 vintage 修订); 无逐条 licence 字段 (联邦政府作品公有领域口径登记在卡); bulk 为年度 vintage 快照非实时, 2025 vintage 未抓; ACS 细粒度社会经济面在 API 密钥门后未取; SUMLEV 混合层级 (010 全国/020 大区/040 州) 解码须钉 SUMLEV=040。
- 边界: 未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻, 链未闭环不销账。
