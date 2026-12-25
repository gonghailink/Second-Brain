# 八维判定 ECB Data Portal API EXR (2026-12-25)
判定: 过 (源可达/结构真) / 待补 (gw/阿拉丁送达、逐数据集 licence 复核)
- 三角: 官方 SDMX 2.1 REST 门实查 (data-api.ecb.europa.eu, EXR dataflow, 无密钥) x 活源响应 (HTTP 200, SDMX JSON, sender=ECB, prepared 2026-12-25T02:34:18Z, structure 含五维+TITLE/UNIT 属性) x 前二十八源基线 (官方门/无密钥/目录卡/读回同形)。
- 真条目 5: 2026-12-24 ECB 参考汇率 (每 1 EUR) — USD 1.0695 / GBP 0.83718 / JPY 173.21 / CNY 7.1433 / CHF 0.9249, 日频 spot average, 2.15pm CET 参考价口径 (TITLE_COMPL 明记)。
- 基线对照: 本源补全球数据欧元区货币/汇率面; 与 IMF/OECD 宏观面互补; 五币量级序 JPY>CNY>USD>CHF>GBP 与面值单位差一致, 非矛盾。
- 缺信号明记: 无逐条 licence 字段 (ECB 复用条款须逐数据集复核); lastNObservations=1 只取最新一期, 节假日口径下最新期为 2026-12-24 非抓取日; 序列维度用索引码须钉 structure 解码, 已在条目档展开 series_key。
- 边界: 未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻, 链未闭环不销账。
