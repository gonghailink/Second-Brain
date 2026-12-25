# 八维判定 BIS 中央银行政策利率 WS_CBPOL (2026-12-25)
判定: 过 (源可达/结构真) / 待补 (gw/阿拉丁送达、SDMX API 503 待恢复后复探)
- 三角: 官方门实查 (BIS Data Portal 帮助页载 SDMX REST API 文档 stats.bis.org/api-doc/v2; 本日实探 stats.bis.org/api/v2 与 /api/v1 均 HTTP 503, 改走官方 bulk 门 data.bis.org/static/bulk/WS_CBPOL_csv_flat.zip HTTP 200) x 活源响应 (bulk zip 4,159,548B, Last-Modified 2026-12-22, 内含 WS_CBPOL_csv_flat.csv 736,306 行) x 前二十七源基线 (官方门/无密钥/目录卡/读回同形)。
- 真条目 5: 月度期末政策利率 %/年 — US 2026-11 3.875 / CN 2026-11 3.0 / IN 2026-09 5.25 / JP 2026-11 1.25 / XM(欧元区) 2026-11 2.5, 均 OBS_STATUS=A Normal value, 来源各央行 (Fed/PBOC/RBI/BOJ/ECB)。
- 基线对照: 本源补全球数据货币政策利率面, 与 IMF 宏观、OECD GDP、BLS 美国通胀就业面互补; 量级序 IN>US>CN>XM>JP 与各央行紧缩程度常识不冲突。
- 缺信号明记: SDMX API 本日 503 (v2/v1 两门同症, 疑假期维护, 未绕墙); IN 月度最新仅到 2026-09, 滞后其余四区两个月 (bulk 内实况, 非抽取遗漏); DE 无独立政策利率序列, 以 XM 欧元区代德国面; 无逐条 licence 字段, 条款为 BIS 署名引用; bulk 全量包 4.16MB, 增量采集应待 SDMX API 恢复后走 lastNObservations 小切片。
- 边界: 未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻, 链未闭环不销账。
