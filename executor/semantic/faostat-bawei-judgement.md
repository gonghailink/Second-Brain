# 八维判定 FAOSTAT QCL 农作物与畜牧产品 (2026-12-25)
判定: 过 (源可达/结构真) / 待补 (gw/阿拉丁送达、API 源站恢复后取实时检索面)
- 三角: 官方门实查 (API fenixservices.fao.org/faostat/api/en/data/QCL 无密钥探针 HTTP 521 源站故障, 如实登记 api-probe.json; 改走官方 bulk 门 bulks-faostat.fao.org, Range 切片 206) x 活源响应 (zip 33,921,825B, Last-Modified 2025-12-31, 切片 1,048,576B 部分解压得 normalized CSV 头部 62,756 行, 1961-2024) x 前三十七源基线 (官方门/无密钥/目录卡/读回同形, BIS/CompaniesHouse 切片先例)。
- 真条目 5 (Element=Production, 2023): Afghanistan Wheat 4,350,662 t (Flag A 官方数) / Albania Milk, Total 927,585 t (A) / Algeria Vegetables Primary 8,483,301.8 t (E 估计值) / Angola Cassava, fresh 11,240,420 t (A) / Angola Maize (corn) 3,214,698 t (A)。
- 基线对照: 本源补全球数据农业生产面 (作物/畜牧产量、面积、单产、存栏), 与 Open Food Facts 食品产品面、World Bank 宏观面互补; Flag 须随值保留 (A=官方数/E=估计/I=插补), 估计值不可冒充官方数。
- 缺信号明记: 样本为 zip 头部切片行 (仅 Afghanistan/Albania/Algeria/Angola 四国行), 非代表样本、非全域; raw 为 1MB 切片非整包 (整包 33.9MB 未整下载); bulk 为年度快照非实时, API 检索面待源站恢复; 无逐条 licence 字段 (FAO 开放数据署名口径登记在卡); 聚合项 (Vegetables Primary/Milk, Total) 与单品项 (Wheat/Cassava) 口径不同不可直接相加。
- 边界: 未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻, 链未闭环不销账。
