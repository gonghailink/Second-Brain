# 八维判定 Our World in Data Grapher (2026-12-25)
判定: 过 (源可达/结构真) / 待补 (gw/阿拉丁送达、逐数据集 licence 复核)
- 三角: 官方 Grapher metadata 实查 (title/citation=Ember (2026) and other sources, HTTP 200) x 活源响应 (CSV API HTTP 200, 5524B, 2024 全实体 192 行) x 前二十五源基线 (官方门/无密钥/目录卡/读回同形)。
- 真条目 5: 2024 可再生电力占比 % — CHN 33.695553 / USA 24.063429 / JPN 22.935093 / DEU 58.64231 / IND 19.80781。
- 基线对照: 与 IEA 电力生产面、IRENA 可再生装机存量面互补 (本源发电结构占比面); 德国占比高而装机/发电量级中位, 结构差非矛盾。
- 缺信号明记: country 过滤参数被 Grapher CSV 端点忽略 (回全实体, 本地按 Code 抽 5 国, 与 IMF 筛选被忽略同类); 无逐条 licence 字段, OWID CC BY 4.0 为站级口径、底层 Ember 数据逐数据集 conditional; Renewables (Original Year) 列本切片为空。
- 边界: 未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻, 链未闭环不销账。
