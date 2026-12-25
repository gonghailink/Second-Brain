# 八维判定 IRENA IRENASTAT PxWeb (2026-12-25)
判定: 过 (源可达/结构真) / 待补 (gw/阿拉丁送达)
- 三角: 官方 PxWeb 目录实查 (IRENASTAT 三主题/表 updated 2026-09-28) x 活源响应 (POST 查询 HTTP 200, json-stat2, source=IRENA (2026) Renewable Energy Statistics 2026) x 前二十四源基线 (官方门/无密钥/目录卡/读回同形)。
- 真条目 5: 2025 Total Renewable 装机容量 MW — CHN 2,258,015.77 / USA 466,446.8 / IND 250,498.44 / DEU 200,901.5 / JPN 134,948.88。
- 基线对照: 与 IEA 电力生产面互补 (本源可再生装机存量面); 量级序 CHN>USA>IND>DEU>JPN 与 IEA 发电序大体一致, 德国装机>日本而发电<日本为结构差, 非矛盾。
- 缺信号明记: https 端点连接重置、http 官方主机可用 (传输加密缺口登记); 响应 updated=9999-12-31 为 PxWeb 占位非真更新时间, 表级 updated 2026-09-28 为准; 无逐条 licence 字段; Year/Technology 等维度用索引码须钉元数据。
- 边界: 未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻, 链未闭环不销账。
